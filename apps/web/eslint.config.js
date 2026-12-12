import { config } from "@workspace/eslint-config/react-internal"

export default [
  ...config,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: { babelOptions: { parserOpts: { plugins: ["jsx"] } } },
    },
    rules: { "no-undef": "off", "no-unused-vars": "off" },
  },
]
