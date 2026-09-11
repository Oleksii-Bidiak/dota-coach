import config from "@dotacoach/config/eslint";

export default [
  // Storybook's build output is a compiled bundle, not source. The shared
  // preset ignores `dist/**`; this package's build lands elsewhere, so the
  // name has to be said here or `pnpm lint` reads ten thousand minified lines.
  { ignores: ["storybook-static/**"] },
  ...config,
];
