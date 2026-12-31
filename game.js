const box = document.querySelector("main");
function button(title, action) {
  let b = document.createElement("button");
  b.textContent = title;
  b.onclick = action;
  box.append(b);
  return b;
}
function home() {
  Hub.reset();
  WeekView.day = null;
  WeekView.open = false;
  Schedule.page = "工作";
  Studio.home();
}
function create(random, target) {
  box.className = "create";
  box.innerHTML = "<h2>人生档案</h2>";
  for (const [key, values] of Object.entries({
    ...fields,
    家况: ["父母健康", "父亲受伤"],
  })) {
    if (key === "性别") continue;
    let label = document.createElement("label");
    label.textContent = key;
    let menu = document.createElement("select");
    menu.name = key;
    values.forEach((v) => menu.add(new Option(v, v)));
    if (random) menu.selectedIndex = Math.floor(Math.random() * values.length);
    if (key === "家况" && random)
      menu.selectedIndex = Math.random() < 0.8 ? 0 : 1;
    if (key === "家庭" && !random) menu.value = "收支相抵";
    label.append(menu);
    box.append(label);
  }
  const worldLabel = Hub.node(box, "label", "", "玩法");
  box.querySelector("h2").after(worldLabel);
  const mode = Hub.node(worldLabel, "select");
  mode.name = "玩法";
  mode.add(new Option("自由沙盒 · 无预设剧情", "free"));
  const custom = Workshop.active();
  if (custom) mode.add(new Option("我的作品 · " + custom.name, "custom"));
  mode.add(new Option("盛夏未满 · 原版分支与规则", "classic"));
  const preview = Hub.node(box, "p", "profileNote", "");
  const refresh = () => {
    const family = box.querySelector("select[name=家庭]").value;

    const r = mode.value === "custom" ? custom.rules : null;
    for (const label of box.querySelectorAll("label"))
      if (label !== worldLabel)
        label.hidden =
          r?.mode === "独立" &&
          (custom.cash !== null || !label.querySelector("[name=家庭]"));
    preview.textContent =
      "开局可用 ¥" +
      (mode.value === "custom"
        ? (custom.cash ?? startingMoney[family])
        : startingMoney[family]) +
      " · 7 月 3 日 · " +
      (r?.mode === "独立" ? r.identity : (r?.rank ?? "维修厂学徒"));
  };
  box.querySelectorAll("select").forEach((el) => (el.onchange = refresh));
  refresh();
  button("开始生活", () => {
    let s = Object.fromEntries(
      [...box.querySelectorAll("select")].map((m) => [m.name, m.value]),
    );
    delete s.玩法;
    const fresh = startAtDesk(startGame({ ...s, 性别: "女" }));
    if (mode.value !== "classic")
      Sandbox.start(fresh, mode.value === "custom" ? custom : Sandbox.blank());
    if (target) {
      try {
        if (localStorage.getItem(target) !== null)
          return notice("此位置已有存档，请重新选择。");
        localStorage.setItem(target, serialize(fresh));
      } catch {
        return notice("保存失败，请检查存储空间。");
      }
    }
    play(fresh);
  });
  button("返回开局", home);
}
const quickSlot = "rivercounty.quick";
const autoSlot = "rivercounty.auto";
const slot = "rivercounty.qinghe";
function notice(message) {
  let p = box.querySelector("[role=status]");
  if (!p) {
    p = document.createElement("p");
    p.role = "status";
    box.append(p);
  }
  p.textContent = message;
}
function loadGame(key) {
  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch {
    notice("无法访问本地存档。");
    return;
  }
  if (!raw) {
    notice("还没有存档。");
    return;
  }
  let state;
  try {
    state = restore(raw);
  } catch {
    notice("存档损坏或版本不兼容。");
    return;
  }
  resumeGame(state);
}
function resumeGame(state) {
  Hub.reset();
  Schedule.page = "工作";
  WeekView.day = null;
  WeekView.open = !!state.week;
  play(state);
}
function hasAuto() {
  try {
    return !!localStorage.getItem(autoSlot);
  } catch {
    return false;
  }
}
function slots(state) {
  box.className = "slots";
  box.innerHTML = "<h2>" + (state ? "保存进度" : "读取存档") + "</h2>";
  Hub.node(
    box,
    "p",
    "",
    "六个手动存档独立保留。自动进度会随新开局或读档更新。",
  );
  if (!state) {
    try {
      if (localStorage.getItem(quickSlot)) {
        button("读取快存", () => loadGame(quickSlot));
        button("删除快存", () => {
          if (confirm("删除独立快存？")) {
            try {
              localStorage.removeItem(quickSlot);
              slots();
            } catch {
              notice("无法删除");
            }
          }
        }).className = "danger";
      }
    } catch {
      notice("无法访问快存");
    }
  }
  if (!state && hasAuto()) {
    button("保存上次自动进度到手动格", () => {
      try {
        slots(restore(localStorage.getItem(autoSlot)));
      } catch {
        notice("自动存档无法读取");
      }
    });
    button("删除自动进度", () => {
      if (confirm("删除自动进度？六个手动存档不受影响。")) {
        try {
          localStorage.removeItem(autoSlot);
          slots();
        } catch {
          notice("无法删除");
        }
      }
    }).className = "danger";
  }
  for (let i = 1; i <= 6; i++) {
    const key = i === 1 ? slot : slot + "." + i;
    let raw,
      summary = "空位",
      valid = false;
    try {
      raw = localStorage.getItem(key);
    } catch {
      notice("无法访问存档");
      break;
    }
    if (raw) {
      try {
        const s = restore(raw);
        summary =
          calendar(s.day).label +
          " · " +
          (s.sim?.mobility.place ?? s.profile.家乡) +
          " · " +
          s.profile.性别 +
          " · " +
          (currentEvent(s)?.title ?? s.world?.name ?? "自由日程") +
          " · 余款 ¥" +
          s.cash +
          " / 债务 ¥" +
          s.debt;
        valid = true;
      } catch {
        summary = "损坏或版本不兼容";
      }
    }
    const row = Hub.node(box, "div", "saveRow");
    Hub.btn(
      row,
      "存档 " +
        i +
        "　" +
        (state ? "保存" : raw ? "读取" : "新建") +
        " · " +
        summary,
      () => {
        if (!state && !raw) return create(false, key);
        if (!state) return loadGame(key);
        if (raw && !confirm("覆盖存档 " + i + " 吗？")) return;
        try {
          localStorage.setItem(key, serialize(state));
        } catch {
          notice("保存失败");
          return;
        }
        play(state);
        notice("已保存在本机，存档 " + i);
      },
    ).disabled = !state && !!raw && !valid;
    if (raw)
      Hub.btn(row, "删除第 " + i + " 格", () => {
        if (confirm("永久删除第 " + i + " 格？")) {
          try {
            localStorage.removeItem(key);
            slots(state);
          } catch {
            notice("无法删除");
          }
        }
      }).className = "danger";
  }
  button("返回", () => (state ? play(state) : home()));
}
function panel(title, lines) {
  const d = document.createElement("details"),
    summary = document.createElement("summary");
  summary.textContent = title;
  d.append(summary);
  for (const line of lines) {
    const p = document.createElement("p");
    p.textContent = line;
    d.append(p);
  }
  box.append(d);
}
function play(s, feedback = "") {
  delete box.dataset.saveFailed;
  box.className = s.sim ? "planner" : "planner opening";
  const event = currentEvent(s);
  box.replaceChildren();
  try {
    localStorage.setItem(autoSlot, serialize(s));
  } catch {
    box.dataset.saveFailed = "yes";
    notice("自动保存失败，自动生活已暂停。");
  }
  if(Challenge.result(s)){box.className="welcome";Challenge.show(box,s,()=>Studio.start(s.world),home);return}const deciding = !!event || !!(s.sim && Chapter.pending(s));
  Hub.nav(s, deciding);
  if (!deciding) ClockView.bar(s);
  if (Hub.page === "手机") {
    Hub.render(s, feedback);
    Desk.layout(s);
    return;
  }
  if (event) {
    Reader.first(s, event);
    Desk.layout(s);
    return;
  }
  if (s.sim && Chapter.pending(s)) {
    if (s.world)
      Reader.draw(s, Sandbox.event(s), (c) =>
        play(Sandbox.choose(structuredClone(s), c.id)),
      );
    else Reader.chapter(s);
    Desk.layout(s);
    return;
  }

  if (s.sim && Hub.page !== "日程") {
    Hub.render(s, feedback);
    Desk.layout(s);
    return;
  }
  if (s.outcome) {
    const result = Hub.more(box, "放榜结果");
    result.className = "result";
    result.open =
      !WeekView.open &&
      !s.history.some(([k]) =>
        ["@hour", "@night", "@day", "@story"].includes(k),
      );
    Hub.node(result, "h2", "", "放榜那天");
    Hub.node(result, "p", "", s.outcome);
  }
  Hub.node(
    box,
    "h3",
    "",
    s.world ? Sandbox.status(s) : "自由日程 · " + s.sim.mobility.place,
  );
  if(s.world?.challenge)Challenge.show(box,s);if (s.world?.board && !WeekView.open)
    Board.scene(box, s, (next) => play(next));
  Schedule.render(s, feedback);
  if (!WeekView.open && !s.world) ClockView.story(s);
  Desk.layout(s);
}
function archive(s, root) {
  const start = box.children.length;
  panel("人物与家庭", [
    Object.values(s.profile).join(" · "),
    "动手 " +
      s.craft +
      "　沟通 " +
      s.social +
      "　父亲亲密度 " +
      s.father +
      "　亲戚关系 " +
      s.kin +
      "（满分 100）",
    "求职积分 " + s.skill + "　家庭照护 " + s.care + "　共同发声 " + s.voice,
    "动手能力影响零工收入。父亲亲密度达到 55 且亲戚关系达到 50，可请家人帮忙恢复精力。",
  ]);
  if (s.sim) simulationPanels(s);
  panel("收支账本", [
    "个人净额 ¥" +
      (s.cash + (s.sim?.savings ?? 0) - s.debt) +
      "。家庭背景不计入个人欠款。",
    s.debt
      ? "下次扣款在第" +
        (Math.floor((s.due - 1) / 12) + 1) +
        "年" +
        (((s.due - 1) % 12) + 1) +
        "月末，按可用款偿还，余债顺延。"
      : "当前无欠款。",
    ...s.ledger
      .slice()
      .reverse()
      .map(
        (l) =>
          calendar(l.day).label +
          "　" +
          l.label +
          (l.amount ? " " + (l.amount > 0 ? "+" : "") + l.amount + " 元" : "") +
          (l.borrow ? " · 新借 " + l.borrow : "") +
          (l.paid ? " · 已还 " + l.paid : ""),
      ),
  ]);
  panel(
    "事件记录 · 已完成 " + Object.keys(s.answers).length,
    Object.entries(s.answers).map(([id, c]) => {
      const e = registry.get(id);
      return e.title + " · " + choicesFor(s, e).find((x) => x.id === c).label;
    }),
  );
  {
    const info = document.createElement("details"),
      summary = document.createElement("summary");
    summary.textContent = s.sim
      ? "查看档案、劳动保障与账本"
      : "查看档案、账本与事件记录";
    info.append(summary, ...Array.from(box.children).slice(start));
    info.className = "archive";
    root.append(info);
  }
}
home();
