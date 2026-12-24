import { z } from "zod";
import { noContent, parseBody } from "@/server/api";
import { readDeviceId } from "@/server/device";
import { isBot, visitorKey } from "@/server/signals";
import { recordUsage, USAGE_KINDS } from "@/server/usage";

/**
 * POST { kind, subject? } from Kvöldið þitt. Same bot and prefetch checks as /api/v1/signals.
 * Never logs IP, user agent or the body.
 */
const body = z
  .object({
    kind: z.enum(USAGE_KINDS),
    subject: z.string().trim().max(180).optional(),
  })
  .strict();

export async function POST(request: Request) {
  const ua = request.headers.get("user-agent");
  if (isBot(ua) || request.headers.get("sec-purpose")?.includes("prefetch")) return noContent();
  const parsed = await parseBody(body, request);
  if (!parsed.ok) return parsed.response;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip");
  const day = new Date().toISOString().slice(0, 10);
  try {
    const visitor = visitorKey({ deviceId: await readDeviceId(), ip, ua }, day);
    await recordUsage(parsed.value.kind, parsed.value.subject ?? "", visitor, day);
    return noContent();
  } catch {
    // Missing table or a bad write must not 500 the plan page.
    console.error("usage: count skipped");
    return noContent();
  }
}
