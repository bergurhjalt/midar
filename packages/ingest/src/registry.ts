import { grapevine } from "./adapters/grapevine";
import { hvirfill } from "./adapters/hvirfill";
import { kopavogur } from "./adapters/kopavogur";
import { nordichouse } from "./adapters/nordichouse";
import { tix } from "./adapters/tix";
import type { Adapter } from "./adapters/types";
import { visitakureyri } from "./adapters/visitakureyri";
import { visitRegions } from "./adapters/visit-regions";
import { bioparadis } from "./adapters/bioparadis";
import { graenihatturinn } from "./adapters/graenihatturinn";
import { hsi } from "./adapters/hsi";
import { icelandairwaves } from "./adapters/icelandairwaves";
import { kki } from "./adapters/kki";
import { ksi } from "./adapters/ksi";
import { laugarasbio } from "./adapters/laugarasbio";
import { sambio } from "./adapters/sambio";
import { smarabio } from "./adapters/smarabio";

/** Every live adapter, in the order the cron runs them (biggest and most reliable first). */
export const ADAPTERS: Adapter[] = [tix, hvirfill, kopavogur, nordichouse, grapevine, visitakureyri, ...visitRegions,
  icelandairwaves, hsi, ksi, kki, bioparadis, sambio, smarabio, laugarasbio, graenihatturinn];

export function getAdapter(name: string): Adapter | undefined {
  return ADAPTERS.find((a) => a.name === name);
}

/**
 * Finds an adapter by its full name ("tix.is") or a short form: any dot-separated part of the
 * name except the TLD ("tix", "hvirfill", "kopavogur", "westfjords"). Unknown names give undefined.
 */
export function resolveAdapter(name: string): Adapter | undefined {
  const n = name.trim().toLowerCase();
  if (!n || n === "is") return undefined;
  return getAdapter(n) ?? ADAPTERS.find((a) => a.name.split(".").slice(0, -1).includes(n));
}

/** The adapters a run may start: every registered one without `disabled`. */
export function enabledAdapters(): Adapter[] {
  return ADAPTERS.filter((a) => !a.disabled);
}
