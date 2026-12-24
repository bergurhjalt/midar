import { AdminTitle, Table } from "@/components/admin/forms";
import { requireAdmin } from "@/server/admin/require";
import { usageTotals } from "@/server/usage";

export const metadata = { title: "Notkun" };

function n(rows: { kind: string; n: number }[], kind: string): number {
  return rows.find((row) => row.kind === kind)?.n ?? 0;
}

const KINDS = [
  ["plan_open", "Plan opnað"],
  ["plan_swap", "Skipt um stað"],
  ["plan_share", "Plani deilt"],
  ["plan_calendar", "Sett í dagatal"],
  ["aurora_banner_view", "Norðurljósaborði séður"],
  ["aurora_spot_click", "Smellt á dimman stað"],
  ["weather_line_view", "Veðurlína séð"],
  ["last_chance_view", "Síðasti séns séður"],
  ["last_chance_click", "Smellt á síðasta séns"],
] as const;

export default async function UsagePage() {
  await requireAdmin();
  const totals = await usageTotals();
  const empty = totals.today.length + totals.last7.length + totals.last30.length + totals.byDay.length === 0;
  return (
    <>
      <AdminTitle>Notkun</AdminTitle>
      <p className="mb-6 text-sm text-muted">Talning á Kvöldið þitt. Einn gestur á dag, engin vafarakaka, lykill dagsins. Færslum eldri en 400 daga er eytt.</p>
      {empty ? <p className="mb-4 text-sm text-muted">Engin talning enn, eða teljarataflan er ekki komin í gagnagrunninn.</p> : null}
      <Table>
        <thead>
          <tr>
            <th>Aðgerð</th>
            <th>Í dag</th>
            <th>Síðustu 7 dagar</th>
            <th>Síðustu 30 dagar</th>
          </tr>
        </thead>
        <tbody>
          {KINDS.map(([kind, label]) => (
            <tr key={kind}>
              <td className="font-medium">{label}</td>
              <td>{n(totals.today, kind)}</td>
              <td>{n(totals.last7, kind)}</td>
              <td>{n(totals.last30, kind)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <h2 className="mb-3 mt-10 font-display text-xl font-bold">Eftir degi</h2>
      <Table>
        <thead>
          <tr>
            <th>Dagur</th>
            <th>Aðgerð</th>
            <th>Fjöldi</th>
          </tr>
        </thead>
        <tbody>
          {totals.byDay.map((row) => (
            <tr key={`${row.day}-${row.kind}`}>
              <td>{row.day}</td>
              <td>{KINDS.find(([kind]) => kind === row.kind)?.[1] ?? row.kind}</td>
              <td>{row.n}</td>
            </tr>
          ))}
          {totals.byDay.length === 0 ? (
            <tr>
              <td colSpan={3} className="text-muted">
                Engin talning enn.
              </td>
            </tr>
          ) : null}
        </tbody>
      </Table>
    </>
  );
}
