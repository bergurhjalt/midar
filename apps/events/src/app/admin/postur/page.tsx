import { emailLog, getDb } from "@midar/db";
import { desc, eq, sql } from "drizzle-orm";
import { AdminTitle, Notice, Table } from "@/components/admin/forms";
import { Button } from "@/components/ui";
import { runEmailJobAction } from "@/server/admin/retention-actions";
import { requireAdmin } from "@/server/admin/require";

export const metadata = { title: "Póstur" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * The outbox. Until a real EmailProvider is connected every email is written here and nowhere
 * else, so this is where to check what subscribers would receive.
 */
export default async function OutboxPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const show = typeof sp.id === "string" && /^[0-9a-f-]{36}$/.test(sp.id) ? sp.id : null;
  const [rows, counts, open] = await Promise.all([
    db.select({ id: emailLog.id, to: emailLog.to, subject: emailLog.subject, kind: emailLog.kind, status: emailLog.status, createdAt: emailLog.createdAt }).from(emailLog).orderBy(desc(emailLog.createdAt)).limit(100),
    db.execute<{ contacts: number; digest: number; follows: number }>(sql`
      select (select count(*)::int from email_contacts where confirmed_at is not null and unsubscribed_at is null) as contacts,
        (select count(*)::int from digest_subscriptions where active and confirmed_at is not null) as digest,
        (select count(*)::int from follows where confirmed_at is not null) as follows`),
    show ? db.select().from(emailLog).where(eq(emailLog.id, show)).limit(1) : Promise.resolve([]),
  ]);
  const c = counts.rows[0];
  const provider = process.env.EMAIL_PROVIDER ?? "log";
  return (
    <>
      <AdminTitle>Póstur</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <p className="mb-4 text-sm">
        Póstveita: <strong>{provider}</strong>
        {provider === "log" ? " (ekkert er sent; allt er skráð hér)" : ""}. Staðfest netföng: {c?.contacts ?? 0} · Helgin: {c?.digest ?? 0} · fylgjendur: {c?.follows ?? 0}
      </p>
      <div className="mb-8 flex gap-3">
        <form action={runEmailJobAction}>
          <input type="hidden" name="job" value="digest" />
          <Button variant="secondary" size="sm">
            Keyra Helgina núna
          </Button>
        </form>
        <form action={runEmailJobAction}>
          <input type="hidden" name="job" value="alerts" />
          <Button variant="secondary" size="sm">
            Keyra vaktir núna
          </Button>
        </form>
      </div>
      {open[0] ? (
        <section className="mb-10">
          <h2 className="mb-2 font-display text-lg font-bold">
            {open[0].subject} <span className="text-sm font-normal text-muted">→ {open[0].to}</span>
          </h2>
          {/* The email exactly as rendered; sandboxed, no scripts. */}
          <iframe title={open[0].subject} srcDoc={open[0].html} sandbox="" className="h-[640px] w-full max-w-2xl rounded-xl border border-border bg-white" />
        </section>
      ) : null}
      <Table>
        <thead>
          <tr>
            <th>Hvenær</th>
            <th>Tegund</th>
            <th>Til</th>
            <th>Efni</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap text-sm">{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
              <td className="text-sm">{r.kind}</td>
              <td className="text-sm">{r.to}</td>
              <td>
                <a href={`/admin/postur?id=${r.id}`} className="font-semibold hover:underline">
                  {r.subject}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
