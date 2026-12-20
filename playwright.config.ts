import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 90000,
  expect: { timeout: 20000 },
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173/gift/",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: [
        "--enable-unsafe-swiftshader",
        "--disable-accelerated-2d-canvas",
        "--disable-gpu-compositing",
      ],
    },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:4173/gift/",
  },
});
