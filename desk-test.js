const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const page = await browser.newPage({
      viewport: { width: 980, height: 820 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      require("url").pathToFileURL(__dirname + "/index.html").href,
    );
    const snap = async (name) => {
      await page.mouse.move(0, 0);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
      if (process.env.DESK_PREVIEW)
        await page.screenshot({
          path: ".cache/" + name + ".png",
          fullPage: true,
        });
    };
    await snap("cover");
    await page.evaluate(() => create(false));
    await page.selectOption("select[name=家庭]", "负债");
    await page.selectOption('select[name="家乡"]', "农村");
    assert.match(await page.locator(".profileNote").innerText(), /学徒/);
    assert.equal(await page.locator("select[name=性别]").count(), 0);
    await snap("profile");
    await page.selectOption("select[name=玩法]", "classic");
    await page.evaluate(() =>
      document.querySelector(".create button, .answers button").click(),
    );

    const act = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await snap("direct");
    await act("手机");
    await snap("phone-home");
    await act("人生流程图");
    await page.locator(".eventNode").first().click();
    await act("进入此进度");
    await snap("chapter");
    await act("自动");
    await act("跳过 »");
    await act("隐藏UI");
    await act("显示界面");
    await act("快存");
    await act("历史");
    await page.keyboard.press("Escape");
    assert.equal(
      await page.evaluate(() => localStorage.getItem(quickSlot)),
      await page.evaluate(() => localStorage.getItem(autoSlot)),
    );
    assert.equal(await page.locator("svg").count(), 0);
    const flow = () => page.getByRole("button", { name: "人生流程图" }).click();
    await act("手机");
    await flow();
    assert.equal(await page.locator(".eventNode").count(), 1);
    await page.getByRole("button", { name: "男", exact: true }).click();
    assert.equal(
      await page.locator(".routes button:disabled").innerText(),
      "男",
    );
    await page.keyboard.press("Escape");
    await act("当前事件");
    await page.evaluate(() => {
      for (let i = 0; i < 4; i++)
        document.querySelector(".create button, .answers button").click();
    });
    await page.locator('[data-action="rest"]').click();
    await snap("today");
    const before = await page.evaluate(() => localStorage.getItem(autoSlot));
    await act("手机");
    await act("设置");
    await act("放大文字");
    await act("放大文字");
    await page.keyboard.press("Escape");
    await flow();
    assert.equal(await page.locator(".taken").count(), 4);
    await page.locator(".eventNode").first().click();
    await page
      .locator(".memory")
      .getByText(/去试工/)
      .waitFor();
    await snap("flow");
    page.once("dialog", (d) => d.accept());
    await act("进入此进度");
    assert.equal(
      await page.evaluate(() => localStorage.getItem(Journey.backup)),
      before,
    );
    await page.locator(".answers button").nth(1).click();
    for (let i = 0; i < 3; i++)
      await page.locator(".answers button").first().click();
    const branch = await page.evaluate(() =>
      restore(localStorage.getItem(autoSlot)),
    );
    assert.equal(branch.sim.job.rank, 0);
    assert.equal(branch.answers.trial, "oddJob");
    await act("手机");
    await flow();
    await page.getByLabel("回看进度").selectOption({ label: "回溯前的进度" });
    page.once("dialog", (d) => d.accept());
    await act("进入此进度");
    await act("手机");
    assert.equal(
      await page.evaluate(() => localStorage.getItem(autoSlot)),
      before,
    );
    await act("日程");
    await page.getByRole("button", { name: "结束今天" }).click();
    assert.match(
      await page.locator('[data-action="shift"]').innerText(),
      /通勤/,
    );
    const tab = (name) =>
      page.locator(".dayNav").getByText(name, { exact: true }).click();
    await tab("工作");
    await page.getByText("劳动合同、病假与权益").click();
    assert.match(
      await page.locator('[data-action="sick"]').innerText(),
      /签劳动合同/,
    );
    await snap("labor");
    await page.locator('[data-action="contract"]').click();
    await act("手机");
    await flow();
    await page
      .locator(".eventNode")
      .filter({ hasText: "签下劳动合同" })
      .waitFor({ timeout: 3000 });
    await page.keyboard.press("Escape");
    await act("日程");
    await tab("成长");
    assert.match(
      await page.locator('[data-action="study"]').innerText(),
      /将借/,
    );
    await page.evaluate(() => {
      const s = restore(localStorage.getItem(autoSlot));
      for (let i = 0; i < 6; i++) applyRoutine(s, "rest");
      WeekView.open = true;
      play(s);
    });
    const raw = await page.evaluate(() => localStorage.getItem(autoSlot));
    await page.getByText("沿用最近七天").click();
    assert.deepEqual(
      await page.evaluate(
        () => restore(localStorage.getItem(autoSlot)).week.ids,
      ),
      Array(7).fill("rest"),
    );
    assert.equal(
      JSON.parse(raw).history.length,
      await page.evaluate(
        () => restore(localStorage.getItem(autoSlot)).history.length,
      ),
    );
    await snap("calendar");
    for (const width of [520, 812, 980, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const name of ["地图", "关系", "手机", "日程"]) {
        await page
          .locator(".hubNav")
          .getByRole("button", { name, exact: true })
          .click();
        await snap(name + width);
      }
    }
    assert.deepEqual(errors, []);
    console.log("OK desk, action hints, weekly repeat, four viewport widths");
  } finally {
    await browser.close();
  }
})();
