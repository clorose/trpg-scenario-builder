import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { scenarioFiles } from "./scenarioFiles";

export default defineConfig({
  plugins: [react(), scenarioFiles()],
  server: { port: 5180 },
});
