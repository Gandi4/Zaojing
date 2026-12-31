const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const url = require("node:url").pathToFileURL(__dirname + "/index.html").href;
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type),
    len = Buffer.alloc(4),
    crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
function png(w, h) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = y * (w * 4 + 1) + 1 + x * 4;
      raw[i] = 110 + x * 4;
      raw[i + 1] = 70 + y * 4;
      raw[i + 2] = 140;
      raw[i + 3] = 255;
    }
  }
  return Buffer.concat([
    sig,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "zj-editor-portrait-"));
  try {
    let errors = [];
    async function open() {
      const ctx = await browser.newContext({
        viewport: { width: 1250, height: 1000 },
        acceptDownloads: true,
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(5000);
      page.on("pageerror", (e) => {
        errors.push(e.message);
        console.log("PAGEERROR", e.message);
      });
      page.on("dialog", (d) => d.accept());
      await page.goto(url);
      return { ctx, page };
    }
    let { ctx, page } = await open();
    const click = async (name) => {
      await page.getByRole("button", { name, exact: true }).first().click();
      await page.waitForTimeout(480);
    };
    const latest = () =>
      page.evaluate(
        () =>
          Object.values(
            JSON.parse(localStorage.getItem("zj.1") || "{}").drafts || {},
          ).sort((a, b) => b.modified - a.modified)[0],
      );
    await click("创作中心");
    await click("新建混合示例");
    await click("人物");
    let picker = page.getByLabel("选择人物图片", { exact: true });
    assert.equal(await picker.count(), 1);
    assert.match(
      await page.locator("main").innerText(),
      /人物图片（立绘或头像）/,
    );
    await picker.setInputFiles({
      name: "bad.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not image"),
    });
    await page.locator(".msg").filter({ hasText: "请选一张" }).waitFor();
    assert.equal((await latest()).people[0].portrait || "", "");
    const big = png(900, 1400);
    await picker.setInputFiles({
      name: "小满立绘.png",
      mimeType: "image/png",
      buffer: big,
    });
    let preview = page.locator(".portraitPreview");
    await preview.waitFor();
    await page.waitForFunction(
      () => document.querySelector(".portraitPreview")?.naturalWidth > 0,
    );
    let src = await preview.getAttribute("src");
    assert.match(src, /^data:image\/webp;base64,/);
    assert.equal((await latest()).people[0].portrait, src);
    let dim = await preview.evaluate((e) => [e.naturalWidth, e.naturalHeight]);
    assert.deepEqual(dim, [643, 1000]);
    await page.screenshot({
      path: path.join(out, "portrait-editor.png"),
      fullPage: true,
    });
    console.log("PASS portrait editor: validation, compression, preview, save");
    await click("试玩");
    await click("接待小满");
    const shown = page.locator(".characterPortrait img");
    await shown.waitFor();
    assert.equal(await shown.getAttribute("src"), src);
    assert.match(await shown.getAttribute("alt"), /小满/);
    assert.equal(
      await page
        .locator(".characterPortrait img")
        .evaluate(
          (e) => e.naturalWidth > 0 && e.getBoundingClientRect().width > 80,
        ),
      true,
    );
    await page.screenshot({
      path: path.join(out, "portrait-dialogue.png"),
      fullPage: true,
    });
    console.log("PASS portrait shown beside spoken dialogue in mixed trial");
    await click("退出试玩");
    await click("移除人物图片");
    assert.equal((await latest()).people[0].portrait, "");
    await click("撤销");
    assert.equal((await latest()).people[0].portrait, src);
    await click("发布");
    const dp = page.waitForEvent("download");
    await click("导出分享包");
    const dl = await dp;
    const packPath = path.join(out, "portrait-work.json");
    await dl.saveAs(packPath);
    const pack = JSON.parse(fs.readFileSync(packPath, "utf8"));
    assert.equal(pack.book.people[0].portrait, src);
    assert.ok(pack.book.people[0].portrait.length < 1600000);
    console.log(
      "PASS portrait included in exported work (" +
        fs.statSync(packPath).size +
        " bytes JSON)",
    );
    await ctx.close();
    errors = [];
    ({ ctx, page } = await open());
    await click("创作中心");
    await click("导入作品");
    await page.locator("input[type=file]").setInputFiles(packPath);
    await page.getByRole("button", { name: "确认导入", exact: true }).waitFor();
    await click("确认导入");
    await click("新开一局");
    await click("接待小满");
    const imported = page.locator(".characterPortrait img");
    await imported.waitFor();
    assert.equal(await imported.getAttribute("src"), src);
    console.log(
      "PASS portrait survives export/import and plays in a clean browser profile",
    );
    assert.deepEqual(errors, []);
    console.log("ALL PORTRAIT TESTS PASS; artifacts " + out);
    await ctx.close();
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
