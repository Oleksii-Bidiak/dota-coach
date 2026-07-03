import js from "@eslint/js";
import tseslint from "typescript-eslint";

/** Shared base lint config: JS + TS recommended, build artifacts ignored. */
export default tseslint.config(
  { ignores: ["dist/**", "coverage/**", "drizzle/**"] },
  js.configs.recommended,
  tseslint.configs.recommended,
);
