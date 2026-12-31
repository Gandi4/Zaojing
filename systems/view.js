function simulationPanels(s) {
  const { person: p, job: j, home: h, events: q } = s.sim;
  panel(
    "成长 · " +
      Person.education(p) +
      " · 健康 " +
      p.health +
      " · 心情 " +
      p.mood,
    [
      "进修 " + p.study + "/30 天，10 天取得中职学历，30 天取得职业专科学历。",
      "自律 " +
        p.discipline +
        " · 外向 " +
        p.outgoing +
        "。自律达到 65 提高进修效率，外向达到 60 提高同行联系效率。",
      "健康低于 30 或心情低于 20 时，需要先休息。精力低于 20 会损害健康。",
    ],
  );
  workPanels(s);
  mobilityPanels(s);
  const forecast = Balance.forecast(s);
  panel("月末预计结余 ¥" + forecast.cash + " · 新借 ¥" + forecast.borrow, [
    "按当前出勤和现金计算，不含后续行动。月末预计还款 ¥" +
      forecast.payment +
      "，储蓄不会自动取出。",
    "连续工作或进修 " +
      (p.streak ?? 0) +
      " 天。健康低于 50 时，出勤消耗 16 点精力。父母任一人健康低于 45 时，家人分担家务只能恢复 25 点精力。",
    "同行关系每月下降 1 点，最低自然降至 10。沟通达到 65 后维护同行关系也能提高师傅关系。",
  ]);
  panel("职业 · " + Career.jobs[j.rank] + " · 本月应发 ¥" + j.earned, [
    "月薪 ¥" +
      Career.wages[j.rank] +
      "，每月按 20 天折算。本月出勤 " +
      j.shifts +
      "/20 天，累计 " +
      j.experience +
      " 天。",
    "师傅关系 " + j.mentor + " · 同行关系 " + j.peers,
    "本月零工 " +
      (j.gigs ?? 0) +
      "/" +
      Balance.gigs +
      " 天，同行关系达到 50 时每天多赚 10 元。连续工作或进修第 5 天起，健康与心情额外下降。",
    "职业条件 · " +
      (s.sim.labor.former
        ? "请凭履历重新应聘"
        : Career.requirement(s) || "已满足，可以申请"),
    "个人储蓄 ¥" +
      s.sim.savings +
      " · 每月生活费 ¥" +
      Residence.cost(s) +
      "。月末先发工资，再扣生活费和到期债务。",
  ]);
  panel("家庭账目 · 现金 ¥" + h.cash + " · 负债 ¥" + h.debt, [
    ...h.parents.map(
      (m, i) =>
        m.name +
        " · " +
        (m.age + calendar(s.day).age - 18) +
        " 岁 · 健康 " +
        m.health +
        " · 关系 " +
        (i ? h.mother : s.father) +
        " · 月收入 ¥" +
        Household.income(m, calendar(s.day).age),
    ),
    h.report,
    "父母健康低于 60 会影响劳动收入，60 岁起领取原收入的七成。家庭有债务时，每月心情额外下降 2 点。",
    "家庭保留 200 元周转金，结余优先偿债。家庭现金达到 300 元且父母关系合计达到 110 可申请支持，有协议时仅需 95。",
  ]);
  panel("日常变化 · " + (q.log[0] || "暂无记录"), [
    ...q.pending.map((x) => calendar(x.day).label + " · 待结算"),
    ...q.log,
  ]);
}
