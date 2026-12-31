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
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log("PAGEERROR", e.message);
    });
    page.on("dialog", (d) => d.accept());
    const click = async (name) => {
      await page.getByRole("button", { name, exact: true }).first().click();
      await page.waitForTimeout(480);
    };
    const choose = async (label) => {
      await page
        .getByRole("button", { name: new RegExp("^" + label) })
        .first()
        .click();
      await page.waitForTimeout(480);
    };
    await page.goto(url);
    await page.evaluate(() => {
      const p = Loom.project();
      p.id = "qa-gallery-test";
      p.name = "双结局图鉴测试";
      p.version = 1;
      p.source = "我的发布";
      p.author = "测试作者";
      p.clock = "无";
      p.open = "start";
      p.items = [{ id: "mark", name: "选择标记", unit: "个", value: 0 }];
      const left = Loom.recipe("向左", "", 0, "mark", 1);
      left.next = "leftEnd";
      const right = Loom.recipe("向右", "", 0, "mark", 2);
      right.next = "rightEnd";
      p.nodes = [
        {
          id: "start",
          name: "开场",
          speaker: "",
          text: "往哪走？",
          options: [left, right],
          next: "shop",
        },
        {
          id: "leftEnd",
          name: "晨光",
          speaker: "",
          text: "你走向晨光。",
          options: [],
          next: "end",
        },
        {
          id: "rightEnd",
          name: "晚风",
          speaker: "",
          text: "你走向晚风。",
          options: [],
          next: "end",
        },
      ];
      p.goals = [
        {
          ...Loom.recipe("向左的晨光"),
          day: 1,
          test: [{ item: "mark", op: "等于", value: 1 }],
        },
        {
          ...Loom.recipe("向右的晚风"),
          day: 1,
          test: [{ item: "mark", op: "等于", value: 2 }],
        },
      ];
      new Loom.Shelf(localStorage).update((d) => {
        d.books[p.id + "@1"] = p;
      });
    });
    await click("创作中心");
    await click("浏览作品");
    await click("我的发布");
    let card = page
      .locator("section.card")
      .filter({ hasText: "双结局图鉴测试" })
      .filter({
        has: page.getByRole("button", { name: "查看详情", exact: true }),
      });
    assert.equal(await card.count(), 1);
    await card.getByRole("button", { name: "查看详情", exact: true }).click();
    assert.match(
      await page.locator(".endingGallery").innerText(),
      /已发现 0 个.*作者设 2 个结局目标/,
    );
    await click("新开一局");
    await choose("向左");
    await page
      .getByRole("heading", { name: "向左的晨光", exact: true })
      .waitFor();
    assert.match(
      await page.locator(".endingSummary").innerText(),
      /已发现 1 个结局.*作者设 2 个结局目标/,
    );
    assert.match(
      await page.locator("main").innerText(),
      /新结局已收入结局图鉴/,
    );
    let found = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("zj.1")).endings["qa-gallery-test"]
          .found,
    );
    assert.deepEqual(
      found.map((x) => x.name),
      ["向左的晨光"],
    );
    await click("菜单");
    await click("保存并回作品详情");
    let gallery = await page.locator(".endingGallery").innerText();
    assert.match(gallery, /已发现 1 个.*作者设 2 个结局目标/);
    assert.match(gallery, /向左的晨光/);
    assert.match(gallery, /首次收录/);
    await click("新开一局");
    await choose("向右");
    await page
      .getByRole("heading", { name: "向右的晚风", exact: true })
      .waitFor();
    assert.match(
      await page.locator(".endingSummary").innerText(),
      /已发现 2 个结局/,
    );
    found = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("zj.1")).endings["qa-gallery-test"]
          .found,
    );
    assert.deepEqual(
      found.map((x) => x.name).sort(),
      ["向右的晚风", "向左的晨光"].sort(),
    );
    await click("菜单");
    await click("保存并回作品详情");
    gallery = await page.locator(".endingGallery").innerText();
    assert.match(gallery, /已发现 2 个.*作者设 2 个结局目标/);
    assert.match(gallery, /向右的晚风/);
    assert.match(gallery, /向左的晨光/);
    await click("新开一局");
    await choose("向左");
    await page
      .getByRole("heading", { name: "向左的晨光", exact: true })
      .waitFor();
    assert.match(
      await page.locator(".endingSummary").innerText(),
      /已发现 2 个结局/,
    );
    assert.equal(
      await page
        .locator("main")
        .getByText("新结局已收入结局图鉴。", { exact: true })
        .count(),
      0,
    );
    found = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("zj.1")).endings["qa-gallery-test"]
          .found,
    );
    assert.equal(found.length, 2, "重复到达同一结局不应重复计入");
    await click("菜单");
    await click("保存并回作品详情");
    await page.reload();
    assert.match(
      await page.locator(".hero").innerText(),
      /结局图鉴 · 已发现 2 个/,
    );
    await click("创作中心");
    await click("浏览作品");
    await click("我的发布");
    card = page
      .locator("section.card")
      .filter({ hasText: "双结局图鉴测试" })
      .filter({
        has: page.getByRole("button", { name: "查看详情", exact: true }),
      });
    await card.getByRole("button", { name: "查看详情", exact: true }).click();
    gallery = await page.locator(".endingGallery").innerText();
    assert.match(gallery, /已发现 2 个.*作者设 2 个结局目标/);
    await page.screenshot({
      path: require("node:path").join(
        require("node:os").tmpdir(),
        "zj-ending-gallery.png",
      ),
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      "PASS ending gallery: two named endings across runs, no duplicates, persisted on home and detail",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
