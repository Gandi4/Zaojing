// 按日结算，独立累计熟练度，不替换维修厂职级。
const Trades = {
  catalog: [
    {
      id: "farm",
      title: "农务",
      base: 78,
      energy: -20,
      limit: 18,
      skill: "craft",
    },
    {
      id: "shop",
      title: "门店销售",
      base: 85,
      energy: -15,
      limit: 20,
      skill: "social",
      commute: true,
    },
    {
      id: "office",
      title: "文员",
      base: 112,
      energy: -12,
      limit: 20,
      skill: "social",
      commute: true,
      study: 10,
    },
    {
      id: "adult",
      title: "成人性服务（自愿）",
      base: 160,
      energy: -22,
      limit: 10,
      adult: true,
    },
  ],
  actions(s) {
    const m = s.sim.mobility;
    return this.catalog
      .filter((t) => !t.adult || calendar(s.day).age >= 18)
      .map((t) => {
        const days = m.skills[t.id] ?? 0,
          used = m.counts[t.id] ?? 0;
        const grade = days >= 120 ? 2 : days >= 30 ? 1 : 0;
        const bonus = t.skill ? Math.floor(s[t.skill] / 10) * 2 : 0;
        const local =
          t.commute && m.place === "县城"
            ? 20
            : t.id === "farm" && m.place === "农村"
              ? 15
              : 0;
        const lockedStudy = s.sim.person.study < (t.study ?? 0);
        return {
          id: t.id,
          trade: true,
          commute: t.commute,
          adult: t.adult,
          label:
            t.title +
            " · " +
            ["入门", "熟练", "资深"][grade] +
            " " +
            used +
            "/" +
            t.limit +
            (lockedStudy ? " · 需中职" : ""),
          money: t.base + bonus + local + grade * 20,
          energy: t.energy,
          ...(t.skill ? { [t.skill]: 1 } : {}),
          locked: used >= t.limit || lockedStudy,
        };
      });
  },
  update(s, a) {
    if (!a.trade) return;
    const m = s.sim.mobility;
    m.skills[a.id] = (m.skills[a.id] ?? 0) + 1;
    m.counts[a.id] = (m.counts[a.id] ?? 0) + 1;
  },
};
