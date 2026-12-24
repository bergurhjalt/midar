import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isGone, probeLink } from "./link-probe";

type Call = { method?: string; range?: string; signal: boolean };

function fake(statuses: Record<string, number>, calls: Call[]): typeof fetch {
  return (async (_url: string, init: RequestInit = {}) => {
    const headers = (init.headers ?? {}) as Record<string, string>;
    calls.push({ method: init.method, range: headers.range, signal: init.signal instanceof AbortSignal });
    if (statuses[init.method ?? "GET"] === -1) throw new Error("timeout");
    return new Response(null, { status: statuses[init.method ?? "GET"] ?? 200 });
  }) as typeof fetch;
}

describe("probeLink", () => {
  it("asks with HEAD and a timeout signal", async () => {
    const calls: Call[] = [];
    assert.deepEqual(await probeLink("https://x.is", { fetcher: fake({ HEAD: 200 }, calls) }), { status: 200, ok: true });
    assert.deepEqual(calls, [{ method: "HEAD", range: undefined, signal: true }]);
  });

  it("falls back to GET when HEAD fails", async () => {
    const calls: Call[] = [];
    assert.deepEqual(await probeLink("https://x.is", { fetcher: fake({ HEAD: 404, GET: 200 }, calls) }), { status: 200, ok: true });
    assert.deepEqual(calls.map((c) => c.method), ["HEAD", "GET"]);
  });

  it("falls back to a one-byte ranged GET when HEAD gives 405", async () => {
    const calls: Call[] = [];
    assert.deepEqual(await probeLink("https://x.is", { fetcher: fake({ HEAD: 405, GET: 206 }, calls) }), { status: 206, ok: true });
    assert.deepEqual(calls.map((c) => [c.method, c.range]), [["HEAD", undefined], ["GET", "bytes=0-0"]]);
  });

  it("reports a network failure as status 0, which is not gone", async () => {
    const probe = await probeLink("https://x.is", { fetcher: fake({ HEAD: -1, GET: -1 }, []) });
    assert.deepEqual(probe, { status: 0, ok: false });
    assert.equal(isGone(probe), false);
  });

  it("counts only 404 and 410 as gone", () => {
    assert.equal(isGone({ status: 404, ok: false }), true);
    assert.equal(isGone({ status: 410, ok: false }), true);
    assert.equal(isGone({ status: 403, ok: false }), false);
    assert.equal(isGone({ status: 500, ok: false }), false);
  });
});
