import "server-only";
import { getDb, submissions, uploads, type Submission } from "@midar/db";
import { ingestEvent } from "@midar/ingest";
import { and, desc, eq, gt, sql } from "drizzle-orm";
import { absoluteUrl } from "@/lib/site";

export const MAX_UPLOAD = 3 * 1024 * 1024;
/** Per submitter (hashed device or IP, per day) and in total per hour, so the form cannot flood the queue. */
const PER_SUBMITTER_DAY = 5;
const TOTAL_HOUR = 60;

/** Checks the file's first bytes, not the browser's claim. JPEG, PNG and WebP only. */
export function sniffImage(b: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  return null;
}

export async function storeUpload(bytes: Buffer, contentType: string): Promise<string> {
  const [row] = await getDb().insert(uploads).values({ bytes, contentType, size: bytes.length }).returning({ id: uploads.id });
  return row!.id;
}

export async function getUpload(id: string) {
  const [row] = await getDb().select().from(uploads).where(eq(uploads.id, id)).limit(1);
  return row ?? null;
}

export async function rateLimited(submitter: string): Promise<boolean> {
  const db = getDb();
  const [mine] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(submissions)
    .where(and(eq(submissions.submitter, submitter), gt(submissions.createdAt, sql`now() - interval '1 day'`)));
  const [all] = await db.select({ n: sql<number>`count(*)::int` }).from(submissions).where(gt(submissions.createdAt, sql`now() - interval '1 hour'`));
  return (mine?.n ?? 0) >= PER_SUBMITTER_DAY || (all?.n ?? 0) >= TOTAL_HOUR;
}

export type NewSubmission = typeof submissions.$inferInsert;

export async function createSubmission(s: NewSubmission): Promise<string> {
  const [row] = await getDb().insert(submissions).values(s).returning({ id: submissions.id });
  return row!.id;
}

export async function listSubmissions(status: Submission["status"] = "pending"): Promise<Submission[]> {
  return getDb().select().from(submissions).where(eq(submissions.status, status)).orderBy(desc(submissions.createdAt)).limit(200);
}

export async function countPendingSubmissions(): Promise<number> {
  const [r] = await getDb().select({ n: sql<number>`count(*)::int` }).from(submissions).where(eq(submissions.status, "pending"));
  return r?.n ?? 0;
}

/**
 * Approval turns a submission into a normal event through ingestEvent(), with source "submitted"
 * and the submission id as external id. That gives it a sources row (so it shows as submitted in
 * the admin), venue matching (an unknown venue goes to the review queue like any new venue) and
 * categories, and a second approval of the same submission updates rather than duplicates.
 */
export async function approveSubmission(id: string): Promise<string> {
  const db = getDb();
  const [s] = await db.select().from(submissions).where(eq(submissions.id, id)).limit(1);
  if (!s) throw new Error("Innsending fannst ekki.");
  const r = await ingestEvent({
    source: "submitted",
    externalId: s.id,
    title: s.title,
    description: s.description ?? undefined,
    imageUrl: s.uploadId ? absoluteUrl(`/api/v1/uploads/${s.uploadId}`) : undefined,
    url: s.ticketUrl ?? undefined,
    isFree: s.isFree,
    priceMin: s.isFree ? 0 : (s.priceMin ?? undefined),
    priceMax: s.isFree ? 0 : (s.priceMax ?? s.priceMin ?? undefined),
    venue: { name: s.venueName, address: s.venueAddress ?? undefined, city: s.city ?? undefined },
    organizer: { name: s.organizerName, email: s.contactEmail },
    categories: s.categorySlug ? [{ slug: s.categorySlug }] : undefined,
    occurrences: [
      {
        startsAt: s.startsAt,
        endsAt: s.endsAt ?? undefined,
        ticketUrl: s.ticketUrl ?? undefined,
        priceMin: s.isFree ? 0 : (s.priceMin ?? undefined),
        priceMax: s.isFree ? 0 : (s.priceMax ?? s.priceMin ?? undefined),
      },
    ],
    raw: { submission: s.id },
  });
  await db.update(submissions).set({ status: "approved", eventId: r.eventId, reviewedAt: new Date() }).where(eq(submissions.id, id));
  return r.eventId;
}

export async function rejectSubmission(id: string, note?: string) {
  await getDb().update(submissions).set({ status: "rejected", reviewNote: note ?? null, reviewedAt: new Date() }).where(eq(submissions.id, id));
}
