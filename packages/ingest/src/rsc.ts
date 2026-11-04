/**
 * Reader for the React Server Components "flight" payload that Next.js App Router pages
 * embed as `self.__next_f.push([1, "..."])` chunks. Rows are `id:value\n`, where value is
 * JSON, or `T<hexlen>,<utf8 text>` for long strings, or `I[...]`/`HL[...]` module hints.
 * References inside the JSON look like "$5", "$5:0:props:children", "$L28" (lazy), "$undefined".
 */
export type FlightDoc = {
  rows: Map<string, unknown>;
  /** Resolves one "$..." reference (not deep). Non-references are returned as is. */
  resolve(value: unknown): unknown;
  /** Resolves references recursively, up to `depth` levels. Lazy module refs become undefined. */
  deepResolve<T = unknown>(value: unknown, depth?: number): T;
  /** Depth-first visit of every object/array in every row. Return true from `visit` to stop descending. */
  walk(visit: (node: Record<string, unknown> | unknown[], path: string) => boolean | void): void;
};

export function extractFlight(html: string): string {
  const chunks: string[] = [];
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  for (const m of html.matchAll(re)) {
    try {
      chunks.push(JSON.parse(`"${m[1]}"`) as string);
    } catch {
      // Skip a chunk that is not a plain JSON string.
    }
  }
  return chunks.join("");
}

export function parseFlight(payloadOrHtml: string): FlightDoc {
  const payload = payloadOrHtml.includes("__next_f.push") ? extractFlight(payloadOrHtml) : payloadOrHtml;
  const buf = Buffer.from(payload, "utf8");
  const rows = new Map<string, unknown>();
  let pos = 0;
  while (pos < buf.length) {
    const colon = buf.indexOf(0x3a, pos); // ':'
    if (colon < 0) break;
    const id = buf.subarray(pos, colon).toString("latin1");
    if (!/^[0-9a-f]+$/.test(id)) {
      // Not at a row boundary: skip to the next line.
      const nl = buf.indexOf(0x0a, pos);
      if (nl < 0) break;
      pos = nl + 1;
      continue;
    }
    const tag = buf[colon + 1];
    if (tag === 0x54 /* T */) {
      const comma = buf.indexOf(0x2c, colon + 2);
      const len = Number.parseInt(buf.subarray(colon + 2, comma).toString("latin1"), 16);
      const start = comma + 1;
      rows.set(id, buf.subarray(start, start + len).toString("utf8"));
      pos = start + len;
      if (buf[pos] === 0x0a) pos++;
      continue;
    }
    const nl = buf.indexOf(0x0a, colon + 1);
    const end = nl < 0 ? buf.length : nl;
    const body = buf.subarray(colon + 1, end).toString("utf8");
    pos = end + 1;
    const first = body[0];
    if (first === "[" || first === "{" || first === '"' || first === "n" || first === "t" || first === "f" || (first !== undefined && /[0-9-]/.test(first))) {
      try {
        rows.set(id, JSON.parse(body));
      } catch {
        // Malformed or truncated row: ignore.
      }
    }
    // Other tags (I, HL, E, D...) carry no data for us.
  }

  function followPath(root: unknown, segments: string[]): unknown {
    let cur: unknown = root;
    for (const seg of segments) {
      if (cur === null || cur === undefined) return undefined;
      if (Array.isArray(cur)) {
        if (seg === "props" && cur[0] === "$") cur = cur[3];
        else cur = cur[Number(seg)];
      } else if (typeof cur === "object") {
        cur = (cur as Record<string, unknown>)[seg];
      } else return undefined;
    }
    return cur;
  }

  function resolve(value: unknown): unknown {
    if (typeof value !== "string" || value[0] !== "$") return value;
    if (value === "$undefined") return undefined;
    if (value.startsWith("$$")) return value.slice(1); // escaped literal "$"
    const m = /^\$([0-9a-f]+)(?::(.*))?$/.exec(value);
    if (!m) return undefined; // $L (lazy), $S (symbol), $D (date) etc.
    const row = rows.get(m[1]!);
    if (row === undefined) return undefined;
    return m[2] ? followPath(row, m[2].split(":")) : row;
  }

  function deepResolve<T>(value: unknown, depth = 8, seen = new Set<unknown>()): T {
    const v = resolve(value);
    if (depth <= 0 || v === null || typeof v !== "object") return v as T;
    if (seen.has(v)) return v as T;
    seen.add(v);
    if (Array.isArray(v)) return v.map((x) => deepResolve(x, depth - 1, seen)) as T;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = deepResolve(x, depth - 1, seen);
    return out as T;
  }

  function walk(visit: (node: Record<string, unknown> | unknown[], path: string) => boolean | void): void {
    const seen = new Set<unknown>();
    const rec = (node: unknown, path: string) => {
      if (node === null || typeof node !== "object" || seen.has(node)) return;
      seen.add(node);
      if (visit(node as Record<string, unknown> | unknown[], path)) return;
      if (Array.isArray(node)) node.forEach((x, i) => rec(x, `${path}:${i}`));
      else for (const [k, x] of Object.entries(node as Record<string, unknown>)) rec(x, `${path}:${k}`);
    };
    for (const [id, row] of rows) rec(row, `$${id}`);
  }

  return { rows, resolve, deepResolve, walk };
}

/** Plain text of a Contentful rich-text document (paragraphs separated by blank lines). */
export function richTextToPlain(doc: unknown): string {
  const parts: string[] = [];
  const rec = (node: unknown): string => {
    if (!node || typeof node !== "object") return "";
    const n = node as { nodeType?: string; value?: string; content?: unknown[] };
    if (n.nodeType === "text") return n.value ?? "";
    const inner = (n.content ?? []).map(rec).join("");
    if (n.nodeType && /^(paragraph|heading-\d|list-item|blockquote)$/.test(n.nodeType)) {
      if (inner.trim()) parts.push(inner.trim());
      return "";
    }
    return inner;
  };
  const rest = rec(doc);
  if (rest.trim()) parts.push(rest.trim());
  return parts.join("\n\n");
}
