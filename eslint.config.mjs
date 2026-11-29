import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Nextra's _meta.ts files export their menu order as a plain object.
  {
    files: ["src/content/**/_meta.ts"],
    rules: { "import/no-anonymous-default-export": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated before or after each build: the javadoc (scripts/javadoc.mjs) and the search index (scripts/search.mjs).
    "public/api/**",
    "public/_pagefind/**",
  ]),
]);

export default eslintConfig;
