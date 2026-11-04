import { grapevine } from "./adapters/grapevine";
import { hvirfill } from "./adapters/hvirfill";
import { kopavogur } from "./adapters/kopavogur";
import { tix } from "./adapters/tix";
import type { Adapter } from "./adapters/types";
import { visitakureyri } from "./adapters/visitakureyri";

/** Every live adapter, in the order the cron runs them (biggest and most reliable first). */
export const ADAPTERS: Adapter[] = [tix, hvirfill, kopavogur, grapevine, visitakureyri];

export function getAdapter(name: string): Adapter | undefined {
  return ADAPTERS.find((a) => a.name === name);
}
