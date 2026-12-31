// 用区域按钮选择目的地。查看地点免费，通勤沿用 Residence 的月结规则。
const CountyMap = {
  districts: {
    农村: [
      ["田地", "农务按日计酬，住在农村每天多 15 元。", ["farm"], ["path-farm"]],
      [
        "家中",
        "照护与协商可以改善家庭关系。",
        ["family", "care"],
        ["discuss", "shareCare", "familySkill"],
      ],
      [
        "亲戚家",
        "走访可以增加亲戚关系与沟通能力。",
        ["contact", "help"],
        ["support", "receive"],
      ],
    ],
    县城: [
      [
        "维修厂",
        "上班按当日职级计薪，月底发放。",
        ["shift", "promote", "returnJob"],
        ["contract", "sick", "path-shift"],
      ],
      [
        "商业街",
        "门店按日结算，零工有每月接单上限。",
        ["shop", "work"],
        ["path-shop", "path-work"],
      ],
      [
        "职校",
        "进修累计 10 天取得中职学历，30 天取得职业专科学历。",
        ["study", "network"],
        [],
      ],
      ["办公区", "文员需要中职或以上学历。", ["office"], ["path-office"]],
      [
        "办事大厅",
        "出现社会压力时可申请公平复核。",
        ["review", "peerSupport"],
        [],
      ],
    ],
  },
  render(root, s) {
    const m = s.sim.mobility,
      area = Hub.place ?? m.place;
    const map = Hub.node(root, "div", "countyMap");

    for (const key of Object.keys(this.districts)) {
      Hub.btn(
        map,
        key === "农村" ? "柳湾村" : "县城",
        () => {
          Hub.place = key;
          Hub.site = null;
          play(s);
        },
        key === area,
      );
    }
    Hub.node(
      root,
      "p",
      "subline",
      "现居" +
        m.place +
        " · 浏览免费 · " +
        (m.place === "农村"
          ? "维修厂、门店、文员每次出勤通勤 ¥6，月底扣除"
          : "在县城工作无进城通勤费"),
    );
    const row = Hub.node(root, "div", "hubTabs");
    const sites = this.districts[area];
    const [title, desc, ids, more] =
      sites.find((x) => x[0] === Hub.site) ?? sites[0];
    for (const [name] of sites)
      Hub.btn(
        row,
        name,
        () => {
          Hub.site = name;
          play(s);
        },
        name === title,
      );
    Hub.node(root, "p", "", desc);
    Hub.actions(
      root,
      s,
      ids.filter((id) => id !== "returnJob" || s.sim.labor.former),
    );
    const d = Hub.more(root, "更多操作与居住成本");
    if (more.length) Hub.actions(d, s, more);
    const r = Residence.rates[area];
    Hub.node(
      d,
      "p",
      "",
      "本区住房 ¥" +
        r.rent +
        " · 餐食 ¥" +
        r.food +
        " / 月。" +
        (m.next ? "下月迁至" + m.next : "搬迁次月生效。"),
    );
    if (area !== m.place) Hub.actions(d, s, ["move"]);
  },
};
