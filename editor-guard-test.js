const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = require("node:url").pathToFileURL(__dirname + "/index.html").href;

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1250, height: 950 },
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).first().click();
    const latest = () =>
      page.evaluate(() => {
        const d = JSON.parse(localStorage.getItem("zj.1") || '{"drafts":{}}');
        return Object.values(d.drafts).sort(
          (a, b) => b.modified - a.modified,
        )[0];
      });
    const fresh = async () => {
      await page.goto(url);
      await click("创作中心");
      await click("新建空白对话");
    };

    await fresh();
    await click("＋ 添加对话");
    await page
      .getByLabel("读完以后", { exact: true })
      .selectOption({ label: "开场" });
    await page.getByRole("button", { name: "开场", exact: true }).click();
    await page
      .getByLabel("读完以后", { exact: true })
      .selectOption({ label: "对话2" });
    await click("检查作品");
    let text = await page.locator("main").innerText();
    assert.match(text, /连续播放会不停绕回这一段/);

    await fresh();
    await click("资源");
    await click("＋ 添加资源");
    await click("对话");
    await click("＋ 添加选项");
    await page.locator("details summary").first().click();
    await click("＋ 条件");
    await click("检查作品");
    text = await page.locator("main").innerText();
    assert.match(text, /游戏一开始就没有可选回答/);

    await fresh();
    const before = await page.evaluate(() => localStorage.getItem("zj.1"));
    await page.evaluate(() => {
      window.restoreSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function () {
        throw new DOMException("full", "QuotaExceededError");
      };
    });
    await page.getByLabel("正文", { exact: true }).click();
    await page.keyboard.type("abc");
    assert.match(
      await page.locator(".msg").innerText(),
      /存储空间不足。原存档已保留/,
    );
    assert.equal(await page.locator(".saved").innerText(), "未保存");
    assert.equal(
      before,
      await page.evaluate(() => localStorage.getItem("zj.1")),
      "写入失败不应改掉上次的存储",
    );
    await page.evaluate(() => {
      Storage.prototype.setItem = window.restoreSetItem;
    });
    await page.keyboard.press("Control+s");
    assert.equal(await page.locator(".saved").innerText(), "已保存");
    assert.match(await page.locator(".msg").innerText(), /作品已保存/);
    assert.equal(
      (await latest()).nodes[0].text,
      "abc",
      "恢复存储后重试应保存输入内容",
    );
    await page.keyboard.press("Control+z");
    assert.equal(
      (await latest()).nodes[0].text,
      "",
      "失败后重试的输入仍可整步撤销",
    );
    assert.deepEqual(errors, []);
    console.log("PASS editor guard: loop, opening choice, quota retry");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
