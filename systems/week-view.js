// 定时器只属于当前视图，切换存档、返回首页或重绘后旧回调自动失效。
const WeekView = {
  open: false,
  delay: 850,
  edits: new WeakMap(),
  sortable: null,
  // Read-only estimates. Only Clockwork / Week.inspect can authorize an action.
  forecast(s, list, today, pool) {
    const clock = today ? Clockwork.today(s) : {hour:Clockwork.start,items:[]};
    let end = clock.hour, paid = clock.items.some(x=>x.paid);
    let energy = today ? s.energy : null;
    const notes = [];
    for (const item of list) {
      if (clock.items.some(x=>x.id===item.id)) continue;
      const raw = pool.find(x=>x.id===item.id);
      const name = Week.labels(s)[item.id] || item.id;
      if (!raw) {notes.push(name+"暂不可用，请换一项活动。");energy=null;continue}
      const a = item.hours == null && today ? Clockwork.prepare(s,raw)
        : Clockwork.prepare(s,raw,item.hours ?? Clockwork.duration(raw));
      end += a.hours;
      if (Clockwork.paid(raw)) {
        if (paid) notes.push(name+"与其他工作冲突。每天只能安排一次工作或病假。");
        paid=true;
      }
      if (energy!==null) {
        const after = energy + (a.energy ?? 0);
        if (after<0) {
          notes.push(name+"预计还差 "+(-after)+" 点精力，试试提前休息。");
          energy=null;
        } else energy=clamp(after);
      }
    }
    if (end>Clockwork.end) notes.unshift("超过 22 点 "+(end-Clockwork.end)+" 小时，请缩短时长或移走一项活动。");
    return {end,energy,notes};
  },
  copyDays(root,source,days,w,save,el,control) {
    const panel=el(root,"details","copyDays","");
    el(panel,"summary","","复制到多天");
    el(panel,"small","","默认选中本周剩余的空白日期。只复制活动和时长，已有进度不会复制。");
    const grid=el(panel,"div","copyTargets","");
    const picked=new Set();
    const refresh=[];
    for(let j=w.done.length;j<7;j++){
      if(j===source) continue;
      const date=new Date(epoch+(w.start+j)*dayMs);
      const label="周"+"日一二三四五六"[date.getUTCDay()]+" "+(date.getUTCMonth()+1)+"/"+date.getUTCDate();
      if(!days[j].length) picked.add(j);
      const b=control(grid,"",()=>{
        if(picked.has(j)) picked.delete(j); else picked.add(j);
        paint();
      });
      refresh.push(()=>{
        b.setAttribute("aria-pressed",String(picked.has(j)));
        b.textContent=(picked.has(j)?"✓ ":"")+label+" · "+(days[j].length?days[j].length+" 项":"空白");
      });
    }
    const apply=control(panel,"",()=>{
      if(!panel.isConnected || !picked.size || panel.closest(".weekRunning")) return;
      const replaced=[...picked].filter(j=>days[j].length);
      if(replaced.length && !confirm("将替换 "+replaced.length+" 天已有的安排。确认复制吗？")) return;
      save(days.map((list,j)=>picked.has(j)?structuredClone(days[source]):list));
    });
    function paint(){
      refresh.forEach(fn=>fn());
      apply.disabled=!picked.size;
      apply.textContent=picked.size?"复制到选中的 "+picked.size+" 天":"请先选择日期";
    }
    paint();
  },
  mount(s, el, feedback) {
    this.sortable?.destroy();
    this.sortable = null;
    const modes = el(box, "div", "weekModes", "");
    for (const [name, open] of [
      ["单日行动", false],
      ["七天日历", true],
    ]) {
      const b = el(modes, "button", "", name);
      b.setAttribute("aria-pressed", String(open === this.open));
      b.onclick = () => {
        this.open = open;
        play(s);
      };
    }
    if (!this.open) return false;
    const w = s.week ?? Week.create(s),
      count = w.done.length;
    const root = el(box, "section", "weekPlan", "");
    Business.mount(root, s);
    const row = (cls) => el(root, "div", cls, "");
    function control(parent, text, fn) {
      const b = el(parent, "button", "", text);
      b.onclick = fn;
      return b;
    }
    const days = Week.days(w);
    const pool = Simulation.actions(s);
    const plans = days.map((list,j)=>j<count?null:this.forecast(s,list,j===count,pool));
    const save = (lists) => {
      const week = {
        ...w,
        managed: false,
        days: lists,
        ids: lists.map((list) => list[0]?.id ?? "manual"),
      };
      this.edits.set(week, {days, day:this.day});
      if (!Week.validDays(week,s)) {
        const note=root.querySelector(".dayNote");
        if(note) note.textContent="未保存。每天最多 14 项活动，同一项不能重复。";
        return;
      }
      play({ ...s, week }, "安排已保存");
    };
    const change = (ids) => {
      return save(
        days.map((list, i) =>
          i < count ? list : ids[i] === "manual" ? [] : [{ id: ids[i] }],
        ),
      );
    };
    const bar = row("presets");
    if (count < 7) {
      const recent = !count && Week.recent(s);
      if (recent && !count) control(bar, "沿用最近七天", () => save(recent));
      for (const [name, ids] of Object.entries(
        WorldRules.solo(s)
          ? { 休整一周: Week.templates.休整一周 }
          : Week.templates,
      )) {
        const plan = ids.map((id) =>
          id === "shift" && !s.sim.job.rank ? "work" : id,
        );
        control(bar, name, () => change(plan));
      }
      control(bar, "清空余下", () => change(Array(7).fill("manual")));
    }
    const heading = row("weekHeading");
    if (!s.world) heading.classList.add("summerWeek");
    el(heading,"strong","","七天安排");
    el(heading,"span","",count === 7 ? "本周已完成" : "已完成 "+count+" / 7 天");
    const warnings=plans.filter(plan=>plan?.notes.length).length;
    if(warnings) el(root,"div","weekCaution","有 "+warnings+" 天需要调整，点「需调整」的日期查看原因。");
    const grid = row("weekGrid");
    const selected =
      this.day >= s.day && this.day < w.start + 7 ? this.day - w.start : count;
    const update = (i, list) => {
      this.day = w.start + i;
      save(days.map((old, j) => (j === i ? list : old)));
    };
    for (let i = 0; i < 7; i++) {
      const day = w.start + i;
      const date = new Date(epoch + day * dayMs);
      const cell = el(
        grid,
        "div",
        i < count ? "done" : i === count ? "today" : "",
        "",
      );
      const dayName = "周" + "日一二三四五六"[date.getUTCDay()];
      const label =
        dayName + " " + (date.getUTCMonth() + 1) + "/" + date.getUTCDate();
      cell.classList.toggle("isEditing",i===selected);
      el(cell,"strong","",dayName);
      el(cell,"time","",(date.getUTCMonth()+1)+"/"+date.getUTCDate());
      el(
        cell,
        "span",
        "",
        i < count
          ? "✓ 已完成"
          : Week.monthEnd(day)
            ? "月末结算"
            : i === count
              ? "今天"
              : s.sim.events.pending.some((x) => x.day === day + 1)
                ? "到期提醒"
                : "待执行",
      );
      if (plans[i]?.notes.length) {
        cell.classList.add("needsReview");
        el(cell,"small","","需调整");
      }
      if (i < count) el(cell, "b", "", w.done[i]);
      else {
        control(
          cell,
          days[i].length
            ? Week.labels(s)[days[i][0].id] +
                (days[i].length > 1 ? " +" + (days[i].length - 1) : "")
            : "＋ 安排",
          () => {
            this.day = day;
            play({ ...s, week: w });
          },
        ).setAttribute("aria-pressed", String(i === selected));
        const pick = cell.querySelector("button");
        pick.setAttribute("aria-label", label + " " + pick.textContent + (plans[i]?.notes.length ? " 需调整" : ""));
        cell.onclick = (e) => {
          if (e.target !== pick && !pick.disabled) pick.click();
        };
      }
    }
    if (selected < 7) {
      const editor=row("planEditor");
      this.editor(editor,s,days,selected,update,el,control,plans[selected]);
      if(days[selected].length && count<6)
        this.copyDays(editor,selected,days,w,save,el,control);
    }
    const previous = this.edits.get(w);
    if (previous && count < 7) {
      control(root,"撤销上次排程",()=>{
        if (!root.isConnected || root.classList.contains("onDuty")) return;
        this.day = previous.day;
        const restored = {...w, managed:false, days:previous.days,
          ids:previous.days.map(items=>items[0]?.id ?? "manual")};
        play({...s,week:restored},"已恢复上次修改前的安排");
      }).className="planUndo";
    }
    const note = el(root, "p", "dayNote", "");
    note.setAttribute("aria-live", "polite");
    const controls = row("weekControls");
    const signed = (n) => (n > 0 ? "+" : "") + n;
    const summary =
      count +
      "/7 天 · 现金 " +
      signed(s.cash - w.cash) +
      " 元 · 借款 " +
      signed(s.debt - w.debt) +
      " 元";
    const check = Week.inspect({ ...s, week: w });
    note.textContent = [feedback, check.stop || check.warning, summary]
      .filter(Boolean)
      .join("　");
    if (count === 7) {
      control(controls, "沿用本周安排", () =>
        play({ ...s, week: { ...Week.create(s, w.ids), days } }),
      );
      control(controls, "新建空白周", () =>
        play({ ...s, week: Week.create(s) }),
      );
      return true;
    }
    const run = control(controls, count ? "继续自动生活" : "开始自动生活", () =>
      this.run(s, root),
    );
    run.disabled = !!(check.warning || check.stop);
    if (check.a)
      control(
        controls,
        (check.warning ? "确认" : "") +
          (check.night ? "结束当天" : "执行下一项"),
        () => this.step(s, false),
      );
    if (w.ids[count] !== "rest")
      control(controls, "今天改为休息", () => {
        update(count, [{ id: "rest" }]);
      });
    control(controls, "手动处理", () => {
      this.open = false;
      play(s);
    });
    el(
      root,
      "small",
      "",
      "点日期卡片切换编辑，删除全部活动即手动决定。预设覆盖今天起的安排。手动做过的活动会跳过，全部完成后自动过夜。",
    );
    return true;
  },
  editor(root, s, days, i, update, el, control, plan) {
    const list = days[i],
      today = i === (s.week?.done.length ?? 0);
    const date = new Date(epoch + ((s.week?.start ?? s.day) + i) * dayMs);
    const pool = Simulation.actions(s);
    let hour = today ? Clockwork.today(s).hour : 8;
    const heading = el(root,"div","planHeading","");
    const title = el(heading,"strong","","");
    const left = el(heading,"span","","");
    plan ??= this.forecast(s,list,today,pool);
    const meter = el(root,"progress","planMeter","");
    meter.max = 14;
    meter.setAttribute("aria-label","当天已安排时长");
    if (plan.notes.length) {
      const warning=el(root,"div","weekCaution","");
      for(const text of plan.notes) el(warning,"div","",text);
    } else if (today && list.length && plan.energy!==null) {
      const recovery=s.world?.rules?.recovery ?? Clockwork.recovery;
      el(root,"small","energyOutlook","预计完成后精力 "+plan.energy+" · 过夜后约 "+clamp(plan.energy+recovery)+"，未计临时事件。");
    }
    const drag = list.length > 1 && typeof Sortable !== "undefined";
    if (drag) el(root,"small","planHint","拖动左侧把手调整顺序，也可以用上下箭头。松手后自动保存。");
    const stack = el(root,"div","planStack","");
    list.forEach(({ id, hours }, k) => {
      const line = el(stack, "div", "planLine", "");
      if (drag) {
        const grip = el(line,"span","planGrip","⠿");
        grip.title="按住拖动排序";
        grip.setAttribute("aria-hidden","true");
      }
      const done = today && Clockwork.today(s).items.find((x) => x.id === id);
      const raw = pool.find((x) => x.id === id);
      const h =
        done?.hours ??
        hours ??
        (today && raw
          ? Clockwork.prepare(s, raw).hours
          : Clockwork.duration(raw ?? { id }));
      const start = hour;
      if (!done) hour += h;
      line.classList.toggle("finished",!!done);
      const info = el(line,"div","activityName","");
      el(info,"small","",done ? "已完成 · "+h+" 小时" : String(start).padStart(2,"0")+":00 – "+String(hour).padStart(2,"0")+":00");
      el(info,"b","",Week.labels(s)[id]);
      if (!done && hour>22) line.classList.add("over");
      if (!done) {
        const swap = el(line, "select", "", "");
        swap.setAttribute("aria-label", "替换" + Week.labels(s)[id]);
        for (const a of pool)
          if (
            a.id === id ||
            (Object.hasOwn(Week.labels(s), a.id) &&
              !list.some((x) => x.id === a.id))
          )
            swap.add(new Option(Week.labels(s)[a.id], a.id));
        swap.value = id;
        swap.onchange = () => update(i, list.with(k, { id: swap.value }));

      }
      if (!done && Clockwork.parent(id)) {
        const menu = el(line, "select", "", "");
        menu.setAttribute("aria-label", Week.labels(s)[id] + "时长");
        for (let n = 1; n <= 14; n++) menu.add(new Option(n + "小时", n));
        menu.value = h;
        menu.onchange = () =>
          update(i, list.with(k, { id, hours: +menu.value }));
      }
      if (!done && raw) {
        const a = Clockwork.prepare(s, raw, h);
        el(
          line,
          "small",
          "",
          today && a.locked
            ? a.why || Guidance.reason(s, a)
            : "精力 " + (a.energy > 0 ? "+" : "") + (a.energy ?? 0),
        );
      }
      const tools = el(line,"div","activityTools","");
      for (const [label, d] of [
        ["↑", -1],
        ["↓", 1],
      ]) {
        const j = k + d;
        const arrow = control(tools, label, () =>
          update(i, list.with(j, list[k]).with(k, list[j])),
        );
        arrow.disabled = !list[j];
        arrow.title = (d<0?"上移":"下移") + Week.labels(s)[id];
        arrow.setAttribute("aria-label",arrow.title);
      }
      control(tools, "删除", () => update(i, list.toSpliced(k, 1))).className="removeActivity";
    });
    meter.value = Math.max(0,hour-8);
    meter.classList.toggle("over",hour>22);
    meter.title = "8 至 22 时，已用及已排 "+(hour-8)+" 小时";
    if (drag) this.sortable = Sortable.create(stack,{
      handle:".planGrip",draggable:".planLine",ghostClass:"planGhost",
      animation:document.documentElement.classList.contains("zjStill") || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 140,
      onEnd:({oldIndex:from,newIndex:to})=>{
        if (!stack.isConnected || from===to || !list[from] || !list[to]) return;
        const next = list.slice();
        next.splice(to,0,next.splice(from,1)[0]);
        queueMicrotask(()=>{if(stack.isConnected && !stack.closest(".weekRunning")) update(i,next)});
      }
    });
    title.textContent = (today?"今天 · ":"编辑 · ")+(date.getUTCMonth()+1)+"月"+date.getUTCDate()+"日";
    left.textContent = hour>22 ? "超出 "+(hour-22)+" 小时" : "还可安排 "+(22-hour)+" 小时";
    left.classList.toggle("over",hour>22);
    meter.setAttribute("aria-valuetext",left.textContent);
    el(heading,"small","","当前精力 "+s.energy);
    if(!list.length) el(stack,"p","planEmpty","还没有安排。下方选一项活动，或留空到当天再决定。");
    const line = el(root, "div", "planLine addActivity", "");
    const add = el(line, "select", "", "");
    add.setAttribute("aria-label", "追加活动");
    add.add(new Option("＋ 添加活动", ""));
    for (const [id, name] of Object.entries(Week.labels(s))) {
      if (id === "manual" || list.some((x) => x.id === id)) continue;
      const a = pool.find((x) => x.id === id);
      if (a)
        add.add(new Option(name + " · " + Clockwork.duration(a) + "h", id));
    }
    add.disabled = list.length >= 14;
    add.onchange = () => {
      if (add.value)
        update(i, [
          ...list,
          {
            id: add.value,
            ...(Clockwork.parent(add.value) ? { hours: 2 } : {}),
          },
        ]);
    };
    if (list.length) control(line, "清空当天", () => update(i, [])).className="removeActivity";
    if (i < 6 && list.length) control(line, "复制到次日", () => {
      if (days[i+1].length && !confirm("次日已有安排，确定用当天的活动和时长替换吗？")) return;
      update(i+1,structuredClone(list));
    });
  },
  run(s, root) {
    if (!root?.isConnected) return;
    const note = root.querySelector(".dayNote");
    const check = Week.inspect(s);
    if (check.stop || check.warning) return;
    if (box.dataset.saveFailed) return;
    this.sortable?.option("disabled",true);
    root.classList.add("weekRunning");
    for (const b of root.querySelectorAll("button,select")) b.disabled = true;
    const controls = root.querySelector(".weekControls");
    const pause = document.createElement("button");
    pause.textContent = "暂停自动生活";
    controls.replaceChildren(pause);
    if (s.week.managed) root.classList.add("onDuty");
    note.textContent =
      "自动生活中 · " +
      Clockwork.shortLabel(check.a.label) +
      "　" +
      s.week.done.length +
      "/7 天";
    const timer = setTimeout(
      () => {
        if (!root.isConnected) return;
        if (document.hidden) {
          play(s, "已暂停，游戏窗口不可见。");
          return;
        }
        this.step(s, true);
      },
      s.week.managed ? Math.min(300, this.delay) : this.delay,
    );
    pause.onclick = () => {
      clearTimeout(timer);
      play(s, "已暂停，剩余安排已保留。");
    };
  },
  step(s, auto) {
    const { a, warning, night } = Week.inspect(s);
    if (!a || (auto && warning)) return;
    const next = night
      ? Clockwork.finish(s)
      : Clockwork.apply(structuredClone(s), a.id, a.hours);
    const delivered = s.order && !s.order.complete && next.order?.complete;
    const reason = Challenge.result(next)|| (delivered ? Business.receipt(next) : Week.after(s, next));
    if (
      auto &&
      next.week.done.length === 7 &&
      next.order &&
      !next.order.complete &&
      next.week.managed &&
      !reason &&
      !Chapter.pending(next)
    ) {
      next.week = Business.plan(next);
    }
    const feedback = [
      night && Week.monthEnd(s.day)
        ? Guidance.recap(s, next, a)
        : Clockwork.shortLabel(a.label) + "已完成",
      reason,
      auto && reason ? "自动生活已暂停" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    play(next, feedback);
    if (auto && !Chapter.pending(next) && !reason && next.week.done.length < 7)
      this.run(next, box.querySelector(".weekPlan"));
  },
};
