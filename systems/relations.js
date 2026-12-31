// 压力来自外部评价，不修改角色能力或同工报酬。
const Relations = {
  initial() {
    return {
      voice: 35,
      agreement: 0,
      pressure: 0,
      source: "",
      reviews: 0,
      shared: 0,
    };
  },
  sources(s) {
    const list = [
      s.profile.性别 === "女" ? "技术岗位的性别偏见" : "家庭供养期待",
    ];
    if (s.profile.家乡 === "农村") list.push("籍贯偏见");
    if (s.profile.家庭 === "负债") list.push("家庭负债标签");
    if (s.sim.mobility.skills.adult) list.push("职业污名");
    return list;
  },
  actions(s) {
    const r = s.sim.relations;
    return [
      {
        id: "discuss",
        label: "协商家庭分工",
        energy: -8,
        locked: r.voice >= 100 && r.agreement > 0,
      },
      {
        id: "shareCare",
        label: "共同承担照护",
        energy: -5,
        father: 2,
        locked: !r.agreement || r.shared >= 2,
      },
      { id: "review", label: "申请公平复核", energy: -8, locked: !r.pressure },
      {
        id: "peerSupport",
        label: "寻求同伴支持",
        energy: -5,
        locked: !r.pressure,
      },
    ];
  },
  update(s, id) {
    const { relations: r, person: p, job: j, home: h } = s.sim;
    if (["care", "family", "support"].includes(id))
      r.voice = clamp(r.voice + 3);
    if (id === "discuss") {
      r.voice = clamp(r.voice + (s.social >= 60 ? 15 : 10));
      if (r.voice >= 55) r.agreement = 3;
    }
    if (id === "shareCare") {
      r.shared++;
      h.mother = clamp(h.mother + 2);
      for (const parent of h.parents) parent.health = clamp(parent.health + 2);
      p.mood = clamp(p.mood + 4);
    }
    if (id === "review" || id === "peerSupport") {
      const review = id === "review";
      const relief = review
        ? s.voice || s.social >= 60
          ? 12
          : 7
        : j.peers >= 40
          ? 10
          : 5;
      p.mood = clamp(p.mood + Math.min(relief, r.pressure));
      r.pressure = Math.max(0, r.pressure - relief);
      if (review) r.reviews++;
      else j.peers = clamp(j.peers + 2);
    }
  },
  close(s) {
    const { relations: r, person: p } = s.sim;
    const sources = this.sources(s);
    r.source = sources[(calendar(s.day).month + s.seed) % sources.length];
    const support = {
      技术岗位的性别偏见: s.sim.job.mentor >= 50,
      家庭供养期待: r.voice >= 55,
      籍贯偏见: s.sim.job.peers >= 40,
      家庭负债标签: !s.sim.home.debt,
      职业污名: r.reviews > 0,
    }[r.source];
    const added = Math.max(
      0,
      6 - (support ? 2 : 0) - Math.min(3, r.reviews) - (r.agreement ? 2 : 0),
    );
    r.pressure = Math.min(30, r.pressure + added);
    p.mood = clamp(p.mood - Math.ceil(r.pressure / 3));
    if (!r.agreement && r.voice < 50) p.mood = clamp(p.mood - 2);
    r.agreement = Math.max(0, r.agreement - 1);
    r.shared = 0;
  },
};
