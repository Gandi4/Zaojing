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
      raw[i] = 25 + x * 7;
      raw[i + 1] = 100 + y * 5;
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
const clean = (s) => s.replace(/\s+/g, " ").trim();

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "zj-editor-visual-"));
  try {
    const errors = [],
      dialogs = [];
    let answer = "accept";
    async function open() {
      const ctx = await browser.newContext({
        viewport: { width: 1250, height: 1000 },
        acceptDownloads: true,
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(5000);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("dialog", (d) => {
        dialogs.push(d.message());
        if (answer === "dismiss") d.dismiss();
        else d.accept();
      });
      await page.goto(url);
      return { ctx, page };
    }
    const click = (page, name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const value = (page, label) =>
      page.getByLabel(label, { exact: true }).last().inputValue();
    const store = (page) =>
      page.evaluate(() => JSON.parse(localStorage.getItem("zj.1") || "{}"));
    const latest = async (page) =>
      Object.values((await store(page)).drafts || {}).sort(
        (a, b) => b.modified - a.modified,
      )[0];

    // 1. Draft delete: cancel, delete, then ensure a published work and its saves survive.
    let { ctx, page } = await open();
    await click(page, "创作中心");
    await click(page, "新建空白对话");
    await page.getByLabel("作品名", { exact: true }).fill("草稿删除测试");
    const draftId = (await latest(page)).id;
    await click(page, "← 返回");
    let card = page
      .locator("section.card")
      .filter({ hasText: "草稿删除测试" })
      .filter({
        has: page.getByRole("button", { name: "删除草稿", exact: true }),
      });
    assert.equal(await card.count(), 1);
    answer = "dismiss";
    await card.getByRole("button", { name: "删除草稿", exact: true }).click();
    answer = "accept";
    assert.equal(await card.count(), 1, "取消确认后草稿应保留");
    assert.ok((await store(page)).drafts[draftId]);
    await card.getByRole("button", { name: "删除草稿", exact: true }).click();
    let d = await store(page);
    assert.equal(
      Boolean(d.drafts[draftId]),
      false,
      "确认后草稿应从最近草稿移走",
    );
    assert.equal(
      d.trash[draftId].draft.name,
      "草稿删除测试",
      "草稿应保留在回收站",
    );
    assert.equal(
      d.trash[draftId].expiresAt - d.trash[draftId].deletedAt,
      30 * 86400000,
    );
    assert.equal(
      await page.locator(".msg").count(),
      0,
      "移入回收站不再弹错误提示条",
    );
    let bin = page.locator(".trashBox");
    assert.equal(await bin.evaluate((e) => e.open), true);
    assert.match(clean(await bin.innerText()), /回收站（1）/);
    assert.match(clean(await bin.innerText()), /还剩 30 天/);
    await bin.getByRole("button", { name: "恢复草稿", exact: true }).click();
    d = await store(page);
    assert.equal(
      d.drafts[draftId].name,
      "草稿删除测试",
      "恢复后草稿回到最近草稿",
    );
    assert.equal(Boolean(d.trash[draftId]), false);
    assert.equal(await card.count(), 1);
    await card.getByRole("button", { name: "删除草稿", exact: true }).click();
    bin = page.locator(".trashBox");
    await bin.getByRole("button", { name: "彻底删除", exact: true }).click();
    d = await store(page);
    assert.equal(
      Boolean(d.trash[draftId]),
      false,
      "确认彻底删除后回收站记录应消失",
    );
    assert.equal(Boolean(d.drafts[draftId]), false);

    await click(page, "新建空白对话");
    await page.getByLabel("作品名", { exact: true }).fill("到期草稿");
    const expId = (await latest(page)).id;
    await click(page, "← 返回");
    await page
      .locator("section.card")
      .filter({ hasText: "到期草稿" })
      .getByRole("button", { name: "删除草稿", exact: true })
      .click();
    d = await store(page);
    assert.ok(d.trash[expId]);
    await page.evaluate((id) => {
      const x = JSON.parse(localStorage.getItem("zj.1"));
      x.trash[id].expiresAt = Date.now() - 1000;
      localStorage.setItem("zj.1", JSON.stringify(x));
    }, expId);
    await page.reload();
    d = await store(page);
    assert.equal(
      Boolean(d.trash[expId]),
      false,
      "到期草稿应在下次进入首页时自动清理",
    );
    assert.equal(Boolean(d.drafts[expId]), false);
    await click(page, "创作中心");

    await click(page, "新建空白对话");
    await page.getByLabel("作品名", { exact: true }).fill("发布后删草稿");
    await page.getByLabel("正文", { exact: true }).fill("已经发布的正文");
    await click(page, "发布");
    let bookId = (await latest(page)).id;
    await click(page, "新开一局");
    await page.waitForTimeout(100);
    let before = await store(page);
    let savedKeys = Object.keys(before.saves || {}).filter(
      (k) => before.saves[k]?.s?.work === bookId,
    );
    assert.ok(savedKeys.length > 0, "发布并开一局后应有自动档");
    await page.goto(url);
    await click(page, "创作中心");
    card = page
      .locator("section.card")
      .filter({ hasText: "发布后删草稿" })
      .filter({
        has: page.getByRole("button", { name: "删除草稿", exact: true }),
      });
    await card.getByRole("button", { name: "删除草稿", exact: true }).click();
    d = await store(page);
    assert.equal(Boolean(d.drafts[bookId]), false);
    assert.equal(
      d.trash[bookId].draft.name,
      "发布后删草稿",
      "已发布作品的草稿应进入回收站",
    );
    assert.ok(
      Object.values(d.books || {}).some((b) => b.id === bookId),
      "删除草稿不应删除已发布作品",
    );
    assert.ok(
      Object.keys(d.saves || {}).some((k) => d.saves[k]?.s?.work === bookId),
      "删除草稿不应删除游戏存档",
    );
    await click(page, "← 返回");
    await click(page, "创作中心");
    await click(page, "浏览作品");
    await click(page, "我的发布");
    card = page
      .locator("section.card")
      .filter({ hasText: "发布后删草稿" })
      .filter({
        has: page.getByRole("button", { name: "查看详情", exact: true }),
      });
    assert.equal(await card.count(), 1);
    await card.getByRole("button", { name: "查看详情", exact: true }).click();
    await click(page, "继续编辑");
    assert.equal(await value(page, "正文"), "已经发布的正文");
    console.log(
      "PASS draft delete: cancel/confirm, published work and saves kept, can reopen",
    );
    await ctx.close();

    // 2. Background image: reject non-image, import/compress, show in play, undo/redo, persist, export/import.
    ({ ctx, page } = await open());
    await click(page, "创作中心");
    await click(page, "新建空白对话");
    await page.getByLabel("作品名", { exact: true }).fill("背景图实测");
    await page.getByLabel("正文", { exact: true }).fill("有背景的故事");
    await click(page, "界面");
    let picker = page.getByLabel("选择背景图", { exact: true });
    assert.equal(await picker.count(), 1);
    assert.match(await page.locator("main").innerText(), /作品背景图/);
    await picker.setInputFiles({
      name: "not-image.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not image"),
    });
    await page.locator(".msg").filter({ hasText: "请选一张" }).waitFor();
    assert.equal((await latest(page)).background, "");
    await picker.setInputFiles({
      name: "暮色.png",
      mimeType: "image/png",
      buffer: png(1760, 1200),
    });
    let preview = page.locator(".backgroundPreview");
    await preview.waitFor();
    await page.waitForFunction(
      () => document.querySelector(".backgroundPreview")?.naturalWidth > 0,
    );
    let dim = await preview.evaluate((e) => [e.naturalWidth, e.naturalHeight]);
    assert.deepEqual(dim, [1467, 1000], "大图应缩到宽 1600、高 1000 的上限内");
    let bg = await preview.getAttribute("src");
    assert.match(bg, /^data:image\/webp;base64,/);
    assert.ok(bg.length < 1600000);
    assert.equal((await latest(page)).background, bg);
    await click(page, "试玩");
    await page.getByText("有背景的故事", { exact: true }).waitFor();
    let playStyle = await page.locator(".atelier").evaluate((e) => ({
      cls: e.className,
      bg: getComputedStyle(e).backgroundImage,
    }));
    assert.match(playStyle.cls, /has-bg/);
    assert.match(playStyle.bg, /data:image\/webp/);
    await page.screenshot({
      path: path.join(out, "background-play.png"),
      fullPage: true,
    });
    await click(page, "退出试玩");
    assert.equal(await page.locator(".backgroundPreview").count(), 1);
    await click(page, "撤销");
    assert.equal(
      (await latest(page)).background,
      "",
      "撤销应移除刚导入的背景图",
    );
    assert.equal(await page.locator(".backgroundPreview").count(), 0);
    await click(page, "重做");
    assert.equal((await latest(page)).background, bg, "重做应恢复背景图");
    await page.goto(url);
    await click(page, "创作中心");
    card = page
      .locator("section.card")
      .filter({ hasText: "背景图实测" })
      .filter({
        has: page.getByRole("button", { name: "继续编辑", exact: true }),
      });
    assert.equal(await card.count(), 1);
    await card.getByRole("button", { name: "继续编辑", exact: true }).click();
    await click(page, "界面");
    preview = page.locator(".backgroundPreview");
    await preview.waitFor();
    assert.equal(await preview.getAttribute("src"), bg);
    await click(page, "发布");
    const dlPromise = page.waitForEvent("download");
    await click(page, "导出分享包");
    const dl = await dlPromise;
    const packPath = path.join(out, "background-work.json");
    await dl.saveAs(packPath);
    const pack = JSON.parse(fs.readFileSync(packPath, "utf8"));
    assert.equal(pack.book.background, bg);
    assert.equal(pack.book.name, "背景图实测");
    console.log(
      "PASS background: import/compress/preview/play/undo/persist/export",
      bg.length + " chars, package " + fs.statSync(packPath).size + " bytes",
    );
    await ctx.close();
    ({ ctx, page } = await open());
    await click(page, "创作中心");
    await click(page, "导入作品");
    await page.locator("input[type=file]").setInputFiles(packPath);
    await page.getByRole("button", { name: "确认导入", exact: true }).waitFor();
    await click(page, "确认导入");
    assert.equal(
      await page.getByRole("button", { name: "继续编辑", exact: true }).count(),
      0,
    );
    await click(page, "新开一局");
    await page.getByText("有背景的故事", { exact: true }).waitFor();
    assert.match(
      await page
        .locator(".atelier")
        .evaluate((e) => getComputedStyle(e).backgroundImage),
      /data:image\/webp/,
    );
    console.log("PASS background survives export/re-import and play");
    await ctx.close();

    // 3. Story map: empty before content, real nodes/arrows after choices, clickable back to text, back edges and renames update.
    ({ ctx, page } = await open());
    await click(page, "创作中心");
    await click(page, "新建空白对话");
    await click(page, "流程图");
    await page.locator(".flowEmpty").waitFor();
    assert.match(
      await page.locator(".flowEmpty").innerText(),
      /还没有可展示的走向/,
    );
    assert.equal(await page.locator(".flowMap").count(), 0);
    await click(page, "切回文字");
    await page.getByLabel("正文", { exact: true }).fill("你站在岔路口。");
    await click(page, "＋ 添加选项");
    await page.getByLabel("选项文字", { exact: true }).last().fill("往左");
    await page
      .getByRole("button", { name: "新建后续对白", exact: true })
      .last()
      .click();
    await page.getByLabel("对话名称", { exact: true }).fill("左边");
    await page.getByLabel("正文", { exact: true }).fill("左边有一盏灯。");
    await page
      .getByRole("button", { name: "开场", exact: true })
      .first()
      .click();
    await click(page, "＋ 添加选项");
    await page.getByLabel("选项文字", { exact: true }).last().fill("往右");
    await page
      .getByRole("button", { name: "新建后续对白", exact: true })
      .last()
      .click();
    await page.getByLabel("对话名称", { exact: true }).fill("右边");
    await page.getByLabel("正文", { exact: true }).fill("右边传来钟声。");
    await click(page, "流程图");
    await page
      .getByRole("group", { name: "作品走向图", exact: true })
      .waitFor();
    await page.waitForFunction(
      () => document.querySelectorAll("path.flowEdge").length === 4,
    );
    assert.deepEqual(
      (await page.locator(".flowNode .flowName").allInnerTexts()).map(clean),
      ["开场", "左边", "右边"],
    );
    assert.equal(
      clean(await page.locator(".flowSummary").innerText()),
      "共 3 段 · 4 个去向",
    );
    assert.equal(await page.locator(".flowColumn").count(), 3);
    assert.equal(await page.locator(".flowEndpoint").count(), 1);
    let choices = (await page.locator(".flowChoice").allInnerTexts()).map(
      clean,
    );
    assert(choices.some((x) => x.includes("往左") && x.includes("→ 左边")));
    assert(choices.some((x) => x.includes("往右") && x.includes("→ 右边")));
    assert.equal(
      await page.locator(".flowMap select, .flowMap input").count(),
      0,
      "走向图应是查看图，不是第二张填表页",
    );
    await page.screenshot({
      path: path.join(out, "story-map.png"),
      fullPage: true,
    });
    await page
      .locator(".flowNode .flowName")
      .filter({ hasText: /^左边$/ })
      .click();
    assert.equal(await value(page, "对话名称"), "左边");
    assert.equal(await value(page, "正文"), "左边有一盏灯。");
    await page.getByLabel("对话名称", { exact: true }).fill("林间");
    await click(page, "流程图");
    await page
      .getByRole("group", { name: "作品走向图", exact: true })
      .waitFor();
    assert.deepEqual(
      (await page.locator(".flowNode .flowName").allInnerTexts()).map(clean),
      ["开场", "林间", "右边"],
    );
    choices = (await page.locator(".flowChoice").allInnerTexts()).map(clean);
    assert(choices.some((x) => x.includes("→ 林间")));
    await page
      .locator(".flowNode .flowName")
      .filter({ hasText: /^林间$/ })
      .click();
    await page
      .getByLabel("读完以后", { exact: true })
      .selectOption({ label: "开场" });
    await click(page, "流程图");
    await page.waitForFunction(
      () => document.querySelectorAll("path.flowEdge.back").length === 1,
    );
    assert.equal(
      clean(await page.locator(".flowNode.current .flowName").innerText()),
      "林间",
    );
    assert.match(await page.locator(".flowLegend").innerText(), /回头或回路/);
    console.log(
      "PASS story map: empty state, 3 nodes/4 arrows, click node, rename, loop; screenshot " +
        path.join(out, "story-map.png"),
    );
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log("ALL EDITOR VISUAL TESTS PASS; artifacts " + out);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
