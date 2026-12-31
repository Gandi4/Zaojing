// 共享作品只接受有界的纯数据。运行中使用随存档冻结的版本。
const Sandbox = {
  blank: () => ({
    format: "rivercounty-1",
    name: "自由沙盒",
    cash: null,
    bonus: 100,
    goal: "无",
    target: 0,
    nodes: [],
  }),
  check(w) {
    function need(ok) {
      if (!ok) throw Error("作品格式错误，请检查名称、数值范围及后续节点。");
    }
    const number = (v, min, max) =>
      need(Number.isInteger(v) && v >= min && v <= max);
    const str = (v, n) =>
      need(typeof v === "string" && v.trim() && v.length <= n);
    const keys = (o, names) =>
      need(
        o &&
          typeof o === "object" &&
          !Array.isArray(o) &&
          Object.keys(o).length === names.length &&
          names.every((k) => Object.hasOwn(o, k)),
      );
    const schema = Object.keys(this.blank());
    if (w && Object.hasOwn(w, "rules")) {
      schema.push("rules");
      WorldRules.validate(w.rules, { need, str, keys, number });
    }
    if (w && Object.hasOwn(w, "board")) schema.push("board");
    if(w&&Object.hasOwn(w,"challenge")){schema.push("challenge");Challenge.check(w,{need,number,str,keys})}if(!w.challenge&&w.rules?.actions.some(a=>a.product))throw Error("第二资源需要启用计时挑战");keys(w,schema);
    need(w.format === "rivercounty-1");
    str(w.name, 40);
    if (w.cash !== null) number(w.cash, 0, 100000);
    number(w.bonus, 0, 500);
    need(["无", "净资产", "动手", "沟通"].includes(w.goal));
    number(
      w.target,
      w.goal === "无" ? 0 : 1,
      ["动手", "沟通"].includes(w.goal) ? 100 : 1000000,
    );
    need(Array.isArray(w.nodes) && w.nodes.length <= 60);
    const reached = w.board
      ? Board.validate(w, { need, number, keys })
      : new Set([0]);
    w.nodes.forEach((n, i) => {
      keys(n, ["title", "body", "delay", "choices"]);
      str(n.title, 60);
      str(n.body, 1000);
      number(n.delay, 0, 365);
      need(
        Array.isArray(n.choices) &&
          n.choices.length >= 1 &&
          n.choices.length <= 4,
      );
      for (const c of n.choices) {
        keys(c, ["label", "money", "craft", "next"]);
        str(c.label, 60);
        number(c.money, -10000, 10000);
        number(c.craft, -100, 100);
        if (c.next !== null) {
          number(c.next, i + 1, w.nodes.length - 1);
          if (reached.has(i)) reached.add(c.next);
        }
      }
      if (!reached.has(i))
        throw Error("第 " + (i + 1) + " 个节点还没有连入任何分支。");
    });
    return w;
  },
  start(s, w) {
    s.world = structuredClone(this.check(w));
    WorldRules.start(s, w.rules);if(w.challenge)s.product=w.challenge.initial;
    if (w.cash !== null) settle(s, "沙盒起始资金调整", w.cash - s.cash);
    if (w.board) {
      s.pos = w.board.start;
      s.spoken = [];
    }
    this.queue(s, !w.board && w.nodes.length ? 0 : null);
    return s;
  },
  queue(s, index) {
    s.scene =
      index === null
        ? null
        : { index, due: s.day + s.world.nodes[index].delay };
  },
  pending(s) {
    return !!s.scene && s.day >= s.scene.due;
  },
  event(s) {
    const n = s.world.nodes[s.scene.index];
    return {
      ...n,
      choices: n.choices.map((c, i) => ({
        ...c,
        id: String(i),
        label:
          c.label +
          (c.money ? "　¥" + (c.money > 0 ? "+" : "") + c.money : "") +
          (c.craft ? "　动手 " + (c.craft > 0 ? "+" : "") + c.craft : "") +
          (s.cash + c.money < 0 ? "　将借 ¥" + (-s.cash - c.money) : ""),
      })),
    };
  },
  choose(s, id) {
    if (!this.pending(s)) throw Error("事件未到期");
    const e = this.event(s),
      c = e.choices.find((x) => x.id === id);
    if (!c) throw Error("找不到选项");
    s.history.push(["@scene", id]);
    advance(s, e.title, { days: 0, money: c.money, craft: c.craft });
    this.queue(s, c.next);
    return s;
  },
  status(s) {
    const w = s.world;
    const v =
      w.goal === "动手"
        ? s.craft
        : w.goal === "沟通"
          ? s.social
          : s.cash + (s.sim.savings || 0) - s.debt;
    return (
      w.name +
      (w.rules
        ? "　" +
          (WorldRules.solo(s) && !w.board ? w.rules.identity + " · " : "") +
          (w.challenge?w.challenge.product+" "+s.product+" · ":"")+w.rules.resource +
          " " +
          s.stock +
          " · ¥" +
          s.cash +
          " · 精力 " +
          s.energy
        : "") +
      (w.goal === "无"
        ? ""
        : "　" +
          w.goal +
          " " +
          v +
          " / " +
          w.target +
          (v >= w.target ? "　目标达成" : "")) +
      (s.scene ? "　距事件 " + (s.scene.due - s.day) + " 天" : "")
    );
  },
};
