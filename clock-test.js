const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage();
    await p.goto(require("url").pathToFileURL(__dirname + "/index.html").href);
    await p.evaluate(() => {
      create(false);
      document.querySelector(".create button").click();
    });
    await p.getByText(/更多行动/).click();
    await p.locator('[data-action="family"]').click();
    await p.selectOption("dialog select", "3");
    await p.getByText("确认陪伴").click();
    await p.reload();
    await p.getByText("继续上次游戏").click();
    assert.equal(
      await p.evaluate(
        () => restore(localStorage.getItem(autoSlot)).clock.hour,
      ),
      11,
    );
    await p.evaluate(() => {
      const check = (v, msg) => {
        if (!v) throw Error(msg);
      };
      const round = (s) => {
        const r = restore(serialize(s));
        check(
          JSON.stringify(s) === JSON.stringify(r),
          "replay " + s.chapter?.stage,
        );
      };
      function start(place = "农村", hired = true) {
        const profile = Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [k, v[0]]),
        );
        profile.家乡 = place;
        profile.家庭 = "有积蓄";
        let s = startGame(profile, 42);
        for (const id of [
          hired ? "attend" : "oddJob",
          "stay",
          "sign",
          "escort",
        ])
          s = choose(s, id);
        return s;
      }
      let s = start();
      let day = s.day;
      Clockwork.apply(s, "rest", 2);
      Clockwork.apply(s, "shift", 8);
      Clockwork.apply(s, "care", 4);
      check(
        s.clock.hour === 22 &&
          s.day === day &&
          s.sim.job.shifts === 1 &&
          s.sim.mobility.trips === 1,
        "clock",
      );
      round(s);
      const energy = s.energy;
      s = Clockwork.finish(s);
      check(
        s.day === day + 1 && s.energy === Math.min(100, energy + 12),
        "recovery",
      );
      round(s);
      for (const route of ["stay", "neighbor", "delay", "homeCare"]) {
        let t = start("农村", route !== "homeCare");
        const pick = (id) => {
          Chapter.apply(t, id);
          round(t);
        };
        pick("begin");
        pick(route);
        if (route === "delay") pick("appointmentCare");
        check(t.sim.labor.sick === 0, "no sick");
        if (route === "neighbor")
          check(t.chapter.favor === 1 && t.sim.mobility.trips === 1, "favor");
        else check(t.sim.home.cash === 7970, "family cost");
        pick("receipt");
        t = Clockwork.finish(t);
        pick("move");
        const cash = t.cash;
        while (!Chapter.pending(t)) t = Clockwork.finish(t);
        check(
          t.sim.mobility.place === "县城" &&
            t.profile.家乡 === "农村" &&
            t.cash <= cash,
          "move",
        );
        pick("finish");
        t = Clockwork.finish(t);
        pick("review");
        check(t.clock.hour === 9 && t.sim.relations.reviews === 1, "C");
        t = Clockwork.finish(Clockwork.finish(t));
        pick("return");
      }
    });
    console.log("OK hours, overnight, exact saves, A/B/C and settlement");
  } finally {
    await browser.close();
  }
})();
