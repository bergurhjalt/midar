"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { localize, toLang } from "@/lib/i18n";
import { verifyToken } from "./tokens";
import { confirmToken, requestDigest, requestFollow, setDigest, unfollow, unsubscribeAll } from "./subscriptions";

export type FormState = { status: "idle" | "ok" | "error"; error?: "email" | "rate" | "target" | "server" };

const email = z.email().max(254);
const region = z.enum(["hofudborgarsvaedid", "akureyri", "allt"]);
const kind = z.enum(["venue", "category", "organizer"]);

/** Bots fill every field; people never see this one. */
const isBot = (form: FormData) => Boolean(String(form.get("website") ?? "").trim());

export async function digestAction(_prev: FormState, form: FormData): Promise<FormState> {
  const lang = toLang(form.get("lang"));
  if (isBot(form)) return { status: "ok" };
  const e = email.safeParse(String(form.get("email") ?? "").trim());
  if (!e.success) return { status: "error", error: "email" };
  const r = region.safeParse(form.get("region"));
  try {
    const res = await requestDigest(e.data, r.success ? r.data : "hofudborgarsvaedid", lang);
    return res.ok ? { status: "ok" } : { status: "error", error: res.reason };
  } catch (err) {
    console.error("digest signup failed", err);
    return { status: "error", error: "server" };
  }
}

export async function followAction(_prev: FormState, form: FormData): Promise<FormState> {
  const lang = toLang(form.get("lang"));
  if (isBot(form)) return { status: "ok" };
  const e = email.safeParse(String(form.get("email") ?? "").trim());
  if (!e.success) return { status: "error", error: "email" };
  const k = kind.safeParse(form.get("kind"));
  const id = z.uuid().safeParse(form.get("targetId"));
  if (!k.success || !id.success) return { status: "error", error: "target" };
  try {
    const res = await requestFollow(e.data, k.data, id.data, lang);
    return res.ok ? { status: "ok" } : { status: "error", error: res.reason };
  } catch (err) {
    console.error("follow failed", err);
    return { status: "error", error: "server" };
  }
}

/** The confirm page posts here; a GET never confirms (mail scanners open links). */
export async function confirmAction(form: FormData) {
  const lang = toLang(form.get("lang"));
  const manage = await confirmToken(String(form.get("t") ?? ""));
  redirect(manage ? `${localize("/askrift", lang)}?t=${manage}&stadfest=1` : `${localize("/askrift/stadfesta", lang)}?villa=1`);
}

function manageContact(form: FormData): string {
  const p = verifyToken(String(form.get("t") ?? ""));
  if (!p || p.a !== "manage") throw new Error("Ógildur hlekkur.");
  return p.c;
}

function back(form: FormData, extra = "") {
  const lang = toLang(form.get("lang"));
  redirect(`${localize("/askrift", lang)}?t=${encodeURIComponent(String(form.get("t")))}${extra}`);
}

export async function unfollowAction(form: FormData) {
  await unfollow(manageContact(form), String(form.get("followId") ?? ""));
  back(form);
}

export async function digestSettingsAction(form: FormData) {
  const contactId = manageContact(form);
  const r = region.safeParse(form.get("region"));
  await setDigest(contactId, form.get("active") === "1", r.success ? r.data : undefined);
  back(form, "&vistad=1");
}

export async function unsubscribeAllAction(form: FormData) {
  await unsubscribeAll(manageContact(form));
  back(form, "&afskrad=1");
}
