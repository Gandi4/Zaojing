const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "msedge" });
  const p = await b.newPage({ viewport: { width: 980, height: 820 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.setDefaultTimeout(4500);
  try {
    await p.goto(require("url").pathToFileURL(__dirname + "/index.html").href);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const raw = () => p.evaluate(() => localStorage.getItem(autoSlot));
    await click("沙盒编辑器");
    await click("经典原版文案");
    await p.locator(".scriptForm input").first().fill("试工新标题");
    await click("保存草稿");
    assert.equal(await raw(), null);
    assert.match(await p.locator(".scriptPreview").innerText(), /试工新标题/);
    await p.reload();
    await click("沙盒编辑器");
    await click("经典原版文案");
    assert.equal(
      await p.locator(".scriptForm input").first().inputValue(),
      "试工新标题",
    );
    assert.equal(
      await p.evaluate(() => ScriptEditor.read()["trial.女"].published),
      undefined,
    );
    await click("发布到本机");
    await click("玩家模式");
    await click("返回");
    await p.evaluate(() => {
      create(false);
      document.querySelector("select[name=玩法]").value = "classic";
      document.querySelector(".create button").click();
    });
    assert.equal(
      await p.evaluate(
        () =>
          restore(
            JSON.stringify({
              ...JSON.parse(localStorage.getItem(autoSlot)),
              version: 10,
            }),
          ).day,
      ),
      5,
    );
    const trials = await p.evaluate(() =>
      ["local", "mentor"].map((id) => {
        let s = restore(localStorage.getItem(autoSlot));
        Business.accept(s, id);
        s.week = Business.plan(s);
        for (let i = 0; i < 25 && !s.order.complete; i++) {
          const x = Week.inspect(s);
          if (!x.a) throw Error(x.stop);
          s = x.night
            ? Clockwork.finish(s)
            : Clockwork.apply(s, x.a.id, x.a.hours);
        }
        const r = restore(serialize(s));
        return [
          r.order.count,
          r.order.complete,
          r.cash === s.cash,
          r.craft === s.craft,
          r.sim.job.mentor === s.sim.job.mentor,
        ];
      }),
    );
    assert.deepEqual(trials, [
      [4, true, true, true, true],
      [5, true, true, true, true],
    ]);
    await click("接单并自动工作");
    await click("暂停自动生活");
    await p.reload();
    await click("继续上次游戏");
    await p.evaluate(() => (WeekView.delay = 5));
    await click("托管到交付");
    await p.waitForFunction(
      () => restore(localStorage.getItem(autoSlot)).order?.complete,
    );
    const check = () =>
      p.evaluate(() => {
        const s = restore(localStorage.getItem(autoSlot));
        return [
          s.order.count,
          s.cash,
          s.history.filter((x) => x[0] === "@order").length,
          s.day,
        ];
      });
    const result = await check();
    assert.equal(result[1], 480);
    assert.equal(result[0], 10);
    assert.equal(result[2], 1);
    assert(result[3] > 11);
    await p.reload();
    await click("继续上次游戏");
    assert.deepEqual(await check(), result);
    await click("手机");
    await click("人生流程图");
    await p.locator(".eventNode").first().click();
    await click("进入此进度");
    assert.match(await p.locator("body").innerText(), /试工新标题/);
    const before = await raw();
    await click("手机");
    await click("人生流程图");
    await click("编辑模式");
    p.once("dialog", (d) => d.accept());
    await click("恢复原文");
    assert.doesNotMatch(
      await p.locator(".scriptPreview").innerText(),
      /试工新标题/,
    );
    assert.equal(await raw(), before);
    assert.deepEqual(errors, []);
    console.log("business OK");
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(0, 600));
    throw e;
  } finally {
    await b.close();
  }
})();
