import { createHash } from "node:crypto";

const IS_MAP: Record<string, string> = { þ: "th", ð: "d", æ: "ae", ö: "o" };

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[þðæö]/g, (c) => IS_MAP[c] ?? c)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function shortHash(input: string, length = 6): string {
  return createHash("sha256").update(input).digest("hex").slice(0, length);
}

export function contentHash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
