import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves the fork at https://catou88.github.io/butterflai2/
export default defineConfig({
  base: "/butterflai2/",
  plugins: [react()],
});
