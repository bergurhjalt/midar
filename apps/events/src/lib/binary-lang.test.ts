import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { LANGS } from "./locale";
import { formatDateHeading, formatWeekdayDate, localiseRecurrence } from "./time";
import { formatDateRange, formatKr } from "./format";
import { cuisineLabel } from "./restaurants";
import { factSummary, NO_ADMISSION } from "./summary";
import { bookingProviderLine } from "./booking";
import { formatOpeningHours } from "./opening-hours";
import { t } from "./i18n";
import { say } from "./say";
import phrases from "../messages/phrases.json";

const ROOT = new URL("..", import.meta.url).pathname;

/** Files that may still choose Icelandic or English for routing, source titles, or the phrase table itself. */
const ALLOW = new Set([
  "lib/say.ts",
  "lib/i18n.ts",
  "lib/locale.ts",
  "lib/en-path.ts",
  "proxy.ts",
]);

/** A UI string chosen only for Icelandic or English. Locale codes, paths and say() calls are not UI copy. */
const PATTERN = /(?:lang|locale) === ["'](?:is|en)["']\s*\?\s*(?:`[^`]*[A-Za-zÁÉÍÓÚÝÞÆÖáéíóúýþæð]{3}|["'](?!\/|is-IS|en-GB|is["']|en["'])[^"']*[A-Za-zÁÉÍÓÚÝÞÆÖáéíóúýþæð]{3})/;

function files(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...files(path));
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts")) out.push(path);
  }
  return out;
}

describe("no binary UI strings", () => {
  it("does not choose visible copy with lang === is or lang === en outside the i18n layer", () => {
    const hits: string[] = [];
    for (const file of files(ROOT)) {
      const rel = file.slice(ROOT.length);
      if (ALLOW.has(rel) || rel.startsWith("messages/")) continue;
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        if (PATTERN.test(line) && !line.includes("say(")) hits.push(`${rel}:${index + 1}: ${line.trim()}`);
      });
    }
    assert.deepEqual(hits, []);
  });

  it("has a phrase for every say() English key", () => {
    const table = phrases as Record<string, Record<string, string>>;
    const missing: string[] = [];
    const re = /say\(\s*[^,]+,\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')\s*,\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)')/g;
    for (const file of files(ROOT)) {
      const text = readFileSync(file, "utf8");
      let match: RegExpExecArray | null;
      while ((match = re.exec(text))) {
        const english = (match[3] ?? match[4] ?? "").replace(/\\"/g, '"');
        if (!english || english === "rate") continue;
        for (const lang of LANGS) {
          if (lang === "is" || lang === "en") continue;
          if (!table[lang]?.[english]) missing.push(`${lang}: ${english}`);
        }
      }
    }
    assert.deepEqual(missing, []);
  });
});

describe("language formatting", () => {
  const day = new Date("2026-11-05T12:00:00Z");

  it("does not double the CJK day marker or keep an Icelandic dot", () => {
    assert.equal(formatDateHeading(day, "zh"), "11月5日");
    assert.equal(formatDateHeading(day, "ja"), "11月5日");
    assert.equal(formatWeekdayDate(day, "zh").includes("日日"), false);
    assert.equal(formatDateHeading(day, "fr"), "5 nov");
    assert.equal(formatDateRange(day, new Date("2026-11-07T12:00:00Z"), "fr"), "du 5 au 7 novembre");
    assert.equal(formatDateRange(day, new Date("2026-11-07T12:00:00Z"), "zh"), "11月5日至11月7日");
    assert.equal(formatDateRange(new Date("2026-10-30T12:00:00Z"), new Date("2026-11-07T12:00:00Z"), "ja").includes("日日"), false);
  });

  it("groups four-digit prices and never mixes cuisine languages", () => {
    assert.equal(formatKr(6990, "es"), "6.990 ISK");
    assert.equal(cuisineLabel("italian", "de"), "Italienisch Küche");
    assert.equal(cuisineLabel("italian", "fr"), "Cuisine italien");
    assert.match(cuisineLabel("italian", "zh"), /意大利/);
    assert.equal(cuisineLabel("italian", "de").includes("matur"), false);
  });

  it("translates admission, booking, hours, recurrence and plurals", () => {
    for (const lang of LANGS) {
      if (lang === "is" || lang === "en") continue;
      assert.notEqual(NO_ADMISSION[lang], NO_ADMISSION.en);
      assert.equal(say(lang, "Panta borð", "Book a table").includes("Panta"), false);
      assert.equal(bookingProviderLine("dineout", lang)?.includes("hjá"), false);
      const hours = formatOpeningHours("Mo-Fr 11:00-22:00", lang) ?? "";
      assert.equal(hours.includes("Mondays"), false);
      assert.equal(hours.includes("UNCONFIRMED"), false);
      assert.equal(localiseRecurrence("Alla þriðjudaga", lang).includes("þriðjudaga"), false);
      const summary = factSummary({ categoryName: "Musik", startsAt: day, occurrenceCount: 4, venueName: "Harpa", priceMin: null, isFree: true }, lang);
      assert.equal(summary.includes("fleiri"), false);
      assert.equal(summary.includes("No admission"), false);
    }
    assert.equal(t("de").resultsCount(1), "1 Veranstaltung");
    assert.equal(t("pl").resultsCount(1), "1 wydarzenie");
    assert.equal(t("pl").resultsCount(3), "3 wydarzenia");
    assert.equal(t("pl").resultsCount(5), "5 wydarzeń");
  });
});
