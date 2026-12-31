// 页面状态只保存在本次会话。业务动作统一走 Schedule.act → daily。
const Hub = {
  reset() {
    this.page = "日程";
    this.place = null;
    this.site = null;
    this.person = null;
    this.app = "桌面";
  },
  node(parent, tag, cls = "", text = "") {
    const item = document.createElement(tag);
    item.className = cls;
    item.textContent = text;
    parent.append(item);
    return item;
  },
  btn(parent, title, click, selected) {
    const b = this.node(parent, "button", "", title);
    b.onclick = click;
    if (selected !== undefined)
      b.setAttribute("aria-pressed", String(selected));
    return b;
  },
  more(parent, title) {
    const d = this.node(parent, "details", "secondary");
    this.node(d, "summary", "", title);
    return d;
  },
  actions(parent, s, ids) {
    const grid = this.node(parent, "div", "hubActions");
    const pool = Clockwork.actions(s);
    for (const id of ids) {
      const a = pool.find((x) => x.id === id);
      if (!a) continue;
      const b = this.btn(grid, a.label.replace("做一天零工", "做零工"), () =>
        Schedule.act(s, a),
      );
      b.disabled = !!a.locked;
      this.node(b, "span", "", Guidance.describe(s, a));
    }
  },
  nav(s, deciding) {
    const bar = this.node(box, "nav", "hubNav");
    bar.setAttribute("aria-label", "主要页面");
    const unread = (
      s.sim && !WorldRules.solo(s) ? Phone.messages(s) : []
    ).filter((x) => !s.readMail?.includes(x.key)).length;
    for (const name of deciding || WorldRules.solo(s)
      ? ["日程", "手机"]
      : ["日程", "地图", "关系", "手机"]) {
      const b = this.btn(
        bar,
        name,
        () => {
          this.page = name;
          this.app = "桌面";
          play(s);
        },
        this.page === name,
      );
      if (deciding && name === "日程") b.textContent = "当前事件";
      b.setAttribute("aria-label", b.textContent);
      if (name === "手机" && unread) this.node(b, "sup", "", String(unread));
    }
  },
  render(s, feedback) {
    const root = this.node(box, "div", "hubBody");
    if (feedback)
      this.node(root, "p", "dayNote", feedback).setAttribute(
        "aria-live",
        "polite",
      );
    if (this.page === "地图") CountyMap.render(root, s);
    if (this.page === "关系") People.render(root, s);
    if (this.page === "手机") Phone.render(root, s);
  },
};
Hub.reset();
