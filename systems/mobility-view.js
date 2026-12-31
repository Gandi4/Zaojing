function mobilityPanels(s) {
  const m = s.sim.mobility,
    r = Residence.rates[m.place];
  const mean = Math.round(
    m.months.reduce((a, b) => a + b, 0) / Math.max(1, m.months.length),
  );
  panel("居住地 · " + m.place + " · 本月生活费 ¥" + Residence.cost(s), [
    "住房 ¥" +
      r.rent +
      " · 餐食 ¥" +
      r.food +
      " · 通勤 " +
      m.trips +
      " 天 × ¥" +
      r.travel,
    "维修厂、门店和文员出勤计通勤。农村农务每天多 15 元，县城门店和文员每天多 20 元。" +
      (m.next ? "下月迁至" + m.next : "搬家需 200 元，次月生效。"),
  ]);
  panel("经济阶层 · " + (Mobility.levels[m.level] ?? "首月结算后评估"), [
    "个人净资产 ¥" +
      (s.cash + s.sim.savings - s.debt) +
      " · 近 " +
      m.months.length +
      " 个月平均劳动收入 ¥" +
      mean,
    "阶层升降使心情变化 3 点。每月末按净资产、当地生活费和近三个月劳动收入重新评估。净资产为负时承压。稳定、积累、充足分别要求结余覆盖 2、6、24 个月，月收入达到支出的 1、1.3、2 倍。",
    ...m.changes,
  ]);
  panel("家庭传承与职业经历", [
    m.taught
      ? "已学习家传手艺。"
      : "父母关系合计达到 115 可学习一次家传手艺，动手提高 8 点。",
    m.inherited
      ? "已承接 ¥" + m.inherited
      : "满 20 岁可一次性承接家庭扣除债务与 3000 元备用金后的一半。当前可分配份额 ¥" +
        Mobility.share(s),
    "按日职业累计 30、120 天分别提升一级，每级日薪增加 20 元。可每天重新选职业。",
    ...Trades.catalog
      .filter((t) => m.skills[t.id])
      .map((t) => t.title + " · " + m.skills[t.id] + " 天"),
  ]);
}
