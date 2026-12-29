import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  build: {
    target: "es2017",
    sourcemap: false,
    assetsInlineLimit: 8192,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three"]
        }
      }
    }
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true
  }
});
