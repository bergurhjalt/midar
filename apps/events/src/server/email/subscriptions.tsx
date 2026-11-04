import "server-only";
import { categories, digestSubscriptions, emailContacts, emailLog, follows, getDb, organizers, venues, type DigestRegion, type FollowKind } from "@midar/db";
import { render } from "@react-email/render";
import { and, eq, gt, sql } from "drizzle-orm";
import type { ReactElement } from "react";
import { ConfirmEmail, emailCopy } from "@/emails/templates";
import { localize, type Lang } from "@/lib/i18n";
import { absoluteUrl } from "@/lib/site";
import { getEmailProvider, type EmailMessage } from "./provider";
import { signToken, verifyToken } from "./tokens";

/** At most this many emails to one address per hour, so the forms cannot be used to flood someone. */
const HOURLY_LIMIT = 4;

export const normalizeEmail = (s: string) => s.trim().toLowerCase();

export function manageUrl(contactId: string, lang: Lang): string {
  return absoluteUrl(`${localize("/askrift", lang)}?t=${signToken({ c: contactId, a: "manage" })}`);
}

export async function renderEmail(el: ReactElement): Promise<{ html: string; text: string }> {
  return { html: await render(el), text: await render(el, { plainText: true }) };
}

export async function sendEmail(m: EmailMessage) {
  return getEmailProvider().send(m);
}

async function upsertContact(email: string, lang: Lang) {
  const db = getDb();
  const [row] = await db
    .insert(emailContacts)
    .values({ email, locale: lang })
    .onConflictDoUpdate({ target: emailContacts.email, set: { locale: lang } })
    .returning();
  return row!;
}

async function overLimit(email: string): Promise<boolean> {
  const [r] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(emailLog)
    .where(and(eq(emailLog.to, email), gt(emailLog.createdAt, sql`now() - interval '1 hour'`)));
  return (r?.n ?? 0) >= HOURLY_LIMIT;
}

export type RequestResult = { ok: true } | { ok: false; reason: "rate" | "target" };

/**
 * Double opt-in: stores a pending subscription and emails a confirmation link. The same answer is
 * given whether or not the address is already subscribed, so the form reveals nothing.
 */
export async function requestDigest(rawEmail: string, region: DigestRegion, lang: Lang): Promise<RequestResult> {
  const email = normalizeEmail(rawEmail);
  if (await overLimit(email)) return { ok: false, reason: "rate" };
  const contact = await upsertContact(email, lang);
  const db = getDb();
  const [existing] = await db.select().from(digestSubscriptions).where(eq(digestSubscriptions.contactId, contact.id)).limit(1);
  if (existing?.confirmedAt && existing.active && !contact.unsubscribedAt) return { ok: true };
  // Region is only applied on confirmation, so someone else cannot change a subscriber's region.
  await db.insert(digestSubscriptions).values({ contactId: contact.id, region, active: false }).onConflictDoNothing();
  const confirmUrl = absoluteUrl(`${localize("/askrift/stadfesta", lang)}?t=${signToken({ c: contact.id, a: "confirm-digest", x: region })}`);
  const manage = manageUrl(contact.id, lang);
  const { html, text } = await renderEmail(<ConfirmEmail lang={lang} kind="digest" confirmUrl={confirmUrl} manageUrl={manage} />);
  await sendEmail({ to: email, subject: emailCopy(lang).confirmDigestSubject, html, text, kind: "confirm-digest", unsubscribeUrl: manage });
  return { ok: true };
}

export async function followTargetName(kind: FollowKind, id: string): Promise<string | null> {
  const db = getDb();
  const table = kind === "venue" ? venues : kind === "category" ? categories : organizers;
  const [row] = await db.select({ name: table.name }).from(table).where(eq(table.id, id)).limit(1);
  return row?.name ?? null;
}

export async function requestFollow(rawEmail: string, kind: FollowKind, targetId: string, lang: Lang): Promise<RequestResult> {
  const email = normalizeEmail(rawEmail);
  const name = await followTargetName(kind, targetId);
  if (!name) return { ok: false, reason: "target" };
  if (await overLimit(email)) return { ok: false, reason: "rate" };
  const contact = await upsertContact(email, lang);
  const db = getDb();
  await db.insert(follows).values({ contactId: contact.id, kind, targetId }).onConflictDoNothing();
  const [f] = await db
    .select()
    .from(follows)
    .where(and(eq(follows.contactId, contact.id), eq(follows.kind, kind), eq(follows.targetId, targetId)))
    .limit(1);
  if (!f || (f.confirmedAt && !contact.unsubscribedAt)) return { ok: true };
  const confirmUrl = absoluteUrl(`${localize("/askrift/stadfesta", lang)}?t=${signToken({ c: contact.id, a: "confirm-follow", x: f.id })}`);
  const manage = manageUrl(contact.id, lang);
  const { html, text } = await renderEmail(<ConfirmEmail lang={lang} kind="follow" name={name} confirmUrl={confirmUrl} manageUrl={manage} />);
  await sendEmail({ to: email, subject: emailCopy(lang).confirmFollowSubject(name), html, text, kind: "confirm-follow", unsubscribeUrl: manage });
  return { ok: true };
}

/** What a confirmation link would do, shown on the page before the visitor presses the button. */
export async function describeToken(token: string) {
  const p = verifyToken(token);
  if (!p || (p.a !== "confirm-digest" && p.a !== "confirm-follow")) return null;
  if (p.a === "confirm-digest") return { kind: "digest" as const, payload: p, name: null };
  const [f] = await getDb().select().from(follows).where(and(eq(follows.id, p.x ?? ""), eq(follows.contactId, p.c))).limit(1);
  if (!f) return null;
  return { kind: "follow" as const, payload: p, name: await followTargetName(f.kind, f.targetId) };
}

/** Applies a confirmation token. Idempotent. Returns the manage token for the success page. */
export async function confirmToken(token: string): Promise<string | null> {
  const p = verifyToken(token);
  if (!p) return null;
  const db = getDb();
  const [contact] = await db.select().from(emailContacts).where(eq(emailContacts.id, p.c)).limit(1);
  if (!contact) return null;
  if (p.a === "confirm-digest") {
    const region = (["hofudborgarsvaedid", "akureyri", "allt"] as const).find((r) => r === p.x) ?? "hofudborgarsvaedid";
    await db
      .insert(digestSubscriptions)
      .values({ contactId: contact.id, region, active: true, confirmedAt: new Date() })
      .onConflictDoUpdate({ target: digestSubscriptions.contactId, set: { region, active: true, confirmedAt: sql`coalesce(${digestSubscriptions.confirmedAt}, now())` } });
  } else if (p.a === "confirm-follow") {
    const r = await db
      .update(follows)
      .set({ confirmedAt: sql`coalesce(${follows.confirmedAt}, now())`, notifiedUntil: sql`case when ${follows.confirmedAt} is null then now() else ${follows.notifiedUntil} end` })
      .where(and(eq(follows.id, p.x ?? ""), eq(follows.contactId, contact.id)))
      .returning({ id: follows.id });
    if (r.length === 0) return null;
  } else {
    return null;
  }
  await db.update(emailContacts).set({ confirmedAt: sql`coalesce(${emailContacts.confirmedAt}, now())`, unsubscribedAt: null }).where(eq(emailContacts.id, contact.id));
  return signToken({ c: contact.id, a: "manage" });
}

export async function getSubscriptions(contactId: string) {
  const db = getDb();
  const [contact] = await db.select().from(emailContacts).where(eq(emailContacts.id, contactId)).limit(1);
  if (!contact) return null;
  const [digest] = await db.select().from(digestSubscriptions).where(eq(digestSubscriptions.contactId, contactId)).limit(1);
  const rows = await db.execute<{ id: string; kind: FollowKind; name: string | null; slug: string | null; confirmed: boolean }>(sql`
    select f.id, f.kind, coalesce(v.name, c.name, o.name) as name, coalesce(v.slug, c.slug) as slug, f.confirmed_at is not null as confirmed
    from follows f
    left join venues v on f.kind = 'venue' and v.id = f.target_id
    left join categories c on f.kind = 'category' and c.id = f.target_id
    left join organizers o on f.kind = 'organizer' and o.id = f.target_id
    where f.contact_id = ${contactId} order by f.created_at`);
  return { contact, digest: digest ?? null, follows: rows.rows };
}

export async function unfollow(contactId: string, followId: string) {
  await getDb().delete(follows).where(and(eq(follows.id, followId), eq(follows.contactId, contactId)));
}

export async function setDigest(contactId: string, active: boolean, region?: DigestRegion) {
  const db = getDb();
  await db
    .update(digestSubscriptions)
    .set(region ? { active, region } : { active })
    .where(and(eq(digestSubscriptions.contactId, contactId), sql`${digestSubscriptions.confirmedAt} is not null`));
}

/** One-click unsubscribe from everything: the digest stops and every follow is removed. */
export async function unsubscribeAll(contactId: string) {
  const db = getDb();
  await db.update(digestSubscriptions).set({ active: false }).where(eq(digestSubscriptions.contactId, contactId));
  await db.delete(follows).where(eq(follows.contactId, contactId));
  await db.update(emailContacts).set({ unsubscribedAt: new Date() }).where(eq(emailContacts.id, contactId));
}
