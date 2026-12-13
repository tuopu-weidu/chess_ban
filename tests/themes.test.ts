import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { mapFiles } from "../src/themeFiles.ts";
test("both naming conventions map to twelve distinct pieces", () => {
  for (const dir of ["chess_ban", "cburnett"]) {
    const files = readdirSync("public/piece/" + dir).map((name) => ({ name }));
    assert.equal(mapFiles(files).size, 12);
    assert.throws(() => mapFiles([...files, { name: "WK.svg" }]), /重复/);
    assert.throws(() => mapFiles(files.slice(0, 4)), /缺少/);
  }
});
