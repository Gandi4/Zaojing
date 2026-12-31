const Household = {
  initial(profile) {
    const [cash, debt] = {
      负债: [100, 6000],
      收支相抵: [600, 0],
      有积蓄: [8000, 0],
    }[profile.家庭];
    return {
      cash,
      debt,

      parents: [
        {
          name: "父亲",
          age: 46,
          health: profile.家况 === "父母健康" ? 88 : 62,
          income: 900,
        },
        {
          name: "母亲",
          age: 44,
          health: profile.家况 === "父母健康" ? 86 : 78,
          income: 780,
        },
      ],
      mother: 50,
      report: "尚未结算",
    };
  },
  actions(s) {
    const h = s.sim.home;
    return [
      { id: "care", label: "照料母亲", energy: -10 },
      { id: "support", label: "补贴家用", money: -100, locked: s.cash < 100 },
      {
        id: "receive",
        label: "申请家庭支持",
        money: 100,
        locked: h.cash < 300 || h.mother + s.father < 110,
      },
    ];
  },
  update(s, id) {
    const h = s.sim.home;
    if (id === "family") h.parents[0].health = clamp(h.parents[0].health + 3);
    if (id === "care") {
      h.parents[1].health = clamp(h.parents[1].health + 3);
      h.mother = clamp(h.mother + 5);
    }
    if (id === "support") {
      h.cash += 100;
      h.mother = clamp(h.mother + 3);
    }
    if (id === "receive") {
      h.cash -= 100;
      h.mother = clamp(h.mother - 5);
    }
  },
  income(p, age, legacy = false) {
    if (!legacy) return Balance.parentIncome(p, age);
    return Math.floor(
      p.income * (p.health < 50 ? 0.6 : 1) * (p.age + age - 18 >= 60 ? 0.5 : 1),
    );
  },
  close(s) {
    const h = s.sim.home;
    const income = h.parents.reduce(
      (sum, p) => sum + this.income(p, calendar(s.day).age, s.replayV3),
      0,
    );
    h.cash += income - (s.replayV3 ? 1450 : Balance.familyCost);
    if (s.replayV3) {
      for (const p of h.parents) p.health = clamp(p.health - 1);
    } else Balance.ageParents(s);
    const paid = Math.min(h.debt, Math.max(0, h.cash - 200));
    h.debt += Math.max(0, -h.cash) - paid;
    h.cash = Math.max(0, h.cash - paid);
    h.report =
      "上月收入 ¥" +
      income +
      " · 家用 ¥" +
      Balance.familyCost +
      " · 还款 ¥" +
      paid;
  },
};
