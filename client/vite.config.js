import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The page and the API share one address, on your computer and on the live site.
  server: { proxy: { "/api": "http://localhost:5000" } },
});
