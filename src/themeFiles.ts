const types = ["king", "queen", "rook", "bishop", "knight", "pawn"];
const aliases = new Map<string, string>();
for (const color of ["white", "black"])
  types.forEach((type, i) => {
    const code = color[0] + "KQRBNP"[i];
    aliases.set(code.toLowerCase() + ".svg", code);
    aliases.set(color + "-" + type + ".svg", code);
  });
export function mapFiles<T extends { name: string }>(files: T[]) {
  const mapped = new Map<string, T>();
  for (const file of files) {
    const code = aliases.get(file.name.toLowerCase());
    if (!code) continue;
    if (mapped.has(code)) throw Error("重复棋子 " + file.name);
    mapped.set(code, file);
  }
  const missing = [...new Set(aliases.values())].filter((k) => !mapped.has(k));
  if (missing.length) throw Error("缺少 " + missing.join("、"));
  return mapped;
}
