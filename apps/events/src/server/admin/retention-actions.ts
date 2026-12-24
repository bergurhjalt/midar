"use server";

import { events, festivalEvents, festivals, getDb } from "@midar/db";
import { autoLinkFestivals, recomputeImportance, slugify } from "@midar/ingest";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { approveSubmission, rejectSubmission } from "../data/submissions";
import { sendAlerts } from "../email/alerts";
import { sendDigest } from "../email/digest";
import { requireAdmin } from "./require";

function back(path: string, q: Record<string, string>): never {
  revalidatePath("/", "layout");
  redirect(`${path}?${new URLSearchParams(q).toString()}`);
}
const msg = (err: unknown) => (err instanceof Error ? err.message : "Óþekkt villa.");

// --- Val ritstjórnar -------------------------------------------------------

export async function togglePinAction(form: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const returnTo = String(form.get("back") ?? `/admin/vidburdir/${id}`);
  const pin = form.get("pin") === "1";
  await getDb()
    .update(events)
    .set({ pinnedAt: pin ? new Date() : null })
    .where(eq(events.id, id));
  back(returnTo.startsWith("/admin") ? returnTo : "/admin", { ok: pin ? "Fest á forsíðu (Val ritstjórnar)." : "Tekið af forsíðu." });
}

// --- Hátíðir ---------------------------------------------------------------

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const blank = (v: unknown) => (v === "" ? undefined : v);
const festivalSchema = z.object({
  id: z.preprocess(blank, z.uuid().optional()),
  name: z.string().trim().min(2).max(160),
  slug: z.preprocess(blank, z.string().regex(/^[a-z0-9-]{2,80}$/).optional()),
  startsOn: day,
  endsOn: day,
  heroImageUrl: z.preprocess(blank, z.url({ protocol: /^https$/ }).optional()),
  url: z.preprocess(blank, z.url({ protocol: /^https?$/ }).optional()),
  description: z.preprocess(blank, z.string().trim().max(4000).optional()),
  descriptionEn: z.preprocess(blank, z.string().trim().max(4000).optional()),
  descriptionDe: z.preprocess(blank, z.string().trim().max(4000).optional()),
  descriptionFr: z.preprocess(blank, z.string().trim().max(4000).optional()),
  descriptionEs: z.preprocess(blank, z.string().trim().max(4000).optional()),
  descriptionIt: z.preprocess(blank, z.string().trim().max(4000).optional()),
  descriptionPl: z.preprocess(blank, z.string().trim().max(4000).optional()),
  descriptionZh: z.preprocess(blank, z.string().trim().max(4000).optional()),
  descriptionJa: z.preprocess(blank, z.string().trim().max(4000).optional()),
  matchPattern: z.preprocess(blank, z.string().trim().max(300).optional()),
});

function descriptionI18n(f: { descriptionEn?: string; descriptionDe?: string; descriptionFr?: string; descriptionEs?: string; descriptionIt?: string; descriptionPl?: string; descriptionZh?: string; descriptionJa?: string }) {
  const entries = { en: f.descriptionEn, de: f.descriptionDe, fr: f.descriptionFr, es: f.descriptionEs, it: f.descriptionIt, pl: f.descriptionPl, zh: f.descriptionZh, ja: f.descriptionJa };
  const out = Object.fromEntries(Object.entries(entries).filter(([, text]) => text));
  return Object.keys(out).length ? out : null;
}

export async function saveFestivalAction(form: FormData) {
  await requireAdmin();
  const parsed = festivalSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) back("/admin/hatidir", { villa: parsed.error.issues[0]?.message ?? "Ógilt." });
  const f = parsed.data;
  if (f.endsOn < f.startsOn) back("/admin/hatidir", { villa: "Lokadagur er á undan upphafsdegi." });
  if (f.matchPattern) {
    try {
      new RegExp(f.matchPattern, "i");
    } catch {
      back(f.id ? `/admin/hatidir/${f.id}` : "/admin/hatidir", { villa: "Mynstrið er ekki gilt reglulegt segð." });
    }
  }
  const values = {
    name: f.name,
    startsOn: f.startsOn,
    endsOn: f.endsOn,
    heroImageUrl: f.heroImageUrl ?? null,
    url: f.url ?? null,
    description: f.description ?? null,
    descriptionI18n: descriptionI18n(f),
    matchPattern: f.matchPattern ?? null,
  };
  const db = getDb();
  let id = f.id;
  try {
    if (id) await db.update(festivals).set(values).where(eq(festivals.id, id));
    else {
      const [row] = await db.insert(festivals).values({ ...values, slug: f.slug ?? slugify(f.name) }).returning({ id: festivals.id });
      id = row!.id;
    }
  } catch (err) {
    back("/admin/hatidir", { villa: msg(err) });
  }
  back(`/admin/hatidir/${id}`, { ok: "Hátíð vistuð." });
}

export async function autoLinkFestivalAction(form: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const n = await autoLinkFestivals(getDb(), id);
  await recomputeImportance();
  back(`/admin/hatidir/${id}`, { ok: `${n} viðburðir tengdir.` });
}

export async function linkFestivalEventAction(form: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const ref = String(form.get("event") ?? "").trim();
  // An event slug, or a full event URL.
  const slug = ref.replace(/^https?:\/\/[^/]+/, "").replace(/^\/(en\/)?vidburdir\//, "").replace(/[/?#].*$/, "");
  const [ev] = await getDb().select({ id: events.id }).from(events).where(eq(events.slug, slug)).limit(1);
  if (!ev) back(`/admin/hatidir/${id}`, { villa: `Enginn viðburður með slóðina „${slug}“.` });
  await getDb()
    .insert(festivalEvents)
    .values({ festivalId: id, eventId: ev.id, offVenue: form.get("offVenue") === "1" })
    .onConflictDoUpdate({ target: [festivalEvents.festivalId, festivalEvents.eventId], set: { offVenue: form.get("offVenue") === "1" } });
  await recomputeImportance();
  back(`/admin/hatidir/${id}`, { ok: "Viðburður tengdur." });
}

export async function unlinkFestivalEventAction(form: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const eventId = z.uuid().parse(form.get("eventId"));
  await getDb().delete(festivalEvents).where(and(eq(festivalEvents.festivalId, id), eq(festivalEvents.eventId, eventId)));
  back(`/admin/hatidir/${id}`, { ok: "Tenging fjarlægð." });
}

export async function toggleOffVenueAction(form: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const eventId = z.uuid().parse(form.get("eventId"));
  await getDb()
    .update(festivalEvents)
    .set({ offVenue: sql`not ${festivalEvents.offVenue}` })
    .where(and(eq(festivalEvents.festivalId, id), eq(festivalEvents.eventId, eventId)));
  back(`/admin/hatidir/${id}`, { ok: "Uppfært." });
}

// --- Innsent ---------------------------------------------------------------

export async function approveSubmissionAction(form: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  let eventId: string;
  try {
    eventId = await approveSubmission(id);
    await recomputeImportance();
  } catch (err) {
    back("/admin/innsent", { villa: msg(err) });
  }
  back(`/admin/vidburdir/${eventId}`, { ok: "Innsending samþykkt og birt (uppruni: submitted)." });
}

export async function rejectSubmissionAction(form: FormData) {
  await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  await rejectSubmission(id, String(form.get("note") ?? "").slice(0, 500) || undefined);
  back("/admin/innsent", { ok: "Innsendingu hafnað." });
}

// --- Póstur ----------------------------------------------------------------

/** Runs the digest or the alerts now. With the log provider this only writes to the outbox. */
export async function runEmailJobAction(form: FormData) {
  await requireAdmin();
  if (form.get("job") === "digest") {
    const r = await sendDigest(new Date());
    back("/admin/postur", { ok: `Helgin: ${r.sent} skrifuð í úthólf, ${r.duplicates} þegar send þessa helgi, ${r.empty} tóm (${r.subscribers} áskrifendur).` });
  }
  const r = await sendAlerts(new Date());
  back("/admin/postur", { ok: `Vaktir: ${r.sent} póstar, ${r.events} viðburðir, ${r.contacts} netföng.` });
}
