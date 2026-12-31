// 只在打开流程图时回放。节点记录选择前的文案，不保存另一份游戏状态。
const Journey = {
  backup: "rivercounty.beforeBranch",
  // 从选择发生前的历史前缀重建。未来的周计划和已读消息不能带回过去。
  at(path, step) {
    if (step === undefined) return restore(path.raw);
    const data = JSON.parse(path.raw);
    data.history = data.history.slice(0, step);
    for (const key of [
      "priorSteps",
      "classicSteps",
      "preLabor",
      "fatigueSteps",
    ])
      data[key] = Math.min(data[key], step);
    data.legacy = Math.min(
      data.legacy,
      data.history.filter(([k]) => k === "@day").length,
    );
    delete data.week;
    delete data.readMail;
    return restore(JSON.stringify(data));
  },
  enter(path, node, dialog) {
    try {
      const state = this.at(path, node.step);
      const old = localStorage.getItem(autoSlot);
      if (old) {
        const backup = localStorage.getItem(this.backup);
        if (
          backup &&
          backup !== old &&
          !confirm(
            "进入后会用当前进度替换上一次回溯备份。六个手动档不受影响，继续吗？",
          )
        )
          return;
        localStorage.setItem(this.backup, old);
      }
      localStorage.setItem(autoSlot, serialize(state));
      dialog.close();
      resumeGame(state);
    } catch {
      Hub.node(dialog, "p", "", "无法安全保存或还原进度，已取消进入。");
    }
  },
  trace(raw) {
    const nodes = [];
    const add = (s, id) => {
      if (s.world) {
        if (Sandbox.pending(s)) {
          const e = Sandbox.event(s);
          nodes.push({ ...e, step: s.history.length, day: s.day, id });
        }
        return;
      }
      const first = currentEvent(s);
      const e = first ?? (Chapter.pending(s) ? ChapterText.get(s) : null);
      if (!e) return;
      nodes.push({
        key: ScriptEditor.key(s, e),
        step: id === undefined ? undefined : s.history.length,
        sex: s.profile.性别,
        first: !!first,
        day: s.day,
        title: e.title,
        body: first ? e.body(s.profile) : e.body,
        choices: first ? choicesFor(s, e) : e.choices,
        id,
      });
    };
    const seen = new Set();
    const milestones = {
      work: ["第一笔零工收入", "零工按次结算，可在手机账单里查看收支。"],
      shift: ["第一天上班", "出勤计入本月应发工资，月底结算。"],
      study: ["第一次进修", "成长页可以查看进修进度和职业方向。"],
      contract: ["签下劳动合同", "合同已生效。可在工作里查看病假条件。"],
      promote: ["新的岗位", "从今天起，你的工作有了变化。"],
    };
    const world = JSON.parse(raw).world;
    const state = restore(raw, (s, event, id) => {
      if (event === "@start") {
        if (world) return;
        nodes.push({
          first: true,
          step: 0,
          title: "可选序章 · 求职那天",
          body: "从试工前开始，亲自决定怎样找工作。",
          choices: [],
        });
        return;
      }
      if (event === "@order") {
        nodes.push({
          day: s.day,
          step: s.history.length,
          title: Business.catalog(s)[id].title,
          body: "回到接单前，可重新安排工作。",
          choices: [],
        });
        return;
      }
      if (event === "@walk" || event === "@talk") return;
      if (event === "@gender") return;
      if (event === "@hour" || event === "@day") {
        const key = id.split(":")[0];
        if (Object.hasOwn(milestones, key) && !seen.has(key)) {
          seen.add(key);
          const [title, body] = milestones[key];
          nodes.push({
            step: s.history.length,
            day: s.day,
            title,
            body,
            choices: [],
          });
        }
        return;
      }
      if (event === "@night" || (event === "@story" && id === "begin")) return;
      add(s, id);
    });
    add(state);
    const original = structuredClone(nodes);
    const published = ScriptEditor.read();
    for (const n of nodes)
      if (n.key)
        Object.assign(n, ScriptEditor.view(n, published[n.key]?.published));
    if (state.sim) {
      const i = nodes.findIndex((n) => !n.first);
      nodes.splice(i < 0 ? nodes.length : i, 0, {
        step:
          state.history.findLastIndex(
            ([k]) => registry.has(k) || k === "@start",
          ) + 1,
        title: world
          ? world.name
          : state.outcome
            ? "放榜 · 开放自由日程"
            : "学徒入职",
        body: world
          ? "回到沙盒第一天，保留开局时的作品规则。"
          : (state.outcome ?? "直接从维修厂学徒开始，未参加序章。"),
        choices: [],
      });
      if (!Chapter.pending(state))
        nodes.push({
          day: state.day,
          title:
            "现在 · " +
            (WorldRules.solo(state)
              ? state.world.rules.identity
              : Career.jobs[state.sim.job.rank]),
          body: WorldRules.solo(state)
            ? Sandbox.status(state)
            : calendar(state.day).age < 21
              ? "工作与成长已开放。21 岁起，其他工作、家庭和财务会独立显示。"
              : "全部日程分类已展开。",
          choices: [],
        });
    }
    return { original, raw: serialize(state), sex: state.profile.性别, nodes };
  },
  open(s, editing = false) {
    const dialog = Hub.node(box, "dialog", "journey");
    const head = Hub.node(dialog, "div", "journeyHead");
    Hub.node(head, "strong", "", "人生流程图");
    Hub.btn(head, "返回", () => dialog.close());
    dialog.onclose = () => dialog.remove();
    const paths = [];
    let missed = 0;
    for (let i = 0; i <= 6; i++) {
      try {
        const raw =
          i === 0 && s
            ? serialize(s)
            : localStorage.getItem(
                i === 0 ? autoSlot : i === 1 ? slot : slot + "." + i,
              );
        if (raw)
          paths.push({
            ...this.trace(raw),
            current: !!s && !i,
            name: i ? "存档 " + i : s ? "本次人生" : "自动进度",
          });
      } catch {
        missed++;
      }
    }
    try {
      const raw = localStorage.getItem(this.backup);
      if (raw) paths.push({ ...this.trace(raw), name: "回溯前的进度" });
    } catch {
      missed++;
    }
    if (missed)
      Hub.node(dialog, "small", "", "有 " + missed + " 份记录无法读取");
    const layout = Hub.node(dialog, "div", "journeyLayout");
    const detail = Hub.node(layout, "section", "memory");
    const map = Hub.node(layout, "section", "routeMap");
    const side = Hub.node(layout, "nav", "routes");
    const show = (path) => {
      side.replaceChildren();
      if (path) {
        Hub.node(
          side,
          "strong",
          "",
          path.current ? "切换性别" : "回看 · " + path.sex,
        );
        if (path.current)
          for (const sex of fields.性别) {
            const b = Hub.btn(
              side,
              sex,
              () => {
                if (sex === s.profile.性别) return;
                const next = setPerspective(structuredClone(s), sex);
                dialog.close();
                play(next);
                this.open(next);
              },
              sex === path.sex,
            );
            b.disabled = sex === path.sex;
          }
      }
      map.replaceChildren();
      detail.replaceChildren();
      if (!path) {
        Hub.node(map, "p", "", "开始游戏后，这里会记录你的选择。");
        return;
      }
      const select = Hub.node(detail, "select");
      select.setAttribute("aria-label", "回看进度");
      paths.forEach((p, i) => {
        select.add(new Option(p.name, i, false, p === path));
      });
      select.onchange = () => show(paths[+select.value]);
      const story = Hub.node(detail, "div");
      const focus = (n, b) => {
        dialog.dataset.scriptKey = n.key ?? "";
        for (const item of map.querySelectorAll(".eventNode"))
          item.setAttribute("aria-pressed", String(item === b));
        story.replaceChildren();
        Hub.node(story, "strong", "", n.title + (n.sex ? " · " + n.sex : ""));
        Hub.node(story, "p", "", n.body);
        const choice = n.choices.find((c) => c.id === n.id);
        if (choice) Hub.node(story, "small", "", "当时选择 · " + choice.label);
        if (n.step !== undefined || !path.current) {
          Hub.btn(story, "进入此进度", () =>
            this.enter(path, n, dialog),
          ).className = "enterNode";
          Hub.node(story, "small", "", "原进度保留在上方的「回溯前的进度」。");
        }
      };
      for (const n of path.nodes) {
        const step = Hub.node(map, "div", "routeStep");
        const b = Hub.btn(step, n.title, () => focus(n, b));
        b.className = "eventNode";
        if (n.day != null) Hub.node(b, "small", "", calendar(n.day).label);
        if (n.choices.length) {
          const fork = Hub.node(step, "div", "fork");
          for (const c of n.choices)
            Hub.node(fork, "span", c.id === n.id ? "taken" : "", c.label);
        }
        if (n === path.nodes.at(-1)) focus(n, b);
      }
      map.scrollTop = map.scrollHeight;
    };
    Hub.node(
      dialog,
      "small",
      "",
      "深绿为已选分支。游戏中切换性别只影响当前和后续事件，不回退时间。",
    );
    dialog.showModal();
    show(paths[0]);
    if ((s && !s.world) || editing)
      ScriptEditor.attach(dialog, head, paths, s, editing);
    else {
      const toggle = Hub.btn(head, "编辑模式", () => {
        dialog.close();
        Workshop.open(s, !!s?.world?.board);
      });
      head.insertBefore(toggle, toggle.previousElementSibling);
    }
  },
};
