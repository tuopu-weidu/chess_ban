import { spawnSync } from "node:child_process";

const [script, ...args] = process.argv.slice(2);
const result = spawnSync(
  process.platform === "win32" ? "python" : "python3",
  [`scripts/${script}.py`, ...args],
  { stdio: "inherit" },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
