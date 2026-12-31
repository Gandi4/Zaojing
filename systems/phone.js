// 手机是离线视图。由当前状态推导提醒，只将已读键写入本局存档。
const Phone = {
  // 单色线条图标，正文名称由按钮提供给读屏器。
  symbols: {
    消息: "M4 4H20V16H11L5 20V16H4Z M8 9H16 M8 12H13",
    招聘: "M2 7H22V20H2Z M8 7V4H16V7 M2 11L12 14L22 11 M12 13V16",
    账单: "M5 3H19V21L15 19L12 21L9 19L5 21Z M9 7L12 10L15 7 M9 11H15 M9 14H15 M12 10V17",
    通讯录:
      "M5 3H20V21H5Z M3 8H6 M3 16H6 M10 9A2.5 2.5 0 1 0 15 9A2.5 2.5 0 1 0 10 9 M9 17Q12.5 11 16 17",
    人生流程图:
      "M9 2H15V7H9Z M12 7V11 M5 15V11H19V15 M2 15H8V21H2Z M16 15H22V21H16Z",
    保存进度: "M12 2V15 M7 10L12 15L17 10 M3 15V21H21V15",
    设置: "M3 6H7 M11 6H21 M7 4H11V8H7Z M3 12H14 M18 12H21 M14 10H18V14H14Z M3 18H8 M12 18H21 M8 16H12V20H8Z",
    个人档案: "M7 8A5 5 0 1 0 17 8A5 5 0 1 0 7 8 M3 21C4 12 20 12 21 21Z",
  },
  messages(s) {
    const { labor: l, job: j, events: q, relations: r } = s.sim;
    const month = calendar(s.day).month,
      rows = [];
    const add = (key, title, body, app) =>
      rows.push({ key: month + "-" + key, title, body, app });
    if (l.former)
      add(
        "lost" + l.losses,
        "岗位变动",
        "维修厂岗位已解除，可凭履历重新应聘。",
        "招聘",
      );
    if (s.debt)
      add(
        "debt" + s.debt,
        "还款提醒",
        "待还 ¥" +
          s.debt +
          " · " +
          (s.due <= month ? "本月末扣款" : "下月末扣款"),
        "账单",
      );
    if (Week.monthEnd(s.day))
      add("close", "月末结算", "今天结束时发放工资并结算生活费。", "账单");
    if (j.rank && Labor.risk(s) > 0)
      add(
        "risk",
        "出勤提醒",
        "本月已出勤 " + j.shifts + " 天，当前失业风险 " + Labor.risk(s) + "%。",
        "招聘",
      );
    if (!j.rank && !l.former)
      add("jobs", "可选岗位", "查看就业条件和今天可以做的工作。", "招聘");
    if (r.pressure)
      add(
        "pressure" + r.pressure,
        "社会压力",
        r.source + " · 当前压力 " + r.pressure + "/30",
        "关系",
      );
    for (const x of q.pending)
      add(
        "event" + x.id + x.day,
        "到期提醒",
        calendar(x.day).label +
          " · " +
          (Scheduler.rules.find((rule) => rule.id === x.id)?.label ??
            "日常变化"),
        "日程",
      );
    if (s.week && s.week.done.length < 7)
      add(
        "week" + s.day,
        "今日日程",
        Week.names[s.week.ids[s.week.done.length]] +
          " · 还剩 " +
          (7 - s.week.done.length) +
          " 天",
        "日程",
      );
    return rows;
  },
  render(root, s) {
    root.classList.add("phoneStage");
    const device = Hub.node(root, "section", "handset");
    const hour = String(Clockwork.today(s).hour).padStart(2, "0") + ":00";
    const date = calendar(s.day);
    const status = Hub.node(device, "div", "signal");
    Hub.node(status, "b", "", hour);
    Hub.node(status, "span", "", "青禾移动　5G");
    const deciding = !s.sim || Chapter.pending(s);
    const open = (name) => {
      Hub.app = name;
      play(s);
    };
    if (Hub.app !== "桌面" && !deciding) {
      Hub.btn(device, "‹ 手机桌面", () => open("桌面")).className = "phoneBack";
      this.apps(device, s);
    } else {
      const clock = Hub.node(device, "div", "phoneClock");
      Hub.node(clock, "strong", "", hour);
      Hub.node(
        clock,
        "span",
        "",
        date.label +
          "　周" +
          "日一二三四五六"[new Date(epoch + s.day * dayMs).getUTCDay()],
      );
      const card = Hub.node(device, "details", "identity");
      const title = Hub.node(
        card,
        "summary",
        "",
        date.age +
          " 岁 · " +
          (s.sim?.mobility.place ?? s.profile.家乡) +
          " · " +
          (WorldRules.solo(s)
            ? s.world.rules.identity
            : s.sim
              ? Career.jobs[s.sim.job.rank]
              : "求职中"),
      );
      Hub.node(title, "span", "", "可用款 ¥" + s.cash + "　借款 ¥" + s.debt);
      Hub.node(
        title,
        "span",
        "",
        "精力 " +
          s.energy +
          (s.sim
            ? "　健康 " + s.sim.person.health + "　心情 " + s.sim.person.mood
            : ""),
      );
      Hub.node(
        card,
        "p",
        "",
        "动手 " + s.craft + "　沟通 " + s.social + "　" + s.profile.性别,
      );
      if (WorldRules.solo(s)) Hub.node(card, "p", "", Sandbox.status(s));
      else if (s.sim) {
        const f = Balance.forecast(s),
          r = s.sim.relations;
        Hub.node(
          card,
          "p",
          "",
          "本月应发 ¥" +
            s.sim.job.earned +
            " · " +
            (f.borrow ? "预计借款 ¥" + f.borrow : "预计余款 ¥" + f.cash),
        );
        Hub.node(
          card,
          "p",
          "",
          "失业风险 " +
            (s.sim.job.rank ? Labor.risk(s) + "%" : "—") +
            " · 社会压力 " +
            r.pressure +
            " · 家庭话语权 " +
            r.voice,
        );
        Hub.node(card, "p", "", Guidance.next(s));
        card.addEventListener("toggle", () => {
          if (card.open && !card.querySelector(".archive")) archive(s, card);
        });
      }
      const grid = Hub.node(device, "div", "appGrid");
      const icon = (name, fn) => {
        const b = Hub.btn(grid, "", fn);
        b.setAttribute("aria-label", name);
        const tile = Hub.node(b, "i");
        tile.setAttribute("aria-hidden", "true");
        const svg = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "svg",
        );
        svg.setAttribute("viewBox", "0 0 24 24");
        const path = document.createElementNS(svg.namespaceURI, "path");
        path.setAttribute("d", this.symbols[name]);
        svg.append(path);
        tile.append(svg);
        Hub.node(b, "span", "", name);
        return b;
      };
      if (!deciding && !WorldRules.solo(s)) {
        const msg = icon("消息", () => open("消息"));
        const unread = this.messages(s).filter(
          (x) => !s.readMail?.includes(x.key),
        ).length;
        if (unread) Hub.node(msg, "sup", "", String(unread));
        icon("招聘", () => open("招聘"));
        icon("账单", () => open("账单"));
        icon("通讯录", () => open("通讯录"));
      }
      icon("人生流程图", () => Journey.open(s));
      icon("保存进度", () => {
        Hub.page = "日程";
        slots(s);
      });
      icon("设置", () => Desk.settings(s));
      icon("个人档案", () => {
        card.open = !card.open;
        card.scrollIntoView({ block: "nearest" });
      });
    }
    if (Hub.app === "桌面" && !deciding)
      Hub.node(
        device,
        "p",
        "phoneTip",
        WorldRules.solo(s) ? Sandbox.status(s) : Guidance.next(s),
      );
    const homeKey = Hub.btn(device, "", () => {
      if (Hub.app === "桌面") Hub.page = "日程";
      open("桌面");
    });
    homeKey.className = "homeKey";
    homeKey.setAttribute("aria-label", "返回上一级");
  },
  apps(root, s) {
    const tabs = Hub.node(root, "div", "hubTabs");
    for (const name of ["消息", "招聘", "账单", "通讯录"])
      Hub.btn(
        tabs,
        name,
        () => {
          Hub.app = name;
          play(s);
        },
        name === Hub.app,
      );
    if (Hub.app === "通讯录") {
      People.render(root, s);
      return;
    }
    if (Hub.app === "消息") {
      const rows = this.messages(s);
      if (!rows.length) Hub.node(root, "p", "subline", "暂无待处理提醒。");
      const mark = (keys) => ({
        ...s,
        readMail: [...new Set([...(s.readMail ?? []), ...keys])].slice(-60),
      });
      for (const x of rows) {
        const read = s.readMail?.includes(x.key);
        const b = Hub.btn(root, "", () => {
          if (x.app === "关系") {
            Hub.page = "关系";
            Hub.person = "同行";
          } else if (x.app === "日程") {
            Hub.page = "日程";
            WeekView.open = true;
          } else Hub.app = x.app;
          play(mark([x.key]));
        });
        b.className = "mail" + (read ? " seen" : "");
        Hub.node(b, "strong", "", x.title);
        Hub.node(b, "span", "", x.body);
        Hub.node(b, "em", "", x.app + " ›");
      }
      if (rows.some((x) => !s.readMail?.includes(x.key)))
        Hub.btn(root, "全部标为已读", () =>
          play(mark(rows.map((x) => x.key))),
        ).className = "markRead";
      const more = Hub.more(root, "历史记录");
      const logs = [...s.sim.labor.log, ...s.sim.events.log];
      for (const text of logs.length ? logs : ["暂无历史记录"])
        Hub.node(more, "p", "", text);
    } else if (Hub.app === "招聘") {
      const j = s.sim.job;
      Hub.node(root, "h3", "", "维修厂 · " + Career.jobs[j.rank]);
      Hub.node(
        root,
        "p",
        "subline",
        s.sim.labor.former
          ? "保留原有履历，可重新应聘"
          : Career.requirement(s) || "已满足申请条件",
      );
      Hub.actions(root, s, [
        j.rank ? "shift" : s.sim.labor.former ? "returnJob" : "promote",
        j.rank ? "contract" : "study",
      ]);
      Hub.node(root, "h3", "", "今日工作 · 按日结算");
      Hub.actions(root, s, ["work", "farm", "shop", "office"]);
      Hub.actions(Hub.more(root, "其他岗位与进阶"), s, [
        "adult",
        "network",
        ...(j.rank ? ["promote"] : []),
      ]);
    } else {
      const f = Balance.forecast(s);
      Hub.node(root, "h3", "", "本月预计结余 ¥" + f.cash);
      Hub.node(
        root,
        "p",
        "",
        "应发工资 ¥" +
          s.sim.job.earned +
          " · 生活费 ¥" +
          Residence.cost(s) +
          " · 预计还款 ¥" +
          f.payment +
          " · 新借 ¥" +
          f.borrow,
      );
      Hub.node(
        root,
        "p",
        "subline",
        "储蓄 ¥" + s.sim.savings + " · 还款即时，存取款各需一小时。",
      );
      Hub.actions(root, s, ["repay", "deposit", "withdraw"]);
      const d = Hub.more(root, "最近 20 笔收支");
      for (const l of s.ledger.slice(-20).reverse())
        Hub.node(
          d,
          "p",
          "",
          calendar(l.day).label +
            " · " +
            l.label +
            (l.amount ? " ¥" + l.amount : "") +
            (l.borrow ? " · 新借 ¥" + l.borrow : "") +
            (l.paid ? " · 偿还 ¥" + l.paid : ""),
        );
    }
  },
};
