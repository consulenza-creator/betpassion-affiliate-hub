import { api } from "./api";
import type { AffiliateNetworkSummary, ReferredPlayerItem } from "../types";

// Il backend restringe automaticamente i risultati ai partner assegnati all'account
// (Super Admin e Affiliate Manager vedono tutti i partner).
export function fetchNetworkOverview(): Promise<AffiliateNetworkSummary[]> {
  return api.get<AffiliateNetworkSummary[]>("/referred-players/network-overview");
}

// Data dell'ultimo giorno coperto dai dati (la stessa che la Dashboard mostra come "dati aggiornati al")
export function fetchDataUpTo(): Promise<string> {
  return api.get<{ period: { anchor: string } }>("/dashboard/summary?period=yesterday").then((r) => r.period.anchor);
}

export function fetchPartnerPlayers(partnerId: string): Promise<ReferredPlayerItem[]> {
  return api.get<ReferredPlayerItem[]>(`/referred-players/by-partner/${partnerId}`);
}
