import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const API_URL = env.VITE_API_URL || "http://127.0.0.1:3001";

  return {
    plugins: [react(), tailwindcss()],

    build: {
      outDir: path.resolve(__dirname, "../SERVER/client-dist"),
      emptyOutDir: true,
    },

    server: {
      host: "0.0.0.0",
      port: 5173,

      proxy: {
        "/api": {
          target: API_URL,
          changeOrigin: true,
        },

        "/auth": {
          target: API_URL,
          changeOrigin: true,
        },

        "/camera": {
          target: API_URL,
          changeOrigin: true,
        },

        "/group": {
          target: API_URL,
          changeOrigin: true,
        },

        "/nvr": {
          target: API_URL,
          changeOrigin: true,
        },

        "/stream": {
          target: API_URL,
          changeOrigin: true,
        },

        "/recording": {
          target: API_URL,
          changeOrigin: true,
        },
      },
    },
  };
});
