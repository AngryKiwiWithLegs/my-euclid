import { defineConfig } from "vitest/config";

/** The electron sources use NodeNext-style "./x.js" imports internally; at test runtime they're mapped to ".ts". */
const resolveTsExtension = () => ({
  name: "resolve-ts-extension",
  enforce: "pre" as const,
  async resolveId(
    source: string,
    importer: string | undefined,
    options: { skipSelf?: boolean }
  ) {
    if (source.endsWith(".js") && importer?.endsWith(".ts")) {
      const resolved = await this.resolve(
        `${source.slice(0, -3)}.ts`,
        importer,
        { skipSelf: true, ...options }
      );
      if (resolved) return resolved;
    }
    return null;
  },
});

export default defineConfig({
  plugins: [resolveTsExtension()],
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
