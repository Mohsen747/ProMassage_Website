import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Unit/integration test runner (CONTRIBUTING.md §16). Playwright owns e2e and is
// configured separately — `e2e/` is excluded below so Vitest does not try to run
// specs written against `@playwright/test`.

export default defineConfig({
  // Resolves the `@/*` -> `src/*` alias straight from tsconfig.json, so tests
  // import exactly the way the app does and the two cannot drift apart.
  plugins: [tsconfigPaths()],
  test: {
    // No DOM needed yet: everything under test here is server-side logic.
    environment: "node",
    include: ["src/**/*.{test,spec}.ts"],
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
    // Timezone-sensitive code is under test. Pinning TZ means a machine set to
    // Europe/Paris gets the same results as CI: every conversion in slotMath
    // goes through an explicit IANA zone, and this guarantees an accidental
    // reliance on the *system* zone shows up as a failure rather than passing
    // locally and breaking on Vercel.
    env: { TZ: "UTC" },
  },
});
