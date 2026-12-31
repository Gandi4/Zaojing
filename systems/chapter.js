// 第一章保持原样。第二章只在玩家选择试玩后进入，按历史重建分支和延迟回执。
const Chapter = {
  pending(s) {
    if (s.world) return Sandbox.pending(s);
    const c = s.chapter;
    if (!c || s.day < c.due || c.stage === "done") return false;
    if (c.stage === "waitMove" && s.sim.mobility.next) return false;
    if (c.stage === "short" && (s.cash < 200 || s.clock || s.sim.mobility.next))
      return false;
    return true;
  },
  medicine(s) {
    const h = s.sim.home;
    const paid = Math.min(30, h.cash);
    h.cash -= paid;
    h.debt += 30 - paid;
    return (
      "家庭药费 ¥30" + (paid < 30 ? "，其中新增家庭债务 ¥" + (30 - paid) : "")
    );
  },
  parent(s) {
    return s.sim.home.parents[s.chapter.parent];
  },
  log(s, text) {
    s.chapter.log.unshift(calendar(s.day).label + " · " + text);
  },
  apply(s, id) {
    if (s.world || !s.sim) throw Error("尚未放榜");
    if (id === "begin") {
      if (s.chapter || s.clock) throw Error("章节已经开启");
      const parents = s.sim.home.parents;
      const parent = parents[0].health <= parents[1].health ? 0 : 1;
      s.chapter = {
        parent,
        stage: parents[parent].health < 65 ? "morning" : "healthy",
        due: s.day,
        log: [],
        favor: 0,
      };
      s.history.push(["@story", id]);
      return s;
    }
    if (
      !this.pending(s) ||
      !ChapterText.get(s).choices.some((x) => x.id === id && !x.locked)
    )
      throw Error("剧情条件不满足");
    const c = s.chapter,
      m = s.sim.mobility;
    s.history.push(["@story", id]);
    if (["stay", "neighbor", "delay", "homeCare", "later"].includes(id)) {
      const parent = this.parent(s),
        town = m.place === "县城";
      const working = id === "neighbor" || id === "delay";
      const a = working
        ? Simulation.actions(s).find((x) => x.id === "shift")
        : { id: "visitParent", label: "陪同复查", energy: -8 };
      c.route = id;
      c.attendance = working;
      if (id === "neighbor") {
        if (town) settle(s, "邻里跑腿费", -10);
        else c.favor++;
        c.receipt = town ? "个人支付跑腿费 ¥10" : "欠邻里一次人情";
      } else if (id === "delay") {
        c.receipt = "复查改到明早，今天按正常出勤结算";
      } else if (id === "later") {
        c.receipt = "改约复查，今天仍可自由安排";
        c.stage = "b";
        c.due = s.day + 2;
        this.log(s, c.receipt);
        return s;
      } else {
        c.receipt = this.medicine(s);
        parent.health = clamp(parent.health + 4);
        if (c.parent === 0) s.father = clamp(s.father + 4);
        else s.sim.home.mother = clamp(s.sim.home.mother + 4);
      }
      c.wage = working
        ? Career.wages[s.sim.job.rank] / 20 +
          (m.routes?.shift ? Paths.routes.shift.bonus : 0)
        : 0;
      this.log(s, c.receipt);
      c.stage = id === "delay" ? "appointment" : "receipt";
      Simulation.step(s, a);
      s.energy = clamp(s.energy + 12);
      c.due = s.day;
      return s;
    }
    if (id === "appointmentCare") {
      c.receipt = this.medicine(s);
      this.parent(s).health = clamp(this.parent(s).health + 4);
      this.log(s, c.receipt);
      c.stage = "receipt";
      Simulation.step(s, { id: "visitParent", label: "改约复查", energy: -8 });
      s.energy = clamp(s.energy + 12);
      c.due = s.day;
      return s;
    }
    if (id === "receipt") {
      if (c.route === "neighbor")
        s.sim.person.mood = clamp(s.sim.person.mood - 3);
      c.stage = "b";
      c.due = s.day + 1;
      return s;
    }
    if (id === "skipA") {
      c.stage = "b";
      c.due = s.day;
      return s;
    }
    if (id === "saveUp") {
      c.stage = "short";
      c.due = s.day;
      this.log(s, "攒到 ¥200 后再看两本账");
      return s;
    }
    if (id === "move") {
      const action = Residence.actions(s)[0];
      Mobility.update(s, action);
      settle(s, action.label, action.money);
      c.stage = "waitMove";
      c.due = s.day + 1;
      c.target = action.target;
      this.log(s, "迁居费 −¥200，下月迁至" + action.target);
      return s;
    }
    if (id === "pay" || id === "keep") {
      const amount = id === "pay" ? Math.min(200, s.debt) : 0;
      if (amount) settle(s, "个人还款", 0, amount);
      c.paid = amount;
      c.stage = "ticket";
      c.due = s.day + 1;
      this.log(s, amount ? "偿还个人借款 ¥" + amount : "保留现金，维持原安排");
      return s;
    }

    if (["review", "peerSupport", "discuss"].includes(id)) {
      const before = s.sim.relations.pressure;
      c.stage = "answer";
      c.due = s.day + 2;
      c.response = id;
      const a = Clockwork.available(s, id, 1);
      Clockwork.perform(s, a);
      c.relief = before - s.sim.relations.pressure;
      this.log(s, a.label + " · 1 小时");
      return s;
    }
    if (id === "defer") {
      c.due = s.day + 1;
      return s;
    }
    if (id === "return") {
      this.log(s, ChapterText.get(s).title);
      c.stage = "done";
      return s;
    }
    if (id === "finish") {
      this.log(s, ChapterText.get(s).title);
      c.stage = "courtyard";
      c.due = s.day + 1;
      return s;
    }
    throw Error("未处理的分支");
  },
};
