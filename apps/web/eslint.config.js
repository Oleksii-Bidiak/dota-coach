import config from "@dotacoach/config/eslint";

export default [
  ...config,
  {
    // `scripts/` runs under Node, not in the browser — measurement drivers
    // for questions jsdom cannot answer (`scripts/detail-form-width`). The
    // shared preset declares no globals, and `no-undef` only sleeps for TS
    // files, so a plain `.mjs` here needs its environment named.
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        fetch: "readonly",
        setTimeout: "readonly",
        WebSocket: "readonly",
      },
    },
  },
];
