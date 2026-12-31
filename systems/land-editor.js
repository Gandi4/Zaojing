const LandEditor = {
  draw({ w, form, el, btn, field, persist, go, valid, state }) {
    const b = w.board,
      t = b.tiles[state.cell];
    const top = el(form, "div", "editBar");
    btn(top, "▶ 试玩世界", () =>
      valid((v) => Board.trial(v, form.closest("dialog"))),
    );
    btn(top, "设为起点", () => {
      b.start = state.cell;
      persist();
      go(-4);
    });
    btn(top, "撤销绘制", () => {
      if (state.undo.length) {
        w.board = state.undo.pop();
        persist();
        go(-4);
      }
    }).disabled = !state.undo.length;
    const tools = el(form, "div", "brushes");
    for (const name of ["选择", ...Board.types, "擦除"])
      btn(
        tools,
        name,
        () => {
          state.brush = name;
          go(-4);
        },
        name === state.brush,
      );
    const area = el(form, "div", "landArea");
    const redraw = (i) => {
      state.cell = i;
      if (state.brush !== "选择") {
        state.undo.push(structuredClone(b));
        if (state.undo.length > 40) state.undo.shift();
        if (state.brush === "擦除" || state.brush === "水面")
          b.tiles[i] = Board.tile(state.brush === "擦除" ? "草地" : "水面");
        else b.tiles[i].kind = state.brush;
        persist();
      }
      go(-4);
    };
    const cells = Board.grid(area, b, state.cell, redraw);
    const info = el(area, "div", "landInfo");
    el(
      info,
      "strong",
      "",
      t.kind +
        " · " +
        ((state.cell % 7) + 1) +
        " 列 " +
        (Math.floor(state.cell / 7) + 1) +
        " 行",
    );
    if (t.kind === "水面") {
      el(info, "p", "", "水面无法通行。选择道路画笔即可架桥。");
      return;
    }
    const name = field(info, t, "name", "地点或人物名", "text", 20);
    name.addEventListener(
      "input",
      () =>
        (cells.children[state.cell].firstChild.textContent = t.name || t.kind),
    );
    field(info, t, "need", "进入所需" + w.rules.resource, "number");
    field(info, t, "talk", "交谈触发", [
      [null, "无"],
      ...w.nodes.map((n, i) => [i, n.title]),
    ]).onchange = () => go(-4);
    const add = el(info, "div", "editBar");
    btn(add, "写对话", () => {
      if (t.talk === null) {
        if (w.nodes.length >= 60) return;
        t.talk =
          w.nodes.push({
            title: t.name || "新对话",
            body: "",
            delay: 0,
            choices: [{ label: "返回", money: 0, craft: 0, next: null }],
          }) - 1;
        persist();
      }
      go(t.talk);
    });
    btn(add, "加行动", () => {
      if (w.rules.actions.length >= 40) return;
      const i =
        w.rules.actions.push({
          ...WorldRules.action(),
          label: (t.name || t.kind) + " " + (w.rules.actions.length + 1),
        }) - 1;
      t.actions.push(i);
      state.undo = [];
      persist();
      go(-3);
      form.scrollTop = form.scrollHeight;
    });
    w.rules.actions.forEach((a, i) => {
      const label = el(info, "label", "bindAction", a.label);
      const x = el(label, "input");
      x.type = "checkbox";
      x.checked = t.actions.includes(i);
      x.onchange = () => {
        t.actions = x.checked
          ? [...t.actions, i]
          : t.actions.filter((k) => k !== i);
        persist();
        go(-4);
      };
    });
    el(
      form,
      "small",
      "",
      "先选画笔再点格子。用“选择”查看地点，勾选可做的行动。水面阻挡通行，交谈入口每局触发一次。",
    );
  },
};
