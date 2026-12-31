const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
async function testHub() {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage({ viewport: { width: 980, height: 820 } });
    p.setDefaultTimeout(3000);
    await p.goto(require("url").pathToFileURL(__dirname + "/index.html").href);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const action = (name) =>
      p.locator(".hubBody").getByRole("button", { name }).first().click();
    const state = () =>
      p.evaluate(() => restore(localStorage.getItem(autoSlot)));
    const snap = async (name) => {
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.mouse.move(1, 1);
      if (process.env.HUB_PREVIEW)
        await p.screenshot({ path: ".cache/" + name + ".png", fullPage: true });
    };
    await p.evaluate(() => {
      create(false);
      document.querySelector(".create button").click();
    });
    const initial = await state();
    await click("地图");
    await snap("map");
    await click("柳湾村");
    await click("家中");
    await click("县城");
    await click("职校");
    await click("关系");
    await snap("people");
    await action("母亲");
    await click("手机");
    await snap("phone");
    await click("账单");
    await click("招聘");
    await click("通讯录");
    assert.deepEqual(await state(), initial);
    await click("消息");
    await click("全部标为已读");
    assert.equal(await p.locator(".hubNav sup").count(), 0);
    await p.reload();
    await click("继续上次游戏");
    assert.equal(await p.locator(".hubNav sup").count(), 0);
    await click("关系");
    await action("母亲");
    await action("照料母亲");
    await click("确认陪伴");
    const cared = await state();
    assert.equal(cared.day, initial.day);
    assert.equal(cared.sim.home.mother, 55);
    await p.setViewportSize({ width: 520, height: 820 });
    await snap("compact");
    await click("‹ 全部联系人");
    await action("父亲");
    await click("地图");
    await click("柳湾村");
    await snap("compact-map");
    await click("日程");
    await click("七天日历");
    await click("休整一周");
    await p.evaluate(() => (WeekView.delay = 400));
    await click("开始自动生活");
    await click("地图");
    await p.waitForTimeout(500);
    assert.equal((await state()).day, cared.day);
    await click("县城");
    await click("维修厂");
    await action("出勤一天");
    const worked = await state();
    assert.equal(worked.sim.job.shifts, 1);
    assert.equal(worked.week.done.length, 0);
    await click("手机");
    await click("招聘");
    await snap("compact-jobs");
    await click("账单");
    await snap("compact-bills");
    await click("日程");
    await click("单日行动");
    p.once("dialog", (dialog) => dialog.dismiss());
    await click("结束今天");
    assert.deepEqual(await state(), worked);
    p.once("dialog", (dialog) => dialog.accept());
    await click("结束今天");
    assert.equal((await state()).day, worked.day + 1);
    await p.locator('[data-action="rest"]').click();
    await click("手机");
    await click("招聘");
    await action("做零工");
    const paid = await state();
    assert(paid.cash > worked.cash);
    await click("账单");
    await action("转入储蓄");
    const saved = await state();
    assert.equal(saved.sim.savings, 100);
    assert.equal(saved.cash, paid.cash - 100);
    assert.equal(saved.week.done.length, 1);
    console.log("OK hub navigation, contacts, phone, map, schedule and saves");
  } finally {
    await browser.close();
  }
}
testHub();
