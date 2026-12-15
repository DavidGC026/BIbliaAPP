import js from "@eslint/js"
import typescript from "@typescript-eslint/parser"
import hooks from "eslint-plugin-react-hooks"

export default [
  {
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}", "proxy.ts", "instrumentation.ts"],
    languageOptions: { parser: typescript },
    plugins: { "react-hooks": hooks },
    rules: {
      ...js.configs.recommended.rules,
      // El compilador resuelve nombres, declaraciones y sobrecargas de TypeScript.
      "no-undef": "off",
      "no-empty": ["error", { allowEmptyCatch: true }],
      "react-hooks/exhaustive-deps": "warn",
      "no-redeclare": "off",
      "no-unused-vars": "off",
      "no-dupe-class-members": "off",
      "react-hooks/rules-of-hooks": "error",
    },
  },
  {
    files: ["next.config.mjs", "eslint.config.mjs"],
    languageOptions: { globals: { process: "readonly", URL: "readonly" } },
    rules: js.configs.recommended.rules,
  },
]
