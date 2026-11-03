import js from "@eslint/js";
import nextVitals from "eslint-config-next/core-web-vitals";
import globals from "globals";
import tseslint from "typescript-eslint";

const nextFiles = ["apps/events/**/*.{js,mjs,ts,tsx}"];

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "**/.next/**", "**/.turbo/**", "**/dist/**", "**/next-env.d.ts", "packages/db/drizzle/**", ".tmp/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
    },
  },
  // Next-reglur gilda bara um events-appið.
  ...nextVitals.map((config) => ({ ...config, files: nextFiles })),
  {
    files: nextFiles,
    settings: { next: { rootDir: "apps/events" } },
  },
);
