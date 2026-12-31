// 固定右侧导航，手机和事件与日程共享同一操作区。
const Desk = {
  layout(s) {
    const nav = box.querySelector(".hubNav"),
      clock = box.querySelector(".clock");
    const end = clock?.querySelector("button");
    if (clock) {
      end.remove();
      if (!Clockwork.today(s).items.length || Hub.page === "手机")
        clock.remove();
    }
    nav.remove();
    const desk = document.createElement("section");
    desk.className = "desk";
    desk.append(...box.childNodes);
    box.append(desk);
    const dock = Hub.node(box, "aside", "dock");
    dock.append(nav);
    if (end) {
      end.className = "endDay";
      dock.append(end);
    }
  },
  settings(s) {
    const d = Hub.node(box, "dialog", "visit settings");
    Hub.node(d, "h3", "", "显示设置");
    const large = Hub.btn(
      d,
      "放大文字",
      () => {
        const on = document.body.classList.toggle("largeText");
        large.setAttribute("aria-pressed", String(on));
      },
      document.body.classList.contains("largeText"),
    );
    Hub.btn(d, "换个出身再试", home);
    Hub.btn(d, "返回", () => d.close());
    d.onclose = () => d.remove();
    d.showModal();
  },
};
