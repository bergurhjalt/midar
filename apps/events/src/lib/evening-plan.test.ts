import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  afterStartAt,
  buildEveningPlan,
  dinnerCandidates,
  dinnerStartAt,
  eveningPath,
  eventEndAt,
  nextCandidate,
  parseEveningQuery,
  pickCandidate,
  type PlanEventInput,
} from "./evening-plan";
import type { Restaurant } from "./restaurants";
import type { OsmBarCafe } from "./bars-cafes";

const venue = { lat: 64.1456998, lng: -21.9260572 };

function restaurant(partial: Partial<Restaurant> & Pick<Restaurant, "id" | "name">): Restaurant {
  return {
    website: "https://dineout.example/x",
    street: null,
    housenumber: null,
    postcode: "101",
    city: "Reykjavík",
    cuisine: null,
    phone: null,
    openingHours: "Mo-Su 11:00-23:00",
    bookingUrl: "https://www.dineout.is/x",
    bookingProvider: "dineout",
    lat: 64.146,
    lon: -21.927,
    ...partial,
  };
}

const event: PlanEventInput = {
  slug: "tonleikar",
  title: "Tónleikar",
  kind: "event",
  venueName: "Bíó Paradís",
  lat: venue.lat,
  lng: venue.lng,
  ticketUrl: "https://tix.example/tonleikar",
  priceMin: 4500,
  priceMax: 4500,
  picture: null,
  runtimeMinutes: null,
  occurrences: [
    {
      startsAt: new Date("2026-12-26T20:00:00.000Z"),
      endsAt: new Date("2026-12-26T22:00:00.000Z"),
      allDay: false,
      status: "scheduled",
      priceMin: 4500,
      priceMax: 4500,
      ticketUrl: "https://tix.example/tonleikar",
    },
  ],
};

describe("evening plan", () => {
  it("computes dinner start from walk, buffer and 90 minutes, rounded down to 15", () => {
    const start = new Date("2026-12-26T20:00:00.000Z");
    assert.equal(dinnerStartAt(start, 7).toISOString(), "2026-12-26T18:00:00.000Z");
    assert.equal(dinnerStartAt(start, 2).toISOString(), "2026-12-26T18:00:00.000Z");
    assert.equal(dinnerStartAt(start, 12).toISOString(), "2026-12-26T18:00:00.000Z");
    assert.equal(dinnerStartAt(new Date("2026-12-26T20:10:00.000Z"), 7).toISOString(), "2026-12-26T18:15:00.000Z");
  });

  it("starts the after step from endsAt, runtime, then the 120 minute fallback", () => {
    const start = new Date("2026-12-26T20:00:00.000Z");
    assert.equal(eventEndAt(start, new Date("2026-12-26T22:00:00.000Z"), 90).end.toISOString(), "2026-12-26T22:00:00.000Z");
    assert.equal(eventEndAt(start, new Date("2026-12-26T22:00:00.000Z"), 90).estimated, false);
    assert.equal(eventEndAt(start, null, 95).end.toISOString(), "2026-12-26T21:35:00.000Z");
    const fallback = eventEndAt(start, null, null);
    assert.equal(fallback.end.toISOString(), "2026-12-26T22:00:00.000Z");
    assert.equal(fallback.estimated, true);
    assert.equal(afterStartAt(new Date("2026-12-26T22:00:00.000Z"), 7).toISOString(), "2026-12-26T22:10:00.000Z");
    assert.equal(afterStartAt(new Date("2026-12-26T22:00:00.000Z"), 5).toISOString(), "2026-12-26T22:05:00.000Z");
  });

  it("ranks verified hours above unknown hours and never treats unknown as open", () => {
    const open = restaurant({ id: "open", name: "Opið", openingHours: "Mo-Su 11:00-23:00", lat: 64.1462, lon: -21.9262 });
    const unknown = restaurant({ id: "unknown", name: "Óþekkt", openingHours: null, lat: 64.1458, lon: -21.9261 });
    const pool = dinnerCandidates(event, event.occurrences[0]!.startsAt, [unknown, open]);
    assert.equal(pool[0]?.id, "open");
    assert.equal(pool[0]?.hoursState, "open");
    assert.equal(pool[1]?.id, "unknown");
    assert.equal(pool[1]?.hoursState, "unknown");
  });

  it("excludes a place whose hours say closed", () => {
    const closed = restaurant({ id: "closed", name: "Lokað", openingHours: "Mo-Su 11:00-16:00" });
    const pool = dinnerCandidates(event, event.occurrences[0]!.startsAt, [closed]);
    assert.equal(pool.length, 0);
  });

  it("excludes places outside Iceland", () => {
    const abroad = restaurant({ id: "cph", name: "Höfn", lat: 55.67, lon: 12.56 });
    const pool = dinnerCandidates(event, event.occurrences[0]!.startsAt, [abroad]);
    assert.equal(pool.length, 0);
  });

  it("swaps in rank order and wraps", () => {
    const a = restaurant({ id: "a", name: "A", lat: 64.1458, lon: -21.9261 });
    const b = restaurant({ id: "b", name: "B", lat: 64.147, lon: -21.928 });
    const pool = dinnerCandidates(event, event.occurrences[0]!.startsAt, [a, b]);
    assert.ok(pool.length >= 2);
    const first = pool[0]!;
    const second = nextCandidate(pool, first.id);
    assert.equal(second?.id, pool[1]!.id);
    const wrapped = nextCandidate(pool, pool[pool.length - 1]!.id);
    assert.equal(wrapped?.id, pool[0]!.id);
  });

  it("falls back to the top candidate when a swap id is no longer valid", () => {
    const a = restaurant({ id: "a", name: "A" });
    const pool = dinnerCandidates(event, event.occurrences[0]!.startsAt, [a]);
    const pick = pickCandidate(pool, "gone");
    assert.equal(pick.fallback, true);
    assert.equal(pick.place?.id, pool[0]?.id);
  });

  it("round trips plan query encoding", () => {
    const parsed = parseEveningQuery({ syning: "2026-12-26T20:00:00.000Z", matur: "a", eftir: "b", byrjar: "19:00" });
    assert.equal(parsed.matur, "a");
    assert.equal(parsed.eftir, "b");
    const href = eveningPath("tonleikar", parsed);
    const url = new URL(href, "https://midar.example");
    const again = parseEveningQuery(Object.fromEntries(url.searchParams));
    assert.deepEqual(again, parsed);
  });

  it("marks a showing past when it started more than 3 hours ago or is cancelled", () => {
    const now = new Date("2026-12-26T23:30:00.000Z");
    const past = buildEveningPlan(event, parseEveningQuery({}), now, [], []);
    assert.equal(past.kind, "past");
    const cancelled = buildEveningPlan(
      { ...event, occurrences: [{ ...event.occurrences[0]!, status: "cancelled" }] },
      parseEveningQuery({ syning: "2026-12-26T20:00:00.000Z" }),
      new Date("2026-12-26T19:00:00.000Z"),
      [],
      [],
    );
    assert.equal(cancelled.kind, "past");
  });

  it("builds a plan with dinner and after from nearby places", () => {
    const dinner = restaurant({ id: "d1", name: "Kvöldverður" });
    const bar: OsmBarCafe = {
      id: "osm-bar",
      name: "Barinn",
      amenity: "bar",
      website: "https://bar.example",
      street: null,
      housenumber: null,
      postcode: null,
      city: "Reykjavík",
      openingHours: "Mo-Su 16:00-01:00",
      lat: 64.1461,
      lon: -21.9264,
    };
    const plan = buildEveningPlan(event, parseEveningQuery({}), new Date("2026-12-26T12:00:00.000Z"), [dinner], [bar]);
    assert.equal(plan.kind, "plan");
    if (plan.kind !== "plan") return;
    assert.equal(plan.dinner?.id, "d1");
    assert.equal(plan.after?.id, "osm-bar");
    assert.equal(plan.eventEndEstimated, false);
  });
});
