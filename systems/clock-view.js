const ClockView = {
  bar(s) {
    const d = Clockwork.today(s),
      bar = Hub.node(box, "div", "clock");
    Hub.node(
      bar,
      "span",
      "",
      d.items.map((a) => a.label + " " + a.hours + "h").join(" / ") ||
        "08:00 — 22:00",
    );
    Hub.btn(bar, "结束今天", () => {
      const plan = s.week && Week.days(s.week)[s.week.done.length];
      if (
        plan?.some((x) => !d.items.some((y) => x.id === y.id)) &&
        !confirm("还有未完成的日程，确定跳过并结束今天？")
      )
        return;
      if (
        Week.monthEnd(s.day) &&
        !WorldRules.solo(s) &&
        !confirm("今晚将结算工资和生活费，确认结束今天？")
      )
        return;
      const n = Clockwork.finish(s);
      play(
        n,
        Guidance.recap(s, n, { label: "夜间休息" }) + " " + Week.after(s, n),
      );
    });
  },
  visit(s, a) {
    const dialog = Hub.node(box, "dialog", "visit");
    Hub.node(dialog, "h3", "", a.label);
    const menu = Hub.node(dialog, "select");
    menu.setAttribute("aria-label", "陪伴时长");
    for (
      let h = 1;
      h <= Math.min(Clockwork.remaining(s), Math.floor(s.energy / 3));
      h++
    )
      menu.add(
        new Option(
          h + " 小时 · 精力 −" + h * 3 + " · 关系 +" + Math.min(10, h + 3),
          h,
        ),
      );
    menu.value = String(Math.min(2, menu.length));
    Hub.btn(dialog, "确认陪伴", () => {
      const n = Clockwork.apply(structuredClone(s), a.id, Number(menu.value));
      dialog.close();
      play(n, Guidance.recap(s, n, a));
    });
    Hub.btn(dialog, "取消", () => dialog.close());
    dialog.onclose = () => dialog.remove();
    dialog.showModal();
  },
  choose(s, id, label) {
    const n = Chapter.apply(structuredClone(s), id);
    Week.record(s, n, { label });
    play(n, label);
  },
  story(s) {
    if (!s.chapter) {
      const more = Hub.more(box, "支线故事 · 第二章");
      const b = Hub.btn(more, "早班前的药瓶", () =>
        this.choose(s, "begin", "第二章"),
      );
      b.disabled = !!s.clock;
      if (s.clock) b.textContent += "（次日清晨可进入）";
      return;
    }
    const log = Hub.more(
      box,
      "第二章记录 · " +
        (s.chapter.stage === "done"
          ? "已结束"
          : s.chapter.stage === "short"
            ? "攒够 ¥200 继续"
            : s.chapter.stage === "waitMove"
              ? "等待搬迁"
              : "等待次日"),
    );
    for (const text of s.chapter.log) Hub.node(log, "p", "", text);
  },
};
