const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = require("node:url").pathToFileURL(__dirname + "/index.html").href;
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1250, height: 1000 },
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const prefs = () =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("zj.1") || "{}").prefs || {},
      );
    await page.goto(url);
    let body = await page.locator("main").innerText();
    assert.doesNotMatch(body, /便携版如何卸载/);
    assert.equal(
      await page.getByRole("button", { name: "浏览作品", exact: true }).count(),
      0,
      "首页不再并排放两个内容入口",
    );
    await click("设置");
    body = await page.locator("main").innerText();
    assert.match(body, /数据与卸载/);
    assert.match(body, /造境集-体验版\.exe/);
    assert.match(body, /造境集数据/);
    assert.match(body, /只保存在这台电脑/);
    assert.match(body, /当前为已保存设置/);
    let reading = parseFloat(
      await page
        .locator(".readingSample p")
        .evaluate((e) => getComputedStyle(e).fontSize),
    );
    await page.getByLabel("字号", { exact: true }).selectOption("21");
    let state = await page.locator(".settingsState").innerText();
    assert.match(state, /已即时预览.*尚未应用/);
    let bigger = parseFloat(
      await page
        .locator(".readingSample p")
        .evaluate((e) => getComputedStyle(e).fontSize),
    );
    assert.ok(bigger > reading, "预览字号应随新字号变化");
    await click("取消");
    assert.equal((await prefs()).size, undefined, "取消不应保存字号");
    await click("设置");
    await page.getByLabel("字号", { exact: true }).selectOption("21");
    await page.getByLabel("自动阅读间隔", { exact: true }).selectOption("5000");
    await click("应用并返回");
    const saved = await prefs();
    assert.equal(saved.size, 21);
    assert.equal(saved.delay, 5000);
    assert.equal(
      await page
        .locator(".atelier")
        .evaluate((e) => e.style.getPropertyValue("--size")),
      "21px",
    );
    await page.screenshot({
      path: require("node:path").join(
        require("node:os").tmpdir(),
        "zj-settings-professional.png",
      ),
      fullPage: true,
    });
    console.log(
      "PASS settings: moved uninstall help, grouped copy, live preview, unsaved state, apply/cancel",
    );

    await click("创作中心");
    assert.equal(
      await page.getByRole("button", { name: "浏览作品", exact: true }).count(),
      1,
      "作品库入口收进创作中心",
    );
    await click("新建空白对话");
    await page.getByLabel("作品名", { exact: true }).fill("主页返回测试");
    await page.getByLabel("正文", { exact: true }).fill("主页往返正文");
    await click("发布");
    await click("新开一局");
    await page.getByText("主页往返正文", { exact: true }).waitFor();
    await click("菜单");
    assert.equal(
      await page.getByRole("button", { name: "返回主页", exact: true }).count(),
      1,
    );
    await click("返回主页");
    await page
      .getByText(/主页返回测试/)
      .first()
      .waitFor();
    assert.equal(
      await page.getByRole("button", { name: "浏览作品", exact: true }).count(),
      0,
      "有当前游戏时首页也只保留继续这局主按钮",
    );
    let d = await page.evaluate(() => JSON.parse(localStorage.getItem("zj.1")));
    assert.ok(d.saves[d.last]?.s?.work);
    await click("继续这局");
    await page.getByText("主页往返正文", { exact: true }).waitFor();
    await page.waitForTimeout(500);
    await click("菜单");
    await click("保存并回作品详情");
    assert.equal(
      await page.getByRole("button", { name: "返回主页", exact: true }).count(),
      1,
    );
    await click("返回主页");
    assert.match(await page.locator("main").innerText(), /开始游戏/);
    assert.deepEqual(errors, []);
    console.log(
      "PASS return-home from pause and work detail without losing progress",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
