const Economy = {
  cost: 600,
  actions(s) {
    return [
      { id: "deposit", label: "转入储蓄", money: -100, locked: s.cash < 100 },
      {
        id: "withdraw",
        label: "取出储蓄",
        money: 100,
        locked: s.sim.savings < 100,
      },
    ];
  },
  update(s, id) {
    if (id === "deposit") s.sim.savings += 100;
    if (id === "withdraw") s.sim.savings -= 100;
  },
  close(s) {
    const { job, person } = s.sim;
    const wage = job.earned;
    if (job.earned) settle(s, "出勤工资", job.earned);
    if (!s.oldLabor) {
      Labor.close(s);
      Relations.close(s);
    }
    job.earned = job.shifts = 0;
    settle(s, "个人生活费", -Residence.cost(s));
    if (s.debt) person.mood = clamp(person.mood - 5);
    if (!s.classic) Mobility.close(s, wage);
    Household.close(s);
    if (!s.replayV3) Balance.close(s);
  },
};
