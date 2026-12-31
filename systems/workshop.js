// 草稿和已发布作品分离。导入仅替换草稿，绝不执行脚本。
const Workshop = {
  draft: "rivercounty.workshop",
  published: "rivercounty.published",
  get(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  },
  active() {
    try {
      return Sandbox.check(this.get(this.published));
    } catch {
      return null;
    }
  },
  example(shop) {
    const w = Sandbox.blank(),
      r = (w.rules = WorldRules.defaults());
    Object.assign(r, {
      mode: "独立",
      identity: shop ? "店主" : "学员",
      resource: shop ? "库存" : "笔记",
      stock: shop ? 6 : 2,
    });
    Object.assign(w, {
      name: shop ? "街角小店" : "技能挑战",
      cash: 300,
      goal: shop ? "净资产" : "动手",
      target: shop ? 2000 : 90,
    });
    const action = (values) =>
      r.actions.push({ ...WorldRules.action(), ...values });
    if (shop) {
      action({ label: "批量进货", money: -90, stock: 6 });
      action({
        label: "开店营业",
        hours: 5,
        money: 65,
        stock: -2,
        energy: -10,
        target: 3,
        reward: 50,
      });
      action({ label: "接大单", hours: 7, money: 180, stock: -5, energy: -20 });
    } else {
      action({ label: "听课", stock: 3, money: -10 });
      action({
        label: "实操",
        hours: 4,
        craft: 5,
        stock: -1,
        energy: -12,
        target: 5,
        reward: 60,
      });
      action({ label: "交流心得", social: 4, stock: 1 });
    }
    return Sandbox.check(w);
  },
  template(injury) {
    const profile = Object.fromEntries(
      Object.entries(fields).map(([k, a]) => [k, a[0]]),
    );
    const w = Sandbox.blank();
    w.name = injury ? "经典 · 家庭照护" : "经典 · 赶集的早晨";
    const route = injury
      ? ["trial", "hospital", "list", "visit"]
      : ["trial", "market", "list", "evening"];
    w.nodes = route.map((id, i) => {
      const event = registry.get(id);
      return {
        title: event.title,
        body: event.body(profile),
        delay: i === 0 ? 0 : 1,
        choices: event.choices(profile).map((c) => ({
          label: c.label,
          money: c.effects.money ?? 0,
          craft: c.effects.craft ?? 0,
          next: i === route.length - 1 ? null : i + 1,
        })),
      };
    });
    return Sandbox.check(w);
  },
  open(s, build = false) {
    const key = build ? "rivercounty.builder" : this.draft;
    const state = { cell: 17, brush: "选择", undo: [] };
    const el = Hub.node.bind(Hub),
      btn = Hub.btn.bind(Hub);
    const d = el(box, "dialog", "journey workshop"),
      head = el(d, "div", "journeyHead");
    el(head, "strong", "", build ? "创造世界" : "沙盒编辑器");
    btn(head, "玩家模式", () => {
      d.close();
      Journey.open(s);
    });
    btn(head, "返回", () => d.close());
    d.onclose = () => {
      d.remove();
      if (
        !s &&
        box.classList.contains("welcome") &&
        !box.querySelector("dialog[open]")
      )
        home();
    };
    const bar = el(d, "div", "editBar"),
      note = el(
        d,
        "p",
        "workNote",
        "草稿自动保存。发布后从自定义开局选择作品，已有存档保持原样。",
      );
    note.role = "status";
    const grid = el(d, "div", "scriptGrid"),
      list = el(grid, "div", "scriptList"),
      form = el(grid, "div", "scriptForm");
    let w =
        this.get(key) ||
        (build
          ? s?.world?.board
            ? structuredClone(s.world)
            : Board.make()
          : this.active() || Sandbox.blank()),
      index = w.board ? -4 : -1;
    state.cell = w.board?.start ?? 17;
    const persist = () => {
      try {
        localStorage.setItem(key, JSON.stringify(w));
        note.textContent = "草稿已保存 · 发布仅影响新开局";
      } catch {
        note.textContent = "保存失败，请先导出作品";
      }
    };
    function replace(value) {
      if (!confirm("替换当前草稿？已发布作品和存档会保留。")) return;
      w = structuredClone(value);
      index = w.board ? -4 : -1;
      state.cell = w.board?.start ?? 17;
      state.undo = [];
      state.brush = "选择";
      persist();
      draw();
    }
    function valid(fn) {
      try {
        fn(Sandbox.check(w));
      } catch (e) {
        note.textContent = e.message;
      }
    }
    btn(bar, "发布到本机", () =>
      valid((v) => {
        localStorage.setItem(this.published, JSON.stringify(v));
        note.textContent = "已发布「" + v.name + "」，从自定义开局选择该作品。";
      }),
    );
    btn(bar, "导出作品", () =>
      valid((v) => {
        const a = el(d, "a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(v, null, 2)], { type: "application/json" }),
        );
        a.download = "RiverCounty-world.json";
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      }),
    );
    const file = el(d, "input");
    file.type = "file";
    file.accept = ".json";
    file.hidden = true;
    file.onchange = async () => {
      const f = file.files[0];
      if (!f) return;
      file.value = "";
      try {
        if (f.size > 512000) throw Error("作品超过 500 KB");
        const v = Sandbox.check(JSON.parse(await f.text()));
        if (d.isConnected) replace(v);
      } catch (e) {
        note.textContent =
          "导入失败 · " +
          (e instanceof SyntaxError ? "请选择 JSON 作品文件" : e.message);
      }
    };
    btn(bar, "导入作品", () => file.click());
    btn(bar, "载入已发布", () => {
      const current = this.active();
      if (current) replace(current);
      else note.textContent = "还没有发布作品";
    });
    btn(bar, "新建空白", () => replace(build ? Board.make() : Sandbox.blank()));
    if (s?.world) btn(bar, "复制本局到草稿", () => replace(s.world));
    const choice = () => ({ label: "继续", money: 0, craft: 0, next: null });
    function field(parent, obj, key, title, type = "text", limit = 60) {
      const label = el(parent, "label", "", title);
      const x = el(
        label,
        type === "body" ? "textarea" : Array.isArray(type) ? "select" : "input",
      );
      if (Array.isArray(type))
        for (const [id, text] of type) x.add(new Option(text, id ?? ""));
      else if (type === "number") x.type = "number";
      else x.maxLength = limit;
      x.value = obj[key] ?? "";
      x.oninput = () => {
        obj[key] =
          type === "number" || key === "next" || key === "talk"
            ? x.value === ""
              ? null
              : Number(x.value)
            : x.value;
        if (key === "goal") {
          obj.target = x.value === "无" ? 0 : x.value === "净资产" ? 5000 : 80;
          draw();
        }
        persist();
        nav();
      };
      return x;
    }
    function nav() {
      list.replaceChildren();
      if (w.board)
        btn(
          list,
          "地图建造",
          () => {
            index = -4;
            draw();
          },
          index === -4,
        );
      else
        btn(list, "创建地图", () => {
          w.rules ??= WorldRules.defaults();
          w.rules.mode = "独立";
          w.board = Board.empty();
          persist();
          index = -4;
          draw();
        });
      btn(
        list,
        "世界规则",
        () => {
          index = -1;
          draw();
        },
        index === -1,
      );
      for (const [i, name] of [
        [-2, "资源与经济"],
        [-3, "行动与委托"],
      ])
        btn(
          list,
          name,
          () => {
            index = i;
            draw();
          },
          index === i,
        );
      w.nodes.forEach((n, i) =>
        btn(
          list,
          i +
            1 +
            "　" +
            n.title +
            "\n" +
            n.choices
              .map((c) => "→ " + (c.next === null ? "结束" : c.next + 1))
              .join("　"),
          () => {
            index = i;
            draw();
          },
          index === i,
        ),
      );
      btn(list, "＋ 新增事件", () => {
        if (w.nodes.length >= 60) return (note.textContent = "最多 60 个事件");
        const prev = w.nodes.at(-1);
        if (prev && prev.choices[0].next === null)
          prev.choices[0].next = w.nodes.length;
        index =
          w.nodes.push({
            title: "新事件 " + (w.nodes.length + 1),
            body: "",
            delay: 0,
            choices: [choice()],
          }) - 1;
        persist();
        draw();
        list.scrollTop = list.scrollHeight;
      });
    }
    function draw() {
      nav();
      form.replaceChildren();
      form.scrollTop = 0;
      if (index === -4)
        return LandEditor.draw({
          w,
          form,
          el,
          btn,
          field,
          persist,
          valid,
          state,
          go: (i) => {
            index = i;
            draw();
          },
        });
      if (index < -1)
        return WorldRules.draw({
          state,
          w,
          index,
          form,
          el,
          btn,
          field,
          persist,
          draw,
        });
      if (index < 0) {
        el(form, "strong", "", "世界规则");
        const presets = el(form, "div", "editBar");
        btn(presets, "街角小店", () => replace(Workshop.example(true)));
        btn(presets, "技能挑战", () => replace(Workshop.example(false)));
        btn(presets, "套用 · 赶集的早晨", () =>
          replace(Workshop.template(false)),
        );
        btn(presets, "套用 · 家庭照护", () => replace(Workshop.template(true)));
        btn(presets, "经典原版文案", () => {
          d.close();
          Journey.open(undefined, true);
        });
        el(
          form,
          "small",
          "",
          "剧情模板复制精简分支、现金和动手变化。经典原版保留原有条件与结算。",
        );
        field(form, w, "name", "作品名称", "text", 40);
        const row = el(form, "div", "worldRow");
        field(row, w, "cash", "初始现金 · 留空按家庭（0–100000）", "number");
        field(row, w, "bonus", "委托奖金倍率（0–500%）", "number");
        const row2 = el(form, "div", "worldRow");
        field(
          row2,
          w,
          "goal",
          "挑战目标",
          ["无", "净资产", "动手", "沟通"].map((x) => [x, x]),
        );
        if (w.goal !== "无")
          field(
            row2,
            w,
            "target",
            w.goal === "净资产" ? "目标金额（1–1000000）" : "目标值（1–100）",
            "number",
          );
        el(
          form,
          "p",
          "",
          w.board
            ? "在地图上放置地点或人物，绑定行动和对话。对话由玩家交谈触发，未绑定的入口不能发布。"
            : "不加事件就能直接经营。想做分支故事，先新增事件，再给选项指定后续。第一个事件是入口，新增事件默认接在上一个事件的首选项后。",
        );
        el(
          form,
          "p",
          "",
          "导出的 JSON 包含地图、规则和事件，不含存档。导入后可以先修改，再发布到本机。",
        );
        return;
      }
      const n = w.nodes[index];
      const top = el(form, "div", "worldRow");
      field(top, n, "title", "事件标题");
      field(
        top,
        n,
        "delay",
        index || w.board
          ? "触发后等待天数（0–365）"
          : "开局后等待天数（0–365）",
        "number",
      );
      field(form, n, "body", "正文", "body", 1000);
      n.choices.forEach((c, k) => {
        const row = el(form, "div", "worldChoice");
        field(row, c, "label", "选项 " + (k + 1));
        field(row, c, "next", "后续", [
          [null, "回到沙盒"],
          ...w.nodes
            .map((v, i) => [i, i + 1 + " · " + v.title])
            .slice(index + 1),
        ]);
        field(row, c, "money", "现金变化 ±10000", "number");
        field(row, c, "craft", "动手变化 ±100", "number");
        if (n.choices.length > 1)
          btn(row, "移除", () => {
            n.choices.splice(k, 1);
            persist();
            draw();
          });
      });
      const tools = el(form, "div", "editBar");
      if (n.choices.length < 4)
        btn(tools, "＋ 添加选项", () => {
          n.choices.push(choice());
          persist();
          draw();
        });
      btn(tools, "删除事件", () => {
        if (!confirm("删除此事件？指向它的选项会回到沙盒。")) return;
        w.nodes.splice(index, 1);
        state.undo = [];
        for (const t of w.board?.tiles ?? []) {
          if (t.talk === index) t.talk = null;
          else if (t.talk > index) t.talk--;
        }
        for (const node of w.nodes)
          for (const c of node.choices) {
            if (c.next === index) c.next = null;
            else if (c.next > index) c.next--;
          }
        index = -1;
        persist();
        draw();
      });
    }
    draw();
    d.showModal();
  },
};
