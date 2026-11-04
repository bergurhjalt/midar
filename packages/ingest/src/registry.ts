import { grapevine } from "./adapters/grapevine";
import { hvirfill } from "./adapters/hvirfill";
import { kopavogur } from "./adapters/kopavogur";
import { nordichouse } from "./adapters/nordichouse";
import { tix } from "./adapters/tix";
import type { Adapter } from "./adapters/types";
import { visitakureyri } from "./adapters/visitakureyri";
import { visitRegions } from "./adapters/visit-regions";

/** Every live adapter, in the order the cron runs them (biggest and most reliable first). */
export const ADAPTERS: Adapter[] = [tix, hvirfill, kopavogur, nordichouse, grapevine, visitakureyri, ...visitRegions];

export function getAdapter(name: string): Adapter | undefined {
  return ADAPTERS.find((a) => a.name === name);
}
