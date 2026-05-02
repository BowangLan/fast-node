import reactScan from "@react-scan/vite-plugin-react-scan";
import { defineConfig } from "vite-plus";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";

// https://vite.dev/config/
export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  lint: { options: { typeAware: true, typeCheck: true } },
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    reactScan({ enable: process.env.NODE_ENV === "development" }),
  ],
});
