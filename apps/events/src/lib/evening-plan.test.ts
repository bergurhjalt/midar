import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  afterStartAt,
  bookingMatchesPlace,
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
import { buildCalendar } from "./ical";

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
    bookingUrl: `https://www.dineout.is/${encodeURIComponent(partial.name)}`,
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
  categorySlug: "tonlist",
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
    const runEnd = eventEndAt(start, new Date("2027-02-14T16:00:00.000Z"), null);
    assert.equal(runEnd.estimated, true);
    assert.equal(runEnd.end.toISOString(), "2026-12-26T22:00:00.000Z");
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

  it("keeps a fixed exhibition start and suggests 15:30 inside a 10:00 to 17:00 day", () => {
    const show: PlanEventInput = {
      ...event,
      slug: "sirkusmolar-ii",
      kind: "exhibition",
      occurrences: [{ ...event.occurrences[0]!, startsAt: new Date("2026-12-29T20:00:00.000Z"), endsAt: new Date("2026-12-29T22:00:00.000Z") }],
    };
    const fixed = buildEveningPlan(show, parseEveningQuery({}), new Date("2026-12-29T12:00:00.000Z"), [], []);
    assert.equal(fixed.kind, "plan");
    if (fixed.kind !== "plan") return;
    assert.equal(fixed.showing.start.toISOString(), "2026-12-29T20:00:00.000Z");
    assert.equal(fixed.showing.suggestedStart, false);
    assert.equal(fixed.eventEnd.toISOString(), "2026-12-29T22:00:00.000Z");

    const day: PlanEventInput = {
      ...event,
      slug: "kroppar-og-kassar",
      kind: "exhibition",
      occurrences: [{ ...event.occurrences[0]!, startsAt: new Date("2026-12-24T10:00:00.000Z"), endsAt: new Date("2026-12-24T17:00:00.000Z") }],
    };
    const visit = buildEveningPlan(day, parseEveningQuery({}), new Date("2026-12-24T12:00:00.000Z"), [], []);
    assert.equal(visit.kind, "plan");
    if (visit.kind !== "plan") return;
    assert.equal(visit.showing.start.toISOString(), "2026-12-24T15:30:00.000Z");
    assert.equal(visit.eventEnd.toISOString(), "2026-12-24T17:00:00.000Z");
    assert.equal(visit.eventEndEstimated, false);
    assert.equal(visit.beforeKind, "lunch");
    assert.ok(visit.showing.start.getTime() >= day.occurrences[0]!.startsAt.getTime());
    assert.ok(visit.eventEnd.getTime() <= day.occurrences[0]!.endsAt!.getTime());
  });

  it("marks the time unconfirmed when the day has no fixed start and no hours", () => {
    const open: PlanEventInput = {
      ...event,
      kind: "exhibition",
      occurrences: [{ ...event.occurrences[0]!, startsAt: new Date("2026-12-26T00:00:00.000Z"), endsAt: null, allDay: true }],
    };
    const plan = buildEveningPlan(open, parseEveningQuery({}), new Date("2026-12-25T12:00:00.000Z"), [], []);
    assert.equal(plan.kind, "plan");
    if (plan.kind !== "plan") return;
    assert.equal(plan.showing.timeUnconfirmed, true);
    assert.equal(plan.dinner, null);
    assert.equal(plan.after, null);
    assert.notEqual(plan.showing.start.toISOString().slice(11, 16), "00:00");
  });

  it("keeps a multi-day untimed run on today at 02:59, 03:01, 18:00 and 23:30 in Reykjavik", () => {
    const run: PlanEventInput = {
      ...event,
      categorySlug: "syningar",
      occurrences: ["2026-12-24", "2026-12-25", "2026-12-26"].map((day) => ({
        ...event.occurrences[0]!,
        startsAt: new Date(`${day}T00:00:00.000Z`),
        endsAt: null,
        allDay: true,
      })),
    };
    for (const clock of ["02:59", "03:01", "18:00", "23:30"]) {
      const plan = buildEveningPlan(run, parseEveningQuery({}), new Date(`2026-12-24T${clock}:00.000Z`), [], []);
      assert.equal(plan.kind, "plan", clock);
      if (plan.kind !== "plan") return;
      assert.equal(plan.showing.start.toISOString().slice(0, 10), "2026-12-24", clock);
      assert.equal(plan.showing.timeUnconfirmed, true, clock);
    }
  });

  it("does not use a booking link that belongs to another place", () => {
    const wrong = restaurant({ id: "pizza", name: "Pizzasmiðjan", bookingUrl: "https://www.dineout.is/is/bautinn?isolation=true", openingHours: "Mo-Su 11:00-23:00" });
    const pool = dinnerCandidates(event, event.occurrences[0]!.startsAt, [wrong]);
    assert.equal(pool.length, 0);
    assert.equal(bookingMatchesPlace("Pizzasmiðjan", "https://www.dineout.is/is/bautinn?isolation=true"), false);
    assert.equal(bookingMatchesPlace("Fiskmarkaðurinn", "https://www.dineout.is/fiskmarkadurinn?isolation=true"), true);
    assert.equal(bookingMatchesPlace("Eldofninn", "https://eldofninn.is/panta"), true);
    assert.equal(bookingMatchesPlace("Dímon 11", "https://www.dineout.is/dimon11/giftcards"), true);
    assert.equal(bookingMatchesPlace("Gott", "https://www.dineout.is/gottrestaurant?isolation=true"), true);
  });

  it("keeps every suggested visit inside that day's source hours", () => {
    const cases: PlanEventInput[] = [
      { ...event, kind: "exhibition", occurrences: [{ ...event.occurrences[0]!, startsAt: new Date("2026-12-24T10:00:00.000Z"), endsAt: new Date("2026-12-24T17:00:00.000Z") }] },
      { ...event, kind: "exhibition", occurrences: [{ ...event.occurrences[0]!, startsAt: new Date("2026-12-24T12:00:00.000Z"), endsAt: new Date("2026-12-24T22:00:00.000Z") }] },
      { ...event, kind: "exhibition", slug: "sirkusmolar-ii", occurrences: [{ ...event.occurrences[0]!, startsAt: new Date("2026-12-29T20:00:00.000Z"), endsAt: new Date("2026-12-29T22:00:00.000Z") }] },
    ];
    for (const item of cases) {
      const plan = buildEveningPlan(item, parseEveningQuery({}), new Date("2026-12-24T08:00:00.000Z"), [], []);
      assert.equal(plan.kind, "plan");
      if (plan.kind !== "plan") continue;
      const source = item.occurrences[0]!;
      assert.ok(plan.showing.start.getTime() >= source.startsAt.getTime());
      assert.ok(plan.showing.start.getTime() < (source.endsAt ?? source.startsAt).getTime());
    }
  });

  it("uses the chosen day's hours on a multi-day run, not the last day", () => {
    const run: PlanEventInput = {
      ...event,
      kind: "exhibition",
      occurrences: [
        { ...event.occurrences[0]!, startsAt: new Date("2026-12-24T10:00:00.000Z"), endsAt: new Date("2026-12-24T17:00:00.000Z") },
        { ...event.occurrences[0]!, startsAt: new Date("2026-12-26T10:00:00.000Z"), endsAt: new Date("2026-12-26T16:00:00.000Z") },
      ],
    };
    const plan = buildEveningPlan(run, parseEveningQuery({ dagur: "2026-12-26" }), new Date("2026-12-24T08:00:00.000Z"), [], []);
    assert.equal(plan.kind, "plan");
    if (plan.kind !== "plan") return;
    assert.equal(plan.showing.start.toISOString().slice(0, 10), "2026-12-26");
    assert.equal(plan.eventEnd.toISOString(), "2026-12-26T16:00:00.000Z");
    assert.ok(plan.showing.start.getTime() >= new Date("2026-12-26T10:00:00.000Z").getTime());
    assert.ok(plan.eventEnd.getTime() <= new Date("2026-12-26T16:00:00.000Z").getTime());
  });

  it("dedupes North and North Restaurant", () => {
    const a = restaurant({ id: "north", name: "North", bookingUrl: "https://dineout.is/en/north", lat: 64.146, lon: -21.926 });
    const b = restaurant({ id: "north-r", name: "North Restaurant", bookingUrl: "https://www.dineout.is/north", lat: 64.1461, lon: -21.9261 });
    const pool = dinnerCandidates(event, event.occurrences[0]!.startsAt, [a, b]);
    assert.equal(pool.length, 1);
  });

  it("writes calendar lines with CRLF and keeps every step on the chosen date", () => {
    const body = buildCalendar({
      name: "Kvöldið þitt",
      events: [
        { uid: "a@midar", start: new Date("2026-12-24T15:30:00.000Z"), end: new Date("2026-12-24T17:00:00.000Z"), title: "Kroppar og kassar" },
        { uid: "b@midar", start: new Date("2026-12-24T17:20:00.000Z"), end: new Date("2026-12-24T18:05:00.000Z"), title: "Eftir á" },
      ],
    });
    assert.equal(body.includes("\n") && !body.includes("\r\n"), false);
    assert.match(body, /\r\n/);
    assert.equal(body.includes("DTSTART:20261224T153000Z"), true);
    assert.equal(body.includes("DTSTART:20261224T172000Z"), true);
    assert.equal(body.includes("20261225"), false);
  });
});
