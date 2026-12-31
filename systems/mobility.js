// 住处与出身分开。搬家从下月生效，避免月底搬家改写当月支出。
const Residence = {
  rates: {
    县城: { rent: 420, food: 360, travel: 0 },
    农村: { rent: 180, food: 300, travel: 6 },
  },
  cost(s) {
    if (s.classic) return Economy.cost;
    const m = s.sim.mobility,
      r = this.rates[m.place];
    return r.rent + r.food + r.travel * m.trips;
  },
  actions(s) {
    const m = s.sim.mobility;
    const target = m.place === "农村" ? "县城" : "农村";
    return [
      {
        id: "move",
        target,
        label: "下月迁至" + target,
        money: -200,
        locked: !!m.next || s.cash < 200,
      },
    ];
  },
};
const Mobility = {
  levels: ["负债承压", "收支紧张", "生活稳定", "有积累", "资产充足"],
  initial(s) {
    return {
      place: s.profile.家乡,
      next: null,
      trips: 0,
      income: 0,
      months: [],
      level: null,
      changes: [],
      inherited: 0,
      taught: false,
      skills: {},
      counts: {},
    };
  },
  grade(s) {
    const m = s.sim.mobility,
      cost = Residence.cost(s);
    const net = s.cash + s.sim.savings - s.debt;
    const recent =
      m.months.reduce((a, b) => a + b, 0) / Math.max(1, m.months.length);
    if (net < 0) return 0;
    if (net >= cost * 24 && recent >= cost * 2) return 4;
    if (net >= cost * 6 && recent >= cost * 1.3) return 3;
    if (net >= cost * 2 && recent >= cost) return 2;
    return 1;
  },
  share(s) {
    const h = s.sim.home;
    return Math.floor(Math.max(0, h.cash - h.debt - 3000) / 2);
  },
  actions(s) {
    const m = s.sim.mobility,
      amount = this.share(s);
    return [
      ...Residence.actions(s),
      {
        id: "familySkill",
        label: "学习家传手艺（一次）",
        craft: 8,
        energy: -10,
        locked: m.taught || s.father + s.sim.home.mother < 115,
      },
      {
        id: "inherit",
        label: "承接家庭积蓄（一次）",
        money: amount,
        locked: !!m.inherited || !amount || calendar(s.day).age < 20,
      },
    ];
  },
  update(s, a) {
    const m = s.sim.mobility;
    if (a.id === "familySkill") m.taught = true;
    if (a.id === "move") m.next = a.target;
    if (a.id === "inherit") {
      s.sim.home.cash -= a.money;
      m.inherited = a.money;
    }
    if (a.id === "shift" || a.commute) m.trips++;
    if (a.id === "work" || a.trade) m.income += a.money;
  },
  close(s, wage) {
    const m = s.sim.mobility;
    m.months.push(m.income + wage);
    if (m.months.length > 3) m.months.shift();
    const level = this.grade(s);
    if (m.level !== null && level !== m.level)
      s.sim.person.mood = clamp(
        s.sim.person.mood + Math.sign(level - m.level) * 3,
      );
    if (level !== m.level) {
      m.changes.unshift(calendar(s.day - 1).label + " · " + this.levels[level]);
      m.changes.length = Math.min(12, m.changes.length);
      m.level = level;
    }
    m.place = m.next ?? m.place;
    m.next = null;
    m.income = 0;
    m.trips = 0;
    m.counts = {};
  },
};
