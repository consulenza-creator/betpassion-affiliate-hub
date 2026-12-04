import { useEffect, useMemo, useState } from "react";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { fetchMyCommissions } from "../lib/deals";
import type { MyCommissions, MyStatementRow } from "../types";

const eur = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR" });
const dmy = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("it-IT", { month: "long", year: "numeric", timeZone: "UTC" });
}

function dealText(r: MyStatementRow): string {
  const parts: string[] = [];
  if (r.type !== "revshare" && r.cpaAmount !== null) parts.push(`${eur(r.cpaAmount)} per primo deposito`);
  if (r.type !== "cpa" && r.revSharePct !== null) parts.push(`${r.revSharePct.toLocaleString("it-IT")}% revenue share`);
  return parts.join(" + ") || "—";
}

// Compensi dell'affiliato: stima mensile calcolata sugli accordi del suo codice, con tutto lo storico.
export function MyEarnings() {
  const [data, setData] = useState<MyCommissions | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMyCommissions()
      .then(setData)
      .catch(() => setError("Impossibile caricare i compensi."));
  }, []);

  const totals = useMemo(() => {
    if (!data) return null;
    const sum = (rows: MyStatementRow[]) => rows.reduce((n, r) => n + r.total, 0);
    const complete = data.months.find((m) => !m.partial);
    const partial = data.months.find((m) => m.partial);
    return {
      lastComplete: complete ? { month: complete.month, total: sum(complete.rows) } : null,
      running: partial ? { month: partial.month, total: sum(partial.rows) } : null,
      all: data.months.reduce((n, m) => n + sum(m.rows), 0),
      toPay: data.months.reduce((n, m) => n + m.rows.filter((r) => r.paymentStatus !== "pagato").reduce((s, r) => s + r.total, 0), 0),
    };
  }, [data]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Commissioni</h1>
        <p className="text-sm text-text-muted mt-1">
          Quanto stai generando: compensi del mese e storico, calcolati sull'accordo del tuo partner. Sono una stima: fanno fede gli importi confermati nel pagamento.
        </p>
        {data?.dataUpTo && <p className="text-xs text-text-muted mt-1">Dati aggiornati al {dmy(data.dataUpTo)}</p>}
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {!data && !error && <p className="text-sm text-text-muted">Caricamento...</p>}

      {data && totals && (
        <>
          {data.months.length === 0 ? (
            <Card>
              <p className="text-sm text-text-muted">
                Per ora non c'è nessun accordo registrato per il tuo account: i compensi compariranno qui quando l'accordo sarà inserito.
              </p>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-4 gap-4">
                <Card>
                  <div className="text-xs text-text-muted">{totals.running ? `${monthLabel(totals.running.month)} (in corso)` : "Mese in corso"}</div>
                  <div className="text-xl font-semibold mt-1">{totals.running ? eur(totals.running.total) : "—"}</div>
                </Card>
                <Card>
                  <div className="text-xs text-text-muted">{totals.lastComplete ? `Ultimo mese: ${monthLabel(totals.lastComplete.month)}` : "Ultimo mese"}</div>
                  <div className="text-xl font-semibold mt-1">{totals.lastComplete ? eur(totals.lastComplete.total) : "—"}</div>
                </Card>
                <Card>
                  <div className="text-xs text-text-muted">Totale storico</div>
                  <div className="text-xl font-semibold mt-1">{eur(totals.all)}</div>
                </Card>
                <Card>
                  <div className="text-xs text-text-muted">Ancora da pagare</div>
                  <div className="text-xl font-semibold mt-1">{eur(totals.toPay)}</div>
                </Card>
              </div>

              <Card>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-text-muted border-b border-surface-border">
                        <th className="pb-2 pr-4 font-medium">Mese</th>
                        <th className="pb-2 pr-4 font-medium">Partner</th>
                        <th className="pb-2 pr-4 font-medium">Accordo</th>
                        <th className="pb-2 pr-4 font-medium text-right">Primi depositi</th>
                        <th className="pb-2 pr-4 font-medium text-right">Depositi</th>
                        <th className="pb-2 pr-4 font-medium text-right">GGR</th>
                        <th className="pb-2 pr-4 font-medium text-right">Bonus</th>
                        <th className="pb-2 pr-4 font-medium text-right">Compenso</th>
                        <th className="pb-2 font-medium">Stato</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.months.flatMap((m) =>
                        m.rows.map((r) => (
                          <tr key={`${m.month}-${r.code}`} className="border-b border-surface-border last:border-0">
                            <td className="py-3 pr-4 whitespace-nowrap">
                              <span className="capitalize">{monthLabel(m.month)}</span>
                              {m.partial && <span className="ml-2 text-xs text-amber-400">in corso</span>}
                            </td>
                            <td className="py-3 pr-4 text-xs font-medium">{r.code}</td>
                            <td className="py-3 pr-4 text-xs text-text-muted">{dealText(r)}</td>
                            <td className="py-3 pr-4 text-right">{r.ftd.toLocaleString("it-IT")}</td>
                            <td className="py-3 pr-4 text-right">{eur(r.deposits)}</td>
                            <td className="py-3 pr-4 text-right">{eur(r.ggr)}</td>
                            <td className="py-3 pr-4 text-right text-text-muted">{eur(r.bonus)}</td>
                            <td className="py-3 pr-4 text-right font-medium">
                              {eur(r.total)}
                              {r.negativeBase && <div className="text-xs text-amber-400 font-normal">base negativa: revenue share a zero</div>}
                            </td>
                            <td className="py-3">
                              <Badge tone={r.paymentStatus === "pagato" ? "green" : "neutral"}>{r.paymentStatus === "pagato" ? "pagato" : "da pagare"}</Badge>
                            </td>
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
