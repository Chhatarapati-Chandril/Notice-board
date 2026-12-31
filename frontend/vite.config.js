import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import deployment from "./vercel.json";

// The deployment keeps historical email image URLs working without storing
// a second PNG. Mirror only that exact public asset alias in local servers.
const legacyHeader = deployment.rewrites.find(
  (route) => route.source === "/institute-masthead-review.png",
);
function serveLegacyHeader(server) {
  server.middlewares.use((request, _response, next) => {
    if (
      ["GET", "HEAD"].includes(request.method) &&
      (request.url === legacyHeader.source ||
        request.url?.startsWith(legacyHeader.source + "?"))
    ) {
      request.url = legacyHeader.destination + request.url.slice(legacyHeader.source.length);
    }
    next();
  });
}
const legacyHeaderAlias = {
  name: "legacy-institute-header",
  configureServer: serveLegacyHeader,
  configurePreviewServer: serveLegacyHeader,
};

export default defineConfig({
  plugins: [tailwindcss(), react(), legacyHeaderAlias],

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
