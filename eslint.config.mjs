// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import importPlugin from "eslint-plugin-import";
import unusedImports from "eslint-plugin-unused-imports";

export default [
  { ignores: [
      "**/dist/**", "**/node_modules/**", "**/.turbo/**", "**/.next/**", "coverage/**"
    ] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { plugins: { import: importPlugin, "unused-imports": unusedImports },
    rules: {
      "no-debugger": "error",
      "no-console": "warn",
      "unused-imports/no-unused-imports": "warn",
      "import/first": "warn",
      "import/no-duplicates": "warn",
      "import/newline-after-import": "warn"
    }
  },
  { files: ["**/*.ts","**/*.tsx"],
    rules: { "@typescript-eslint/no-unused-vars": ["warn", { "argsIgnorePattern": "^_", "varsIgnorePattern": "^_" }] }
  }
];
