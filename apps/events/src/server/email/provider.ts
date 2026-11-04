import "server-only";
import { emailLog, getDb } from "@midar/db";

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** "confirm-digest", "confirm-follow", "digest", "alert". */
  kind: string;
  /** Same key twice is sent once (cron reruns). */
  dedupeKey?: string;
  /** One-click unsubscribe (RFC 8058) for providers that support headers. */
  unsubscribeUrl?: string;
};

export type SendResult = { id: string | null; status: "logged" | "sent" | "duplicate" };

/**
 * Where email goes. Only the log provider exists: every message is rendered in full and written
 * to `email_log` (viewable at /admin/postur) and the server log, and nothing leaves the server.
 * A real provider (Resend, Postmark, SES...) implements this same interface; see DECISIONS.md.
 */
export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<SendResult>;
}

class LogEmailProvider implements EmailProvider {
  readonly name = "log";

  async send(m: EmailMessage): Promise<SendResult> {
    const [row] = await getDb()
      .insert(emailLog)
      .values({ to: m.to, subject: m.subject, kind: m.kind, html: m.html, text: m.text, provider: this.name, status: "logged", dedupeKey: m.dedupeKey ?? null })
      .onConflictDoNothing()
      .returning({ id: emailLog.id });
    if (!row) return { id: null, status: "duplicate" };
    console.info(`[email:log] ${m.kind} to=${m.to} subject="${m.subject}" id=${row.id}`);
    return { id: row.id, status: "logged" };
  }
}

/**
 * EMAIL_PROVIDER selects the provider; unset or "log" is the log provider. Any other value fails
 * loudly instead of silently dropping mail, because no real provider is connected yet.
 */
export function getEmailProvider(): EmailProvider {
  const name = (process.env.EMAIL_PROVIDER ?? "log").trim().toLowerCase();
  if (name === "log" || name === "") return new LogEmailProvider();
  throw new Error(`EMAIL_PROVIDER=${name} is not connected. Only "log" is implemented; see DECISIONS.md "Email: log provider only".`);
}

export const EMAIL_FROM = process.env.EMAIL_FROM ?? "miðar <helgin@midar.is>";
