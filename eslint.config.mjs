import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [
      ".next/**",
      ".open-next/**",
      ".wrangler/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      ".data/**",
      "next-env.d.ts",
      "cloudflare-env.d.ts",
    ],
  },
  {
    rules: {
      "no-console": ["error", { allow: ["info", "warn", "error"] }],
    },
  },
  {
    files: ["scripts/**/*.ts", "scripts/**/*.mjs", "tests/**/*.ts", "**/*.test.ts"],
    rules: { "no-console": "off" },
  },
];

export default config;
