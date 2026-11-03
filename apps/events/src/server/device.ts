import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { DEVICE_COOKIE } from "@/lib/site";

const deviceId = z.uuid();
const TWO_YEARS = 60 * 60 * 24 * 365 * 2;

/** The anonymous device id, or null when the visitor has never saved anything. */
export async function readDeviceId(): Promise<string | null> {
  const raw = (await cookies()).get(DEVICE_COOKIE)?.value;
  const r = deviceId.safeParse(raw);
  return r.success ? r.data : null;
}

/** Read the device id, creating the cookie if needed. Only callable from route handlers/actions. */
export async function ensureDeviceId(): Promise<string> {
  const existing = await readDeviceId();
  if (existing) return existing;
  const id = crypto.randomUUID();
  (await cookies()).set(DEVICE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TWO_YEARS,
  });
  return id;
}
