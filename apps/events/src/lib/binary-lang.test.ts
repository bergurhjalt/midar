import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { LANGS } from "./locale";
import { formatDateHeading, formatRange, formatWeekdayDate, localiseRecurrence } from "./time";
import { formatDateRange, formatKr } from "./format";
import { cuisineLabel, locationCountLabel } from "./restaurants";
import { factSummary, NO_ADMISSION } from "./summary";
import { bookingProviderLine } from "./booking";
import { formatOpeningHours } from "./opening-hours";
import { t } from "./i18n";
import { say } from "./say";
import phrases from "../messages/phrases.json";

const ROOT = new URL("..", import.meta.url).pathname;
const NEW_LANGS = LANGS.filter((lang) => lang !== "is" && lang !== "en");

/** Files that may still choose Icelandic or English for routing, source titles, or the phrase table itself. */
const ALLOW = new Set(["lib/say.ts", "lib/i18n.ts", "lib/locale.ts", "lib/en-path.ts", "proxy.ts"]);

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

function objectAt(text: string, open: number): string {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) return text.slice(open, i + 1);
    }
  }
  return text.slice(open);
}

/** Language tables passed to forLang(), and dictionaries typed as only Icelandic and English. */
function incompleteTables(file: string, text: string): string[] {
  const hits: string[] = [];
  const names = new Set<string>();
  for (const match of text.matchAll(/forLang\(\s*[^,]+,\s*([A-Za-z_][\w]*)/g)) names.add(match[1]!);
  for (const name of names) {
    const decl = new RegExp(`(?:const|export const)\\s+${name}\\b[^=]*=\\s*\\{`);
    const found = decl.exec(text);
    if (!found) continue;
    const body = objectAt(text, found.index + found[0].length - 1);
    if (!/\bis\s*:/.test(body) || !/\ben\s*:/.test(body)) continue;
    const missing = NEW_LANGS.filter((lang) => !new RegExp(`\\b${lang}\\s*:`).test(body));
    if (missing.length) hits.push(`${file} ${name} missing ${missing.join(",")}`);
  }
  if (/Record<string,\s*\{\s*is:\s*string;\s*en:\s*string/.test(text) || /\{\s*is:\s*string;\s*en:\s*string\s*\}/.test(text)) {
    hits.push(`${file} still types a table as only is and en`);
  }
  return hits;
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

  it("does not leave fixed Icelandic or English UI strings in client error pages", () => {
    const hits: string[] = [];
    for (const file of files(ROOT)) {
      const rel = file.slice(ROOT.length);
      if (!rel.endsWith("error.tsx") && !readFileSync(file, "utf8").startsWith('"use client"')) continue;
      const text = readFileSync(file, "utf8");
      if (!text.includes('"use client"') && !rel.endsWith("error.tsx")) continue;
      if (/Something went wrong|Eitthvað fór úrskeiðis|The showtimes could not be loaded|Ekki tókst að sækja/.test(text) && !/\bde\s*:/.test(text)) {
        hits.push(rel);
      }
    }
    assert.deepEqual(hits, []);
  });

  it("requires every forLang table and is/en dictionary to include all nine languages", () => {
    const hits: string[] = [];
    for (const file of files(ROOT)) {
      const rel = file.slice(ROOT.length);
      if (ALLOW.has(rel) || rel.startsWith("messages/")) continue;
      hits.push(...incompleteTables(rel, readFileSync(file, "utf8")));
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
    assert.equal(formatRange({ kind: "programme", recurrence: "Vikulega, þri. kl. 13:00", rangeStart: null, rangeEnd: "2027-03-01" }, new Date("2026-12-22T12:00:00Z"), "ja"), "毎週火曜日 · 13:00 · 3月1日まで");
  });

  it("groups four-digit prices and stores each cuisine as a full phrase", () => {
    assert.equal(formatKr(6990, "es"), "6.990 ISK");
    assert.equal(cuisineLabel("italian", "de"), "Italienische Küche");
    assert.equal(cuisineLabel("italian", "fr"), "Cuisine italienne");
    assert.equal(cuisineLabel("italian", "es"), "Cocina italiana");
    assert.equal(cuisineLabel("italian", "it"), "Cucina italiana");
    assert.equal(cuisineLabel("italian", "pl"), "Kuchnia włoska");
    assert.equal(cuisineLabel("japanese", "de"), "Japanische Küche");
    assert.equal(cuisineLabel("icelandic", "pl"), "Kuchnia islandzka");
    assert.match(cuisineLabel("italian", "zh"), /意大利/);
    assert.equal(cuisineLabel("italian", "de").includes("matur"), false);
    assert.equal(locationCountLabel(5, "pl"), "5 lokalizacji");
    assert.equal(locationCountLabel(3, "pl"), "3 lokalizacje");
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
      assert.equal(localiseRecurrence("Alla daga", lang).includes("Alla"), false);
      assert.equal(localiseRecurrence("Alla sunnudaga kl. 14:00", lang).includes("sunnudaga"), false);
      assert.equal(localiseRecurrence("Alla laugardaga og sunnudaga", lang).includes(" og "), false);
      assert.equal(localiseRecurrence("Vikulega, þri. og fim. kl. 20:00", lang).includes(" og "), false);
    }
    assert.equal(localiseRecurrence("Alla sunnudaga", "pl"), "W każdą niedzielę");
    assert.equal(localiseRecurrence("Alla miðvikudaga", "pl"), "W każdą środę");
    assert.equal(localiseRecurrence("Alla laugardaga", "pl"), "W każdą sobotę");
    assert.equal(localiseRecurrence("Vikulega, sun. kl. 15:00", "pl"), "Co tydzień, w niedzielę o 15:00");
    for (const lang of LANGS) {
      if (lang === "is" || lang === "en") continue;
      const summary = factSummary({ categoryName: "Musik", startsAt: day, occurrenceCount: 4, venueName: "Harpa", priceMin: null, isFree: true }, lang);
      assert.equal(summary.includes("fleiri"), false);
      assert.equal(summary.includes("No admission"), false);
    }
    assert.equal(t("de").resultsCount(1), "1 Veranstaltung");
    assert.equal(t("pl").resultsCount(1), "1 wydarzenie");
    assert.equal(t("pl").resultsCount(3), "3 wydarzenia");
    assert.equal(t("pl").resultsCount(5), "5 wydarzeń");
    assert.equal(t("fr").filters.active(1), "1 filtre actif");
    assert.equal(t("es").filters.active(1), "1 filtro activo");
    assert.equal(t("it").filters.active(1), "1 filtro attivo");
    assert.equal(t("es").vertical.count(1), "1 evento próximo");
    assert.equal(t("pl").vertical.count(1), "1 nadchodzące wydarzenie");
    assert.equal(t("pl").vertical.count(3), "3 nadchodzące wydarzenia");
    assert.equal(t("pl").filters.active(2), "2 filtry włączone");
    assert.equal(formatOpeningHours("Mo-Fr 11:00-22:00", "fr"), "Du lundi au vendredi de 11:00 à 22:00");
    assert.equal(say("fr", "Myrkur eftir {time}", "Dark after {time}", { time: "16:10" }), "Nuit à partir de 16:10");
  });
});
