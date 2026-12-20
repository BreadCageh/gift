import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig({
  base: "/gift/",
  plugins: [react(), tailwind()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/three/build/")) return "three";
          if (id.includes("/@react-three/fiber/")) return "fiber";
        },
      },
    },
    // The WebGL renderer is loaded only on supported devices.
    chunkSizeWarningLimit: 800,
  },
});
