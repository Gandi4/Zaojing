const Studio = {
  start(world) {
    create(false);
    const state = startAtDesk(
      startGame({
        ...Object.fromEntries(
          [...box.querySelectorAll("select")].map((x) => [x.name, x.value]),
        ),
        性别: "女",
      }),
    );
    Sandbox.start(state, structuredClone(world));
    play(state);
  },
  home() {
    Atelier.home();
  },
  legacy() {
    box.className = "welcome";
    box.innerHTML =
      "<h2>你的沙盒</h2><p>安排日程，接单经营，或从空白世界开始创作。默认不加载剧情。</p>";
    button("创造世界", () => Workshop.open(undefined, true));
    const built = Workshop.active();
    if (built?.board)
      button("进入世界 · " + built.name, () => {
        create(false);
        const m = box.querySelector("[name=玩法]");
        m.value = "custom";
        m.onchange();
        box.querySelector(".create button").click();
      });
    button("随机赋值", () => create(true));
    button("自定义", () => create(false));
    button("新建 · 读取存档 · 删除存档", () => slots());
    button("人生流程图", () => Journey.open());
    button("沙盒编辑器", () => Workshop.open());
    Hub.node(
      Hub.more(box, "便携版如何卸载？"),
      "p",
      "",
      "关闭游戏后删除便携版 RiverCounty.exe 即可。存档单独保留，可在存档管理中删除。",
    );
    try {
      if (localStorage.getItem(quickSlot))
        button("读取快存", () => loadGame(quickSlot));
      if (localStorage.getItem(autoSlot))
        box
          .querySelector("button")
          .before(button("继续上次游戏", () => loadGame(autoSlot)));
    } catch {
      notice("无法访问自动存档。");
    }
  },
};
