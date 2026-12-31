// 委托按实际完成的小时行动计数。排班只负责选择行动，不能自行结算。
const Business = {
  jobs: {
    repair: {
      title: "车队保养",
      action: "shift",
      target: 10,
      reward: 120,
      detail: "出勤 10 次 · 交付奖 ¥120",
    },
    local: {
      title: "街坊散单",
      action: "work",
      target: 4,
      reward: 32,
      detail: "零工 4 次 · 交付奖 ¥32",
    },
    mentor: {
      title: "师徒实训",
      action: "shift",
      target: 5,
      reward: 0,
      detail: "出勤 5 次 · 动手 +4，师傅关系 +6",
    },
  },
  catalog(s) {
    if (!s.world?.rules) return this.jobs;
    return { ...WorldRules.jobs(s), ...(WorldRules.solo(s) ? {} : this.jobs) };
  },
  reward(s, j) {
    return Math.round((j.reward * (s.world?.bonus ?? 100)) / 100);
  },
  detail(s, j) {
    return j.detail.replace(/¥[0-9]+/, "¥" + this.reward(s, j));
  },
  accept(s, id) {
    if (
      !s.sim ||
      Chapter.pending(s) ||
      !Object.hasOwn(this.catalog(s), id) ||
      (s.order && !s.order.complete)
    )
      throw Error("不能接单");
    const job = this.catalog(s)[id];
    if (job.action === "shift" && !s.sim.job.rank) throw Error("尚未入职");
    s.order = { id, count: 0, complete: false };
    s.history.push(["@order", id]);
  },
  credit(s, id) {
    const o = s.order,
      j = this.catalog(s)[o.id];
    if (o.complete || id !== j.action) return;
    if (++o.count !== j.target) return;
    o.complete = true;
    if (j.custom || j.reward)
      settle(s, j.title + " · 交付奖", this.reward(s, j));
    else {
      s.craft = clamp(s.craft + 4);
      s.sim.job.mentor = clamp(s.sim.job.mentor + 6);
    }
  },
  receipt(s) {
    const j = this.catalog(s)[s.order.id];
    return (
      j.title +
      "已交付 · " +
      (j.custom || j.reward
        ? "奖金已到账 ¥" + this.reward(s, j)
        : "动手 +4，师傅关系 +6（上限 100）")
    );
  },
  plan(s) {
    const job = this.catalog(s)[s.order.id];
    let left = job.target - s.order.count;
    const days = Array.from({ length: 7 }, (_, i) => {
      if (!left) return [];
      const today = !i ? Clockwork.today(s).items : [];
      const rest = { id: "rest" },
        work = { id: job.action };
      if (job.custom) {
        if (
          today.some((x) => x.id === job.action) ||
          (!i && Clockwork.remaining(s) < job.hours)
        )
          return Clockwork.remaining(s) >= 2 ? [rest] : [];
        left--;
        return [work];
      }
      if (today.length) {
        const hours = Clockwork.remaining(s);
        const canRest = hours >= Clockwork.hours.rest;
        if (today.some((a) => a.paid) || hours < Clockwork.hours[job.action])
          return canRest ? [rest] : [];
        if (hours < Clockwork.hours[job.action] + Clockwork.hours.rest) {
          left--;
          return [work];
        }
      }
      if ((s.day + i) % 7 === 4) return [rest];
      left--;
      if (!left) return today.length || s.energy < 30 ? [rest, work] : [work];
      return today.length || s.energy < 30 ? [rest, work] : [work, rest];
    });
    return {
      ...Week.create(
        s,
        days.map((d) => d[0]?.id ?? "manual"),
      ),
      days,
      managed: true,
    };
  },
  start(s, id) {
    if (
      s.week &&
      !s.week.managed &&
      s.week.done.length < 7 &&
      Week.days(s.week)
        .slice(s.week.done.length)
        .some((x) => x.length) &&
      !confirm("自动排班将替换未完成的周安排，已结算的行动不变。继续？")
    )
      return;
    const next = structuredClone(s);
    if (id) this.accept(next, id);
    next.week = this.plan(next);
    WeekView.open = true;
    WeekView.day = null;
    play(next, "已自动排班，接单前完成的工作不计入。");
    WeekView.run(next, box.querySelector(".weekPlan"));
  },
  mount(root, s) {
    if (!Object.keys(this.catalog(s)).length) return;
    const panel = Hub.node(root, "section", "orders");
    const o = s.order;
    if (o && !o.complete) {
      const job = this.catalog(s)[o.id];
      Hub.node(
        panel,
        "strong",
        "",
        job.title + "　" + o.count + " / " + job.target,
      );
      const progress = Hub.node(panel, "progress");
      progress.max = job.target;
      progress.value = o.count;
      Hub.btn(panel, "托管到交付", () => this.start(s));
      Hub.node(
        panel,
        "small",
        "",
        this.detail(s, job) + " · 手动完成也计入，重要事件与月末会暂停",
      );
    } else {
      if (o) Hub.node(panel, "strong", "", this.receipt(s));
      const menu = Hub.node(panel, "select");
      menu.setAttribute("aria-label", "选择工作委托");
      for (const [id, j] of Object.entries(this.catalog(s))) {
        if (
          j.custom &&
          s.world?.board &&
          !Board.here(s).actions.includes(Number(id.slice(6)))
        )
          continue;
        const locked = j.action === "shift" && !s.sim.job.rank;
        const option = new Option(
          j.title + " · " + this.detail(s, j) + (locked ? "（需入职）" : ""),
          id,
        );
        option.disabled = locked;
        menu.add(option);
      }
      if (!menu.length) {
        menu.remove();
        return;
      }
      if (!menu.selectedOptions.length || menu.selectedOptions[0].disabled)
        menu.value = Array.from(menu.options).find((x) => !x.disabled).value;
      Hub.btn(panel, "接单并自动工作", () => this.start(s, menu.value));
      Hub.node(
        panel,
        "small",
        "",
        "自动排班，可跨周。交付、月末或重要选择时暂停。",
      );
    }
  },
};
