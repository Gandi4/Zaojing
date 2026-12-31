// 文案版本与存档分开。只替换显示文字，ID、条件、数值和历史回放沿用引擎。
const ScriptEditor = {
  key(s, e) {
    const id =
      currentEvent(s)?.id ?? "chapter." + s.chapter.stage + "." + e.title;
    return id + "." + s.profile.性别;
  },
  read() {
    try {
      return (
        JSON.parse(localStorage.getItem("rivercounty.scripts") || "{}") || {}
      );
    } catch {
      return {};
    }
  },
  apply(s, e) {
    return this.view(e, this.read()[this.key(s, e)]?.published);
  },
  view(e, data) {
    if (!data) return e;
    return {
      ...e,
      title: data.title || e.title,
      body: data.body || e.body,
      choices: e.choices.map((c) => ({
        ...c,
        label: data.labels?.[c.id]
          ? e.key?.startsWith("chapter.") || !c.effects
            ? data.labels[c.id] + "（" + c.label + "）"
            : data.labels[c.id]
          : c.label,
      })),
    };
  },
  attach(dialog, head, paths, s, editing) {
    const page = Hub.node(dialog, "section", "scriptEdit");
    const player = dialog.querySelector(".journeyLayout");
    const hint = dialog.querySelector(":scope > small:last-of-type");
    const toggle = Hub.btn(head, "编辑模式", () => switchMode(page.hidden));
    head.insertBefore(toggle, toggle.previousElementSibling);
    const switchMode = (editing) => {
      head.querySelector("strong").textContent = editing
        ? "剧情编辑"
        : "人生流程图";
      player.hidden = editing;
      page.hidden = !editing;
      if (hint) hint.hidden = editing;
      toggle.textContent = editing ? "玩家模式" : "编辑模式";
      if (editing && !page.children.length)
        this.form(page, paths, s, dialog.dataset.scriptKey);
      if (!editing && page.children.length) {
        dialog.close();
        Journey.open(s);
      }
    };
    page.hidden = true;
    if (editing) switchMode(true);
  },
  form(root, paths, s, selected) {
    const entries = new Map();
    const base =
      s?.profile ??
      Object.fromEntries(Object.entries(fields).map(([key, v]) => [key, v[0]]));
    for (const e of events)
      for (const sex of fields.性别) {
        const profile = { ...base, 性别: sex };
        entries.set(e.id + "." + sex, {
          title: e.title,
          body: e.body(profile),
          choices: e.choices(profile),
        });
      }
    for (const path of paths)
      for (const n of path.original ?? path.nodes)
        if (n.key && !entries.has(n.key)) entries.set(n.key, n);
    Hub.node(
      root,
      "p",
      "",
      "序章与存档中已遇到的事件。未改动或留空的字段沿用原文，填入固定文案会替换该性别下的动态描述。发布仅影响本机，保留条件与结算。",
    );
    const grid = Hub.node(root, "div", "scriptGrid");
    const list = Hub.node(grid, "div", "scriptList");
    const form = Hub.node(grid, "div", "scriptForm");
    const draw = (key) => {
      for (const b of list.children)
        b.setAttribute("aria-pressed", String(b.dataset.key === key));
      const e = entries.get(key),
        stored = this.read()[key] || {},
        data = stored.draft || stored.published || {};
      form.replaceChildren();
      Hub.node(form, "strong", "", e.title + " · " + key.slice(-1));
      Hub.node(form, "small", "", "　" + key);
      const field = (name, original, value, long = false) => {
        const label = Hub.node(form, "label", "", name);
        const input = Hub.node(label, long ? "textarea" : "input");
        input.placeholder = original;
        input.value = value || original;
        input.maxLength = long ? 1200 : 80;
        return input;
      };
      const title = field("标题", e.title, data.title),
        body = field("正文", e.body, data.body, true);
      const labels = e.choices.map((c) => [
        c.id,
        field("选项 · " + c.id, c.label, data.labels?.[c.id]),
      ]);
      const bar = Hub.node(form, "div", "editBar");
      const note = Hub.node(
        form,
        "p",
        "",
        stored.published
          ? "本机已发布，可继续修改草稿"
          : stored.draft
            ? "已载入草稿"
            : "原文",
      );
      form.prepend(bar);
      bar.append(note);
      const preview = Hub.node(form, "div", "scriptPreview");
      const override = (x) =>
        x.value.trim() === x.placeholder.trim() ? "" : x.value.trim();
      const get = () => ({
        title: override(title),
        body: override(body),
        labels: Object.fromEntries(labels.map(([id, x]) => [id, override(x)])),
      });
      const paint = () => {
        const out = this.view(e, get());
        preview.replaceChildren();
        Hub.node(preview, "strong", "", out.title);
        Hub.node(preview, "p", "", out.body);
        for (const c of out.choices)
          Hub.node(preview, "div", "", "→ " + c.label);
      };
      const save = (mode) => {
        const db = this.read(),
          row = (db[key] ??= {});
        if (mode === "reset") delete db[key];
        else {
          row.draft = get();
          if (mode === "publish") row.published = row.draft;
        }
        try {
          localStorage.setItem("rivercounty.scripts", JSON.stringify(db));
        } catch {
          note.textContent = "写入失败，草稿未保存";
          return;
        }
        if (mode === "reset") return draw(key);
        note.textContent =
          mode === "publish" ? "已发布，重新进入事件生效" : "草稿已保存";
      };
      form.oninput = () => {
        paint();
        save("draft");
      };
      Hub.btn(bar, "保存草稿", () => save("draft"));
      Hub.btn(bar, "发布到本机", () => save("publish"));
      Hub.btn(bar, "恢复原文", () => {
        if (confirm("清除该项草稿和已发布文案？")) save("reset");
      });
      paint();
      form.scrollTop = 0;
    };
    for (const [key, e] of entries) {
      Hub.btn(list, e.title + " · " + key.slice(-1), () =>
        draw(key),
      ).dataset.key = key;
    }
    draw(
      entries.has(selected)
        ? selected
        : (paths[0]?.nodes.findLast((n) => n.key)?.key ??
            entries.keys().next().value),
    );
  },
};
