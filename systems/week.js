// 计划只保存日期、行动编号及已执行记录。数值与随机事件由 daily 唯一结算。
const Week = {
  names: {
    rest: "休息",
    shift: "出勤",
    work: "零工",
    farm: "农务",
    shop: "门店",
    office: "文员",
    study: "进修",
    network: "同行联系",
    family: "陪父亲",
    care: "照料母亲",
    contact: "走亲戚",
    discuss: "家庭协商",
    review: "公平复核",
    peerSupport: "同伴支持",
    manual: "手动决定",
  },
  labels(s) {
    if (!s.world?.rules) return this.names;
    const out = WorldRules.solo(s)
      ? { manual: "手动决定", rest: "休息" }
      : { ...this.names };
    for (const a of WorldRules.actions(s)) out[a.id] = a.label;
    return out;
  },
  recent(s) {
    const days = [];
    let list = [];
    for (const [type, value] of s.history) {
      if (type === "@hour") {
        const [id, h] = value.split(":");
        if (Object.hasOwn(this.labels(s), id))
          list.push(Clockwork.parent(id) ? { id, hours: +h } : { id });
      }
      if (type === "@night" || (type === "@day" && value !== "repay")) {
        days.push(
          type === "@night"
            ? list
            : Object.hasOwn(this.labels(s), value)
              ? [{ id: value }]
              : [],
        );
        list = [];
      }
    }
    return days.length >= 7 ? days.slice(-7) : null;
  },
  templates: {
    工作优先: ["shift", "shift", "rest", "shift", "shift", "rest", "family"],
    学习兼顾: ["study", "rest", "work", "study", "rest", "network", "care"],
    休整一周: Array(7).fill("rest"),
  },
  create(s, ids = Array(7).fill("manual")) {
    return {
      start: s.day,
      ids: [...ids],
      done: [],
      cash: s.cash,
      debt: s.debt,
    };
  },
  // 旧计划只有 ids。完成情况直接来自可回放的小时记录，避免维护第二份进度。
  days(w) {
    return w.days ?? w.ids.map((id) => (id === "manual" ? [] : [{ id }]));
  },
  validDays(w, s) {
    return (
      w.days === undefined ||
      (Array.isArray(w.days) &&
        w.days.length === 7 &&
        w.days.every(
          (list, i) =>
            Array.isArray(list) &&
            list.length <= 14 &&
            (list[0]?.id ?? "manual") === w.ids[i] &&
            list.every(
              (x, k) =>
                typeof x?.id === "string" &&
                Object.hasOwn(this.labels(s), x.id) &&
                x.id !== "manual" &&
                list.findIndex((y) => y.id === x.id) === k &&
                (x.hours === undefined ||
                  (Clockwork.parent(x.id) &&
                    Number.isInteger(x.hours) &&
                    x.hours >= 1 &&
                    x.hours <= 14)),
            ),
        ))
    );
  },
  valid(s, w) {
    return (
      !!s.sim &&
      Number.isInteger(w?.start) &&
      w.start >= 0 &&
      w.start <= s.day &&
      s.day - w.start <= 7 &&
      Array.isArray(w.ids) &&
      w.ids.length === 7 &&
      w.ids.every(
        (id) => typeof id === "string" && Object.hasOwn(this.labels(s), id),
      ) &&
      this.validDays(w, s) &&
      Array.isArray(w.done) &&
      w.done.length === s.day - w.start &&
      w.done.every((x) => typeof x === "string" && x.length < 96) &&
      Number.isSafeInteger(w.cash) &&
      Number.isSafeInteger(w.debt)
    );
  },
  record(s, next, a) {
    if (!s.week || next.day === s.day) return;
    if (s.week.done.length >= 7) {
      delete next.week;
      return;
    }
    next.week.done.push(a.label.split(" · ")[0]);
  },
  monthEnd(day) {
    return calendar(day).month !== calendar(day + 1).month;
  },
  // 重大选择不在白名单内。阻断不消耗时间，预警可单独确认一天。
  inspect(s) {
    const list = s.week && this.days(s.week)[s.week.done.length];
    if (!list) return { stop: "本周计划已完成。" };
    if (currentEvent(s) || Chapter.pending(s))
      return { stop: "请先处理当前事件。" };
    if (
      !list.length &&
      !(
        s.week.managed &&
        s.order &&
        !s.order.complete &&
        Clockwork.remaining(s) < Clockwork.hours.rest
      )
    )
      return { stop: "今天由你手动决定，或添加安排。" };
    const item = list.find(
      (x) => !Clockwork.today(s).items.some((y) => y.id === x.id),
    );
    const night = !item;
    let a = { label: "夜间休息" };
    if (item) {
      const { id, hours } = item;
      const raw = Simulation.actions(s).find((x) => x.id === id);
      if (!raw || !Object.hasOwn(this.labels(s), id))
        return { stop: "此活动暂不可用，请修改安排。" };
      a =
        hours === undefined
          ? Clockwork.prepare(s, raw)
          : Clockwork.prepare(s, raw, hours);
      if (a.locked)
        return {
          stop: this.labels(s)[id] + " · " + (a.why || Guidance.reason(s, a)),
        };
    }
    const reasons = [];
    if (this.monthEnd(s.day) && (!s.world || !WorldRules.solo(s)))
      reasons.push(
        "今天将进行月末结算，当前失业风险 " +
          Labor.risk(s) +
          "%。请先核对收支和出勤",
      );
    if (s.cash + (a.money ?? 0) < 0)
      reasons.push("这项安排需要新增借款 ¥" + (-s.cash - a.money));
    if (s.sim.events.pending.some((x) => x.day <= s.day + 1))
      reasons.push("今天结束时有延迟事件到期");
    if (a.energy < 0 && (s.sim.person.health < 40 || s.sim.person.mood < 30))
      reasons.push("健康或心情偏低");
    return { a, night, warning: reasons.join("。") };
  },
  after(s, n) {
    const notes = [];
    if (n.sim.labor.losses > s.sim.labor.losses)
      notes.push("已失业，可凭履历重新应聘");
    if (n.debt > s.debt) notes.push("借款增加 ¥" + (n.debt - s.debt));
    if (
      (n.sim.person.health < 30 && s.sim.person.health >= 30) ||
      (n.sim.person.mood < 20 && s.sim.person.mood >= 20)
    )
      notes.push("身体或心情需要恢复");
    if (n.day !== s.day && n.sim.events.last.fatigue === n.day)
      notes.push("触发疲劳，健康下降");
    if (n.day !== s.day && n.sim.events.last.recovery === n.day)
      notes.push(
        n.sim.events.log.find((x) => x.includes("疲劳复查")) ||
          "疲劳复查已结算",
      );
    if (n.sim.relations.pressure >= 20 && s.sim.relations.pressure < 20)
      notes.push("社会压力升高，可申请复核");
    if (n.sim.job.rank > 0 && Career.requirement(s) && !Career.requirement(n))
      notes.push("已满足晋升条件");
    if (n.day !== s.day && this.monthEnd(s.day))
      notes.push("月末结算完成，可查看账本");
    return notes.join("。");
  },
};
