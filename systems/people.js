const People = {
  list(s) {
    const { job: j, home: h, relations: r } = s.sim;
    return [
      ...h.parents.map((p, i) => ({
        name: p.name,
        score: i ? h.mother : s.father,
        group: "家人",
        desc:
          p.age +
          calendar(s.day).age -
          18 +
          " 岁 · 健康 " +
          p.health +
          " · 月收入 ¥" +
          Household.income(p, calendar(s.day).age),
        ids: [i ? "care" : "family", "discuss"],
        more: ["shareCare", "support", "receive", "familySkill"],
        detail:
          "家庭话语权 " +
          r.voice +
          " · 分工协议剩余 " +
          r.agreement +
          " 月。话语权达到 55 后可协商分工。",
      })),
      {
        name: "亲戚",
        score: s.kin,
        group: "家庭圈",
        desc: "亲戚关系达到 50 且父亲亲密度达到 55，可请家人分担家务。",
        ids: ["contact", "help"],
        more: [],
        detail: "沟通达到 60 后，走访亲戚能增加更多关系值。",
      },
      {
        name: "师傅",
        score: j.mentor,
        group: "工作",
        desc: "出勤会提高师傅关系。当前累计出勤 " + j.experience + " 天。",
        ids: ["shift", "network"],
        more: ["promote", "returnJob"],
        detail: "沟通达到 65 时，维护同行关系也能增进师傅关系。",
      },
      {
        name: "同行",
        score: j.peers,
        group: "工作圈",
        desc: "同行关系达到 40 可增强同伴支持效果，达到 50 可提高零工收入。",
        ids: ["network", "peerSupport"],
        more: ["review"],
        detail:
          "当前社会压力 " +
          r.pressure +
          "/30。同行关系每月自然下降 1 点，降至 10 后停止。",
      },
    ];
  },
  render(root, s) {
    const data = this.list(s);
    const who = data.find((x) => x.name === Hub.person) ?? data[0];
    const wrap = Hub.node(
      root,
      "div",
      "contacts" + (Hub.person ? " picked" : ""),
    );
    const list = Hub.node(wrap, "div", "roster");
    for (const x of data) {
      const b = Hub.btn(
        list,
        x.name,
        () => {
          Hub.person = x.name;
          play(s);
        },
        x === who,
      );
      Hub.node(b, "span", "", String(x.score));
    }
    const pane = Hub.node(wrap, "div", "personCard");
    Hub.btn(pane, "‹ 全部联系人", () => {
      Hub.person = null;
      play(s);
    }).className = "goBack";
    Hub.node(pane, "h3", "", who.name + " · " + who.group);
    Hub.node(pane, "p", "subline", "关系 " + who.score + " / 100");
    const meter = Hub.node(pane, "progress");
    meter.max = 100;
    meter.value = who.score;
    meter.setAttribute("aria-label", who.name + "关系");
    Hub.node(pane, "p", "", who.desc);
    Hub.actions(pane, s, who.ids);
    const more = Hub.more(pane, "关系详情与更多互动");
    Hub.node(more, "p", "", who.detail);
    if (who.more.length) Hub.actions(more, s, who.more);
  },
};
