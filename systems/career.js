const Career = {
  jobs: ["待业", "学徒", "技工", "高级技工"],
  wages: [0, 1800, 3000, 4600],
  initial(s) {
    return {
      rank: Number(s.skill + s.voice >= 3),
      mentor: s.profile.人脉 === "熟人引荐" ? 35 : 5,
      peers: s.voice ? 30 : 10,
      experience: 0,
      shifts: 0,
      earned: 0,
    };
  },
  requirement(s) {
    const { job: j, person: p } = s.sim;
    if (!s.replayV3 && j.rank === 1)
      return p.study >= 10 &&
        j.experience >= Balance.promotion[1] &&
        s.craft >= 65
        ? ""
        : "中职、累计出勤 " + Balance.promotion[1] + " 天、动手 65";
    if (!s.replayV3 && j.rank === 2)
      return p.study >= 30 &&
        j.experience >= Balance.promotion[2] &&
        j.mentor >= 60 &&
        j.peers >= 45
        ? ""
        : "职业专科、累计出勤 " +
            Balance.promotion[2] +
            " 天、师傅关系 60、同行关系 45";
    if (j.rank === 0)
      return s.craft >= 50 || j.mentor >= 30
        ? ""
        : "动手达到50或师傅关系达到30";
    if (j.rank === 1)
      return p.study >= 10 && j.experience >= 12 && s.craft >= 65
        ? ""
        : "中职、出勤累计12天、动手65";
    if (j.rank === 2)
      return p.study >= 30 && j.experience >= 45 && j.mentor + j.peers >= 100
        ? ""
        : "职业专科、出勤累计45天、人脉合计100";
    return "已达最高职级";
  },
  actions(s) {
    const j = s.sim.job;
    return [
      {
        id: "shift",
        label: "出勤一天",
        energy: -12,
        craft: 1,
        locked: !j.rank || j.shifts >= 20,
      },
      { id: "network", label: "维护同行关系", energy: -10, social: 2 },
      {
        id: "promote",
        label: j.rank ? "申请晋升" : "应聘学徒",
        energy: -10,
        locked: !!this.requirement(s),
      },
    ];
  },
  update(s, id) {
    const { job: j, person: p } = s.sim;
    if (id === "promote") j.rank++;
    if (id === "network") j.peers = clamp(j.peers + (p.outgoing >= 60 ? 8 : 5));
    if (id === "shift") {
      j.experience++;
      j.shifts++;
      j.mentor = clamp(j.mentor + 2);
      j.earned += this.wages[j.rank] / 20;
    }
  },
};
