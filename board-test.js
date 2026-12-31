const assert = require("node:assert/strict"),
  { chromium } = require("playwright-core");
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    p = await b.newPage({ viewport: { width: 970, height: 810 } });
  p.setDefaultTimeout(3000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  try {
    await p.goto(require("url").pathToFileURL(__dirname + "/index.html").href);
    const click = (name) =>
        p.getByRole("button", { name, exact: true }).click(),
      cell = (i) =>
        p
          .locator('[data-cell="' + i + '"]')
          .last()
          .click();
    const game = () =>
      p.evaluate(() => restore(localStorage.getItem(autoSlot)));
    await click("创造世界");
    await click("水面");
    await cell(3);
    await click("撤销绘制");
    await click("商店");
    await cell(18);
    await p.getByLabel("地点或人物名").fill("店铺");
    await click("加行动");
    await p.getByLabel("行动名称").fill("卖货");
    await p.getByLabel(/现金 ±/).fill("80");
    await click("地图建造");
    await click("人物");
    await cell(16);
    await p.getByLabel("地点或人物名").fill("访客");
    await click("写对话");
    await p.getByLabel("正文").fill("测试用对话");
    await click("地图建造");
    if (process.env.DESK_PREVIEW)
      await p.screenshot({ path: ".cache/board.png" });
    await click("▶ 试玩世界");
    await cell(16);
    await click("交谈");
    await p.locator(".worldTrial").getByText("返回", { exact: true }).click();
    await click("返回建造");
    assert.equal(await p.evaluate(() => localStorage.getItem(autoSlot)), null);
    await click("发布到本机");
    await click("返回");
    await click("进入世界 · 新世界");
    assert.equal(await p.locator("[data-action=custom0]").count(), 0);
    await cell(18);
    await p.locator("[data-action=custom0]").click();
    await cell(16);
    await click("交谈");
    await p.locator(".answers button").first().click();
    await p.reload();
    await click("继续上次游戏");
    const s = await game();
    assert.equal(s.cash, 380);
    assert.equal(s.pos, 16);
    assert.deepEqual(s.spoken, [0]);
    assert.equal(
      await p.getByRole("button", { name: "已交谈" }).isDisabled(),
      true,
    );
    assert.deepEqual(errors, []);
    console.log("OK build, preview, location, dialogue, trade, load");
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(-350));
    throw e;
  } finally {
    await b.close();
  }
})();
