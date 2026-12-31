// 平衡参数仅作用于 v4 新行动。旧档回放时由 engine.js 临时切换。
const Balance = {
  promotion: [0, 60, 300],
  gigs: 12,
  familyCost: 1450,
  gigPay(s) {
    const j = s.sim.job;
    return 55 + Math.floor(s.craft / 10) * 3 + (j.peers >= 50 ? 10 : 0);
  },
  adjust(s, a) {
    if (s.replayV3) return a;
    const { job, person, home } = s.sim;
    if (a.id === "work")
      return {
        ...a,
        money: this.gigPay(s),
        locked: a.locked || (job.gigs ?? 0) >= this.gigs,
      };
    if (a.id === "rest") return { ...a, energy: person.health < 45 ? 28 : 35 };
    if (a.id === "help")
      return {
        ...a,
        energy: home.parents.some((p) => p.health < 45) ? 25 : 45,
      };
    if (a.id === "shift" && person.health < 50) return { ...a, energy: -16 };
    return a;
  },
  beforeDay(s, a) {
    const { job, person } = s.sim;
    if (a.id === "work") job.gigs = (job.gigs ?? 0) + 1;
    const hard = a.trade || ["shift", "work", "study"].includes(a.id);
    person.streak = hard ? (person.streak ?? 0) + 1 : 0;
    if (person.streak >= 5) {
      person.health = clamp(person.health - 2);
      person.mood = clamp(person.mood - 2);
    }
    if (a.id === "network" && s.social >= 65)
      job.mentor = clamp(job.mentor + 2);
  },
  forecast(s) {
    const { job } = s.sim;
    const beforeDebt =
      s.cash + job.earned + Labor.adjustment(s) - Residence.cost(s);
    const due = s.due !== null && s.due <= calendar(s.day).month ? s.debt : 0;
    const payment = Math.min(due, Math.max(0, beforeDebt));
    return {
      payment,
      cash: Math.max(0, beforeDebt - payment),
      borrow: Math.max(0, -beforeDebt),
    };
  },
  close(s) {
    const { job, person, home } = s.sim;
    job.gigs = 0;
    if (home.debt > 0) person.mood = clamp(person.mood - 2);
    if (s.debt > 1200) person.mood = clamp(person.mood - 3);
    if (job.peers > 10) job.peers -= 1;
  },
  parentIncome(p, age) {
    const retired = p.age + age - 18 >= 60;
    const capacity = 1 - Math.max(0, 60 - p.health) / 150;
    return Math.round(p.income * (retired ? 0.7 : capacity));
  },
  ageParents(s) {
    const date = calendar(s.day);
    for (const p of s.sim.home.parents) {
      const age = p.age + date.age - 18;
      if (date.month % (age >= 60 ? 3 : 6) === 1) if (p.health > 25) p.health--;
    }
  },
};
