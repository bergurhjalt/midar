import { AdminTitle, Notice, Table } from "@/components/admin/forms";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Button, buttonClass } from "@/components/ui";
import { formatPrice } from "@/lib/format";
import { formatDay, formatTime } from "@/lib/time";
import { approveSubmissionAction, rejectSubmissionAction } from "@/server/admin/retention-actions";
import { requireAdmin } from "@/server/admin/require";
import { listSubmissions } from "@/server/data/submissions";

export const metadata = { title: "Innsent" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Organizer submissions from /senda-inn. Approve publishes with source "submitted"; reject keeps the row for the record. */
export default async function SubmissionsPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const pending = await listSubmissions("pending");
  return (
    <>
      <AdminTitle>Innsent ({pending.length})</AdminTitle>
      <Notice ok={typeof sp.ok === "string" ? sp.ok : undefined} villa={typeof sp.villa === "string" ? sp.villa : undefined} />
      <p className="mb-4 text-sm text-muted">
        Viðburðir sem skipuleggjendur sendu inn á <code>/senda-inn</code>. Samþykkt innsending verður venjulegur viðburður með uppruna <strong>submitted</strong>; óþekktur staður fer í yfirferð eins og frá innlestri.
      </p>
      {pending.length === 0 ? (
        <p className="text-muted">Ekkert bíður.</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <th>Viðburður</th>
              <th>Hvenær</th>
              <th>Staður</th>
              <th>Frá</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pending.map((s) => (
              <tr key={s.id} className="align-top">
                <td className="max-w-md">
                  <p className="font-semibold">{s.title}</p>
                  {s.description ? <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-muted">{s.description}</p> : null}
                  <p className="mt-1 text-sm">
                    {[s.categorySlug, formatPrice(s.priceMin, s.priceMax, s.isFree)].filter(Boolean).join(" · ")}
                    {s.ticketUrl ? (
                      <>
                        {" · "}
                        <a href={s.ticketUrl} target="_blank" rel="noreferrer" className="underline">
                          miðasala
                        </a>
                      </>
                    ) : null}
                    {s.uploadId ? (
                      <>
                        {" · "}
                        <a href={`/api/v1/uploads/${s.uploadId}`} target="_blank" rel="noreferrer" className="underline">
                          mynd
                        </a>
                      </>
                    ) : null}
                  </p>
                </td>
                <td className="whitespace-nowrap text-sm">
                  {formatDay(s.startsAt)} {formatTime(s.startsAt)}
                </td>
                <td className="text-sm">{[s.venueName, s.venueAddress, s.city].filter(Boolean).join(", ")}</td>
                <td className="text-sm">
                  {s.organizerName}
                  <br />
                  <a href={`mailto:${s.contactEmail}`} className="text-muted underline">
                    {s.contactEmail}
                  </a>
                </td>
                <td>
                  <div className="flex flex-col gap-2">
                    <form action={approveSubmissionAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <Button size="sm">Samþykkja</Button>
                    </form>
                    <form action={rejectSubmissionAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <ConfirmSubmit confirm={`Hafna „${s.title}“?`} className={buttonClass("secondary", "sm")}>
                        Hafna
                      </ConfirmSubmit>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
