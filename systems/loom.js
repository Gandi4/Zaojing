const Loom = (() => {
  const id = () => crypto.randomUUID(),
    copy = structuredClone;
  const requireThat = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  function project(kind = "文字") {
    return {
      id: id(),
      version: 0,
      name: "未命名作品",
      kind,
      theme: "暖纸",
      background: "",
      intro: "",
      author: "",
      remix: false,
      history: true,
      rewind: true,
      clock: kind === "文字" ? "无" : "天",
      start: 540,
      open: kind === "文字" ? "first" : "shop",
      people: [],
      places: [],
      items: [],
      actions: [],
      events: [],
      nodes: [
        {
          id: "first",
          name: "开场",
          speaker: "",
          text: "",
          options: [],
          next: "end",
        },
      ],
      goals: [],
    };
  }
  function recipe(name, from = "", cost = 0, to = "", gain = 0, time = 0) {
    return {
      id: id(),
      name,
      from,
      cost,
      to,
      gain,
      time,
      auto: true,
      next: "shop",
      test: [],
      effects: [],
    };
  }
  function bakery(mixed = true) {
    const p = project(mixed ? "混合" : "经营");
    p.name = mixed ? "小满的账本" : "潮汐面包房";
    p.id = mixed ? "demo-credit" : "demo-shop";
    p.items = [
      ["bread", "面包", "个", mixed ? 5 : 0],
      ["cash", "现金", "元", mixed ? 20 : 0],
      ["flour", "面粉", "份", 2],
    ].map(([id, name, unit, value]) => ({ id, name, unit, value }));
    p.actions = [
      recipe("制作", "flour", 1, "bread", 1, 30),
      recipe("售卖", "bread", 1, "cash", 5),
      recipe("进货", "cash", 2, "flour", 1),
    ];
    if (mixed) {
      p.people.push({ id: "guest", name: "小满" });
      p.nodes = [
        {
          id: "ask",
          name: "接待小满",
          speaker: "guest",
          text: "两个面包，我明天再付十元，行吗？",
          next: "shop",
          options: [
            {
              ...recipe("同意赊账", "bread", 2, "cash", 10),
              credit: true,
              hour: 540,
              notice: "这笔钱能明天再给吗？",
            },
            recipe("婉拒"),
          ],
        },
      ];
      p.actions.unshift({ ...recipe("接待小满"), auto: false, next: "ask" });
      p.events = [
        { ...recipe("店租", "cash", 3), day: 2, hour: 540, order: 0 },
        {
          ...recipe("固定收入", "", 0, "cash", 4),
          day: 2,
          hour: 540,
          order: 2,
        },
      ];
    }
    return p;
  }
  const time = (t) =>
    "第 " +
    (1 + Math.floor(t / 1440)) +
    " 天 " +
    [Math.floor((t % 1440) / 60), t % 60]
      .map((x) => String(x).padStart(2, "0"))
      .join(":");
  function fresh(p) {
    const s = {
      work: p.id,
      version: p.version,
      run: id(),
      branch: id(),
      rev: 0,
      now: p.start,
      place: p.places[0]?.id || "",
      at: p.open,
      stock: Object.fromEntries(p.items.map((i) => [i.id, i.value])),
      bills: [],
      queue: [],
      seq: 0,
      log: [],
      plan: [],
      seed: 1,
      history: [],
      seen: [],
      end: "",
      until: null,
      task: null,
      question: null,
    };
    for (const e of p.events)
      enqueue(s, {
        at:
          p.clock === "回合"
            ? p.start + e.day - 1
            : (e.day - 1) * 1440 + e.hour,
        order: e.order,
        type: "event",
        ref: e.id,
      });
    return advance(p, s, s.now);
  }
  function enqueue(s, e) {
    s.queue.push({ ...e, seq: ++s.seq });
    s.queue.sort((a, b) => a.at - b.at || a.order - b.order || a.seq - b.seq);
  }
  const by = (list, key) => list.find((x) => x.id === key);
  function key(s, p, k) {
    return by(p.items, k)?.local ? s.place + "|" + k : k;
  }
  function qty(s, p, k) {
    return s.stock[key(s, p, k)] ?? by(p.items, k)?.value ?? 0;
  }
  function change(s, p, k, delta, set = false) {
    if (!k && !delta) return;
    const item = by(p.items, k);
    requireThat(item, "缺少资源");
    const n = (set ? 0 : qty(s, p, k)) + delta;
    requireThat(
      Number.isSafeInteger(n) && n >= 0 && n <= (item.max || 1e9),
      item.name + "数量超出范围",
    );
    s.stock[key(s, p, k)] = n;
  }
  function check(p, s, a) {
    if (a.place && s.place !== a.place) return "不在指定地点";
    if (a.deadline && s.now + a.time > a.deadline) return "已过截止时间";
    const need = a.cost - qty(s, p, a.from);
    if (need > 0)
      return (
        "还差 " +
        need +
        " " +
        (by(p.items, a.from)?.unit || "") +
        (by(p.items, a.from)?.name || "资源")
      );
    const tests = (a.test || []).map((t) => {
      const v = qty(s, p, t.item);
      return t.op === "至多"
        ? v <= t.value
        : t.op === "等于"
          ? v === t.value
          : v >= t.value;
    });
    if (tests.length && !(a.any ? tests.some(Boolean) : tests.every(Boolean))) {
      const t = a.test[tests.indexOf(false)],
        i = by(p.items, t.item);
      return i && !i.hidden && !a.any && t.op === "至少"
        ? "还差 " + (t.value - qty(s, p, t.item)) + " " + i.name
        : "条件尚未满足";
    }
    return "";
  }
  function log(s, t) {
    s.log.push(time(s.now) + " · " + t);
    s.log = s.log.slice(-100);
  }
  function finish(s, msg) {
    s.end = msg || "故事结束";
    s.at = "end";
    s.plan = [];
    s.queue = [];
    s.until = null;
    s.task = null;
  }
  function goto(p, s, next) {
    s.at = next || "shop";
    if (next === "end") finish(s, "故事结束");
    else if (next && next !== "shop")
      requireThat(by(p.nodes, next), "找不到下一段");
  }
  function goals(p, s) {
    const g = p.goals.find(
      (g) =>
        !check(p, s, g) &&
        (!g.day ||
          s.now >=
            (p.clock === "回合" ? p.start + g.day - 1 : (g.day - 1) * 1440)),
    );
    if (g) finish(s, g.name);
  }
  function deliver(p, s, a) {
    if (a.credit) {
      const b = {
        id: 1 + s.bills.length,
        amount: a.gain,
        item: a.to,
        person: by(p.nodes, s.at)?.speaker || "",
        place: s.place,
        due: (Math.floor(s.now / 1440) + 1) * 1440 + (a.hour ?? 540),
        notice: a.notice || "可以再等一天吗？",
        state: "待收",
      };
      s.bills.push(b);
      enqueue(s, { type: "bill", at: b.due, order: 1, ref: b.id });
    } else change(s, p, a.to, a.gain);
    for (const e of a.effects || []) change(s, p, e.item, e.value, e.set);
    if (a.move) s.place = a.move;
    log(s, a.name);
    goto(p, s, a.next);
    goals(p, s);
  }
  function settle(p, s, b) {
    requireThat(b && b.state !== "已收", "账单已处理");
    const loc = s.place;
    s.place = b.place;
    change(s, p, b.item, b.amount);
    s.place = loc;
    b.state = "已收";
    log(s, "第 " + b.id + " 笔收清 +" + b.amount);
  }
  function advance(p, s, until) {
    if (s.end) return s;
    s.until = until;
    let left = 1000;
    while (!s.question && !s.end && s.queue.length && s.queue[0].at <= until) {
      requireThat(--left > 0, "连续事件过多，请检查安排");
      const e = s.queue.shift();
      s.now = Math.max(s.now, e.at);
      if (e.type === "bill") {
        const b = by(s.bills, e.ref);
        if (b.state === "延期") settle(p, s, b);
        else if (b.state === "待收") s.question = b.id;
      } else if (e.type === "task") {
        const a = s.task;
        s.task = null;
        deliver(p, s, a);
      } else {
        const a = by(p.events, e.ref);
        if (a.repeat)
          enqueue(s, { ...e, at: s.now + (p.clock === "回合" ? 1 : 1440) });
        const why = check(p, s, a);
        if (why) {
          log(s, a.name + "未执行 · " + why);
          s.plan = [];
        } else {
          change(s, p, a.from, -a.cost);
          deliver(p, s, a);
        }
      }
      goals(p, s);
      if (s.at !== "shop" && !s.end) return s;
    }
    if (!s.question && !s.end) {
      s.now = until;
      s.until = null;
      goals(p, s);
    }
    return s;
  }
  function step(p, old, cmd, rev = old.rev) {
    requireThat(
      rev === old.rev &&
        !old.end &&
        old.work === p.id &&
        old.version === p.version,
      "这次操作已失效",
    );
    const s = copy(old);
    s.rev++;
    if (
      p.history &&
      p.rewind &&
      (s.question || by(p.nodes, s.at)?.options.length)
    ) {
      const { points, ...snapshot } = old;
      s.points = [...(old.points || []), snapshot].slice(-20);
    }
    if (s.question) {
      const b = by(s.bills, s.question);
      requireThat(["delay", "collect"].includes(cmd), "请先回答");
      if (cmd === "delay") {
        b.state = "延期";
        b.due += 1440;
        enqueue(s, { type: "bill", ref: b.id, order: 1, at: b.due });
        log(s, "第 " + b.id + " 笔延期");
      } else settle(p, s, b);
      s.question = null;
      goals(p, s);
      return advance(p, s, s.until ?? s.now);
    }
    if (cmd === "cancel" && s.task) {
      change(s, p, s.task.from, s.task.cost);
      s.queue = s.queue.filter((e) => e.type !== "task");
      s.task = null;
      s.until = null;
      s.plan = [];
      log(s, "已取消");
      return s;
    }
    if (s.at === "shop") {
      if (s.task) {
        requireThat(cmd === "resume", "还有未完成的任务");
        return advance(p, s, s.task.due);
      }
      if (cmd === "sleep") {
        requireThat(p.clock === "天", "未启用按天计时");
        return advance(
          p,
          s,
          (Math.floor(s.now / 1440) + 1) * 1440 + (p.start % 1440),
        );
      }
    }
    const n = by(p.nodes, s.at);
    if (n) {
      s.history.push({ id: n.id, text: n.text, speaker: n.speaker });
      s.seen.push(n.id);
    }
    if (n && !n.options.length && cmd === "next") {
      goto(p, s, n.next);
      return s.at === "shop" ? advance(p, s, s.until ?? s.now) : s;
    }
    const a = by(n ? n.options : p.actions, cmd);
    requireThat(a, "没有这项操作");
    const why = check(p, s, a);
    requireThat(!why, why);
    change(s, p, a.from, -a.cost);
    if (!n && p.clock === "回合") {
      s.now++;
      deliver(p, s, a);
      return s.at === "shop" ? advance(p, s, s.now) : s;
    }
    if (a.time > 0) {
      requireThat(p.clock !== "无", "请启用时间");
      s.task = { ...a, due: s.now + a.time };
      s.at = "shop";
      enqueue(s, { type: "task", at: s.task.due, order: 1 });
      return advance(p, s, s.task.due);
    }
    deliver(p, s, a);
    return s.at === "shop" ? advance(p, s, s.until ?? s.now) : s;
  }
  class Shelf {
    constructor(store, k = "zj.1") {
      this.store = store;
      this.k = k;
    }
    read() {
      return JSON.parse(
        this.store.getItem(this.k) ||
          '{"drafts":{},"books":{},"saves":{},"prefs":{},"last":null}',
      );
    }
    update(fn) {
      const d = this.read();
      fn(d);
      this.store.setItem(this.k, JSON.stringify(d));
      return d;
    }
    save(s, slot = "自动") {
      const key = [s.work, s.version, s.run, s.branch, slot].join("/");
      this.update((d) => {
        d.saves[key] = { s, time: Date.now(), slot };
        d.last = key;
      });
      return key;
    }
    load(k) {
      const d = this.read(),
        r = d.saves[k];
      requireThat(
        r &&
          r.s &&
          Number.isInteger(r.s.rev) &&
          Array.isArray(r.s.queue) &&
          Array.isArray(r.s.bills) &&
          r.s.stock &&
          Array.isArray(r.s.plan),
        "进度不可用",
      );
      const s = r.s;
      requireThat(d.books[s.work + "@" + s.version], "需要对应作品版本");
      if (
        Object.values(d.saves).some(
          (x) => x?.s?.branch === s.branch && x.s.rev > s.rev,
        )
      )
        s.branch = id();
      return s;
    }
  }
  return {
    fresh,
    step,
    project,
    bakery,
    recipe,
    time,
    qty,
    check,
    by,
    id,
    Shelf,
  };
})();
if (typeof module !== "undefined") module.exports = Loom;
