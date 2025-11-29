import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["./tests/setup.ts"],
    globals: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/",
        "tests/",
        "**/*.test.ts",
        "**/*.test.tsx",
        "**/__mocks__/**",
        "**/mocks/**"
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 70,
        statements: 70
      }
    }
  },
  resolve: {
    alias: {
      "@app": path.resolve(__dirname, "src/app"),
      "@components": path.resolve(__dirname, "src/components"),
      "@state": path.resolve(__dirname, "src/state"),
      "@lib": path.resolve(__dirname, "src/lib"),
      "@theme": path.resolve(__dirname, "src/theme"),
      "@data": path.resolve(__dirname, "src/data"),
      "@assets": path.resolve(__dirname, "assets"),
      "react-native": path.resolve(__dirname, "tests/mocks/react-native.ts")
    }
  }
});
