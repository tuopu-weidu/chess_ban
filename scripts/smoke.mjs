import { _electron } from "playwright";
import assert from "node:assert/strict";
import path from "node:path";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
const mac = process.platform === "darwin";
const executable =
  process.env.CHESSBAN_EXE ??
  (mac
    ? `release/darwin-${process.arch}/Chess Ban.app/Contents/MacOS/Chess Ban`
    : readFileSync("release/windows-entry.txt", "utf8").trim());
const profile = mkdtempSync(path.join(tmpdir(), "chessban-test-"));
const app = await _electron.launch({
  executablePath: path.resolve(executable),
  colorScheme: null,
  args: ["--user-data-dir=" + profile],
  timeout: mac ? 60000 : 15000,
});
await app.evaluate(({ dialog }) => {
  dialog.showMessageBoxSync = () => 2;
});
try {
  const page = await app.firstWindow({ timeout: 10000 });
  page.setDefaultTimeout(5000);
  const square = (s) => page.locator('[data-square="' + s + '"]');
  await square("a1").waitFor();
  assert.equal(await page.locator(".analysis").count(), 0);
  assert.equal(await page.locator("header strong").innerText(), "Chess Ban");
  assert.match(await page.title(), /^Chess Ban/);
  assert.equal(await page.locator(".board svg").count(), 32);
  if (mac) {
    const size = await app.evaluate(({ BrowserWindow, nativeTheme }) => {
      const win = BrowserWindow.getAllWindows()[0];
      const size = win.getContentSize();
      nativeTheme.themeSource = "dark";
      win.setContentSize(720, 600);
      return size;
    });
    await page.waitForFunction(
      () =>
        innerWidth === 720 &&
        matchMedia("(prefers-color-scheme: dark)").matches,
    );
    assert.ok(
      await page.evaluate(() => {
        const board = document.querySelector(".board").getBoundingClientRect();
        const side = document.querySelector("aside").getBoundingClientRect();
        const title = document
          .querySelector("header strong")
          .getBoundingClientRect();
        return (
          title.left >= 98 &&
          board.right < side.left &&
          side.bottom <= innerHeight &&
          document.documentElement.scrollWidth === innerWidth &&
          getComputedStyle(document.body).colorScheme === "dark"
        );
      }),
    );
    await page.screenshot({ path: ".cache/mac-dark.png" });
    await app.evaluate(({ BrowserWindow, nativeTheme }, size) => {
      nativeTheme.themeSource = "light";
      BrowserWindow.getAllWindows()[0].setContentSize(...size);
    }, size);
    const game = path.join(profile, "苹果棋局.game");
    writeFileSync(
      game,
      execFileSync("/usr/bin/plutil", ["-convert", "binary1", "-o", "-", "-"], {
        input:
          "<plist version='1.0'><dict><key>Variant</key><string>normal</string><key>Moves</key><string>e2e4 e7e5</string></dict></plist>",
      }),
    );
    await app.evaluate(
      ({ app }, file) => app.emit("open-file", { preventDefault() {} }, file),
      game,
    );
    await page.locator(".source").filter({ hasText: "苹果棋局" }).waitFor();
    await square("e5").locator("svg").waitFor();
    await page.getByTitle("退出回看").click();
    await square("e7").locator("svg").waitFor();
  }
  const theme = page.getByTitle("切换棋子主题");
  async function switchTo(label) {
    await theme.click();
    await page.locator(".themeRow").filter({ hasText: label }).first().click();
  }
  await switchTo("Chess Ban");
  const images = page.locator(".board image");
  assert.equal(await images.count(), 32);
  await images.evaluateAll(async (nodes) => {
    const urls = new Set(nodes.map((n) => n.getAttribute("href")));
    if (urls.size !== 12) throw Error("Incomplete set");
    await Promise.all(
      [...urls].map((url) => {
        const img = new Image();
        img.src = url;
        return img.decode();
      }),
    );
  });
  await switchTo("雕刻");
  assert.equal(await images.count(), 0);
  await switchTo("Maestro");
  assert.equal(await images.count(), 32);
  await switchTo("Chess Ban");
  await theme.click();
  await page
    .locator(".themes:has(input)")
    .screenshot({ path: ".cache/themes.png" });
  await page.locator(".themes input").evaluate((input) => {
    const data = new DataTransfer();
    for (const color of "wb")
      for (const type of "KQRBNP") {
        const file = new File(
          ['<svg xmlns="http://www.w3.org/2000/svg"><path/><script/></svg>'],
          color + type + ".svg",
        );
        Object.defineProperty(file, "webkitRelativePath", {
          value: "invalid/" + file.name,
        });
        data.items.add(file);
      }
    input.files = data.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.getByRole("alert").waitFor();
  assert.match(await page.getByRole("alert").innerText(), /结构不支持/);
  await page
    .locator(".themes input")
    .setInputFiles(path.resolve("public/piece/chess_ban"));
  await page.locator(".themes:has(input)").waitFor({ state: "hidden" });
  await page.reload();
  await square("a1").waitFor();
  assert.equal(await theme.innerText(), "chess_ban");
  await switchTo("Chess Ban");
  await page.screenshot({ path: ".cache/board.png" });
  const speaker = page.getByRole("button", { name: "音量", exact: true });
  const panel = page.locator("#volume-panel");
  async function toggle() {
    await speaker.click();
    await audio.click();
    await page.keyboard.press("Escape");
  }
  await speaker.click();
  const audio = page.getByRole("button", { name: "对局音效" });
  const wasOn = (await audio.getAttribute("aria-pressed")) === "true";
  if (!wasOn) await audio.click();
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    window.notes = [];
    const start = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      this.addEventListener("playing", () => window.notes.push(this.src), {
        once: true,
      });
      return start.apply(this, args);
    };
  });
  const begin = page.getByRole("button", { name: "开始对局" });
  assert.ok(await square("e2").isDisabled());
  await begin.click();
  await page.waitForFunction(() => window.notes.length === 1);
  await page.evaluate(() => {
    window.notes = [];
  });
  for (const level of ["1", "2", "3"]) {
    await page.getByLabel("提示强度").selectOption(level);
    await page.getByTitle("获取提示").click();
    // The deep search can queue behind live analysis and takes up to 3.5s itself.
    await page.locator("[data-hint]").waitFor({ timeout: 15000 });
    assert.equal(
      await page.locator(".arrows path").count(),
      level === "1" ? 0 : 1,
    );
  }
  await square("f2").hover();
  await page.mouse.down();
  await square("f3").hover({ force: true });
  await page.locator("svg.moving").waitFor();
  await page.screenshot({ path: ".cache/drag.png" });
  await page.mouse.up();
  assert.equal(await page.locator(".moving").count(), 0);
  await page.waitForFunction(() => window.notes.length >= 1);
  assert.equal(await page.evaluate(() => window.notes.length), 1);
  await toggle();
  assert.equal(await page.locator("[data-hint]").count(), 0);
  await page.getByText("对局分析").click();
  await page.locator(".lesson").waitFor({ timeout: 30000 });
  await page.getByText("返回原局").click();
  assert.equal(await square("f3").locator("svg").count(), 1);
  await square("e7").click();
  await square("e5").click();
  await page.waitForFunction(() => window.notes.length >= 1);
  assert.equal(await page.evaluate(() => window.notes.length), 1);
  await toggle();
  for (const s of ["g2", "g4", "d8", "h4"]) await square(s).click();
  assert.match(await page.getByRole("status").innerText(), /黑方胜/);
  await page.getByText("新对局").click();
  await page.getByText("确认", { exact: true }).click();
  await page.getByTitle("翻转棋盘").click();
  assert.equal(
    await page.locator("[data-square]").first().getAttribute("data-square"),
    "h1",
  );
  assert.equal(await page.locator(".board svg").count(), 32);
  await page.waitForFunction(() =>
    window.notes.some((url) => url.endsWith("light_001.ogg")),
  );
  assert.ok(
    await page.evaluate(() =>
      window.notes.some((url) => url.endsWith("board.wav")),
    ),
  );
  await speaker.click();
  const volume = page.getByRole("slider", { name: "总音量" });
  const initial = await volume.inputValue();
  await page.evaluate(() => localStorage.removeItem("masterVolume"));
  await page.reload();
  await speaker.click();
  assert.equal(await volume.inputValue(), "50");
  await volume.fill("37");
  await page.reload();
  await speaker.click();
  assert.equal(await volume.inputValue(), "37");
  await page.evaluate(() => {
    window.notes = [];
    window.volumes = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      window.volumes.push(this.volume);
      this.addEventListener("playing", () => window.notes.push(this.src), {
        once: true,
      });
      return play.apply(this, args);
    };
  });
  for (const value of ["37", "0", "100"]) {
    await volume.fill(value);
    await page.getByTitle("音效设置", { exact: true }).click();
    assert.equal(await panel.isVisible(), false);
    await page.getByTitle("试听落子").click();
    await page.getByTitle("关闭音效设置").click();
    await speaker.click();
    assert.equal(
      await page.evaluate(() => window.volumes.at(-1)),
      Number(value) / 100,
    );
  }
  await volume.fill(initial);
  await page.getByTitle("音效设置", { exact: true }).click();
  const file = page.locator(".sounds input[type=file]").first();
  const tone = page.getByLabel("落子音色");
  for (const key of ["clack", "glug", "tick", "thump"]) {
    await tone.selectOption(key);
    await page.waitForFunction(
      (k) => window.notes.some((url) => url.endsWith(k + ".wav")),
      key,
    );
  }
  await file.setInputFiles(path.resolve("public/audio/board.wav"));
  await tone.locator('option[value="custom"]:checked').waitFor({
    state: "attached",
  });
  await page.getByTitle("试听落子").click();
  await page.waitForFunction(() =>
    window.notes.some((url) => url.startsWith("data:audio/")),
  );
  await page.getByTitle("恢复默认落子").click();
  await page.getByTitle("关闭音效设置").click();
  if (!wasOn) await toggle();
  for (const desktop of ["linux", "darwin", "win32"]) {
    await page
      .locator("header")
      .evaluate((el, name) => (el.dataset.desktop = name), desktop);
    await speaker.click();
    const box = await panel.boundingBox(),
      icon = await speaker.boundingBox();
    assert.ok(
      box.y >= icon.y + icon.height &&
        Math.abs(box.x + box.width / 2 - icon.x - icon.width / 2) < 3,
    );
    await page.keyboard.press("Escape");
    assert.equal(await panel.isVisible(), false);
  }
  await page
    .locator("header")
    .evaluate((el, name) => (el.dataset.desktop = name), process.platform);
  await begin.click();
  await square("e2").click();
  await square("e4").click();
  if (mac) {
    const saved = path.join(profile, "对局.pgn");
    await app.evaluate(({ dialog, Menu, ipcMain }, file) => {
      dialog.showSaveDialogSync = () => file;
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(Error("PGN save timed out")),
          5000,
        );
        ipcMain.once("pgn", () => {
          clearTimeout(timeout);
          resolve();
        });
        Menu.getApplicationMenu().getMenuItemById("save").click();
      });
    }, saved);
    assert.match(readFileSync(saved, "utf8"), /1\. e4/);
  }
  await page.getByText("认输", { exact: true }).click();
  await page.getByText("确认", { exact: true }).click();
  const undo = page.getByRole("button", { name: "撤回", exact: true });
  await undo.click();
  assert.equal(await square("e4").locator("svg").count(), 1);
  await page.getByRole("button", { name: "悔棋", exact: true }).click();
  assert.equal(await square("e2").locator("svg").count(), 1);
  await undo.click();
  await page.getByTitle("记录设置", { exact: true }).click();
  await page.locator('[name="plyDisk"]').selectOption("disk");
  await page.getByText("保存设置").click();
  await page
    .locator(".recordPrefs:has([name=plyDisk])")
    .waitFor({ state: "hidden" });
  await page.reload();
  await square("e4").locator("svg").waitFor();
  await page.getByTitle("记录设置", { exact: true }).click();
  await page.locator('[name="plyDisk"]').selectOption("memory");
  await page.getByText("保存设置").click();
  await page
    .locator(".recordPrefs:has([name=plyDisk])")
    .waitFor({ state: "hidden" });
  await page.evaluate(() => {
    window.notes = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      this.addEventListener("playing", () => window.notes.push(this.src), {
        once: true,
      });
      return play.apply(this, args);
    };
  });
  async function pick(label, name, count) {
    await page.getByRole("button", { name: label, exact: true }).click();
    const dialog = page.getByRole("dialog", { name: label });
    assert.equal(await dialog.locator(".themeRow").count(), count);
    assert.equal(await dialog.locator("[aria-pressed=true]").count(), 1);
    await dialog.getByRole("button", { name, exact: true }).click();
  }
  await pick("对局模式", "人机对战", 3);
  await pick("人机强度", "自定义", 7);
  await page.locator(".botTuning input").last().fill("1");
  assert.ok(await square("e7").isDisabled());
  await begin.click();
  const seat = page.getByRole("button", { name: "玩家执子" });
  assert.equal(await seat.innerText(), "白");
  await page
    .locator(".row button")
    .nth(1)
    .filter({ hasText: /\w/ })
    .waitFor({ timeout: 18000 });
  await page.getByLabel("提示强度").selectOption("2");
  await page.getByTitle("获取提示").click();
  const destination = (
    await page.getByTitle("收起提示").filter({ hasText: "→" }).innerText()
  )
    .split(" → ")[1]
    .slice(0, 2);
  await square(destination).click();
  await page.getByText("电脑思考中").waitFor();
  await page.getByRole("button", { name: "悔棋", exact: true }).click();
  await pick("玩家执子", "黑", 3);
  assert.ok(await square("e2").isDisabled());
  await begin.click();
  await page.locator(".row").nth(1).waitFor({ timeout: 18000 });
  await pick("玩家执子", "随机", 3);
  await pick("对局模式", "双机对战", 3);
  await pick("白方棋力", "入门", 7);
  await pick("黑方棋力", "初级", 7);
  const count = () =>
    page.locator(".row button").filter({ hasText: /\w/ }).count();
  const prior = await count();
  await begin.click();
  await page
    .locator(".row button")
    .filter({ hasText: /\w/ })
    .nth(prior + 1)
    .waitFor({ timeout: 16000 });
  await page.getByText("暂停对战").click();
  const frozen = await count();
  await page.waitForTimeout(700);
  assert.equal(await count(), frozen);
  await page.getByText("继续对战").click();
  await page
    .locator(".row button")
    .filter({ hasText: /\w/ })
    .nth(frozen)
    .waitFor();
  await pick("对局模式", "双人对战", 3);
  assert.equal(await seat.count(), 0);
  const reader = page.locator("aside input[type=file]");
  for (const [name, text] of [
    [
      "test.game",
      '<plist version="1.0"><dict><key>Variant</key><string>normal</string><key>Moves</key><string>e2e4\ne7e5</string></dict></plist>',
    ],
    ["test.pgn", "1. e4 e5 *"],
  ]) {
    await reader.setInputFiles({
      name,
      mimeType: "text/plain",
      buffer: Buffer.from(text),
    });
    await page.getByText("对局分析").click();
    await page.getByTitle("最后一步").waitFor();
    await page
      .locator(".scanning")
      .waitFor({ state: "hidden", timeout: 30000 });
    await page.getByText(/复盘结束/).waitFor({ timeout: 10000 });
    await page.getByText(/^首选/).waitFor({ timeout: 20000 });
    await page.locator(".arrows path").first().waitFor();
    assert.match(await page.locator(".lesson").innerText(), /Stockfish 18/);
    assert.ok(await page.getByTitle("最后一步").isDisabled());
    await page.evaluate(() => (window.notes = []));
    await page.getByTitle("重新复盘").click();
    await page.getByTitle("重新复盘").waitFor();
    assert.ok(await page.evaluate(() => window.notes.length >= 1));
    await page.getByTitle("上一步").click();
    await square("c7").click();
    await square("c5").click();
    assert.equal(await square("c7").locator("svg").count(), 1);
    await page.getByText("从这里续下").click();
    assert.equal(await page.locator(".lesson").count(), 0);
    assert.ok(await page.getByText("对局分析").isEnabled());
    await square("c7").click();
    await square("c5").click();
    await page.locator(".row .current").filter({ hasText: "c5" }).waitFor();
  }
  await app.evaluate(({ dialog, BrowserWindow }) => {
    dialog.showMessageBoxSync = () => {
      globalThis.prompted = true;
      return 3;
    };
    BrowserWindow.getAllWindows()[0].close();
  });
  await page.waitForTimeout(300);
  assert.equal(await app.evaluate(() => globalThis.prompted), true);
  assert.equal(page.isClosed(), false);
  assert.match(await page.locator(".row .current").innerText(), /c5/);
  await reader.setInputFiles({
    name: "mate.pgn",
    mimeType: "text/plain",
    buffer: Buffer.from("1. f3 e5 2. g4 Qh4# 0-1"),
  });
  await page.getByText("对局分析").click();
  await page.locator(".scanning").waitFor();
  await page.locator(".scanning").waitFor({ state: "hidden", timeout: 25000 });
  await page.locator(".lesson h4").waitFor();
  if (!(await page.getByText(/直接将死/).count())) {
    await page.getByTitle("棋谱跳转").click();
    await page.locator(".jumpList button").filter({ hasText: "e5" }).click();
    await page.getByTitle("继续播放").click();
  }
  await page.getByText(/直接将死/).waitFor();
  assert.ok(await page.getByTitle("继续播放").isVisible());
  await page.locator(".arrows path").first().waitFor();
  await page.locator("aside").screenshot({ path: ".cache/studio.png" });
  console.log(await page.locator(".lesson").innerText());
  if (mac) {
    const closed = page.waitForEvent("close");
    await app.evaluate(({ dialog, BrowserWindow }) => {
      dialog.showMessageBoxSync = () => 2;
      BrowserWindow.getAllWindows()[0].close();
    });
    await closed;
    const reopened = app.waitForEvent("window", { timeout: 10000 });
    await app.evaluate(({ app }) => app.emit("activate"));
    const fresh = await reopened;
    await fresh.locator('[data-square="a1"]').waitFor({ timeout: 5000 });
  }
} finally {
  await app
    .evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().forEach((w) => w.destroy()),
    )
    .catch(() => {});
  await app.close().catch(() => {});
}
