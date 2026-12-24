import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LANGS, t } from "./i18n";

const ALLOW = new Set(["miðar", "OpenStreetMap", "Google", "Apple", "ISK", "Tix", "KKÍ", "Menu", "Sport", "Festival", "Festivals", "Film", "Popular", "Home", "home", "Restaurant", "Café", "Email", "Region", "Genre", "Handball", "Basketball", "Football", "Source", "Dates", "Date", "Match", "Cinema", "Weekend", "2 dates"]);

const FORBIDDEN = /\b(free|frítt|ókeypis|kostenlos|gratuit|gratis|darmowy|darmowa|darmowe)\b|免费|無料|—/i;

function leaves(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (typeof value === "function") return [[path, String(value(2, "x"))]];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, path ? `${path}.${key}` : key));
  }
  return [];
}

describe("message files", () => {
  const english = new Map(leaves(t("en")));
  for (const lang of LANGS) {
    it(`${lang} has every key, no empty string, and no English leftover`, () => {
      const rows = leaves(t(lang));
      const keys = new Set(rows.map(([key]) => key));
      for (const key of english.keys()) assert.ok(keys.has(key), `${lang} missing ${key}`);
      const same: string[] = [];
      for (const [key, value] of rows) {
        assert.ok(value.trim().length > 0, `${lang} ${key} is empty`);
        assert.equal(FORBIDDEN.test(value), false, `${lang} ${key}: ${value}`);
        if (lang === "en" || lang === "is") continue;
        const en = english.get(key);
        if (!en || ALLOW.has(value) || value.includes("ISK") || value.includes("@") || /^[\d\s.,+hmin]+$/.test(value) || value.includes("{")) continue;
        if (key === "htmlLang" || key === "locale" || key === "ogLocale") continue;
        if (value === en) same.push(`${key}=${value}`);
      }
      assert.deepEqual(same, [], `${lang} still English: ${same.join(", ")}`);
    });
  }
});
