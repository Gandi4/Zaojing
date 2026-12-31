const Simulation = {
  init(s) {
    s.sim = {
      labor: Labor.initial(s),
      relations: Relations.initial(),
      mobility: Mobility.initial(s),
      savings: 0,
      person: Person.initial(),
      home: Household.initial(s.profile),
      job: Career.initial(s),
      events: Scheduler.initial(s.seed),
    };
  },
  groups(s) {
    return [
      ["日常与休息", routines(s)],
      ["职业与进修", [...Person.actions(s), ...Career.actions(s)]],
      ...(s.classic
        ? []
        : [
            ["按日职业", Trades.actions(s)],
            ["迁居与传承", Mobility.actions(s)],
          ]),
      ...(s.oldLabor
        ? []
        : [
            ["劳动保障", Labor.actions(s)],
            ["家庭协商与社会支持", Relations.actions(s)],
            ["长期职业发展", Paths.actions(s)],
          ]),
      ["家庭与储蓄", [...Household.actions(s), ...Economy.actions(s)]],
    ].map(([name, list]) => [name, list.map((a) => this.availability(s, a))]);
  },
  actions(s) {
    if (s.world?.rules) {
      const custom = WorldRules.actions(s);
      if (WorldRules.solo(s))
        return [...custom, { id: "rest", label: "休息", energy: 35 }];
      return [...custom, ...this.groups(s).flatMap(([, list]) => list)];
    }
    return this.groups(s).flatMap(([, list]) => list);
  },
  availability(s, a) {
    a = Balance.adjust(s, a);
    if (!s.oldLabor) {
      a = Paths.adjust(s, a);
      const { labor: l, job: j, home: h, relations: r } = s.sim;
      if (a.id === "shift" && j.shifts + l.sick >= 20) a.locked = true;
      if (a.id === "receive" && r.agreement)
        a.locked = h.cash < 300 || s.father + h.mother < 95;
      if (a.id === "promote" && l.former) a.locked = true;
    }
    const p = s.sim.person;
    const tired = a.energy < 0 && (p.health < 30 || p.mood < 20);
    return {
      ...a,
      locked: a.locked || tired || s.energy + (a.energy ?? 0) < 0,
    };
  },
  step(s, a) {
    if (!s.replayV3) Balance.beforeDay(s, a);
    this.effects(s, a);
    advance(s, a.label, a);
    Scheduler.tick(s);
  },
  effects(s, a) {
    if (!s.classic) {
      Mobility.update(s, a);
      Trades.update(s, a);
    }
    if (!s.oldLabor) {
      Labor.update(s, a);
      Relations.update(s, a.id);
      Paths.update(s, a);
    }
    Person.update(s, a);
    Household.update(s, a.id);
    Career.update(s, a.id);
    Economy.update(s, a.id);
  },
};
