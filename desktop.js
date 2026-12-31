const { app, BrowserWindow, Menu } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const smoke = !app.isPackaged && process.argv.find(a =>
  ["--check-save", "--check-load"].includes(a)
);
const portableDir = app.isPackaged && (process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath));
const data = portableDir
  ? path.join(portableDir, "造境集数据")
  : path.join(__dirname, ".cache", smoke ? "smoke-profile" : "dev-profile");
try {
  fs.mkdirSync(data, { recursive: true });
  fs.accessSync(data, fs.constants.W_OK);
  for (const key of ["userData", "sessionData", "temp", "crashDumps"]) app.setPath(key, data);
} catch {
  require("electron").dialog.showErrorBox("无法打开造境集数据", "请把程序放在可写入的文件夹。已有存档时，请连同造境集数据文件夹一起移动。\n" + data);
  app.exit(1);
}
if (!app.requestSingleInstanceLock()) app.quit();
let win;
app.on("second-instance", () => {
  if (win) {
    win.restore();
    win.focus();
  }
});
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    title: "造境集",
    icon: path.join(__dirname, "systems", "zaojing.ico"),
    width: 1160,
    height: 850,
    minWidth: 520,
    minHeight: 480,
    show: !smoke,
    backgroundColor: "#eee9db",
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
    },
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-navigate", (e) => e.preventDefault());
  wc.session.setPermissionCheckHandler(() => false);
  wc.session.setPermissionRequestHandler((_, __, cb) => cb(false));
  wc.on("before-input-event", (e, k) => {
    if (k.type !== "keyDown" || k.isAutoRepeat) return;
    if (k.key === "F11") win.setFullScreen(!win.isFullScreen());
    if (k.key === "Escape") win.setFullScreen(false);
  });
  await win.loadFile("index.html");
  if (smoke) {
    const result = await wc.executeJavaScript(
      smoke === "--check-save"
        ? `localStorage.clear();create(false);document.querySelector(".create button").click();const s=restore(localStorage.getItem(autoSlot));s.week=Week.create(s,Week.templates["休整一周"]);WeekView.open=true;play(s);WeekView.step(s,false);WeekView.step(restore(localStorage.getItem(autoSlot)),false);restore(localStorage.getItem(autoSlot)).week.done.length===1`
        : `loadGame(autoSlot);!document.querySelector(".eventCard") && document.querySelectorAll(".weekGrid .done").length===1&&document.querySelectorAll(".weekGrid button").length===6 && getComputedStyle(document.querySelector(".dock .hubNav")).flexDirection==="column" && document.querySelector(".dock .endDay").getBoundingClientRect().top>document.querySelector(".dock .hubNav").getBoundingClientRect().bottom && document.querySelectorAll(".hubNav button").length===4`,
    );
    fs.writeFileSync(
      path.join(app.getPath("userData"), smoke.slice(2) + ".txt"),
      String(result),
    );
    app.quit();
  }
});
app.on("window-all-closed", () => app.quit());
