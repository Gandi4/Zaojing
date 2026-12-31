// 玩家定义的独立规则不调用原版职业结算和家庭事件。
const WorldRules = {
  defaults: () => ({
    mode: "叠加",
    rank: "学徒",
    identity: "自由人",
    resource: "材料",
    stock: 0,
    energy: 100,
    craft: 50,
    social: 50,
    recovery: 12,
    monthly: 0,
    actions: [],
  }),
  action: () => ({
    label: "新行动",
    hours: 2,
    money: 0,
    energy: 0,
    craft: 0,
    social: 0,
    stock: 0,
    target: 0,
    reward: 0,
  }),
  validate(r, { need, number, str, keys }) {
    keys(r, Object.keys(this.defaults()));
    need(["独立", "叠加"].includes(r.mode) && Career.jobs.includes(r.rank));
    str(r.identity, 20);
    str(r.resource, 16);
    number(r.stock, 0, 100000);
    for (const k of ["energy", "craft", "social", "recovery"])
      number(r[k], 0, 100);
    number(r.monthly, -100000, 100000);
    need(Array.isArray(r.actions) && r.actions.length <= 40);
    const labels = new Set();
    for (const a of r.actions) {
      const names=Object.keys(this.action());if(a&&Object.hasOwn(a,"product")){names.push("product");number(a.product,-10000,10000)}keys(a,names);
      str(a.label, 24);
      if (labels.has(a.label.trim())) throw Error("自建行动名称不能重复。");
      labels.add(a.label.trim());
      number(a.hours, 1, 14);
      number(a.money, -100000, 100000);
      number(a.stock, -10000, 10000);
      for (const k of ["energy", "craft", "social"]) number(a[k], -100, 100);
      number(a.target, 0, 90);
      number(a.reward, 0, 100000);
    }
  },
  solo: (s) => s.world?.rules?.mode === "独立",
  start(s, r) {
    if (!r) return;
    s.sim.job.rank = Career.jobs.indexOf(r.rank);
    s.stock = r.stock;
    for (const k of ["energy", "craft", "social"]) s[k] = r[k];
  },
  actions(s) {
    return (s.world?.rules?.actions ?? []).map((a, i) => {
      const why = s.world.challenge&&s.product+(a.product??0)<0?s.world.challenge.product+"不足":s.world.challenge&&a.money< -s.cash?"资金不足":
        s.world.board && !Board.here(s).actions.includes(i)
          ? "请前往对应地点"
          : s.stock + a.stock < 0
            ? s.world.rules.resource + "不足"
            : s.energy + a.energy < 0
              ? "精力不足"
              : "";
      return {
        ...a,
        id: "custom" + i,
        custom: true,
        duration: a.hours,
        why,
        locked: !!why,
      };
    });
  },
  jobs(s) {
    const out = {};
    for (const a of this.actions(s))
      if (
        a.target &&
        (!s.world.board ||
          Board.here(s).actions.includes(Number(a.id.slice(6))) ||
          s.order?.id === a.id)
      )
        out[a.id] = {
          action: a.id,
          title: a.label,
          target: a.target,
          reward: a.reward,
          hours: a.hours,
          custom: true,
          detail: "完成 " + a.target + " 次 · 交付奖 ¥" + a.reward,
        };
    return out;
  },
  describe(s, a) {
    return [
      a.hours + "小时",
      a.why ||
        [
          ["现金", a.money],
          ["精力", a.energy],
          ["动手", a.craft],
          ["沟通", a.social],
          [s.world.rules.resource, a.stock],[s.world.challenge?.product,a.product],
        ]
          .filter(([, v]) => v)
          .map(([n, v]) => n + (v > 0 ? "+" : "") + v)
          .join(" · "),
    ]
      .filter(Boolean)
      .join(" · ");
  },
  draw({ state, w, index, form, el, btn, field, persist, draw }) {
    const r = w.rules;
    if (!r) {
      el(
        form,
        "p",
        "",
        "启用自定义规则，可叠加原版系统，或用独立模式从零搭建玩法。",
      );
      btn(form, "启用自定义规则", () => {
        w.rules = this.defaults();
        persist();
        draw();
      });
      return;
    }
    const row = () => el(form, "div", "worldRow");
    if (index === -2) {
      el(form, "strong", "", "资源与经济");
      if (!w.board) {
        const mode = row();
        field(
          mode,
          r,
          "mode",
          "运行方式",
          ["叠加", "独立"].map((x) => [x, x]),
        );
        field(
          mode,
          r,
          "rank",
          "原版职业",
          Career.jobs.map((x) => [x, x]),
        );
        el(
          form,
          "p",
          "",
          "独立模式仅保留自建行动、休息和时间推进，关闭原版工资、生活费与随机事件。叠加模式可与原版玩法一起使用。",
        );
      }
      const names = row();
      if (!w.board) field(names, r, "identity", "独立模式身份", "text", 20);
      field(names, r, "resource", "自定义资源名", "text", 16);
      const grid = row();
      for (const [k, name] of Object.entries({
        stock: "初始资源 0–100000",
        energy: "精力 0–100",
        craft: "动手 0–100",
        social: "沟通 0–100",
        recovery: "过夜恢复 0–100",
        monthly: "每月固定收支 ±100000",
      }))
        field(grid, r, k, name, "number");
      const tools = el(form, "div", "editBar");
      if (!w.board&&!w.challenge)
        btn(tools, "关闭自定义规则", () => {
          if (confirm("移除草稿的角色设置、行动和委托？")) {
            delete w.rules;
            persist();
            draw();
          }
        });
      return;
    }
    const tools = el(form, "div", "editBar");
    btn(tools, "＋ 新建行动", () => {
      if (r.actions.length >= 40) return;
      r.actions.push({
        ...this.action(),
        label: "新行动 " + (r.actions.length + 1),
      });
      persist();
      draw();
      form.scrollTop = form.scrollHeight;
    });
    el(
      form,
      "small",
      "",
      "委托次数大于 0 时自动生成可托管的委托。资源不足会暂停。",
    );
    r.actions.forEach((a, i) => {
      const grid = el(form, "div", "worldChoice");
      field(grid, a, "label", "行动名称", "text", 24);
      for (const [k, name] of Object.entries({
        hours: "耗时 1–14 小时",
        money: "现金 ±100000",
        energy: "精力 ±100",
        craft: "动手 ±100",
        social: "沟通 ±100",
        stock: r.resource + " ±10000",
        target: "委托次数 0–90",
        reward: "交付奖 0–100000",
      }))
        field(grid, a, k, name, "number");
      btn(grid, "删除行动", () => {
        if (confirm("从草稿删除该行动和对应委托？")) {
          r.actions.splice(i, 1);
          state.undo = [];
          for (const tile of w.board?.tiles ?? [])
            tile.actions = tile.actions
              .filter((k) => k !== i)
              .map((k) => (k > i ? k - 1 : k));
          persist();
          draw();
        }
      });
    });
  },
};
