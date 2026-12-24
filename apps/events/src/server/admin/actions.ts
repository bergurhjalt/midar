"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import * as data from "./data";
import { requireAdmin } from "./require";

// ---------------------------------------------------------------------------
// Form parsing. Empty strings mean "not set"; datetime-local values are Iceland time, which is UTC.

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());
const required = (max: number) => z.string().trim().min(1, "Má ekki vera tómt.").max(max);
const httpUrl = z.preprocess(blank, z.url({ protocol: /^https?$/ }).max(500).optional());
const intOpt = z.preprocess(blank, z.coerce.number().int().min(0).optional());
const floatOpt = z.preprocess(blank, z.coerce.number().optional());
const flag = z.preprocess((v) => v === "on" || v === "1" || v === "true", z.boolean());
const localDateTime = z.preprocess(
  (v) => (typeof v === "string" && v.trim() ? new Date(`${v.trim()}:00Z`) : undefined),
  z.date({ error: "Ógild dagsetning." }).optional(),
);
const uuidOpt = z.preprocess(blank, z.uuid().optional());
const status = z.enum(["scheduled", "cancelled", "postponed"]);

function fromForm(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string" && !k.startsWith("$")) out[k] = v;
  out.categories = fd.getAll("categories").filter((v): v is string => typeof v === "string");
  return out;
}

function firstIssue(err: z.ZodError): string {
  const i = err.issues[0];
  return i ? `${i.path.join(".") || "form"}: ${i.message}` : "Ógild gögn.";
}

function message(err: unknown): string {
  if (err instanceof Error) {
    if (/unique/i.test(err.message)) return "Er þegar til (slug eða dagsetning rekst á).";
    return err.message;
  }
  return "Óþekkt villa.";
}

function withQuery(path: string, q: Record<string, string>) {
  return `${path}?${new URLSearchParams(q).toString()}`;
}

function done(path: string, ok = "Vistað.") {
  revalidatePath("/", "layout");
  redirect(withQuery(path, { ok }));
}

// ---------------------------------------------------------------------------
// Events

const eventSchema = z.object({
  id: uuidOpt,
  title: required(200),
  titleEn: text(200),
  description: text(5000),
  imageUrl: httpUrl,
  url: httpUrl,
  status,
  priceMin: intOpt,
  priceMax: intOpt,
  isFree: flag,
  popularity: z.preprocess(blank, z.coerce.number().int().min(0).default(0)),
  venueId: uuidOpt,
  organizerId: uuidOpt,
  categories: z.array(z.string().regex(/^[a-z0-9-]+$/)).default([]),
});

export async function saveEventAction(formData: FormData) {
  await requireAdmin();
  const parsed = eventSchema.safeParse(fromForm(formData));
  const back = parsed.success && parsed.data.id ? `/admin/vidburdir/${parsed.data.id}` : "/admin/vidburdir/nyr";
  if (!parsed.success) redirect(withQuery(back, { villa: firstIssue(parsed.error) }));
  const { categories, ...rest } = parsed.data;
  let id: string;
  try {
    id = await data.upsertEvent({ ...rest, categorySlugs: categories });
  } catch (err) {
    redirect(withQuery(back, { villa: message(err) }));
  }
  done(`/admin/vidburdir/${id}`);
}

export async function deleteEventAction(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) redirect(withQuery("/admin/vidburdir", { villa: "Ógilt auðkenni." }));
  await data.deleteEvent(id.data);
  done("/admin/vidburdir", "Viðburði eytt.");
}

// ---------------------------------------------------------------------------
// Occurrences

const occurrenceSchema = z
  .object({
    id: uuidOpt,
    eventId: z.uuid(),
    startsAt: localDateTime.refine((d) => d !== undefined, "Upphaf vantar."),
    endsAt: localDateTime,
    venueId: uuidOpt,
    status,
    priceMin: intOpt,
    priceMax: intOpt,
    ticketUrl: httpUrl,
    soldOut: flag,
    onSaleAt: localDateTime,
  })
  .transform((v) => ({ ...v, startsAt: v.startsAt! }));

export async function saveOccurrenceAction(formData: FormData) {
  await requireAdmin();
  const eventId = z.uuid().safeParse(formData.get("eventId"));
  if (!eventId.success) redirect(withQuery("/admin/vidburdir", { villa: "Ógilt auðkenni viðburðar." }));
  const back = `/admin/vidburdir/${eventId.data}`;
  const parsed = occurrenceSchema.safeParse(fromForm(formData));
  if (!parsed.success) redirect(withQuery(back, { villa: firstIssue(parsed.error) }));
  try {
    await data.upsertOccurrence(parsed.data);
  } catch (err) {
    redirect(withQuery(back, { villa: message(err) }));
  }
  done(back, "Dagsetning vistuð.");
}

export async function deleteOccurrenceAction(formData: FormData) {
  await requireAdmin();
  const ids = z.object({ id: z.uuid(), eventId: z.uuid() }).safeParse({ id: formData.get("id"), eventId: formData.get("eventId") });
  if (!ids.success) redirect(withQuery("/admin/vidburdir", { villa: "Ógilt auðkenni." }));
  await data.deleteOccurrence(ids.data.id, ids.data.eventId);
  done(`/admin/vidburdir/${ids.data.eventId}`, "Dagsetningu eytt.");
}

// ---------------------------------------------------------------------------
// Venues and organizers

const venueSchema = z.object({
  id: uuidOpt,
  name: required(200),
  address: text(200),
  postalCode: text(10),
  city: text(80),
  lat: floatOpt.pipe(z.number().min(-90).max(90).optional()),
  lng: floatOpt.pipe(z.number().min(-180).max(180).optional()),
  url: httpUrl,
  description: text(2000),
  descriptionEn: text(2000),
  descriptionDe: text(2000),
  descriptionFr: text(2000),
  descriptionEs: text(2000),
  descriptionIt: text(2000),
  descriptionPl: text(2000),
  descriptionZh: text(2000),
  descriptionJa: text(2000),
  imageUrl: httpUrl,
});

export async function saveVenueAction(formData: FormData) {
  await requireAdmin();
  const parsed = venueSchema.safeParse(fromForm(formData));
  const back = parsed.success && parsed.data.id ? `/admin/stadir/${parsed.data.id}` : "/admin/stadir/nyr";
  if (!parsed.success) redirect(withQuery(back, { villa: firstIssue(parsed.error) }));
  let id: string;
  try {
    id = await data.upsertVenue(parsed.data);
  } catch (err) {
    redirect(withQuery(back, { villa: message(err) }));
  }
  done(`/admin/stadir/${id}`);
}

const organizerSchema = z.object({
  id: uuidOpt,
  name: required(200),
  url: httpUrl,
  email: z.preprocess(blank, z.email().optional()),
});

export async function saveOrganizerAction(formData: FormData) {
  await requireAdmin();
  const parsed = organizerSchema.safeParse(fromForm(formData));
  const back = parsed.success && parsed.data.id ? `/admin/skipuleggjendur/${parsed.data.id}` : "/admin/skipuleggjendur";
  if (!parsed.success) redirect(withQuery(back, { villa: firstIssue(parsed.error) }));
  let id: string;
  try {
    id = await data.upsertOrganizer(parsed.data);
  } catch (err) {
    redirect(withQuery(back, { villa: message(err) }));
  }
  done(`/admin/skipuleggjendur/${id}`);
}
