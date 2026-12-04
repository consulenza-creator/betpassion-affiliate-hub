import { useEffect, useMemo, useState } from "react";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { useAuth } from "../context/AuthContext";
import { fetchDataUpTo, fetchNetworkOverview, fetchPartnerPlayers } from "../lib/network";
import type { AffiliateNetworkSummary, PlayerLifecycleState, ReferredPlayerItem } from "../types";

const STATE_LABELS: Record<PlayerLifecycleState, string> = {
  appena_registrato: "Appena registrato",
  non_convertito: "Non convertito",
  solo_primo_deposito: "Solo primo deposito",
  nuovo: "Nuovo",
  non_attivato: "Non attivato",
  in_consolidamento: "In consolidamento",
  attivo: "Attivo",
  in_flessione: "In flessione",
  rischio_churn: "Rischio churn",
  dormiente: "Dormiente",
  perso: "Perso",
  riattivato: "Riattivato",
  non_classificabile: "Non classificabile",
};

const STATE_TONE: Record<PlayerLifecycleState, "green" | "neutral" | "warning"> = {
  appena_registrato: "neutral",
  non_convertito: "neutral",
  solo_primo_deposito: "neutral",
  nuovo: "neutral",
  non_attivato: "neutral",
  in_consolidamento: "green",
  attivo: "green",
  riattivato: "green",
  in_flessione: "warning",
  rischio_churn: "warning",
  dormiente: "warning",
  perso: "warning",
  non_classificabile: "neutral",
};

function formatEur(n: number): string {
  return `€ ${n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const dmy = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const dayOf = (v: string | null) => (v ? v.slice(0, 10) : "");

const PAGE_SIZE = 50;

type SortKey = "username" | "nickname" | "state" | "deposits" | "ngr" | "registered" | "lastActivity";
type DateField = "lastActivityAt" | "registeredAt";

const inputClass =
  "bg-surface-base border border-surface-border rounded-md px-3 py-2 text-sm outline-none focus:border-bp-green-light";

function sortValue(p: ReferredPlayerItem, key: SortKey): string | number | null {
  switch (key) {
    case "username": return (p.username ?? "").toLowerCase() || null;
    case "nickname": return (p.nickname ?? "").toLowerCase() || null;
    case "state": return STATE_LABELS[p.lifecycleState];
    case "deposits": return Number(p.totalDeposits);
    case "ngr": return Number(p.totalNgr);
    case "registered": return dayOf(p.registeredAt) || null;
    case "lastActivity": return dayOf(p.lastActivityAt) || null;
  }
}

// Elenco giocatori con ricerca, filtro per stato, intervallo di date e colonne ordinabili.
// Lo stato puo' essere pilotato dall'esterno (le etichette di riepilogo applicano il filtro).
function PlayersTable({
  players,
  stateFilter,
  onStateFilter,
}: {
  players: ReferredPlayerItem[];
  stateFilter?: PlayerLifecycleState | "all";
  onStateFilter?: (s: PlayerLifecycleState | "all") => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [innerState, setInnerState] = useState<PlayerLifecycleState | "all">("all");
  const state = stateFilter ?? innerState;
  const setState = (s: PlayerLifecycleState | "all") => {
    (onStateFilter ?? setInnerState)(s);
    setPage(0);
  };
  const [dateField, setDateField] = useState<DateField>("lastActivityAt");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("registered");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const presentStates = useMemo(
    () => [...new Set(players.map((p) => p.lifecycleState))].sort((a, b) => STATE_LABELS[a].localeCompare(STATE_LABELS[b])),
    [players],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = players.filter((p) => {
      if (q && !((p.username ?? "").toLowerCase().includes(q) || (p.nickname ?? "").toLowerCase().includes(q))) return false;
      if (state !== "all" && p.lifecycleState !== state) return false;
      if (from || to) {
        const d = dayOf(p[dateField]);
        if (!d) return false;
        if (from && d < from) return false;
        if (to && d > to) return false;
      }
      return true;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = sortValue(a, sortKey);
      const y = sortValue(b, sortKey);
      if (x === null && y === null) return 0;
      if (x === null) return 1; // i valori mancanti restano sempre in fondo
      if (y === null) return -1;
      if (typeof x === "number" && typeof y === "number") return (x - y) * dir;
      return String(x).localeCompare(String(y), "it") * dir;
    });
  }, [players, query, state, from, to, dateField, sortKey, sortDir]);

  if (players.length === 0) {
    return <p className="text-sm text-text-muted">Nessun giocatore trovato.</p>;
  }
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const filtersOn = !!(query || state !== "all" || from || to);

  function sortBy(key: SortKey) {
    if (key === sortKey) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else {
      setSortKey(key);
      setSortDir(key === "username" || key === "nickname" || key === "state" ? "asc" : "desc");
    }
    setPage(0);
  }

  function Th({ k, label }: { k: SortKey; label: string }) {
    const active = sortKey === k;
    return (
      <th className="pb-2 pr-4 font-medium" aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
        <button onClick={() => sortBy(k)} className={`inline-flex items-center gap-1 hover:text-text-primary ${active ? "text-text-primary" : ""}`}>
          {label}
          <span className="text-[10px]">{active ? (sortDir === "asc" ? "▲" : "▼") : "↕"}</span>
        </button>
      </th>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          placeholder="Cerca username o nickname..."
          className={`w-64 ${inputClass}`}
        />
        <div>
          <label className="block text-xs text-text-muted mb-1">Stato</label>
          <select value={state} onChange={(e) => setState(e.target.value as PlayerLifecycleState | "all")} className={inputClass}>
            <option value="all">Tutti</option>
            {presentStates.map((s) => (
              <option key={s} value={s}>
                {STATE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-text-muted mb-1">Periodo su</label>
          <select
            value={dateField}
            onChange={(e) => {
              setDateField(e.target.value as DateField);
              setPage(0);
            }}
            className={inputClass}
          >
            <option value="lastActivityAt">Ultimo gioco</option>
            <option value="registeredAt">Registrazione</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-text-muted mb-1">Dal</label>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(0);
            }}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs text-text-muted mb-1">Al</label>
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(0);
            }}
            className={inputClass}
          />
        </div>
        {filtersOn && (
          <button
            onClick={() => {
              setQuery("");
              setState("all");
              setFrom("");
              setTo("");
              setPage(0);
            }}
            className="text-xs text-text-muted hover:text-bp-green-light pb-2.5"
          >
            Azzera filtri
          </button>
        )}
        <span className="ml-auto text-xs text-text-muted pb-2.5">
          {filtered.length.toLocaleString("it-IT")} giocatori
          {filtersOn && ` su ${players.length.toLocaleString("it-IT")}`}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-text-muted border-b border-surface-border">
              <Th k="username" label="Username" />
              <Th k="nickname" label="Nickname" />
              <Th k="state" label="Stato" />
              <Th k="deposits" label="Depositi" />
              <Th k="ngr" label="GGR" />
              <Th k="registered" label="Registrato il" />
              <Th k="lastActivity" label="Ultimo gioco" />
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => (
              <tr key={p.id} className="border-b border-surface-border last:border-0">
                <td className="py-3 pr-4 text-xs font-medium">{p.username ?? <span className="text-text-muted">—</span>}</td>
                <td className="py-3 pr-4 text-xs text-text-muted">{p.nickname || "—"}</td>
                <td className="py-3 pr-4">
                  <div className="flex flex-wrap items-center gap-1">
                    <Badge tone={STATE_TONE[p.lifecycleState]}>{STATE_LABELS[p.lifecycleState]}</Badge>
                    {p.selfExcluded && <Badge tone="warning">autoescluso</Badge>}
                    {p.closed && <Badge tone="warning">chiuso</Badge>}
                  </div>
                </td>
                <td className="py-3 pr-4">{formatEur(Number(p.totalDeposits))}</td>
                <td className="py-3 pr-4">{formatEur(Number(p.totalNgr))}</td>
                <td className="py-3 pr-4 text-text-muted">{p.registeredAt ? new Date(p.registeredAt).toLocaleDateString("it-IT") : "—"}</td>
                <td className="py-3 text-text-muted">
                  {p.lastActivityAt ? new Date(p.lastActivityAt).toLocaleDateString("it-IT") : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="text-sm text-text-muted pt-3">Nessun giocatore corrisponde ai filtri.</p>}
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-end gap-3 text-xs text-text-muted">
          <button
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
            className="px-2.5 py-1 rounded-md border border-surface-border hover:border-bp-green-light disabled:opacity-40"
          >
            Precedente
          </button>
          <span>
            Pagina {current + 1} di {pages}
          </span>
          <button
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
            className="px-2.5 py-1 rounded-md border border-surface-border hover:border-bp-green-light disabled:opacity-40"
          >
            Successiva
          </button>
        </div>
      )}
    </div>
  );
}

function NetworkOverviewView({ emptyMessage }: { emptyMessage: string }) {
  const [overview, setOverview] = useState<AffiliateNetworkSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ReferredPlayerItem[] | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    fetchNetworkOverview()
      .then(setOverview)
      .catch(() => setError("Impossibile caricare la rete partner."))
      .finally(() => setLoading(false));
  }, []);

  async function toggleExpand(partnerId: string) {
    if (expandedId === partnerId) {
      setExpandedId(null);
      setDetail(null);
      return;
    }
    setExpandedId(partnerId);
    setDetail(null);
    setDetailLoading(true);
    try {
      const players = await fetchPartnerPlayers(partnerId);
      setDetail(players);
    } catch {
      setError("Impossibile caricare il dettaglio del partner.");
    } finally {
      setDetailLoading(false);
    }
  }

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (loading) return <p className="text-sm text-text-muted">Caricamento...</p>;
  if (overview.length === 0) return <p className="text-sm text-text-muted">{emptyMessage}</p>;

  return (
    <div className="space-y-3">
      {overview.map((partner) => (
        <Card key={partner.partnerId}>
          <button
            onClick={() => toggleExpand(partner.partnerId)}
            className="w-full flex flex-wrap items-center justify-between gap-3 text-left"
          >
            <div>
              <div className="text-sm font-medium">{partner.partnerName}</div>
            </div>
            <div className="flex flex-wrap gap-4 items-center text-sm">
              <div>
                <span className="text-text-muted text-xs mr-1">Giocatori</span>
                <span className="font-medium">{partner.totalPlayers}</span>
              </div>
              <div>
                <span className="text-text-muted text-xs mr-1">Depositi</span>
                <span className="font-medium">{formatEur(partner.totalDeposits)}</span>
              </div>
              <div>
                <span className="text-text-muted text-xs mr-1">NGR</span>
                <span className="font-medium">{formatEur(partner.totalNgr)}</span>
              </div>
            </div>
          </button>

          <div className="flex flex-wrap gap-2 mt-3">
            {Object.entries(partner.byState).map(([state, count]) => (
              <Badge key={state} tone={STATE_TONE[state as PlayerLifecycleState]}>
                {STATE_LABELS[state as PlayerLifecycleState]}: {count}
              </Badge>
            ))}
          </div>

          {expandedId === partner.partnerId && (
            <div className="mt-4 pt-4 border-t border-surface-border">
              {detailLoading ? (
                <p className="text-sm text-text-muted">Caricamento dettaglio...</p>
              ) : (
                detail && <PlayersTable players={detail} />
              )}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

// Vista dell'affiliato: un unico elenco con tutti i giocatori dei suoi partner, senza raggruppamenti tecnici
function MyNetworkView({ upTo }: { upTo: string | null }) {
  const [players, setPlayers] = useState<ReferredPlayerItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stateFilter, setStateFilter] = useState<PlayerLifecycleState | "all">("all");

  useEffect(() => {
    fetchNetworkOverview()
      .then((ov) => Promise.all(ov.map((p) => fetchPartnerPlayers(p.partnerId))))
      .then((lists) => {
        const seen = new Set<string>();
        setPlayers(lists.flat().filter((p) => !seen.has(p.id) && !!seen.add(p.id)));
      })
      .catch(() => setError("Impossibile caricare la tua rete."));
  }, []);

  const summary = useMemo(() => {
    if (!players) return null;
    const byState: Partial<Record<PlayerLifecycleState, number>> = {};
    let deposits = 0;
    let ngr = 0;
    for (const p of players) {
      byState[p.lifecycleState] = (byState[p.lifecycleState] ?? 0) + 1;
      deposits += Number(p.totalDeposits);
      ngr += Number(p.totalNgr);
    }
    // Giocatori che hanno giocato negli ultimi 30 giorni prima della data di aggiornamento dei dati
    let active30 = 0;
    if (upTo) {
      const limit = new Date(`${upTo}T00:00:00Z`);
      limit.setUTCDate(limit.getUTCDate() - 30);
      const lim = limit.toISOString().slice(0, 10);
      active30 = players.filter((p) => dayOf(p.lastActivityAt) >= lim && dayOf(p.lastActivityAt) !== "").length;
    }
    return { total: players.length, deposits, ngr, byState, active30 };
  }, [players, upTo]);

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!players || !summary) return <p className="text-sm text-text-muted">Caricamento...</p>;
  if (players.length === 0) {
    return (
      <p className="text-sm text-text-muted">
        Nessun dato disponibile: al tuo account non risulta ancora nessun giocatore. Se hai appena ricevuto l'accesso, i dati arrivano con il prossimo aggiornamento.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap gap-8 text-sm">
          <div>
            <div className="text-xs text-text-muted">Giocatori</div>
            <div className="text-xl font-semibold">{summary.total.toLocaleString("it-IT")}</div>
          </div>
          {upTo && (
            <div>
              <div className="text-xs text-text-muted">Hanno giocato negli ultimi 30 giorni</div>
              <div className="text-xl font-semibold">{summary.active30.toLocaleString("it-IT")}</div>
            </div>
          )}
          <div>
            <div className="text-xs text-text-muted">Depositi</div>
            <div className="text-xl font-semibold">{formatEur(summary.deposits)}</div>
          </div>
          <div>
            <div className="text-xs text-text-muted">GGR</div>
            <div className="text-xl font-semibold">{formatEur(summary.ngr)}</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {Object.entries(summary.byState).map(([state, count]) => (
            <button key={state} onClick={() => setStateFilter(stateFilter === state ? "all" : (state as PlayerLifecycleState))} title="Clicca per filtrare l'elenco">
              <Badge tone={STATE_TONE[state as PlayerLifecycleState]}>
                {STATE_LABELS[state as PlayerLifecycleState]}: {count}
                {stateFilter === state ? " ✓" : ""}
              </Badge>
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <PlayersTable players={players} stateFilter={stateFilter} onStateFilter={setStateFilter} />
      </Card>
    </div>
  );
}

export function Network() {
  const { currentUser } = useAuth();
  const isManagement = currentUser?.role === "super_admin" || currentUser?.role === "affiliate_manager";
  const [upTo, setUpTo] = useState<string | null>(null);

  useEffect(() => {
    fetchDataUpTo().then(setUpTo).catch(() => setUpTo(null));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{isManagement ? "Rete Affiliati" : "La mia rete"}</h1>
        <p className="text-sm text-text-muted mt-1">
          {isManagement
            ? "Per ciascun partner, quanti utenti ha portato e in che stato sono. Dei giocatori sono mostrati solo username e nickname."
            : "I giocatori che hai portato e il loro stato. Dei giocatori sono mostrati solo username e nickname."}
        </p>
        {upTo && <p className="text-xs text-text-muted mt-1">Dati aggiornati al {dmy(upTo)}</p>}
      </div>

      {isManagement ? (
        <NetworkOverviewView emptyMessage="Nessun giocatore ancora registrato." />
      ) : (
        <MyNetworkView upTo={upTo} />
      )}
    </div>
  );
}
