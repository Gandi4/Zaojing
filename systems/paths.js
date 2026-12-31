const Paths = {
  routes: {
    shift: { title: "维修带教师傅", bonus: 30, energy: 0 },
    work: { title: "独立接单", bonus: 20, energy: 3 },
    farm: { title: "合作社经营", bonus: 30, energy: 5 },
    shop: { title: "门店带班", bonus: 35, energy: 2 },
    office: { title: "业务主管", bonus: 45, energy: 1 },
    adult: { title: "转岗培训", bonus: 0, energy: 0 },
  },
  actions(s) {
    const m = s.sim.mobility;
    return Object.entries(this.routes)
      .filter(([id]) => id !== "adult" || m.skills.adult)
      .map(([id, r]) => {
        const needed = id === "shift" ? 480 : id === "adult" ? 30 : 180;
        const days =
          id === "shift" ? s.sim.job.experience : (m.skills[id] ?? 0);
        const needsRank = id === "shift" && s.sim.job.rank < 3;
        return {
          id: "path-" + id,
          route: id,
          label:
            r.title +
            (m.routes?.[id]
              ? " · 已完成"
              : " · " +
                days +
                "/" +
                needed +
                " 天" +
                (needsRank ? " · 需高级技工" : "")),
          energy: -12,
          locked: !!m.routes?.[id] || needsRank || days < needed,
        };
      });
  },
  adjust(s, a) {
    if (a.id === "shift" || !s.sim.mobility.routes?.[a.id]) return a;
    const r = this.routes[a.id];
    return { ...a, money: a.money + r.bonus, energy: a.energy + r.energy };
  },
  update(s, a) {
    const skills = s.sim.mobility.skills;
    if (a.id === "work") skills.work = (skills.work ?? 0) + 1;
    if (a.id === "shift" && s.sim.mobility.routes?.shift)
      s.sim.job.earned += this.routes.shift.bonus;
    if (!a.route) return;
    const m = s.sim.mobility;
    m.routes ??= {};
    m.routes[a.route] = true;
    if (a.route === "adult") {
      s.sim.person.study = Math.max(10, s.sim.person.study);
      s.social = clamp(s.social + 5);
    }
    Labor.record(s, "职业发展 · " + this.routes[a.route].title);
  },
};
