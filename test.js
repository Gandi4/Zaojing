const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const url = require("url").pathToFileURL(__dirname + "/index.html").href;

async function test() {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const context = await browser.newContext();
    context.setDefaultTimeout(4000);
    let p = await context.newPage();
    const click = (name) => p.getByRole("button", { name }).click();
    const check = (text) => p.getByText(text).first().waitFor();
    const phone = async (name) => {
      await p.getByRole("button", { name: "手机", exact: true }).click();
      await click(name);
    };
    const begin = async () => {
      await p.selectOption("select[name=玩法]", "classic");
      await click("开始生活");
      assert.equal(await p.locator(".eventCard,.rail,.gameBar").count(), 0);
      await phone("人生流程图");
      await p.locator(".eventNode").first().click();
      p.once("dialog", (d) => d.accept());
      await click("进入此进度");
      p.removeAllListeners("dialog");
    };
    await p.goto(url);
    await click("读取存档");
    assert.equal(await p.locator(".saveRow").count(), 6);
    await click("存档 6");
    assert.equal(await p.locator("select[name=家况]").inputValue(), "父母健康");
    await begin();
    await click("去试工");
    await check("赶集的早晨");
    await click("一起逛早市");
    await click("一起署名");
    await click("带上小板凳");
    await check("电影海报");
    await phone("保存进度");
    p.once("dialog", (d) => d.accept());
    await click("存档 6");
    await phone("设置");
    await click("换个出身");
    await click("读取存档");
    await click("存档 6");
    await check("电影海报");
    await phone("设置");
    await click("换个出身");
    await click("读取存档");
    p.once("dialog", (d) => d.dismiss());
    await click("删除第 6 格");
    p.once("dialog", (d) => d.accept());
    await click("删除第 6 格");
    assert.equal(
      await p.evaluate(() => localStorage.getItem(slot + ".6")),
      null,
    );
    await click("返回");
    await click("随机赋值");
    await p.selectOption("select[name=家况]", "父亲受伤");
    await begin();
    await click("先在附近");
    await click("请护工");
    await click("一起署名");
    await check("放榜那天");
    await check("候补名单");
    await phone("设置");
    await click("换个出身");
    await click("自定义");
    await p.selectOption("select[name=家庭]", "负债");
    await p.selectOption("select[name=家乡]", "农村");
    await p.selectOption("select[name=家况]", "父亲受伤");
    await begin();
    await click("去试工");
    await phone("个人档案");
    await check("借款 ¥80");
    await click("当前事件");
    const switchTo = async (sex) => {
      await phone("人生流程图");
      await p.getByRole("button", { name: sex, exact: true }).click();
      await p.keyboard.press("Escape");
      await click("当前事件");
    };
    const saved = await p.evaluate(() => localStorage.getItem(autoSlot));
    await switchTo("男");
    await check("我出护工费");
    await p.reload();
    await click("继续上次游戏");
    await check("我出护工费");
    await switchTo("女");
    await check("自己陪床");
    const same = await p.evaluate((raw) => {
      const a = restore(raw),
        b = restore(localStorage.getItem(autoSlot));
      return (
        a.day === b.day &&
        a.cash === b.cash &&
        a.energy === b.energy &&
        a.debt === b.debt &&
        currentEvent(a).id === currentEvent(b).id
      );
    }, saved);
    assert(same);
    await p.evaluate((raw) => play(restore(raw)), saved);
    await click("自己陪床");
    await phone("保存进度");
    await click("存档 1");
    await check("已保存在");
    await p.close();
    p = await context.newPage();
    await p.goto(url);
    await click("读取存档");
    await click("存档 1");
    await check("名单上的名字");
    await phone("个人档案");
    await check("借款 ¥80");
    await click("当前事件");
    await click("一起署名");
    await check("病房里的电话");
    await click("亲自送");
    await check("入职通知");
    await phone("个人档案");
    await check("借款 ¥120");
    await click("日程");
    await check("复诊");
    const prior = await p.evaluate(() => localStorage.getItem(autoSlot));
    const tab = (name) =>
      p.locator(".dayNav").getByRole("button", { name, exact: true }).click();
    assert.deepEqual(await p.locator(".dayNav button").allTextContents(), [
      "工作",
      "成长",
    ]);
    const shown = new Set();
    for (const name of ["成长", "工作"]) {
      await tab(name);
      for (const id of await p
        .locator("[data-action]")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.action)))
        shown.add(id);
    }
    const expected = await p.evaluate(() =>
      Simulation.actions(restore(localStorage.getItem(autoSlot))).map(
        (a) => a.id,
      ),
    );
    assert.deepEqual([...shown].sort(), expected.sort());
    assert.equal(await p.evaluate(() => localStorage.getItem(autoSlot)), prior);
    p.once("dialog", (d) => d.dismiss());
    await p.getByText(/更多行动/).click();
    await click("成人性服务");
    assert.equal(await p.evaluate(() => localStorage.getItem(autoSlot)), prior);
    await tab("工作");
    await p.getByText("劳动合同、病假与权益").click();
    await p.locator('[data-action="contract"]').click();
    assert.equal(
      await p.locator(".dayNav [aria-pressed=true]").innerText(),
      "工作",
    );
    await check("签劳动合同　");
    await p.reload();
    await click("继续上次游戏");
    await phone("个人档案");
    await p.locator("summary").filter({ hasText: "查看档案" }).click();
    await check("已签约 · 保障");
    await p.reload();
    await click("读取存档");
    await click("存档 1");
    await click("一起署名");
    await click("亲自送");
    await click("做零工");
    await phone("保存进度");
    await click("存档 2");
    await check("已保存在");
    await phone("设置");
    await click("换个出身");
    await click("读取存档");
    await click("存档 2");
    await phone("个人档案");
    await check("可用款 ¥73");
    await click("日程");
    await p.getByText(/更多行动/).click();
    await click("用余款还债");
    await phone("个人档案");
    await check("借款 ¥47");
    await click("日程");
    await p.reload();
    await click("继续上次游戏");
    await phone("个人档案");
    await check("借款 ¥47");
    await click("日程");
    await phone("设置");
    await click("换个出身");
    await click("读取存档");
    await click("存档 1");
    await check("名单上的名字");
    await p.evaluate(() => {
      const assert = (v) => {
        if (!v) throw Error("模拟测试失败");
      };
      const old = { ...JSON.parse(localStorage.getItem(slot)), version: 1 };
      let s = restore(JSON.stringify(old));
      assert(s.day === 3 && s.debt === 80 && s.father === 60);
      s = choose(choose(s, "sign"), "escort");
      assert(s.day === 5 && s.father === 66 && s.debt === 120);
      s = daily(s, "work");
      while (calendar(s.day).month === 7) s = daily(s, "rest");
      assert(s.cash === 0 && s.debt === 527 && s.due === 8);
      s = daily(s, "work");
      while (calendar(s.day).month === 8) s = daily(s, "rest");
      assert(s.debt === 934 && s.cash === 0);
      s = daily(s, "help");
      assert(s.kin === 45);
      assert(calendar(365).age === 19 && calendar(364).age === 18);
      assert(JSON.stringify(restore(serialize(s))) === JSON.stringify(s));
      for (const bad of [
        { ...old, version: 99 },
        { ...old, history: [["visit", "escort"]] },
      ]) {
        let failed = false;
        try {
          restore(JSON.stringify(bad));
        } catch {
          failed = true;
        }
        assert(failed);
      }
    });

    await p.evaluate(systemChecks);
    const count = await p.evaluate(() => {
      let n = 0;
      function visit(state) {
        const event = currentEvent(state);
        if (!event) {
          if (
            serialize(restore(serialize(state))) !== serialize(state) ||
            !state.outcome ||
            JSON.stringify(restore(serialize(state))) !== JSON.stringify(state)
          )
            throw Error("存档回放失败");
          n++;
          return;
        }
        for (const c of event.choices(state.profile))
          visit(choose(state, c.id));
      }
      function profiles(i, s) {
        const key = Object.keys(fields)[i];
        if (!key) return visit(startGame(s));
        for (const v of fields[key]) profiles(i + 1, { ...s, [key]: v });
      }
      profiles(0, {});
      return n;
    });
    assert.equal(count, 2304);
    console.log("OK", count, "paths");
  } finally {
    await browser.close();
  }
}
test();

function systemChecks() {
  const check = (ok, label) => {
    if (!ok) throw Error(label);
  };
  const data = JSON.parse(localStorage.getItem(slot));
  const old = {
    version: 2,
    profile: data.profile,
    history: [
      ...data.history,
      ["list", "sign"],
      ["visit", "escort"],
      ["@day", "work"],
      ...Array(30).fill(["@day", "rest"]),
    ],
  };
  let s = restore(JSON.stringify(old));
  check(s.debt === 30 && s.cash === 0, "旧档跨月");
  check(s.sim.job.rank === 1, "入职");
  const doDay = (id) => {
    while (s.energy < 30 || s.sim.person.mood < 25 || s.sim.person.health < 35)
      s = daily(s, "rest");
    s = daily(s, id);
  };
  for (let i = 0; i < 12; i++) doDay("shift");
  check(s.sim.job.earned === 1080, "工资");
  for (let i = 0; i < 10; i++) doDay("study");
  while (s.sim.job.experience < 60)
    doDay(s.sim.job.shifts >= 20 ? "rest" : "shift");
  doDay("promote");
  check(s.sim.job.rank === 2, "晋升");
  for (let i = 0; i < 20; i++) doDay("study");
  for (let i = 0; i < 15; i++) doDay("network");
  while (s.sim.job.experience < 300)
    doDay(s.sim.job.shifts >= 20 ? "rest" : "shift");
  while (s.sim.job.peers < 50) doDay("network");
  doDay("promote");
  check(s.sim.job.rank === 3, "高级技工");
  doDay("care");
  doDay("support");
  doDay("deposit");
  doDay("withdraw");
  check(s.sim.home.mother === 58 && s.sim.savings === 0, "家庭及储蓄");
  check(s.sim.events.log.length > 0, "事件");
  check(
    JSON.stringify(restore(serialize(s))) === JSON.stringify(s),
    "迁移重放",
  );
  const q = s.sim.events;
  q.pending = [];
  q.last = {};
  q.rng = 1972;
  s.energy = 10;
  s.social = 0;
  s.sim.job.shifts = 0;
  Scheduler.run(s, Scheduler.rules[0]);
  let day = s.day;
  for (let i = 0; i < 5; i++) {
    s.day++;
    Scheduler.tick(s);
  }
  check(q.last.recovery === undefined && q.last.fatigue === day, "延迟与冷却");
}
