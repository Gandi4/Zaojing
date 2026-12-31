const assert = require("node:assert/strict"),
  { chromium } = require("playwright-core");
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    p = await b.newPage({ viewport: { width: 970, height: 810 } });
  p.setDefaultTimeout(3500);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  try {
    await p.goto(require("url").pathToFileURL(__dirname + "/index.html").href);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const game = () =>
      p.evaluate(() => restore(localStorage.getItem(autoSlot)));
    await click("自定义");
    await click("开始生活");
    assert.equal((await game()).world.nodes.length, 0);
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /药瓶|放榜|求职那天/,
    );
    await click("手机");
    await click("人生流程图");
    await click("编辑模式");
    if (process.env.DESK_PREVIEW)
      await p.screenshot({ path: ".cache/sandbox.png" });
    await p.evaluate(() => {
      Workshop.example(true);
      Workshop.example(false);
    });
    assert.equal(
      await p.evaluate(
        () =>
          Workshop.template(true).nodes.length +
          Workshop.template(false).nodes.length,
      ),
      8,
    );
    await p.getByLabel("作品名称").fill("验收");
    await p.getByLabel(/初始现金/).fill("300");
    await click("＋ 新增事件");
    await p.getByLabel("正文").fill("第一项");
    await p.getByLabel(/现金变化/).fill("55");
    await click("＋ 添加选项");
    await click("＋ 新增事件");
    await p.getByLabel("正文").fill("第二项");
    await p.getByLabel(/等待天数/).fill("1");
    await click("发布到本机");
    assert.match(await p.locator(".workNote").innerText(), /已发布/);
    const dl = p.waitForEvent("download");
    await click("导出作品");
    const path = await (await dl).path();
    const w = JSON.parse(require("fs").readFileSync(path, "utf8"));
    assert.equal(w.nodes[0].choices[0].next, 1);
    assert.equal(w.nodes[0].choices[1].next, null);
    assert.equal(w.history, undefined);
    const file = p.locator("input[type=file]");
    await file.setInputFiles({
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ ...w, code: "no" })),
    });
    await p.getByText(/导入失败/).waitFor();
    p.once("dialog", (d) => d.accept());
    await file.setInputFiles(path);
    await p.getByLabel("作品名称").waitFor();
    await p.reload();
    await click("自定义");
    await p.selectOption("select[name=玩法]", "custom");
    await click("开始生活");
    await p.locator(".answers button").first().click();
    assert.equal((await game()).cash, 355);
    await p.evaluate(() => {
      WeekView.delay = 5;
      localStorage.removeItem(Workshop.published);
    });
    await click("接单并自动工作");
    await p.getByText("第二项").waitFor();
    await p.reload();
    await click("继续上次游戏");
    await p.getByText("第二项").waitFor();
    await p.locator(".answers button").first().click();
    assert.equal((await game()).cash, 355);
    await click("手机");
    await click("人生流程图");
    await p.locator(".eventNode").filter({ hasText: "新事件 1" }).click();
    await click("进入此进度");
    await p.locator(".answers button").last().click();
    assert.equal((await game()).cash, 300);
    assert.equal((await game()).scene, null);
    await p.reload();
    await click("沙盒编辑器");
    p.once("dialog", (d) => d.accept());
    await click("新建空白");
    await click("资源与经济");
    await click("启用自定义规则");
    await p.getByLabel("运行方式").selectOption("独立");
    await p.getByLabel("自定义资源名").fill("木料");
    await p.getByLabel(/初始资源/).fill("5");
    await click("行动与委托");
    await click("＋ 新建行动");
    await p.getByLabel("行动名称").fill("木作");
    await p.getByLabel(/木料 ±/).fill("-1");
    await p.getByLabel(/委托次数/).fill("3");
    await p.getByLabel(/交付奖/).fill("100");
    await p.getByLabel(/现金 ±/).fill("30");
    await click("发布到本机");
    await click("返回");
    await click("自定义");
    await p.selectOption("select[name=玩法]", "custom");
    await click("开始生活");
    assert.equal(await p.locator(".hubNav button").count(), 2);
    await p.evaluate(() => (WeekView.delay = 10));
    await click("接单并自动工作");
    await p.waitForFunction(
      () => restore(localStorage.getItem(autoSlot)).order?.complete,
    );
    await p.reload();
    await click("继续上次游戏");
    const solo = await game();
    assert.equal(solo.cash, 550);
    assert.equal(solo.stock, 2);
    assert.equal(solo.week.done.length, 2);
    await click("手机");
    await click("人生流程图");
    assert.match(await p.locator(".journey").innerText(), /木作/);
    assert.deepEqual(errors, []);
    console.log("OK sandbox, export/import, branching, auto pause, replay");
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(-380));
    throw e;
  } finally {
    await b.close();
  }
})();
