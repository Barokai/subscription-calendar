import { defineConfig } from "eslint/config";
import { includeIgnoreFile } from "@eslint/compat";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const gitignorePath = new URL(".gitignore", import.meta.url);

export default defineConfig([
  includeIgnoreFile(gitignorePath.pathname.replace(/^\/([A-Za-z]:)/, "$1")),
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    // eslint-plugin-react 7.x can't auto-detect the React version under ESLint 10
    // (it calls the removed context.getFilename()), so pin it explicitly.
    settings: {
      react: { version: "19.2" },
    },
    rules: {
      curly: "error",
      "react-hooks/set-state-in-effect": "error",
      "react-hooks/immutability": "error",
    },
  },
]);
