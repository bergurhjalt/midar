"use server";

import { categories, eventCategories, events, getDb } from "@midar/db";
import { resolveDuplicate, runSource } from "@midar/ingest";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { approveVenue, mergeVenueInto } from "./ingest-data";
import { requireAdmin } from "./require";

function back(path: string, q: Record<string, string>): never {
  revalidatePath("/", "layout");
  redirect(`${path}?${new URLSearchParams(q).toString()}`);
}

const msg = (err: unknown) => (err instanceof Error ? err.message : "Óþekkt villa.");

/** "Keyra núna": runs one adapter inline. The page's maxDuration covers the time budget. */
export async function runSourceAction(formData: FormData) {
  await requireAdmin();
  const name = z.string().min(1).max(80).safeParse(formData.get("source"));
  if (!name.success) back("/admin/innlestur", { villa: "Ógildur uppruni." });
  const report = await runSource(name.data, { trigger: "manual", deadlineMs: 230_000 });
  if (report.status === "failed") back("/admin/innlestur", { villa: `${name.data}: ${report.error ?? "keyrsla mistókst"}` });
  back("/admin/innlestur", {
    ok: `${name.data}: ${report.fetched} sótt, ${report.created} ný, ${report.updated} uppfærð, ${report.skipped} óbreytt, ${report.failed} mistókust, ${report.cancelled} afboðaðar dagsetningar, ${report.merged} sameinað${report.partial ? ` (hluti: ${report.partial})` : ""}`,
  });
}

export async function approveVenueAction(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) back("/admin/yfirferd", { villa: "Ógilt auðkenni." });
  await approveVenue(id.data);
  back("/admin/yfirferd", { ok: "Staður samþykktur." });
}

export async function mergeVenueAction(formData: FormData) {
  await requireAdmin();
  const parsed = z.object({ id: z.uuid(), targetId: z.uuid() }).safeParse({ id: formData.get("id"), targetId: formData.get("targetId") });
  if (!parsed.success) back("/admin/yfirferd", { villa: "Veldu stað til að sameina við." });
  try {
    await mergeVenueInto(parsed.data.id, parsed.data.targetId);
  } catch (err) {
    back("/admin/yfirferd", { villa: msg(err) });
  }
  back("/admin/yfirferd", { ok: "Staðir sameinaðir." });
}

export async function resolveDuplicateAction(formData: FormData) {
  await requireAdmin();
  const parsed = z.object({ id: z.uuid(), action: z.enum(["merge", "dismiss"]) }).safeParse({ id: formData.get("id"), action: formData.get("action") });
  if (!parsed.success) back("/admin/yfirferd", { villa: "Ógild beiðni." });
  try {
    await resolveDuplicate(parsed.data.id, parsed.data.action);
  } catch (err) {
    back("/admin/yfirferd", { villa: msg(err) });
  }
  back("/admin/yfirferd", { ok: parsed.data.action === "merge" ? "Viðburðir sameinaðir." : "Merkt sem ólíkir viðburðir." });
}

/** Review list: set one category on an event and lock its categories against ingest. */
export async function setCategoryAction(formData: FormData) {
  await requireAdmin();
  const parsed = z.object({ id: z.uuid(), category: z.string().regex(/^[a-z0-9-]+$/) }).safeParse({ id: formData.get("id"), category: formData.get("category") });
  if (!parsed.success) back("/admin/flokkun", { villa: "Veldu flokk." });
  const db = getDb();
  const [cat] = await db.select({ id: categories.id, name: categories.name }).from(categories).where(eq(categories.slug, parsed.data.category)).limit(1);
  if (!cat) back("/admin/flokkun", { villa: "Flokkur fannst ekki." });
  await db.insert(eventCategories).values({ eventId: parsed.data.id, categoryId: cat.id }).onConflictDoNothing();
  await db
    .update(events)
    .set({ lockedFields: sql`(select coalesce(array_agg(distinct f), '{}') from unnest(${events.lockedFields} || array['categories']) f)` })
    .where(eq(events.id, parsed.data.id));
  back("/admin/flokkun", { ok: `Sett í flokkinn ${cat.name}.` });
}

/** Clears the admin locks so the next ingest run may overwrite every field again. */
export async function unlockEventAction(formData: FormData) {
  await requireAdmin();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) back("/admin/vidburdir", { villa: "Ógilt auðkenni." });
  await getDb()
    .update(events)
    .set({ lockedFields: sql`'{}'::text[]` })
    .where(eq(events.id, id.data));
  back(`/admin/vidburdir/${id.data}`, { ok: "Læsingum aflétt. Næsti innlestur má skrifa yfir alla reiti." });
}
