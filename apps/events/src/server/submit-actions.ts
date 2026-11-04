"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { toLang } from "@/lib/i18n";
import { parseDay } from "@/lib/time";
import { createSubmission, MAX_UPLOAD, rateLimited, sniffImage, storeUpload } from "./data/submissions";
import { readDeviceId } from "./device";
import { hmac } from "./secret";

export type SubmitState = { status: "idle" | "ok" | "error"; errors?: string[] };

const text = (max: number) => z.string().trim().max(max);
const optional = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), text(max).optional());
const kr = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : String(v).replace(/[.\s]/g, "")), z.coerce.number().int().min(0).max(1_000_000).optional());

const schema = z.object({
  title: text(160).min(3),
  description: optional(4000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(/^\d{2}:\d{2}$/).optional()),
  venueName: text(160).min(2),
  venueAddress: optional(200),
  city: optional(80),
  ticketUrl: z.preprocess((v) => (v === "" ? undefined : v), z.url({ protocol: /^https?$/ }).max(500).optional()),
  priceMin: kr,
  priceMax: kr,
  isFree: z.preprocess((v) => v === "1" || v === "on", z.boolean()),
  category: z.preprocess((v) => (v === "" ? undefined : v), z.string().regex(/^[a-z0-9-]{1,40}$/).optional()),
  organizerName: text(160).min(2),
  contactEmail: z.email().max(254),
});

/** Iceland is UTC all year, so a local date and time is a UTC instant. */
const instant = (date: string, time: string) => new Date(parseDay(date).getTime() + (Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))) * 60_000);

export async function submitEventAction(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  const en = toLang(form.get("lang")) === "en";
  if (String(form.get("website") ?? "").trim()) return { status: "ok" }; // honeypot
  const parsed = schema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) {
    return { status: "error", errors: parsed.error.issues.map((i) => String(i.path[0] ?? "")).filter((v, i, a) => a.indexOf(v) === i) };
  }
  const d = parsed.data;
  const startsAt = instant(d.date, d.time);
  if (startsAt.getTime() < Date.now() - 3_600_000 || startsAt.getTime() > Date.now() + 2 * 365 * 86_400_000) return { status: "error", errors: ["date"] };
  const endsAt = d.endTime ? instant(d.date, d.endTime) : undefined;

  const h = await headers();
  const day = new Date().toISOString().slice(0, 10);
  const who = (await readDeviceId()) ?? `${h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? ""}|${h.get("user-agent") ?? ""}`;
  const submitter = hmac(`submit|${day}|${who}`).slice(0, 22);
  if (await rateLimited(submitter)) return { status: "error", errors: [en ? "rate" : "rate"] };

  let uploadId: string | undefined;
  const file = form.get("image");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD) return { status: "error", errors: ["image"] };
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type) return { status: "error", errors: ["image"] };
    uploadId = await storeUpload(bytes, type);
  }

  await createSubmission({
    title: d.title,
    description: d.description ?? null,
    startsAt,
    endsAt: endsAt && endsAt > startsAt ? endsAt : null,
    venueName: d.venueName,
    venueAddress: d.venueAddress ?? null,
    city: d.city ?? null,
    ticketUrl: d.ticketUrl ?? null,
    priceMin: d.isFree ? 0 : (d.priceMin ?? null),
    priceMax: d.isFree ? 0 : (d.priceMax ?? d.priceMin ?? null),
    isFree: d.isFree,
    categorySlug: d.category ?? null,
    uploadId: uploadId ?? null,
    organizerName: d.organizerName,
    contactEmail: d.contactEmail.toLowerCase(),
    submitter,
  });
  return { status: "ok" };
}
