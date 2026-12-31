const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
async function testWeek() {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage({ viewport: { width: 980, height: 820 } });
    p.setDefaultTimeout(4500);
    await p.goto(require("url").pathToFileURL(__dirname + "/index.html").href);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const state = () =>
      p.evaluate(() => restore(localStorage.getItem(autoSlot)));
    await p.evaluate(() => {
      create(false);
      document.querySelector(".create button").click();
    });
    const initial = await state();
    await click("七天日历");
    await click("工作优先");
    assert.equal(await p.locator(".weekGrid button").count(), 7);
    await p.locator(".planLine select").first().selectOption("rest");
    await click("手机");
    await click("保存进度");
    await p.getByRole("button", { name: /存档 1/ }).click();
    assert.equal((await state()).day, initial.day);
    await click("开始自动生活");
    await click("暂停自动生活");
    assert.equal((await state()).day, initial.day);
    await click("休整一周");
    await p.locator(".weekGrid button").nth(2).click();
    await click("清空当天");
    await p.evaluate(() => (WeekView.delay = 25));
    await click("开始自动生活");
    await p.waitForFunction(
      () => document.querySelectorAll(".weekGrid .done").length === 2,
    );
    assert.equal((await state()).day, initial.day + 2);
    await p.reload();
    await click("继续上次游戏");
    assert.equal(await p.locator(".weekGrid .done").count(), 2);
    await click("手动处理");
    await p.getByText(/更多行动/).click();
    await clickById("family");
    await click("确认陪伴");
    await click("结束今天");
    async function clickById(id) {
      await p.locator('[data-action="' + id + '"]').click();
    }
    await click("七天日历");
    assert.equal((await state()).week.done.length, 3);
    await p.evaluate(() => (WeekView.delay = 25));
    await click("继续自动生活");
    await p.getByText("沿用本周安排").waitFor();
    assert.equal((await state()).day, initial.day + 7);
    await click("沿用本周安排");
    assert.equal((await state()).week.done.length, 0);
    await click("休整一周");
    await p.evaluate(() => (WeekView.delay = 300));
    await click("开始自动生活");
    await click("手机");
    await click("保存进度");
    await p.waitForTimeout(400);
    assert.equal((await state()).day, initial.day + 7);
    await p.evaluate(() => {
      const ok = (v, label) => {
        if (!v) throw Error(label);
      };
      const s = restore(localStorage.getItem(autoSlot));
      const clone = structuredClone(s);
      delete clone.week.days; // 旧版单项计划
      clone.cash = 0;
      clone.week.ids[0] = "study";
      ok(Week.inspect(clone).warning.includes("借款"), "借款预警");
      clone.week.ids[0] = "adult";
      ok(Week.inspect(clone).stop, "手动选择");
      clone.week.ids[0] = "shift";
      clone.energy = 0;
      ok(Week.inspect(clone).stop, "行动锁定");
      clone.week.ids[0] = "rest";
      clone.sim.events.pending.push({ day: clone.day + 1, id: "recovery" });
      ok(Week.inspect(clone).warning.includes("延迟"), "到期事件");
      const after = daily(clone, "rest");
      ok(!Week.after(clone, after).includes("复查"), "复查已暂停");
      delete s.week;
      while (!Week.monthEnd(s.day)) applyRoutine(s, "rest");
      s.week = Week.create(s, Week.templates["休整一周"]);
      ok(Week.inspect(s).warning.includes("月末"), "跨月预警");
      const next = daily(s, "rest");
      ok(Week.after(s, next).includes("月末"), "跨月暂停");
      ok(
        JSON.stringify(restore(serialize(next))) === JSON.stringify(next),
        "跨月存档",
      );
      const data = JSON.parse(serialize(next));
      data.week.ids[2] = "inherit";
      ok(!restore(JSON.stringify(data)).week, "非法计划隔离");
    });
    await p.reload();
    await click("继续上次游戏");
    await click("休整一周");
    await p.locator(".weekGrid .today button").click();
    await p.getByLabel("追加活动").selectOption("family");
    await p.getByLabel("陪父亲时长").selectOption("3");
    await p.locator(".planLine").nth(1).getByText("↑").click();
    await click("复制到次日");
    assert.deepEqual((await state()).week.days[1], [
      { id: "family", hours: 3 },
      { id: "rest" },
    ]);
    await p.locator(".planLine").first().getByText("删除").click();
    await click("执行下一项");
    const mid = await state();
    assert.equal(mid.clock.hour, 11);
    await p.reload();
    await click("继续上次游戏");
    await click("执行下一项");
    const end = await state();
    assert.deepEqual(
      end.clock.items.map((x) => x.id),
      ["family", "rest"],
    );
    assert.equal(end.clock.hour, 13);
    await p.evaluate(() => {
      const s = restore(localStorage.getItem(autoSlot));
      if (!Week.inspect(s).night) throw Error("应过夜");
      s.week.days[0].push({ id: "care", hours: 10 });
      if (!Week.inspect(s).stop.includes("只剩")) throw Error("超时");
      s.week.days[0][2].hours = 15;
      if (restore(serialize(s)).week) throw Error("非法时长");
    });
    console.log(
      "OK weekly planner, pause, manual override, resume, debt, events, month-end and saves",
    );
  } finally {
    await browser.close();
  }
}
testWeek();
