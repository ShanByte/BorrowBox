import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  plugins: [react()],
  build: {
    // OneDrive can lock the output directory between runs on Windows.
    // Keeping the directory in place avoids EPERM failures during local builds.
    // In CI / production builds (vite build), always clear stale assets.
    emptyOutDir: command === "build"
  }
}));
