// 岚国游戏规则。每月用独立随机序列结算，避免影响原事件抽取。
const Labor = {
  initial(s) {
    return {
      rng: s.seed,
      contract: false,
      sick: 0,
      absent: 0,
      former: 0,
      losses: 0,
      insured: 0,
      benefits: 0,
      log: [],
    };
  },
  record(s, text) {
    const log = s.sim.labor.log;
    log.unshift(calendar(s.day).label + " · " + text);
    log.length = Math.min(12, log.length);
  },
  risk(s) {
    const { job: j, labor: l } = s.sim;
    if (!j.rank) return 0;
    const n = j.shifts + l.sick;
    if (!n && l.absent >= 2) return 100;
    const risk = n >= 12 ? 0 : n >= 6 ? 8 : n ? 18 : 35;
    return l.contract ? Math.ceil(risk / 2) : risk;
  },
  actions(s) {
    const { job: j, labor: l, person: p } = s.sim;
    return [
      { id: "contract", label: "签劳动合同", locked: !j.rank || l.contract },
      {
        id: "sick",
        label: "带薪病假（半薪）",
        energy: 30,
        locked:
          !l.contract ||
          l.sick >= 2 ||
          j.shifts + l.sick >= 20 ||
          (p.health >= 75 && p.mood >= 45),
      },
      {
        id: "returnJob",
        label: "凭履历重新应聘",
        energy: -10,
        locked: !!j.rank || !l.former,
      },
    ];
  },
  update(s, a) {
    const { job: j, labor: l, person: p } = s.sim;
    if (a.id === "contract") {
      l.contract = true;
      this.record(s, "已签约，出勤工资的 4% 用于保障。");
    }
    if (a.id === "sick") {
      l.sick++;
      j.earned += Career.wages[j.rank] / 40;
      p.health = clamp(p.health + 8);
      p.mood = clamp(p.mood + 6);
    }
    if (a.id === "returnJob") {
      j.rank = l.former;
      l.former = 0;
      l.benefits = 0;
      this.record(s, "重新入职 · " + Career.jobs[j.rank]);
    }
    if (a.id === "promote") {
      l.benefits = 0;
      l.former = 0;
    }
  },
  adjustment(s) {
    const { job: j, labor: l } = s.sim;
    if (!j.rank && l.benefits) return 400;
    return l.contract ? -Math.round(j.earned * 0.04) : 0;
  },
  close(s) {
    const { job: j, labor: l } = s.sim;
    const amount = this.adjustment(s);
    if (amount) settle(s, amount > 0 ? "失业补助" : "劳动保障缴费", amount);
    if (l.benefits) l.benefits--;
    const risk = this.risk(s);
    l.rng = (Math.imul(l.rng, 22695477) + 1) >>> 0;
    if (l.contract && j.shifts >= 6) l.insured++;
    l.absent = j.rank && !j.shifts && !l.sick ? l.absent + 1 : 0;
    if (j.rank && (l.rng / 4294967296) * 100 < risk) {
      l.former = j.rank;
      j.rank = 0;
      l.losses++;
      l.benefits = l.contract && l.insured >= 2 ? 2 : 0;
      if (l.contract && l.insured)
        settle(s, "解除合同补偿", Math.min(l.insured, 6) * 100);
      l.absent = 0;
      l.contract = false;
      l.insured = 0;
      this.record(
        s,
        "失去维修厂岗位 · 本月风险 " + risk + "% · 可凭履历重新应聘",
      );
    }
    l.sick = 0;
  },
};
