// 地块只存作品数据，位置与已交谈的节点随玩家操作重放。
const Board = {
  types: ["草地", "水面", "道路", "树林", "商店", "工坊", "人物", "地点"],
  tile(kind = "草地") {
    return { kind, name: "", actions: [], talk: null, need: 0 };
  },
  empty() {
    return { start: 17, tiles: Array.from({ length: 35 }, () => this.tile()) };
  },
  make() {
    const w = Sandbox.blank();
    w.name = "新世界";
    w.cash = 300;
    w.rules = { ...WorldRules.defaults(), mode: "独立" };
    w.board = this.empty();
    return w;
  },
  validate(w, { need, number, keys }) {
    const b = w.board;
    keys(b, ["start", "tiles"]);
    number(b.start, 0, 34);
    need(
      w.rules?.mode === "独立" &&
        Array.isArray(b.tiles) &&
        b.tiles.length === 35,
    );
    const reachable = new Set(),
      areas = new Set();
    b.tiles.forEach((t, i) => {
      keys(t, ["kind", "name", "actions", "talk", "need"]);
      need(
        this.types.includes(t.kind) &&
          typeof t.name === "string" &&
          t.name.length <= 20,
      );
      number(t.need, 0, 100000);
      need(
        Array.isArray(t.actions) &&
          t.actions.length <= 40 &&
          new Set(t.actions).size === t.actions.length,
      );
      for (const a of t.actions) {
        number(a, 0, w.rules.actions.length - 1);
        areas.add(a);
      }
      if (t.talk !== null) {
        number(t.talk, 0, w.nodes.length - 1);
        reachable.add(t.talk);
      }
      if (t.kind === "水面") need(!t.actions.length && t.talk === null);
    });
    if (b.tiles[b.start].kind === "水面" || b.tiles[b.start].need)
      throw Error("请将起点设在无资源要求的陆地。");
    if (areas.size < w.rules.actions.length)
      throw Error("还有行动没放到地图上。选中地块后勾选对应行动。");
    const connected = this.reach(b, b.start, Infinity);
    if (
      b.tiles.some(
        (t, i) => (t.actions.length || t.talk !== null) && !connected.has(i),
      )
    )
      throw Error("有互动地点被水面隔开，请修一条路。");
    return reachable;
  },
  reach(b, start, stock) {
    const seen = new Set([start]);
    for (const p of seen)
      for (const q of [p - 7, p + 7, p - 1, p + 1]) {
        const t = b.tiles[q];
        if (
          !t ||
          t.kind === "水面" ||
          t.need > stock ||
          Math.abs((q % 7) - (p % 7)) > 1
        )
          continue;
        seen.add(q);
      }
    return seen;
  },
  here(s) {
    return s.world.board.tiles[s.pos];
  },
  walk(s, i) {
    if (
      !s.world?.board ||
      Sandbox.pending(s) ||
      !this.reach(s.world.board, s.pos, s.stock).has(i) ||
      s.pos === i
    )
      throw Error("无法到达");
    s.pos = i;
    s.history.push(["@walk", i]);
    return s;
  },
  talk(s, id) {
    if (
      !s.world?.board ||
      s.scene ||
      this.here(s).talk !== id ||
      id === null ||
      s.spoken.includes(id)
    )
      throw Error("当前对话不可用");
    s.spoken.push(id);
    s.history.push(["@talk", id]);
    Sandbox.queue(s, id);
    return s;
  },
  grid(root, b, selected, click, active) {
    const grid = Hub.node(root, "div", "landGrid");
    b.tiles.forEach((t, i) => {
      const label = t.name || t.kind;
      const cell = Hub.btn(grid, label, () => click(i), i === selected);
      cell.dataset.land = t.kind;
      cell.dataset.cell = i;
      cell.title =
        "第 " +
        (Math.floor(i / 7) + 1) +
        " 行，第 " +
        ((i % 7) + 1) +
        " 列 · " +
        label +
        (t.need ? " · 需资源 " + t.need : "");
      if (active && !active.has(i)) cell.disabled = true;
      const marks = [
        active ? (i === selected ? "所在" : "") : i === b.start ? "起点" : "",
        t.talk !== null ? "对话" : "",
        t.actions.length ? "行动 " + t.actions.length : "",
      ].filter(Boolean);
      if (marks.length) Hub.node(cell, "small", "", marks.join(" "));
    });
    return grid;
  },
  scene(root, s, update) {
    const b = s.world.board,
      t = this.here(s);
    this.grid(
      root,
      b,
      s.pos,
      (i) => {
        if (i !== s.pos) update(this.walk(structuredClone(s), i));
      },
      this.reach(b, s.pos, s.stock),
    );
    const strip = Hub.node(root, "div", "editBar landStrip");
    Hub.node(strip, "strong", "", t.name || t.kind);
    if (t.talk !== null) {
      const done = s.spoken.includes(t.talk);
      Hub.btn(strip, done ? "已交谈" : s.scene ? "等待当前事件" : "交谈", () =>
        update(this.talk(structuredClone(s), t.talk)),
      ).disabled = done || !!s.scene;
    }
    if (!t.actions.length && t.talk === null)
      Hub.node(strip, "small", "", "选择有行动或对话的地块");
  },
  trial(w, parent) {
    let state = Sandbox.start(
      startAtDesk(
        startGame(
          {
            ...Object.fromEntries(
              Object.entries(fields).map(([k, v]) => [k, v[0]]),
            ),
            家况: "父母健康",
          },
          42,
        ),
      ),
      w,
    );
    const d = Hub.node(parent, "dialog", "journey worldTrial");
    d.onclose = () => d.remove();
    const render = (s) => {
      state = s;
      d.replaceChildren();
      const head = Hub.node(d, "div", "journeyHead");
      Hub.node(head, "strong", "", "试玩 · " + Sandbox.status(s));
      Hub.btn(head, "返回建造", () => d.close());
      Hub.node(
        d,
        "p",
        "",
        "第 " +
          (s.day - 4) +
          " 天 · " +
          Clockwork.today(s).hour +
          ":00　试玩不写入存档",
      );
      if(s.world.challenge){Challenge.show(d,s,()=>{d.close();Board.trial(w,parent)},()=>d.close());if(Challenge.result(s))return}if (Sandbox.pending(s)) {
        const e = Sandbox.event(s);
        Hub.node(d, "h3", "", e.title);
        Hub.node(d, "p", "", e.body);
        for (const c of e.choices)
          Hub.btn(d, c.label, () => render(Sandbox.choose(s, c.id)));
        return;
      }
      if(w.board)this.scene(d,s,render);
      const tools = Hub.node(d, "div", "editBar");
      for (const a of Clockwork.actions(s)) {
        if (w.board&&a.custom && !this.here(s).actions.includes(Number(a.id.slice(6))))
          continue;
        Hub.btn(tools, a.label + " · " + Guidance.describe(s, a), () =>
          render(Clockwork.apply(s, a.id, a.hours)),
        ).disabled = !!a.locked;
      }
      Hub.btn(tools, "结束今天", () => render(Clockwork.finish(s)));
    };
    render(state);
    d.showModal();
  },
};
