import "server-only";
import { headers } from "next/headers";
import { checkBasicAuth } from "./auth";

/**
 * Every server action and admin page calls this. The proxy already gates /admin,
 * but actions are POSTs that could be aimed at any route, so they verify again.
 */
export async function requireAdmin(): Promise<void> {
  const h = await headers();
  if (!checkBasicAuth(h.get("authorization"))) throw new Error("Óheimilt.");
}
