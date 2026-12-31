// 在 @hour 记录中保存时长。旧的 @day 仍按原版本整天回放，不补发精力。
const Clockwork = {
  start: 8,
  end: 22,
  recovery: 12,
  hours: {
    shift: 8,
    work: 6,
    farm: 6,
    shop: 7,
    office: 8,
    adult: 5,
    sick: 8,
    study: 3,
    rest: 2,
    contact: 2,
    network: 2,
    move: 4,
    repay: 0,
    help: 2,
    familySkill: 3,
    care: 2,
    family: 2,
    shareCare: 2,
  },
  today(s) {
    return s.clock ?? { hour: this.start, items: [] };
  },
  remaining(s) {
    return this.end - this.today(s).hour;
  },
  parent(id) {
    return id === "care" || id === "family";
  },
  paid(a) {
    return a.trade || ["work", "shift", "sick"].includes(a.id);
  },
  duration(a) {
    return a.duration ?? this.hours[a.id] ?? (a.route ? 4 : 1);
  },
  shortLabel(label) {
    return label
      .replace("休息一天", "休息")
      .replace("进修一天", "进修")
      .replace("做一天零工", "做零工");
  },
  prepare(s, a, hours = this.duration(a)) {
    const day = this.today(s),
      id = a.id;
    const visit = this.parent(id);
    if (visit && arguments.length === 2)
      hours = Math.max(
        1,
        Math.min(hours, this.remaining(s), Math.floor(s.energy / 3)),
      );
    let why = a.why || "";
    if (visit) {
      const needed = hours * 3;
      a = {
        ...a,
        energy: -needed,
        locked:
          s.energy < needed ||
          s.sim.person.health < 30 ||
          s.sim.person.mood < 20,
      };
      if (id === "family") a.father = Math.min(10, hours + 3);
    }
    if (hours > this.remaining(s))
      why = "今天只剩 " + this.remaining(s) + " 小时";
    else if (this.paid(a) && day.items.some((x) => x.paid))
      why = "今天已经排过工作或病假";
    else if (id !== "repay" && day.items.some((x) => x.id === id))
      why = "今天已完成";
    if (Chapter.pending(s)) why = "先处理章节事件";
    return { ...a, hours, why, locked: !!why || a.locked };
  },
  actions(s) {
    return Simulation.actions(s).map((a) => this.prepare(s, a));
  },
  available(s, id, h) {
    const a = Simulation.actions(s).find((x) => x.id === id);
    if (
      !a ||
      !Number.isInteger(h) ||
      (this.parent(id) ? h < 1 || h > 14 : h !== this.duration(a))
    )
      throw Error("无效行动时长");
    const item = this.prepare(s, a, h);
    if (item.locked) throw Error(item.why || "当前无法进行");
    return item;
  },
  apply(s, id, h) {
    const a = this.available(s, id, h);
    s.history.push(["@hour", id + ":" + h]);
    if (id === "repay") {
      settle(s, a.label, 0, Math.min(s.cash, s.debt));
      return s;
    }
    this.perform(s, a);
    return s;
  },
  perform(s, a) {
    const d = (s.clock ??= { hour: this.start, items: [] });
    const h = a.hours;
    const person = s.sim.person,
      home = s.sim.home;
    const hard = (this.paid(a) && a.id !== "sick") || a.id === "study";
    if (hard && !d.items.some((x) => x.hard)) Balance.beforeDay(s, a);
    else if (a.id === "work") s.sim.job.gigs = (s.sim.job.gigs ?? 0) + 1;
    if (a.id === "network" && s.social >= 65)
      s.sim.job.mentor = clamp(s.sim.job.mentor + 2);
    const oldMother = home.mother;
    const oldHealth = home.parents.map((x) => x.health);
    if(a.custom){s.stock+=a.stock;if(s.world.challenge)s.product+=a.product??0;}
    else if (!s.world || !WorldRules.solo(s)) Simulation.effects(s, a);
    if (this.parent(a.id)) {
      const i = a.id === "care" ? 1 : 0;
      if (i) home.mother = clamp(oldMother + Math.min(10, h + 3));
      home.parents[i].health = clamp(oldHealth[i] + Math.ceil(h / 2));
      person.mood = clamp(person.mood + Math.min(h, 4) - 4);
    }
    advance(s, a.label, { ...a, days: 0 });
    d.items.push({
      id: a.id,
      label: this.shortLabel(a.label).split(" · ")[0],
      hours: h,
      paid: !!this.paid(a),
      hard,
    });
    d.hour += h;
    if (s.order) Business.credit(s, a.id);
  },
  close(s) {
    if (!s.sim || Chapter.pending(s)) throw Error("请先处理章节事件");
    const d = this.today(s);
    if (!d.items.some((x) => x.hard)) s.sim.person.streak = 0;
    s.history.push(["@night", d.items[0]?.id ?? "rest"]);
    advance(s, "夜间休息", {
      energy: s.world?.rules?.recovery ?? this.recovery,
    });
    if(s.world?.challenge?.rent)settle(s,"每日固定成本",-s.world.challenge.rent);delete s.clock;
    if (!s.world || !WorldRules.solo(s)) Scheduler.tick(s);
    return s;
  },
  finish(s) {
    const n = this.close(structuredClone(s));
    const label =
      this.today(s)
        .items.map((x) => x.label)
        .join("、") || "休整";
    Week.record(s, n, { label: label.slice(0, 90) });
    return n;
  },
};
