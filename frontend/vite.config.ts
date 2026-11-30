import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8888",
        changeOrigin: false,
        xfwd: true,
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq, req) => {
            if (req.headers.host) {
              proxyReq.setHeader("x-original-host", req.headers.host);
            }
          });
        },
      },
      "/auth": {
        target: "http://127.0.0.1:8888",
        changeOrigin: false,
        xfwd: true,
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq, req) => {
            if (req.headers.host) {
              proxyReq.setHeader("x-original-host", req.headers.host);
            }
          });
        },
      },
    },
  },
  build: {
    outDir: "../static",
    emptyOutDir: true,
  },
});
