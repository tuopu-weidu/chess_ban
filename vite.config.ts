import { defineConfig } from "vite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const root = "public/piece";
const themes = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => {
    const files = readdirSync(join(root, d.name), {
      withFileTypes: true,
    }).filter((f) => f.isFile() && /\.svg$/i.test(f.name));
    return {
      name: d.name,
      files: files.map((f) => ({
        name: f.name,
        text: readFileSync(join(root, d.name, f.name), "utf8"),
      })),
    };
  });
const engine = "stockfish-17.1-lite-single-03e3232";
const assets = new Map(
  [
    "src/" + engine + ".js",
    "src/" + engine + ".wasm",
    "Copying.txt",
    "AUTHORS",
  ].map((file) => [
    "engine/" + file.split("/").pop(),
    join("node_modules/stockfish", file),
  ]),
);
export default defineConfig({
  plugins: [
    {
      name: "offline-stockfish",
      generateBundle() {
        for (const [fileName, file] of assets)
          this.emitFile({
            type: "asset",
            fileName,
            source: readFileSync(file),
          });
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const file = assets.get(req.url?.slice(1) ?? "");
          if (!file) return next();
          res.setHeader(
            "Content-Type",
            file.endsWith(".js")
              ? "application/javascript"
              : "application/wasm",
          );
          res.end(readFileSync(file));
        });
      },
    },
  ],
  define: { __PIECES__: JSON.stringify(themes) },
});
