import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Les tests de base partagent la même base jetable : un fichier à la fois.
  test: { include: ["src/**/*.test.ts"], fileParallelism: false },
});
