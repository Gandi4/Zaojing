// 只调度数值效果。种子随档保存，读档不会重抽。
const Scheduler = {
  rules: [
    {
      id: "fatigue",
      weight: 4,
      cooldown: 12,
      when: (s) => s.energy < 30,
      label: "疲劳 · 健康 −3",
      effect: (s) => {
        s.sim.person.health = clamp(s.sim.person.health - 3);
      },
      follow: "recovery",
    },
    {
      id: "practice",
      weight: 2,
      cooldown: 14,
      when: (s) => s.sim.job.shifts > 0,
      label: "岗位积累 · 动手 +2",
      effect: (s) => {
        s.craft = clamp(s.craft + 2);
      },
    },
    {
      id: "contact",
      weight: 3,
      cooldown: 10,
      when: (s) => s.social >= 50,
      label: "同行联系 · 同行关系 +3",
      effect: (s) => {
        s.sim.job.peers = clamp(s.sim.job.peers + 3);
      },
    },
    {
      id: "recovery",
      label: "疲劳复查",
      effect: (s) => {
        const change = s.energy >= 50 ? 4 : -2;
        s.sim.person.mood = clamp(s.sim.person.mood + change);
        return change > 0 ? " · 心情 +4" : " · 心情 −2";
      },
    },
  ],
  initial(seed) {
    return { rng: seed, last: {}, pending: [], log: [] };
  },
  // 暂停疲劳抽取与复查。旧档只在历史段内沿用原来的随机池。
  clearChecks(s) {
    const q = s.sim.events;
    q.pending = q.pending.filter((x) => x.id !== "recovery");
  },
  run(s, r) {
    const q = s.sim.events;
    q.last[r.id] = s.day;
    const note = r.effect(s) || "";
    q.log.unshift(calendar(s.day).label + " · " + r.label + note);
    q.log.length = Math.min(q.log.length, 20);
    if (r.follow) q.pending.push({ day: s.day + 3, id: r.follow });
  },
  tick(s) {
    const q = s.sim.events;
    const replay = s.history.length <= s.fatigueSteps && s.fatigueSteps > 0;
    if (!replay) this.clearChecks(s);
    while (q.pending.length && q.pending[0].day <= s.day) {
      const next = q.pending.shift();
      this.run(
        s,
        this.rules.find((r) => r.id === next.id),
      );
    }
    const pool = this.rules.filter(
      (r) =>
        (replay || r.id !== "fatigue") &&
        r.weight &&
        r.when(s) &&
        s.day - (q.last[r.id] ?? -Infinity) >= r.cooldown,
    );
    q.rng = (Math.imul(q.rng, 1664525) + 1013904223) >>> 0;
    let draw =
      (q.rng / 4294967296) * pool.reduce((sum, r) => sum + r.weight, 12);
    for (const r of pool)
      if ((draw -= r.weight) < 0) {
        this.run(s, r);
        break;
      }
  },
};
