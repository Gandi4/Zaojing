// 仅负责日程导航与展示。可用性、费用和行动后果均由 Simulation 决定。
const Schedule = {
  page: "工作",
  pages: {
    工作: [
      "shift",
      "work",
      "rest",
      "promote",
      "contract",
      "sick",
      "returnJob",
      "review",
      "peerSupport",
    ],
    成长: ["study", "network", "familySkill"],
    其他工作: ["farm", "shop", "office", "adult"],
    家庭: ["family", "care", "contact", "help", "discuss", "shareCare"],
    财务: [
      "repay",
      "deposit",
      "withdraw",
      "support",
      "receive",
      "inherit",
      "move",
    ],
  },
  organize(s) {
    const actions = Clockwork.actions(s);
    const byId = new Map(actions.map((a) => [a.id, a]));
    const pages = {};
    for (const [name, ids] of Object.entries(this.pages))
      pages[name] = ids.map((id) => byId.get(id)).filter(Boolean);
    const known = new Set(Object.values(pages).flat());
    // 新行动未指定分类时仍可在成长页找到。
    for (const a of actions) if (!known.has(a)) pages.成长.push(a);
    return pages;
  },
  render(s, feedback) {
    const el = (parent, tag, cls, text) => {
      const item = document.createElement(tag);
      item.className = cls;
      item.textContent = text;
      parent.append(item);
      return item;
    };
    if (WeekView.mount(s, el, feedback)) return;
    Business.mount(box, s);
    const pages = this.organize(s);
    const nav = el(box, "nav", "dayNav", "");
    nav.setAttribute("aria-label", "日程分类");
    const grid = el(box, "div", "actions", "");
    const early = calendar(s.day).age < 21;
    const main = early ? ["工作", "成长"] : Object.keys(pages);
    if (!main.includes(this.page)) this.page = "工作";
    const extra = Hub.more(box, "更多行动 · 其他工作、家庭和财务");
    extra.hidden = !early;
    const render = (parent, items) => {
      for (const a of items) {
        const b = el(parent, "button", "", "");
        b.disabled = !!a.locked;
        b.dataset.action = a.id;
        el(b, "strong", "", Clockwork.shortLabel(a.label));
        el(b, "span", "", Guidance.describe(s, a));
        b.onclick = () => this.act(s, a);
      }
    };
    if (s.world?.rules) {
      const custom = Clockwork.actions(s).filter(
        (a) =>
          a.custom &&
          (!s.world.board ||
            Board.here(s).actions.includes(Number(a.id.slice(6)))),
      );
      if (WorldRules.solo(s)) {
        nav.remove();
        extra.remove();
        render(grid, [...custom, ...pages.工作.filter((a) => a.id === "rest")]);
        el(
          box,
          "p",
          "dayNote",
          feedback ||
            "每项每天可做一次，过夜恢复 " + s.world.rules.recovery + " 精力。",
        );
        return;
      }
      pages.成长 = pages.成长.filter((a) => !a.custom);
      pages.工作.unshift(...custom);
    }
    const draw = () => {
      for (const b of nav.children)
        b.setAttribute("aria-pressed", String(b.textContent === this.page));
      grid.replaceChildren();
      const items = pages[this.page];
      if (this.page === "工作") {
        const inJob = (a) =>
          a.custom || ["shift", "work", "rest", "promote"].includes(a.id);
        render(grid, items.filter(inJob));
        const rights = Hub.more(grid, "劳动合同、病假与权益");
        rights.open = false;
        render(
          el(rights, "div", "actions", ""),
          items.filter((a) => !inJob(a)),
        );
      } else if (this.page === "成长") {
        render(
          grid,
          items.filter((a) => !a.route || !a.locked),
        );
        const future = items.filter((a) => a.route && a.locked);
        if (future.length)
          render(
            el(Hub.more(grid, "职业方向与条件"), "div", "actions", ""),
            future,
          );
      } else render(grid, items);
    };
    for (const [name, items] of Object.entries(pages)) {
      if (main.includes(name)) continue;
      el(extra, "strong", "", name);
      const group = el(extra, "div", "actions", "");
      render(group, items);
    }

    for (const name of main) {
      const b = el(nav, "button", "", name);
      b.onclick = () => {
        this.page = name;
        draw();
      };
    }
    draw();
    const note = el(
      box,
      "p",
      "dayNote",
      feedback ||
        "同一天可做多件事。工作和病假合计限一次，结束今天恢复 " +
          (s.world?.rules?.recovery ?? 12) +
          " 精力。",
    );
    note.setAttribute("aria-live", "polite");
  },
  act(s, a) {
    const id = a.id;
    if (
      a.adult &&
      !confirm("确认自愿选择今天的成人性服务工作？取消不会消耗时间。")
    )
      return;
    if (
      id === "inherit" &&
      !confirm("家庭现金将减少同等金额，仅可承接一次。确认领取？")
    )
      return;
    if (Clockwork.parent(id)) return ClockView.visit(s, a);
    const next = Clockwork.apply(structuredClone(s), id, a.hours);
    play(next, Guidance.recap(s, next, a));
  },
};
