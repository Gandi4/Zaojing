// 阅读器只控制文本显示，选择和结算仍交给原事件系统。
const Reader = {
  first(s, e) {
    const text = ScriptEditor.apply(s, {
      ...e,
      body: e.body(s.profile),
      choices: choicesFor(s, e),
    });
    const options = text.choices.map((c) => {
      const cost = c.effects.money || 0;
      return {
        ...c,
        label:
          c.label +
          (cost ? "　" + (cost > 0 ? "+" : "") + cost + " 元" : "") +
          " · " +
          (impacts[c.id]?.days ?? 1) +
          "天" +
          (cost < -s.cash ? " · 将借 ¥" + (-s.cash - cost) : ""),
      };
    });
    this.draw(
      s,
      { title: text.title, body: text.body, choices: options },
      (c) => play(choose(s, c.id)),
    );
  },
  chapter(s) {
    this.draw(s, ScriptEditor.apply(s, ChapterText.get(s)), (c) =>
      ClockView.choose(s, c.id, c.label),
    );
  },
  history(s) {
    const d = Hub.node(box, "dialog", "journey logbook");
    const head = Hub.node(d, "div", "journeyHead");
    Hub.node(head, "strong", "", "对话历史");
    Hub.btn(head, "返回", () => d.close());
    for (const n of Journey.trace(serialize(s)).nodes) {
      if (!n.choices.length) continue;
      Hub.node(d, "h3", "", n.title);
      Hub.node(d, "p", "", n.body);
      const chosen = n.choices.find((c) => c.id === n.id);
      if (chosen) Hub.node(d, "small", "", "选择 · " + chosen.label);
    }
    d.onclose = () => d.remove();
    d.showModal();
  },
  draw(s, e, chooseOption) {
    const scene = Hub.node(box, "section", "eventCard");
    const top = Hub.node(scene, "div", "eventTop");
    Hub.node(
      top,
      "small",
      "",
      "青禾县　/　" + (s.sim ? "生活事件" : "求职往事"),
    );
    const dialogue = Hub.node(scene, "section", "dialogue");
    const options = Hub.node(scene, "div", "answers");
    for (const c of e.choices)
      Hub.btn(options, c.label, () => chooseOption(c)).disabled = !!c.locked;
    Hub.node(dialogue, "h2", "", e.title);
    const prose = Hub.node(dialogue, "p", "prose");
    const tools = Hub.node(dialogue, "div", "readingTools");
    const status = Hub.node(tools, "span", "readStatus");
    status.role = "status";
    const chunks = e.body.match(/[^。！？]+[。！？]*[”」]?/gu) || [e.body];
    let index = 0,
      timer;
    const stop = () => {
      clearTimeout(timer);
      auto.setAttribute("aria-pressed", "false");
    };
    const paint = () => {
      prose.textContent = chunks.slice(0, index + 1).join("");
      status.textContent =
        index < chunks.length - 1
          ? "点击正文继续　" + (index + 1) + " / " + chunks.length
          : "请选择";
      if (index >= chunks.length - 1) stop();
    };
    const next = () => {
      if (!scene.isConnected) return;
      if (index < chunks.length - 1) index++;
      paint();
      if (auto.getAttribute("aria-pressed") === "true")
        timer = setTimeout(next, 2200);
    };
    prose.onclick = () => {
      stop();
      next();
    };
    Hub.btn(top, "跳过 »", () => {
      stop();
      index = chunks.length - 1;
      paint();
      options.querySelector("button:enabled")?.focus();
    });
    Hub.btn(tools, "历史", () => {
      stop();
      this.history(s);
    });
    const auto = Hub.btn(
      tools,
      "自动",
      () => {
        if (auto.getAttribute("aria-pressed") === "true") return stop();
        if (index === chunks.length - 1) {
          index = 0;
          paint();
        }
        auto.setAttribute("aria-pressed", "true");
        timer = setTimeout(next, 1800);
      },
      false,
    );
    Hub.btn(tools, "隐藏UI", () => {
      stop();
      scene.hidden = true;
      const back = Hub.btn(scene.parentNode, "显示界面", () => {
        scene.hidden = false;
        back.remove();
      });
      back.className = "showUI";
      back.focus();
    });
    Hub.btn(tools, "快存", () => {
      stop();
      try {
        localStorage.setItem(quickSlot, serialize(s));
        status.textContent = "已快存 · 主菜单可读取";
      } catch {
        status.textContent = "快存失败";
      }
    });
    paint();
    // 短场景完整显示，长段落可以逐句读。
    if (e.body.length <= 90) {
      index = chunks.length - 1;
      paint();
    }
  },
};
