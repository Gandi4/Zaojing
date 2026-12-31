// 展示层只读当前状态。行动是否允许仍由 Simulation 统一判断。
const Guidance = {
  reason(s, a) {
    const {
      job: j,
      person: p,
      home: h,
      labor: l,
      relations: r,
      mobility: m,
    } = s.sim;
    if (a.energy < 0 && (p.health < 30 || p.mood < 20))
      return p.health < 30 ? "健康不足 30，先休息" : "心情不足 20，先休息";
    if (a.energy < 0 && s.energy + a.energy < 0)
      return "还差 " + (-a.energy - s.energy) + " 点精力";
    if (a.route)
      return m.routes?.[a.route] ? "已完成" : "需要更多从业经验或职级";
    if (a.trade)
      return a.id === "office" && p.study < 10
        ? "还需进修 " + (10 - p.study) + " 天"
        : "本月接单已满";
    const why = {
      shift: !j.rank ? "请先入职" : "本月出勤和病假已满 20 天",
      promote: l.former ? "请凭履历重新应聘" : Career.requirement(s),
      contract: l.contract ? "已签约" : "需先入职维修厂",
      sick: !l.contract
        ? "需先签劳动合同"
        : l.sick >= 2
          ? "本月病假已用完"
          : j.shifts + l.sick >= 20
            ? "本月已满 20 天"
            : "健康低于 75 或心情低于 45 可请假",
      returnJob: j.rank ? "已有岗位" : "尚无离职履历",
      work: "本月零工已达 " + Balance.gigs + " 天",
      study: "已完成全部进修",
      review: "当前没有社会压力",
      peerSupport: "当前没有社会压力",
      discuss: "话语权已满，协议有效",
      shareCare: !r.agreement ? "请先协商家庭分工" : "本月共同照护已达 2 次",
      help: "需亲戚关系 50、父亲关系 55",
      familySkill: m.taught ? "已学会" : "父母关系合计需达到 115",
      receive:
        h.cash < 300
          ? "家庭现金不足 ¥300"
          : "父母关系合计需达到 " + (r.agreement ? 95 : 110),
      support: "现金不足 ¥100",
      deposit: "现金不足 ¥100",
      withdraw: "储蓄不足 ¥100",
      repay: s.debt ? "没有可用现金" : "没有借款",
      move: m.next ? "下月已安排搬家" : "搬家需 ¥200",
      inherit: m.inherited
        ? "已领取"
        : calendar(s.day).age < 20
          ? "满 20 岁可领取"
          : "扣除债务和备用金后无余额",
    };
    return why[a.id] || "请查看档案中的条件";
  },
  describe(s, a) {
    if (a.custom) return WorldRules.describe(s, a);
    if (Clockwork.parent(a.id) && !a.locked) return "自选时长 · 每小时精力 −3";
    return (a.hours ? a.hours + "小时 · " : "") + (a.why || this.meta(s, a));
  },
  meta(s, a) {
    if (a.locked) return this.reason(s, a);
    const parts = [];
    const gains = {
      family: "父亲关系",
      care: "母亲关系",
      contact: "亲戚关系",
      network: "同行关系",
      discuss: "家庭话语权",
      peerSupport: "缓解压力",
      review: "缓解压力",
      help: "亲戚关系 −5",
    };
    if (gains[a.id])
      parts.push(
        gains[a.id] +
          (["family", "care", "contact", "network", "discuss"].includes(a.id)
            ? " ↑"
            : ""),
      );
    if (a.id === "shift")
      parts.push(
        "月底 +¥" +
          (Career.wages[s.sim.job.rank] / 20 +
            (s.sim.mobility.routes?.shift ? Paths.routes.shift.bonus : 0)),
      );
    if (a.id === "repay") return "即时还款 ¥" + Math.min(s.cash, s.debt);
    if (a.id === "contract") return "缴费 4% · 通常降低失业风险";
    if (a.id === "study") parts.push("进修 " + s.sim.person.study + "/30");
    if (a.id === "rest" && s.sim.person.health < 100)
      parts.push("健康 +" + Math.min(5, 100 - s.sim.person.health));
    if (a.money)
      parts.push((a.money > 0 ? "+" : "−") + "¥" + Math.abs(a.money));
    if (a.energy) {
      const n = clamp(s.energy + a.energy) - s.energy;
      parts.push(n ? "精力 " + (n > 0 ? "+" : "") + n : "精力已满");
    }
    if (a.money < 0 && -a.money > s.cash)
      parts.push("将借 ¥" + (-a.money - s.cash));
    if (a.id === "shift" || a.commute) {
      const fee = Residence.rates[s.sim.mobility.place].travel;
      if (fee) parts.push("通勤 −¥" + fee);
    }
    return parts.join(" · ") || "耗时 1 天";
  },
  next(s) {
    const { person: p, job: j, labor: l, relations: r } = s.sim;
    if (p.health < 30 || p.mood < 20 || s.energy < 12)
      return "可先休息。每天恢复最多 35 精力、5 健康和 6 心情。";
    if (l.former) return "履历已保留。到「工作」可重新应聘原岗位。";
    if (r.pressure >= 10) return "可在「工作」申请公平复核或寻求同伴支持。";
    if (!j.rank)
      return Career.requirement(s)
        ? "学徒条件 · " + Career.requirement(s)
        : "已满足学徒条件，可在「工作」应聘。";
    if (!Career.requirement(s)) return "已满足晋升条件，前往「工作」申请。";
    let left = 1;
    while (!Week.monthEnd(s.day + left - 1)) left++;
    if (left < 12 - j.shifts - l.sick)
      return "本月还剩 " + left + " 天。结算前可核对手机账单与合同保障。";
    if (j.shifts + l.sick < 12)
      return (
        "本月再出勤 " + (12 - j.shifts - l.sick) + " 天可将失业风险降至零。"
      );
    return "本月岗位已稳定。可安排进修或照护家人。";
  },
  recap(s, n, a) {
    const lines = [];
    for (const [key, delta] of [
      ["现金", n.cash - s.cash],
      ["借款", n.debt - s.debt],
      ["精力", n.energy - s.energy],
      ["健康", n.sim.person.health - s.sim.person.health],
      ["心情", n.sim.person.mood - s.sim.person.mood],
      ["压力", n.sim.relations.pressure - s.sim.relations.pressure],
      ["话语权", n.sim.relations.voice - s.sim.relations.voice],
      ["父亲关系", n.father - s.father],
      ["母亲关系", n.sim.home.mother - s.sim.home.mother],
      ["亲戚关系", n.kin - s.kin],
      ["储蓄", n.sim.savings - s.sim.savings],
      ["动手", n.craft - s.craft],
      ["沟通", n.social - s.social],
      ["师傅", n.sim.job.mentor - s.sim.job.mentor],
      ["同行", n.sim.job.peers - s.sim.job.peers],
      [
        "应发工资",
        calendar(n.day).month === calendar(s.day).month
          ? n.sim.job.earned - s.sim.job.earned
          : 0,
      ],
    ]) {
      if (delta) lines.push(key + (delta > 0 ? "+" : "") + delta);
    }
    if (s.sim.person.study < n.sim.person.study)
      lines.push("进修 " + n.sim.person.study + "/30");
    if (n.sim.labor.losses > s.sim.labor.losses)
      lines.push("已失业，可凭履历重新应聘");
    if (
      n.sim.mobility.trips > s.sim.mobility.trips &&
      Residence.rates[s.sim.mobility.place].travel
    )
      lines.push(
        "已计通勤 ¥" +
          Residence.rates[s.sim.mobility.place].travel +
          "，月底扣除",
      );
    if (n.sim.person.streak >= 5 && n.day > s.day)
      lines.push("连续工作或进修影响身心");
    if (n.sim.events.last.fatigue === n.day && n.day > s.day)
      lines.push("疲劳额外扣除 3 点健康");
    if (n.day !== s.day && Week.monthEnd(s.day)) {
      const entries = n.ledger
        .slice(s.ledger.length)
        .filter((x) => x.day === n.day && (x.amount || x.paid));
      lines.push(
        "月结 " +
          entries.map((x) => x.label + " ¥" + (x.paid || x.amount)).join("、"),
      );
    }
    return (
      Clockwork.shortLabel(a.label) + "　" + (lines.join(" · ") || "已完成")
    );
  },
};
