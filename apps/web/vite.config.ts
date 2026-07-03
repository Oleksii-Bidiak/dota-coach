import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // 127.0.0.1, not localhost: on Windows localhost can resolve to ::1 and
      // hit whatever else is bound to the port on IPv6.
      "/api": "http://127.0.0.1:3001",
    },
  },
});
