const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = require("node:url").pathToFileURL(__dirname + "/index.html").href;

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1250, height: 950 },
    });
    page.setDefaultTimeout(4500);
    const errors = [];
    const dialogs = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => {
      dialogs.push(d.message());
      d.accept();
    });
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const value = (label) =>
      page.getByLabel(label, { exact: true }).last().inputValue();
    const draft = () =>
      page.evaluate(() => {
        const d = JSON.parse(localStorage.getItem("zj.1"));
        const a = Object.values(d.drafts).sort(
          (x, y) => y.modified - x.modified,
        )[0];
        return {
          name: a.name,
          text: a.nodes[0].text,
          people: a.people.map((x) => ({ id: x.id, name: x.name })),
          speaker: a.nodes[0].speaker,
        };
      });
    await page.goto(url);
    await click("创作中心");
    await click("新建空白对话");
    const undo = page.getByRole("button", { name: "撤销", exact: true });
    const redo = page.getByRole("button", { name: "重做", exact: true });
    assert.equal(await undo.isDisabled(), true, "刚打开不应有可撤销步骤");
    assert.equal(await redo.isDisabled(), true, "刚打开不应有可重做步骤");
    assert.match(await page.locator("main").innerText(), /自动保存.*Ctrl\+Z/);
    await page.getByLabel("作品名", { exact: true }).fill("QA编辑器成熟度");
    assert.equal(await undo.isEnabled(), true, "填写后应能撤销");

    await page.getByLabel("正文", { exact: true }).click();
    await page.keyboard.type("abc", { delay: 40 });
    assert.equal(await value("正文"), "abc");
    assert.equal(await undo.isEnabled(), true, "输入后应立即可以撤销");
    await undo.click();
    assert.equal(
      await value("正文"),
      "",
      "一次撤销应回退整次连续打字，而不是只退一个字母",
    );
    assert.equal(await redo.isEnabled(), true, "撤销后应可以重做");
    await redo.click();
    assert.equal(await value("正文"), "abc");

    await page.keyboard.press("Control+z");
    assert.equal(await value("正文"), "", "Ctrl+Z 应撤销");
    await page.keyboard.press("Control+Shift+z");
    assert.equal(await value("正文"), "abc", "Ctrl+Shift+Z 应重做");
    await page.getByLabel("正文", { exact: true }).click();
    await page.keyboard.press("End");
    await page.waitForTimeout(950);
    await page.keyboard.type("d");
    assert.equal(await value("正文"), "abcd");
    await undo.click();
    assert.equal(await value("正文"), "abc", "停顿后再输入应形成新的撤销步骤");
    await page.keyboard.press("Control+y");
    assert.equal(await value("正文"), "abcd", "Ctrl+Y 应重做");

    await page.keyboard.press("Control+s");
    await page.locator(".msg").filter({ hasText: "作品已保存" }).waitFor();
    assert.equal(await page.locator(".saved").innerText(), "已保存");
    assert.equal((await draft()).text, "abcd");
    await page.keyboard.press("Control+Enter");
    await page.getByRole("button", { name: "退出试玩", exact: true }).waitFor();
    assert.match(await page.locator("main").innerText(), /试玩 · QA编辑器成熟度/);
    await click("退出试玩");
    assert.equal(await value("正文"), "abcd");

    await click("← 返回");
    await click("新建空白对话");
    await page.getByLabel("作品名", { exact: true }).fill("引用替换测试");
    await click("人物");
    await click("＋ 添加人物");
    await page.getByLabel("人物名称", { exact: true }).fill("小满");
    await click("＋ 添加人物");
    await page.getByLabel("人物名称", { exact: true }).fill("阿青");
    await click("对话");
    await page
      .getByLabel("说话人", { exact: true })
      .selectOption({ label: "小满" });
    await click("人物");
    assert.equal(await value("人物名称"), "小满");
    await click("移除");
    const removal = page.locator(".usedBeforeRemove");
    await removal.waitFor();
    assert.match(await removal.innerText(), /正在被使用/);
    assert.equal(
      await removal
        .getByLabel("替换为", { exact: true })
        .locator("option")
        .allTextContents()
        .then((a) => a.join("/")),
      "阿青",
    );
    await removal
      .getByLabel("替换为", { exact: true })
      .selectOption({ label: "阿青" });
    await removal
      .getByRole("button", { name: "替换并移除", exact: true })
      .click();
    let d = await draft();
    assert.deepEqual(
      d.people.map((x) => x.name),
      ["阿青"],
    );
    assert.equal(d.speaker, d.people[0].id, "说话人的引用也应改到阿青");
    assert.match(await page.locator(".msg").innerText(), /已替换并移除/);
    await click("撤销");
    d = await draft();
    assert.deepEqual(
      d.people.map((x) => x.name),
      ["小满", "阿青"],
      "撤销应恢复被移除的小满",
    );
    assert.equal(d.speaker, d.people[0].id, "撤销应恢复原来的说话人引用");
    await click("重做");
    d = await draft();
    assert.deepEqual(
      d.people.map((x) => x.name),
      ["阿青"],
    );
    await click("移除");
    await removal.waitFor();
    assert.match(await removal.innerText(), /没有可替换的项目/);
    assert.equal(
      await removal
        .getByRole("button", { name: "替换并移除", exact: true })
        .count(),
      0,
    );
    await removal
      .getByRole("button", { name: "取消移除", exact: true })
      .click();
    assert.equal(await page.locator(".usedBeforeRemove").count(), 0);
    assert.deepEqual(
      (await draft()).people.map((x) => x.name),
      ["阿青"],
    );

    await page.reload();
    await click("创作中心");
    const card = page
      .locator("section.card")
      .filter({ hasText: "引用替换测试" })
      .filter({
        has: page.getByRole("button", { name: "继续编辑", exact: true }),
      });
    assert.equal(await card.count(), 1);
    await card.getByRole("button", { name: "继续编辑", exact: true }).click();
    d = await draft();
    assert.deepEqual(
      d.people.map((x) => x.name),
      ["阿青"],
    );
    assert.equal(d.speaker, d.people[0].id);
    assert.deepEqual(errors, []);
    console.log(
      "PASS editor mature: grouped undo, shortcuts, referenced removal",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
