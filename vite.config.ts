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
export default defineConfig({ define: { __PIECES__: JSON.stringify(themes) } });
