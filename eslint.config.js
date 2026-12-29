import js from "@eslint/js";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  {
    ignores: ["dist/**", "docs/_build/**", "docs/.venv/**", "legacy/**", "src-tauri/**", "node_modules/**", ".claude/**", "promo/**"]
  },
  js.configs.recommended,
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser }
    },
    plugins: { react, "react-hooks": reactHooks },
    settings: { react: { version: "detect" } },
    rules: {
      "react/jsx-uses-vars": "error",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "no-unused-vars": ["warn", { args: "none", ignoreRestSiblings: true, caughtErrors: "none" }],
      "no-empty": ["warn", { allowEmptyCatch: true }],
      // Icons such as lucide's History share names with browser globals; a missing import would
      // silently use the browser class instead and crash at render time.
      "no-restricted-globals": ["error", "History", "Option", "Range", "Selection", "Text", "Comment", "Location"]
    }
  },
  {
    files: ["tests/**/*.js", "cli/**/*.js", "mcp/**/*.js", "scripts/**/*.js", "eslint.config.js", "vite.config.js"],
    languageOptions: { globals: { ...globals.node } }
  }
];
