import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [tailwindcss(), react()],

  server: {
    proxy: {
      "/api": {
        target: process.env.BULLETIN_TEST_API_PROXY || "http://localhost:8080",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
