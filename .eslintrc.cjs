/** Root ESLint config. Import resolution is handled by tsc, not ESLint. */
module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
  },
  plugins: ["@typescript-eslint"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "prettier",
  ],
  rules: {
    // Unused vars: allow leading underscore pattern for intentional placeholders.
    "@typescript-eslint/no-unused-vars": [
      "error",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
    // Warn on `any` — do not block, because some third-party types require it.
    "@typescript-eslint/no-explicit-any": "warn",
    // Prefer type-only imports where possible.
    "@typescript-eslint/consistent-type-imports": [
      "warn",
      { prefer: "type-imports", fixStyle: "inline-type-imports" },
    ],
    // Avoid accidental console.log in production code.
    "no-console": ["warn", { allow: ["warn", "error"] }],
    // Module resolution is TypeScript's job — let tsc catch wrong imports.
    // eslint-plugin-import resolver rules are intentionally excluded from this
    // monorepo config because they require per-workspace tsconfig wiring that
    // adds friction without safety benefit when strict tsc is already running.
  },
  ignorePatterns: [
    "dist",
    "build",
    "coverage",
    "node_modules",
    "*.config.{js,cjs,mjs}",
    "postcss.config.js",
  ],
  overrides: [
    {
      // React files need JSX globals.
      files: ["apps/web/src/**/*.{ts,tsx}"],
      parserOptions: { ecmaFeatures: { jsx: true } },
      plugins: ["@typescript-eslint"],
    },
  ],
};
