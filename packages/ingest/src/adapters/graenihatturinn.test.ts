import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { HttpClient } from "../http";
import type { IngestEvent } from "../types";
import { fetchGraeniHatturinn, parseDetail, parseList } from "./graenihatturinn";
import type { AdapterContext } from "./types";

// The list container and its first three shows, cut unchanged from https://www.graenihatturinn.is/is on 2026-12-22.
const LIST = readFileSync(new URL("./fixtures/graenihatturinn-list.html", import.meta.url), "utf8");
const DETAIL = `<html><head><meta property="og:title" content="Killer Queen - 26.12.2026 21:00"></head><body>
<div class="page-builder__description"><p>Komdu í bjórinn eftir jólin !&nbsp;</p><p>Annar í jólum! Killer Queen mætir á Græna Hattinn.</p></div></body></html>`;

function ctxWith(pages: (url: string) => string, logs: string[] = []): AdapterContext {
  let requests = 0;
  const http: HttpClient = {
    get: async () => {
      throw new Error("unused");
    },
    getText: async (url: string) => {
      requests++;
      return pages(url);
    },
    getJson: async () => {
      throw new Error("unused");
    },
    get requests() {
      return requests;
    },
  };
  return { http, now: new Date("2026-12-22T12:00:00Z"), log: (m) => logs.push(m), known: new Map(), deadline: Date.now() + 60_000, markPartial: () => {} };
}

async function collect(gen: AsyncGenerator<IngestEvent>): Promise<IngestEvent[]> {
  const out: IngestEvent[] = [];
  for await (const ev of gen) out.push(ev);
  return out;
}

describe("graenihatturinn list (markup of 2026-12-22)", () => {
  it("reads every show with id, link, date, title, price and poster", () => {
    const entries = parseList(LIST);
    assert.deepEqual(
      entries.map((e) => [e.id, e.date, e.title, e.price]),
      [
        ["297", "26-12-2026", "Killer Queen", "7.900 kr."],
        ["303", "27-12-2026", "Bríet", "8.500 kr."],
        ["304", "28-12-2026", "Una Torfa", "6.900 kr."],
      ],
    );
    assert.equal(entries[0]!.href, "https://www.graenihatturinn.is/is/killer-queen-26-dec-2026/eid/297");
    assert.match(entries[0]!.poster ?? "", /^https:\/\/www\.graenihatturinn\.is\/storage\/event\/poster\/main\/368x430\/.+\.webp$/);
  });

  it("does not depend on attribute order, quoting or absolute links", () => {
    const html = `<a class='events--item' data-date="02-01-2027" id="event_9" href="/is/jolatonleikar/eid/9"><div class="info--title name">Jóla&shy;tónleikar</div><div class="event--price">4.500 kr.</div></a>`;
    const [e] = parseList(html);
    assert.equal(e?.id, "9");
    assert.equal(e?.href, "https://www.graenihatturinn.is/is/jolatonleikar/eid/9");
    assert.equal(e?.date, "02-01-2027");
  });

  it("falls back to the visible Icelandic date when data-date is missing", () => {
    const html = `<a href="https://www.graenihatturinn.is/is/x/eid/12" class="events--item"><div class="info--item info--title name">Dimma</div><p class="date event--date">3. janúar 2027</p></a>`;
    assert.equal(parseList(html)[0]?.date, "03-01-2027");
  });

  it("ignores links that are not list items and items without a title", () => {
    const html = `<a href="/is/x/eid/1" class="events-genre-next">Næst</a><a href="/is/y/eid/2" class="events--item"><div class="info--title"> </div></a>`;
    assert.deepEqual(parseList(html), []);
  });
});

describe("graenihatturinn event page", () => {
  it("reads the start time from og:title and the text blocks", () => {
    const d = parseDetail(DETAIL);
    assert.equal(d.time, "21:00");
    assert.match(d.description ?? "", /^Komdu í bjórinn eftir jólin !/);
  });
});

describe("fetchGraeniHatturinn", () => {
  it("turns the fixture into events at the venue with the event page's time", async () => {
    const events = await collect(fetchGraeniHatturinn(ctxWith((url) => (url.endsWith("/is") ? LIST : DETAIL)), 0));
    assert.equal(events.length, 3);
    assert.equal(events[0]!.externalId, "297");
    assert.equal(events[0]!.occurrences[0]!.startsAt.toISOString(), "2026-12-26T21:00:00.000Z");
    assert.equal(events[0]!.priceMin, 7900);
    assert.equal(events[0]!.venue?.name, "Græni hatturinn");
  });

  it("reads the list once more when the first read lists nothing", async () => {
    let listReads = 0;
    const logs: string[] = [];
    const ctx = ctxWith((url) => (url.endsWith("/is") ? (++listReads === 1 ? "<html><title>Græni hatturinn</title></html>" : LIST) : DETAIL), logs);
    const events = await collect(fetchGraeniHatturinn(ctx, 0));
    assert.equal(listReads, 2);
    assert.equal(events.length, 3);
    assert.ok(logs.some((l) => l.includes("retrying once")));
  });

  it("fails with a description of the page when both reads list nothing", async () => {
    await assert.rejects(collect(fetchGraeniHatturinn(ctxWith(() => "<html><title>Viðhald</title></html>"), 0)), /listed no shows \(markup changed\?\): \d+ bytes, title "Viðhald"/);
  });
});
