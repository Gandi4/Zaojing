const Atelier = (() => {
  if (typeof document === "undefined") return null;
  const L = Loom,
    db = new L.Shelf({
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, val) => window.localStorage.setItem(key, val),
    }),
    clone = structuredClone,
    by = L.by,
    uid = L.id;
  const MAX_BACKGROUND = 1600000;
  const MAX_PACKAGE = 6000000;
  const TRASH_DAYS = 30;
  const DAY_MS = 86400000;
  let p,
    s,
    test = false,
    temp = null,
    tab = "对话",
    index = 0,
    graph = false,
    undo = [],
    redo = [],
    timer,
    reading = "",
    back,
    auto = false,
    dirty = false,
    editing = false,
    lastEdit = null,
    flowRedraw = null,
    trashOpen = false;
  const prefs = () => db.read().prefs;
  const editKeys = new WeakMap();
  let editKey = 0;
  function editGroup(obj, k) {
    if (obj.id) return "field:" + obj.id + ":" + k;
    if (!editKeys.has(obj)) editKeys.set(obj, ++editKey);
    return "field:" + editKeys.get(obj) + ":" + k;
  }
  window.addEventListener("beforeunload", (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  function storageMessage(e) {
    return e.name === "QuotaExceededError"
      ? "存储空间不足。原存档已保留，请先备份并释放空间，再重试。"
      : e.message || "未能完成，请重试";
  }
  function el(parent, tag, text = "", cls = "") {
    const x = document.createElement(tag);
    x.className = cls;
    x.textContent = text;
    parent.append(x);
    return x;
  }
  const row = (x) => el(x, "div", "", "line"),
    card = (x) => el(x, "section", "", "card"),
    title = (x, t) => el(x, "h3", t),
    note = (x, t, cls = "") => el(x, "p", t, cls),
    mini = (x, t) => el(x, "small", t);
  function warn(msg) {
    box.querySelector(".msg")?.remove();
    el(box, "div", msg, "msg").role = "status";
  }
  function safe(fn) {
    try {
      return fn();
    } catch (e) {
      auto = false;
      reading = "";
      warn(storageMessage(e));
    }
  }
  let previousClick = null;
  document.addEventListener(
    "click",
    (event) => {
      if (
        !box.classList.contains("atelier") ||
        !s ||
        back !== menu ||
        !event.detail
      )
        return;
      const target = event.target.closest("button");
      if (!target) return;
      const prev = previousClick;
      previousClick = {
        x: event.clientX,
        y: event.clientY,
        at: event.timeStamp,
        button: target,
      };
      if (
        prev &&
        !prev.button.isConnected &&
        event.timeStamp - prev.at < 425 &&
        Math.hypot(prev.x - event.clientX, prev.y - event.clientY) < 8
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true,
  );
  function btn(x, label, fn, main = false, disabled = false) {
    const b = el(x, "button", label, main ? "main" : "");
    b.type = "button";
    b.disabled = disabled;
    b.onclick = () => {
      if (b.isConnected) safe(fn);
    };
    return b;
  }
  function nameOfNumber(label) {
    return label.startsWith("委托截止");
  }
  function field(x, label, v, fn, opts) {
    if (v === undefined && nameOfNumber(label)) v = 0;
    const l = el(x, "label", label),
      t = el(
        l,
        Array.isArray(opts) ? "select" : opts === "long" ? "textarea" : "input",
      );
    if (Array.isArray(opts))
      for (let i of opts) {
        const [k, n] = Array.isArray(i) ? i : [i, i];
        t.add(new Option(n, k));
      }
    if (typeof v === "number" && !Array.isArray(opts)) {
      t.type = "number";
      t.step = 1;
    }
    t.value = v ?? "";
    t.setAttribute("aria-label", label);
    t[Array.isArray(opts) ? "onchange" : "oninput"] = () =>
      safe(() =>
        fn(typeof v === "number" ? Math.trunc(Number(t.value)) : t.value),
      );
    return t;
  }
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function motionSetting(value) {
    document.documentElement.classList.toggle("zjStill", value === "off");
  }
  function reveal(node, duration = 180, distance = 4) {
    if (!node?.isConnected || !node.animate || reducedMotion.matches ||
        document.documentElement.classList.contains("zjStill")) return;
    node.animate([
      {opacity:0.52,transform:"translateY("+distance+"px)"},
      {opacity:1,transform:"translateY(0)"}
    ],{duration,easing:"cubic-bezier(.2,.72,.3,1)"});
  }
  let lastPassage = null;
  function screen(name, returnTo, keepPosition = false) {
    if (!keepPosition) window.scrollTo({top:0,left:0,behavior:"instant"});
    editing = false;
    flowRedraw = null;
    clearTimeout(timer);
    delete box.dataset.theme;
    delete box.dataset.layout;
    box.replaceChildren();
    box.className = "atelier";
    back = returnTo;
    const preferences = prefs();
    box.style.setProperty("--size", (preferences.size || 17) + "px");
    motionSetting(preferences.motion);
    const bar = el(box, "header", "", "head");
    if (returnTo) btn(bar, "← 返回", returnTo);
    el(bar, "strong", name);
    if (returnTo !== menu) {
      lastPassage = null;
      if (!keepPosition) queueMicrotask(()=>{
        if (!bar.isConnected) return;
        const content = box.querySelector(":scope > :is(.split,.edit,.writingHero,.bookGrid,.grid,.summerStart)");
        reveal(content,190,5);
      });
    }
    return bar;
  }

  function illustration(parent, key, caption = "") {
    const alt = {
      home: "河岸面包房",
      market: "桥头早市",
      he: "阿禾捧着刚出炉的面包",
      man: "小满递出回信",
    };
    if (!Object.hasOwn(alt, key)) return;
    const art = el(parent, "div", caption, "marketArt art-" + key);
    art.setAttribute("role", "img");
    art.setAttribute("aria-label", caption || alt[key]);
  }
  function summerArt(parent) {
    const img = el(parent,"img","","summerCover");
    img.src = "systems/summer.png";
    img.alt = "盛夏的维修铺外，末班车沿河驶过";
  }
  function summerPage(ret = homePage) {
    const h = screen("盛夏未满",ret);
    favoriteControl(h,"@summer")(db.read().favorites?.includes("@summer"));
    btn(h,"管理旧存档",()=>slots());
    const grid = el(box,"div","","split summerStart");
    const left = el(grid,"section");
    summerArt(left);
    el(left,"div","县城人生 · 十八岁的夏天","tag");
    title(left,"末班车之前");
    note(left,"维修厂只招两名带薪学徒。试工要连去两天，住得远的人还得想办法过夜。这个夏天，你想从哪里开始？");
    const right = card(grid);
    title(right,"你的人生档案");
    const profile = {家乡:"县城",家庭:"收支相抵",家况:"父母健康",性别:"女",外貌:"清秀",天赋:"动手",人脉:"无人引荐"};
    const form = el(right,"div","","summerFields");
    const summary = el(right,"p","","summerSummary");
    summary.setAttribute("aria-live","polite");
    function describe() {
      const cash = startingMoney[profile.家庭];
      summary.textContent = "开局可用 " + cash + " 元。" + (profile.家乡==="农村"
        ? "序章若去试工，住宿需 160 元。" + (cash<160 ? "还差 "+(160-cash)+" 元。":"")
        : "序章试工后可以走回家住。");
    }
    const inputs = [];
    for (const key of Object.keys(profile)) {
      const values = key==="家况" ? ["父母健康","父亲受伤"] : fields[key];
      const input = field(form,key,profile[key],value=>{profile[key]=value;describe()},values);
      inputs.push({input,key,values});
    }
    btn(form,"随机档案",()=>{
      for(const {input,key,values} of inputs)
        profile[key]=input.value=values[Math.floor(Math.random()*values.length)];
      describe();
    });
    describe();
    const manual = Array.from({length:6},(_,i)=>i ? slot+"."+(i+1) : slot);
    function preserve(next) {
      const old = localStorage.getItem(autoSlot);
      if(old===null || old===next || manual.some(k=>localStorage.getItem(k)===old)) return true;
      const free = manual.find(k=>localStorage.getItem(k)===null);
      if(!free) {
        warn("六个手动位都已使用。已保留上次自动进度，请先管理旧存档。");
        return false;
      }
      if(!confirm("上次自动进度将原样保存在手动位 "+(manual.indexOf(free)+1)+"，然后切换到这局。继续吗？")) return false;
      if(localStorage.getItem(free)!==null || localStorage.getItem(autoSlot)!==old)
        throw Error("存档已变化，请重新进入。");
      localStorage.setItem(free,old);
      return true;
    }
    function enter(state,raw) {
      if(!preserve(raw)) return;
      window.scrollTo(0,0);
      resumeGame(state);
    }
    const choices = el(right,"div","","summerChoices");
    btn(choices,"从序章开始",()=>enter(startGame(profile)),true);
    mini(choices,"6 月 28 日 · 自己决定是否试工，选择会影响后续生活。");
    btn(choices,"跳过序章，直接安排日程",()=>enter(startAtDesk(startGame(profile))));
    mini(choices,"7 月 3 日 · 已是维修厂学徒。进入日程后先选工作或成长，手机里可以存档。");
    const saves = card(left);
    title(saves,"接着上次生活");
    mini(saves,"这里显示《盛夏未满》的进度。沙盒存档可在「管理旧存档」里查看。");
    let count=0;
    for (const [i,key] of [autoSlot,quickSlot,...manual].entries()) {
      const raw = localStorage.getItem(key);
      if(!raw) continue;
      let state;
      try {state=restore(raw)} catch {continue}
      if(state.world) continue;
      const label = i===0?"自动存档":i===1?"快速存档":"手动位 "+(i-1);
      btn(saves,label+" · "+calendar(state.day).label+" · "+state.cash+" 元",()=>{
        if(localStorage.getItem(key)!==raw) throw Error("存档已变化，请重新进入。");
        enter(restore(raw),raw);
      });
      count++;
    }
    if(!count) mini(saves,"还没有可继续的人生。选好档案后，从序章或日程开始吧。");
  }
  function recentIndex(data) {
    const latest = new Map();
    for(const [key,rec] of Object.entries(data.saves)){
      if(!rec?.s) continue;
      const id=rec.s.work+"@"+rec.s.version;
      if(!data.books[id]) continue;
      const prior=latest.get(id);
      if(!prior || prior.rec.time<rec.time || (rec.time===prior.rec.time && key===data.last))
        latest.set(id,{key,rec,book:data.books[id]});
    }
    return latest;
  }
  function progressLabel(rec){
    if(rec.s.end) return "已达成 · "+rec.s.end;
    return (rec.slot || "自动")+"存档 · 第 "+rec.s.rev+" 步";
  }
  function shelfArt(parent,b){
    const frame=el(parent,"div","","shelfPicture");
    if(b.id==="demo-tide" && !b.nodes) drawLandscape(frame,{scenery:"tidefront"});
    else if(b.id==="demo-market") illustration(frame,"home");
    else if(b.id==="demo-rain") rainArt(frame,"first");
    else if(b.id==="@summer") summerArt(frame);
    else bookCover(frame,b);
    if(!frame.children.length) {
      frame.classList.add("defaultCover");
      const fallback=b.kind==="经营"?"loft":b.kind==="混合"?"train":"books";
      drawLandscape(frame,{scenery:fallback});
      el(frame,"span","默认封面","coverCaption");
    }
    return frame;
  }
  function favoriteControl(parent,id,after){
    const b=btn(parent,"",()=>{
      let marked;
      db.update(d=>{
        const ids=new Set(d.favorites || []);
        if(ids.has(id)) ids.delete(id); else ids.add(id);
        d.favorites=Array.from(ids);
        marked=ids.has(id);
      });
      sync(marked);
      after?.(marked);
    });
    b.classList.add("favoriteButton");
    function sync(marked){
      b.setAttribute("aria-pressed",String(marked));
      b.textContent=marked?"★ 已收藏":"☆ 收藏";
    }
    return sync;
  }
  function browseShelf(category="全部作品"){
    filter=category;
    query="";
    shelfKind="全部玩法";
    library();
  }
  function portalCard(parent,tag,b,description){
    const tile=card(parent);
    tile.classList.add("portalTile");
    shelfArt(tile,b);
    const body=el(tile,"div","","portalCopy");
    el(body,"div",tag,"tag");
    title(body,b.name);
    mini(body,description);
    return row(body);
  }
  function moodShelf(){
    ensureExamples();
    const d=db.read();
    const h=screen("想玩点什么？",homePage);
    btn(h,"全部作品",()=>browseShelf());
    const grid=el(box,"div","","grid moodGrid");
    for(const [id,label,hint] of [
      ["demo-camellia","读个小故事","跟着一封信走进雪夜。做一次选择，看看花会送到哪里。"],
      ["demo-tide","经营一家店","用两份面粉开张，烤面包、卖给街坊，再用收入进货。"],
      ["demo-market","边逛边做生意","去早集遇见不同的人，试着把生意做起来。"],
      ["@summer","体验县城人生","从夏天开始，自己决定每天怎么过。"]
    ]){
      const book=id==="@summer"?{id,name:"盛夏未满"}:d.books[id+"@1"];
      if(!book) continue;
      const tile=card(grid);
      shelfArt(tile,book);
      title(tile,label);
      note(tile,hint);
      btn(tile,"看看《"+book.name+"》",()=>id==="@summer"?summerPage(moodShelf):detail(book),true);
    }
  }
  // Only portable story fields and progress. Generate local identifiers on import.
  function installStarter(){
    ensureExamples();
    const bundle={
  "samples": [
    {
      "work": "demo-credit",
      "rev": 26,
      "at": "shop",
      "now": 7740,
      "seq": 8,
      "stock": {
        "bread": 4,
        "cash": 40,
        "flour": 4
      },
      "log": [
        "第 1 天 09:00 · 售卖",
        "第 1 天 09:00 · 进货",
        "第 1 天 09:30 · 制作",
        "第 1 天 10:00 · 制作",
        "第 1 天 10:00 · 售卖",
        "第 1 天 10:00 · 进货",
        "第 1 天 10:00 · 进货",
        "第 2 天 09:00 · 店租",
        "第 2 天 09:00 · 固定收入",
        "第 2 天 09:00 · 售卖",
        "第 2 天 09:00 · 进货",
        "第 2 天 09:30 · 制作",
        "第 2 天 09:30 · 售卖",
        "第 3 天 09:00 · 进货",
        "第 3 天 09:30 · 制作",
        "第 3 天 09:30 · 售卖",
        "第 4 天 09:00 · 进货",
        "第 4 天 09:30 · 制作",
        "第 4 天 09:30 · 售卖",
        "第 5 天 09:00 · 进货",
        "第 5 天 09:30 · 制作",
        "第 5 天 09:30 · 售卖",
        "第 6 天 09:00 · 进货"
      ],
      "seen": [],
      "steps": [
        "制作",
        "售卖",
        "sleep",
        "进货",
        "制作",
        "售卖",
        "sleep",
        "进货",
        "制作",
        "售卖",
        "sleep",
        "进货",
        "制作",
        "售卖",
        "sleep",
        "进货",
        "制作",
        "售卖",
        "sleep",
        "进货",
        "制作",
        "售卖",
        "sleep",
        "进货",
        "制作",
        "售卖",
        "sleep"
      ]
    },
    {
      "work": "demo-rain",
      "rev": 1,
      "at": "qing",
      "now": 540,
      "seq": 0,
      "stock": {
        "promise": 0
      },
      "log": [],
      "seen": [
        "first"
      ],
      "steps": []
    }
  ],
  "pages": [
    {
      "id": "first",
      "text": "你撑着伞走过石桥，看见外婆的花店还亮着灯。门上的铜铃轻轻响了。\n\n可你记得很清楚，十年前，还是你亲手锁的门。",
      "name": "初雪",
      "scenery": "snowshop"
    },
    {
      "id": "letter",
      "text": "信封里夹着一朵红山茶，信纸上只有一行字。\n\n“要是想我，就摇一下铃。要是过得很好，就替我把花送到桥上。”",
      "name": "柜台上的信",
      "scenery": "snowbell"
    },
    {
      "id": "garden",
      "text": "门后是满园盛开的山茶。藤椅上搭着你小时候的围巾，旁边摆着两杯热茶。\n\n“又长高了。”有人笑着说。",
      "name": "再坐一会儿",
      "scenery": "snowgarden"
    },
    {
      "id": "bridge",
      "text": "天亮时，桥栏上已经放满了红山茶。卖豆浆的阿姨走过来，把她的那朵挨着你的放好。\n\n原来外婆给这么多人写过信。",
      "name": "给春天的信",
      "scenery": "snowbridge"
    }
  ]
};
    db.update(d=>{
      if(d.starter101) return;
      const draft=winterStory();
      for(const page of bundle.pages) Object.assign(by(draft.nodes,page.id),page);
      draft.name+=" · 改写本";
      draft.modified=Date.now();
      d.drafts[draft.id]=draft;
      for(const {work,steps,seen,...state} of bundle.samples){
        const book=d.books[work+"@1"];
        if(!book || !book.id.startsWith("demo-"))continue;
        const s=Object.assign(L.fresh(book),state,{seen});
        s.queue=[];
        s.plan=steps.map(name=>name==="sleep"?name:book.actions.find(a=>a.name===name)?.id);
        if(s.plan.includes(undefined))s.plan=[];
        s.history=seen.map(id=>by(book.nodes,id)).filter(Boolean).map(({id,text,speaker})=>({id,text,speaker}));
        const slot="示例",key=[work,book.version,s.run,s.branch,slot].join("/");
        d.saves[key]={s,slot,time:Date.now()};
        if(work==="demo-rain" && !d.last)d.last=key;
      }
      d.starter101=true;
    });
  }
  function homePage() {
    test = false;
    auto = false;
    reading = "";
    p = null;
    s = null;
    dirty = false;
    try {
      expireTrash();
      const initial=db.read();
      if(!initial.starter101 && !initial.last && !Object.keys(initial.saves).length &&
         !Object.keys(initial.drafts).length && !Object.keys(initial.trash||{}).length &&
         Object.values(initial.books).every(b=>b.source==="示例作品")) installStarter();
    } catch {
      Studio.legacy();
      notice(
        "作品库暂时无法读取，已保留原数据。请检查本机存储权限与剩余空间。",
      );
      return;
    }
    const h = screen("造境集");
    const d=db.read();
    const recent=Array.from(recentIndex(d).values()).sort((a,b)=>b.rec.time-a.rec.time);
    const last=recent.find(x=>x.key===d.last) || recent[0];
    const draft=Object.values(d.drafts).sort((a,b)=>b.modified-a.modified)[0];
    mini(h,"正式版 1.0.1");
    if(!d.starter101)btn(h,"添加示例存档和改写本",()=>{installStarter();homePage()});
    btn(h,"我的收藏",()=>browseShelf("我的收藏"));
    btn(h,"导入作品",()=>importBook(homePage));
    btn(h,"设置",settings);
    const hero=el(box,"section","","hero portalHero");
    mini(hero,"造 境 集　 /　 本 机 作 品 库");
    el(hero,"h2","今天，从哪里开始？");
    const entry=row(hero);
    btn(entry,"浏览作品",()=>browseShelf(),true);
    btn(entry,"帮我选",moodShelf); btn(entry,"创作中心",center);
    const shortcuts=el(box,"div","","portalPair");
    if(last){
      const {book,rec,key}=last;
      const actions=portalCard(shortcuts,(rec.slot==="示例"?"示例进度 · 第 ":"最近游玩 · 第 ")+book.version+" 版",book,progressLabel(rec));
      btn(actions,rec.s.end?"查看结局":rec.slot==="示例"?"接着玩示例":"继续这局",()=>load(key),true); if(rec.slot==="示例")btn(actions,"从头开始",()=>playNew(book));
      btn(actions,"更多进度",()=>browseShelf("最近游玩"));
    } else {
      const actions=portalCard(shortcuts,"第一次游玩",{id:"demo-rain",name:"雨天的约定"},"插画短篇 · 两个结局");
      btn(actions,"进入雨天的约定",()=>{ensureExamples();detail(db.read().books["demo-rain@1"])},true);
    }
    if(draft){
      const actions=portalCard(shortcuts,"最近草稿 · "+draft.kind,draft,"上次修改 "+new Date(draft.modified).toLocaleDateString());
      btn(actions,"继续编辑",()=>openEdit(draft),true);
      btn(actions,"边玩边改",()=>previewDraft(draft));
    } else {
      const actions=portalCard(shortcuts,"第一次创作",winterStory(),"先改一句话，再试着选一条路。");
      btn(actions,"跟着示例写",()=>startSimple(winterStory()),true);
    }
    const strip=el(box,"div","","portalHeading");
    title(strip,"探索不同玩法");
    btn(strip,"全部作品",()=>browseShelf());
    const picks=el(box,"div","","portalPicks");
    for(const [id,name,kind,caption] of [
      ["demo-market","赶早集","混合","体验新作 · 赶早集"],
      ["@summer","盛夏未满","人生","盛夏未满 · 县城人生"],
      ["demo-tide","海街第一炉","经营","开一家面包房"],
      ["demo-rain","雨天的约定","文字","体验插画短篇"]
    ]){
      const tile=card(picks);
      shelfArt(tile,{id,name,kind});
      el(tile,"div",kind+"　／　"+name,"tag");
      btn(tile,caption,()=>{
        if(id==="@summer") return summerPage();
        ensureExamples();
        detail(db.read().books[id+"@1"]);
      });
    }
    const old=el(box,"details","","foot legacyShelf");
    el(old,"summary","旧版沙盒、人生存档与创作工具");
    const tmp = document.createElement("div");
    const children = [...box.children];
    Studio.legacy();
    tmp.append(...box.children);
    box.replaceChildren(...children);
    box.className = "atelier";
    box.classList.add("portalRoom");
    old.append(...tmp.children);
    old.querySelector("details.secondary")?.remove();
    box.addEventListener("close", refreshWorkshop, true);
    old.querySelector("h2")?.remove();
    old.querySelector("p")?.remove();
  }
  function refreshWorkshop(e) {
    if (
      !e.target.matches("dialog.workshop") ||
      !box.classList.contains("atelier") ||
      !box.querySelector(".hero")
    )
      return;
    queueMicrotask(() => {
      if (!box.querySelector("dialog[open]") && box.querySelector(".hero"))
        homePage();
    });
  }
  function winterStory() {
    const book=L.project();
    book.name="只在雪夜开门的花店";
    book.intro="小镇下了第一场雪。关了十年的花店又亮起灯，柜台上有一封写给你的信。";
    book.coverNode="first";
    const scene=(id,name,scenery,text,next="end")=>({id,name,scenery,text,next,speaker:"",options:[]});
    const start=scene("first","初雪","snowshop","你撑着伞走过石桥，看见外婆的花店还亮着灯。门上的铜铃轻轻响了。\n\n可你记得很清楚，十年前，还是你亲手锁的门。","letter");
    const letter=scene("letter","柜台上的信","snowbell","信封里夹着一朵红山茶，信纸上只有一行字。\n\n“要是想我，就摇一下铃。要是过得很好，就替我把花送到桥上。”");
    book.items.push({id:"answer",name:"回信",unit:"",value:0,hidden:true});
    book.nodes=[start,letter];
    for(const [id,key,choice,name,text,line,value] of [
      ["garden","snowgarden","轻轻摇响铜铃","再坐一会儿","门后是满园盛开的山茶。藤椅上搭着你小时候的围巾，旁边摆着两杯热茶。\n\n“又长高了。”有人笑着说。","拉开另一把椅子",1],
      ["bridge","snowbridge","把花带到桥上","给春天的信","天亮时，桥栏上已经放满了红山茶。卖豆浆的阿姨走过来，把她的那朵挨着你的放好。\n\n原来外婆给这么多人写过信。","和她一起走回镇上",2]
    ]) {
      letter.options.push({...L.recipe(choice),next:id});
      const end=scene(id,name,key,text);
      end.options.push({...L.recipe(line),next:"end",effects:[{item:"answer",set:true,value}]});
      book.nodes.push(end);
      book.goals.push({...L.recipe(name),day:1,endingNode:id,test:[{item:"answer",op:"等于",value}]});
    }
    return book;
  }
  function startSimple(book) {
    openEdit(book);
    simpleWriter(by(p.nodes,p.open)?.id || p.nodes[0]?.id);
  }
  function simpleWriter(id,trail=[]) {
    const node=by(p.nodes,id);
    if(!node) return edit();
    tab="对话"; graph=false; index=p.nodes.indexOf(node);
    const leave=()=>{if(dirty) saveDraft();center()};
    const h=screen("轻松写作",leave);
    box.classList.add("simpleRoom");
    el(h,"small",dirty?"未保存":"已保存","saved");
    btn(h,"完整编辑器",()=>{if(dirty)saveDraft();edit()});
    btn(h,"从头试玩",()=>{saveDraft();playNew(p,true)},true);
    btn(h,"发布",publish);
    const nav=row(box);
    nav.classList.add("simpleNav");
    for(const [i,n] of p.nodes.entries()){
      const b=btn(nav,(i+1)+" · "+(n.name||"未命名"),()=>simpleWriter(n.id),n===node);
      b.setAttribute("aria-pressed",String(n===node));
    }
    nav.children[index]?.scrollIntoView({block:"nearest",inline:"nearest"}); const spread=el(box,"div","","split simpleSplit");
    const form=card(spread), sample=card(spread);
    if(matchMedia("(max-width:830px)").matches) btn(h,"查看预览",()=>sample.scrollIntoView({block:"start"})); const art=el(sample,"div","","simpleArt");
    const speaker=el(sample,"div","","tag");
    let artKey=null; const story=note(sample,"","simpleStory");
    const choices=el(sample,"div","","simpleChoices");
    function preview(){
      if(artKey!==(node.sceneryPic||node.scenery||"")){ artKey=node.sceneryPic||node.scenery||""; art.replaceChildren(); drawLandscape(art,node); }
      speaker.textContent=by(p.people,node.speaker)?.name||"旁白";
      story.textContent=node.text||"在正文里写一句话，看看它出现在这里。";
      choices.replaceChildren();
      function follow(next,label){
        const linked=by(p.nodes,next);
        btn(choices,label,()=>{
          if(linked) simpleWriter(next,[...trail,id].slice(-60));
          else trial(id);
        },true);
      }
      if(!node.options.length) follow(node.next,by(p.nodes,node.next)?"下一段":"从这里试玩");
      for(const option of node.options) follow(option.next,option.name||"未命名选项");
      if(trail.length) btn(choices,"回到上一段",()=>simpleWriter(trail.at(-1),trail.slice(0,-1)));
    }
    mini(sample,"点选项跳到对应段落。条件、数值和结局请用「从头试玩」确认。");
    title(form,"写下这一段");
    const fields=row(form);
    const textField=(parent,obj,k,label,opts,limit)=> {
      const input=field(parent,label,obj[k],v=>{
        modify(()=>{obj[k]=v},false,editGroup(obj,k));
        if(obj===node && k==="name") nav.children[index].textContent=(index+1)+" · "+(v||"未命名");
        preview();
      },opts);
      input.maxLength=limit;
    };
    textField(fields,p,"name","作品名",null,150);
    textField(fields,node,"name","段落名",null,150);
    textField(form,node,"text","正文","long",20000);
    const uploaded=node.sceneryPic;
    field(form,"本段插画",uploaded?"custom":node.scenery||"",v=>{
      modify(()=>{
        delete node.scenery;
        delete node.sceneryPic;
        if(v==="custom") node.sceneryPic=uploaded;
        else if(v) node.scenery=v;
      },false);
      preview();
    },[["","无插画"],...(uploaded?[["custom","原上传图片"]]:[]),...landscapes,...rainScenes]);
    title(form,"读者接下来怎么选？");
    if(!node.options.length)
      mini(form,by(p.nodes,node.next)?"新增选择时会保留原来的下一段。":"写完就可以结束，也可以给读者一个选择。");
    const destinations=[["end","结束故事"],...p.nodes.map((n,i)=>[n.id,(i+1)+" · "+(n.name||"未命名")])];
    const route=(owner,label)=>{
      const list=destinations.slice();
      if(p.kind!=="文字"||owner.next==="shop")list.push(["shop","进入经营"]);
      field(form,label,owner.next,v=>{
        modify(()=>{owner.next=v},false);
        preview();
      },list);
    };
    if(!node.options.length)route(node,"读完后前往");
    for(const [i,o] of node.options.entries()){
      textField(form,o,"name","选项 "+(i+1),null,150);
      route(o,"选择后前往");
    }
    const tools=row(form);
    btn(tools,"＋ 新选项和后续段落",()=>{
      const n=newItem("对话",p.nodes.length+1);
      n.name="新段落 "+(p.nodes.length+1);
      modify(()=>{
        if(!node.options.length && node.next && node.next!=="end")
          node.options.push({...L.recipe("继续"),next:node.next});
        node.options.push({...L.recipe("另一个选择"),next:n.id});
        p.nodes.push(n);
      },false);
      simpleWriter(node.id,trail);
    });
    const undoButton=btn(tools,"撤销",()=>{
      if(!undo.length)return;
      redo.push(p); p=undo.pop(); lastEdit=null; saveDraft();
      simpleWriter(by(p.nodes,id)?.id || p.nodes[0]?.id);
    },false,!undo.length);
    undoButton.dataset.history="undo";
    const redoButton=btn(tools,"重做",()=>{
      if(!redo.length)return;
      undo.push(p); p=redo.pop(); lastEdit=null; saveDraft();
      simpleWriter(by(p.nodes,id)?.id || p.nodes[0]?.id);
    },false,!redo.length);
    redoButton.dataset.history="redo";
    mini(form,"要上传图片或设置经营规则，可切换到完整编辑器。");
    preview();
  }
  function coastStory() {
    const book = L.project();
    book.name = "寄给明天的纸飞机";
    book.intro = "最后一天替外公看灯塔，你收到了一封自己十年前写的信。";
    book.coverNode = "first";
    book.items.push({id:"letter",name:"回信",unit:"",value:0,hidden:true});
    const scene = (id,name,scenery,text,next="end") =>
      ({id,name,scenery,text,next,speaker:"",options:[]});
    const first = scene("first","风里的红点","cape",
      "你把灯塔的钥匙装进信封，准备明早交给新来的守塔人。刚封好口，一架红纸飞机越过石墙，正好落在你脚边。机翼上是你十岁时歪歪扭扭的字。","desk");
    const desk = scene("desk","十年前的信","loft",
      "阁楼的圆窗还开着。你摊平纸飞机，读到一句话：“长大的我，你坐过海那边的船了吗？”\n\n窗外，最后一班渡轮鸣了笛。");
    desk.options = [
      {...L.recipe("带上纸飞机，赶去码头"),next:"pier"},
      {...L.recipe("留下来，替外公再点一次灯"),next:"beam"}
    ];
    const pier = scene("pier","赶船","sail",
      "船员收起跳板。你在背面写下“今天，第一次”，把纸飞机举到舷窗前。玻璃上映出一张笑脸，和十岁那年一模一样。");
    const beam = scene("beam","守灯","beacon",
      "光束扫过海湾，远处的渡轮闪了两下灯。你忽然想起，小时候外公说过，两下是“明天见”。你把明早的船票夹进纸飞机。");
    for (const [node,value,name,line] of [
      [pier,1,"海的另一边","把回信收进口袋"],
      [beam,2,"明天见","把纸飞机放在窗台上"]
    ]) {
      node.options.push({...L.recipe(line),next:"end",effects:[{item:"letter",set:true,value}]});
      book.goals.push({...L.recipe(name),endingNode:node.id,day:1,test:[{item:"letter",op:"等于",value}]});
    }
    book.nodes = [first,desk,pier,beam];
    return book;
  }
  function bookCover(parent, book) {
    const node = book.coverNode && by(book.nodes,book.coverNode);
    if (!node || !(node.scenery || node.sceneryPic)) return;
    const frame = el(parent,"div","","zjBookCover");
    drawLandscape(frame,node);
  }
  function endingPicture(parent, book, goal) {
    if(landscapes.has(goal?.imageKey)) return drawLandscape(el(parent,"div","","zjEndingPicture"),{scenery:goal.imageKey});
    const node = goal?.endingNode && by(book.nodes,goal.endingNode);
    if (!node || !(node.scenery || node.sceneryPic)) return;
    const frame = el(parent,"div","","zjEndingPicture");
    drawLandscape(frame,node);
  }
  function endingEditor(parent, goal) {
    const panel = card(parent);
    title(panel,"结局插画");
    mini(panel,"玩家达成这个结局时会看到这张图，正式游玩后还能在结局图鉴里回看。");
    const choices = p.nodes.filter(n=>n.scenery || n.sceneryPic);
    const selected = choices.find(n=>n.id===goal.endingNode);
    field(panel,"结局插画来自",goal.imageKey?"art:"+goal.imageKey:selected?"node:"+selected.id:"",v=>modify(()=>{
      delete goal.imageKey; delete goal.endingNode;
      if(v.startsWith("art:")) goal.imageKey=v.slice(4);
      if(v.startsWith("node:")) goal.endingNode=v.slice(5);
    }),[["","不使用插画"],...choices.map(n=>["node:"+n.id,"段落 · "+n.name]),...[...landscapes].map(([k,v])=>["art:"+k,"素材 · "+v])]);
    if (!choices.length) mini(panel,"可以直接选素材，或去「对话」上传自己的图片。");
    if (goal.endingNode && !selected) {
      mini(panel,"原图已移除，可以重新选图。");
      btn(panel,"取消关联",()=>modify(()=>delete goal.endingNode));
    }
    endingPicture(panel,p,goal);
  }
  function coverEditor(parent) {
    const panel = card(parent);
    title(panel,"作品封面");
    const choices = p.nodes.filter(n => n.scenery || n.sceneryPic);
    mini(panel,"从已配图的对话里选一张。修改本段插画时，封面也会跟着换。");
    if (!choices.length) mini(panel,"先去「对话」添加本段插画，也可以上传自己的图。");
    const active = choices.find(n => n.id === p.coverNode);
    const select = bind(panel,p,"coverNode","封面来自",[
      ["","不使用封面"],...choices.map(n=>[n.id,(p.nodes.indexOf(n)+1)+" · "+n.name])
    ]);
    select.value = active?.id || "";
    bookCover(panel,p);
    if (p.coverNode && !active) {
      mini(panel,"原段落或配图已移除，当前不显示封面。");
      btn(panel,"取消封面关联",()=>modify(()=>delete p.coverNode));
    }
  }
  function center() {
    test = false;
    expireTrash();
    const h = screen("创作中心", homePage);
    box.classList.add("writingRoom");
    btn(h, "浏览作品", ()=>browseShelf());
    btn(h, "导入作品", () => importBook(center));
    const desk = el(box,"section","","writingHero");
    el(desk,"small","创作手记　／　我的工作台");
    el(desk,"h2","想从哪里开始？");
    note(desk,"先改一句话，再点选项看它通向哪里。");
    const start=row(desk);
    btn(start,"跟着示例写",()=>startSimple(winterStory()),true);
    btn(start,"从空白开始写",()=>startSimple(L.project()));
    btn(start,"跟着示例开店",tideDesk);
    const g = el(box, "div", "", "grid");
    g.classList.add("createGrid");
    for (const [k, v, fn] of [
      ["空白对话", "写一句旁白就能开始。", () => L.project()],
      ["空白经营", "设置库存、配方和买卖。", () => L.project("经营")],
      ["混合示例", "跟着小满做一笔赊账。", () => L.bakery()],
    ]) {
      const c = card(g);
      if(k==="空白经营") illustration(c,"market");
      else drawLandscape(c,{scenery:k==="空白对话"?"books":"ferry"});
      title(c, k);
      note(c, v);
      btn(c, "新建" + k, () => openEdit({ ...fn(), id: uid() }), true);
    }
    const starter = card(g);
    drawLandscape(starter,{scenery:"cape"});
    title(starter,"寄给明天的纸飞机");

    note(starter,"四段故事，两个结局。先试玩，再改写。");
    btn(starter,"新建插画故事",()=>openEdit(coastStory()),true);
    mini(box,"新建后会自动保存为独立草稿。在「对话」写正文和配图，在「开局」选封面，在「目标」选结局插画。");
    title(box, "最近草稿");
    const list = Object.values(db.read().drafts).sort(
      (a, b) => b.modified - a.modified,
    );
    if (!list.length)
      mini(box, "第一次创作？选上面任意一项，随时可以回来继续。");
    const tiles=[];
    if(list.length){
      const findDraft=field(box,"查找草稿", "",value=>{
        const term=value.trim().toLocaleLowerCase();
        let matches=0;
        for(const [node,keywords] of tiles){
          node.hidden=!keywords.includes(term);
          if(!node.hidden) matches++;
        }
        countLabel.textContent=matches ? "找到 "+matches+" 份草稿" : "没有匹配的草稿，换个关键词试试。";
      });
      findDraft.type="search";
      findDraft.placeholder="作品名、作者、简介或玩法";
    }
    const countLabel=el(box,"small");
    countLabel.setAttribute("aria-live","polite");
    for (const a of list) {
      let x = card(box);
      tiles.push([x,[a.name,a.kind,a.author,a.intro].join(" ").toLocaleLowerCase()]);
      x.classList.add("draftTile");
      title(x, a.name);
      bookCover(x,a);
      mini(x, a.kind + " · " + new Date(a.modified).toLocaleString());
      btn(x, "继续编辑", () => openEdit(a), true);
      if(a.nodes.length) btn(x,"轻松写作",()=>startSimple(a));
      btn(x, "边玩边改", () => previewDraft(a));
      btn(x, "复制为独立作品", () =>
        openEdit({
          ...clone(a),
          id: uid(),
          name: a.name + " · 副本",
          version: 0,
        }),
      );
      btn(x, "删除草稿", () => deleteDraft(a)).classList.add("danger");
    }
    const d = db.read(),
      trashed = Object.values(d.trash || {}).sort(
        (a, b) => b.deletedAt - a.deletedAt,
      );
    const bin = el(box, "details", "", "trashBox");
    bin.open = trashOpen;
    bin.ontoggle = () => {
      trashOpen = bin.open;
    };
    el(
      bin,
      "summary",
      "回收站（" +
        trashed.length +
        "）" +
        (trashed.length ? " · 草稿保留 30 天内可恢复" : ""),
    );
    if (!trashed.length)
      mini(
        bin,
        "空。删除草稿会先放到这里，保留 30 天；期间可以恢复，到期自动清理。已发布作品和游戏存档不受影响。",
      );
    for (const t of trashed) {
      const x = card(bin),
        draft = t.draft || {};
      title(x, draft.name || "未命名作品");
      const days = Math.max(0, Math.ceil((t.expiresAt - Date.now()) / DAY_MS));
      mini(
        x,
        (draft.kind || "作品") +
          " · 删除于 " +
          new Date(t.deletedAt).toLocaleString() +
          " · 还剩 " +
          days +
          " 天",
      );
      btn(x, "恢复草稿", () => restoreDraft(draft.id), true);
      btn(x, "彻底删除", () => purgeTrash(draft.id)).classList.add("danger");
    }
    if (trashed.length)
      btn(bin, "清空回收站", () => {
        if (
          !confirm(
            "彻底清空回收站里的草稿？此操作不能撤销；已发布作品和游戏存档不受影响。",
          )
        )
          return;
        db.update((d) => (d.trash = {}));
        trashOpen = false;
        center();
      }).classList.add("danger");
  }
  function expireTrash() {
    const d = db.read(),
      now = Date.now();
    if (!d.trash) return;
    const expired = Object.entries(d.trash)
      .filter(
        ([, t]) => !t || !Number.isFinite(t.expiresAt) || t.expiresAt <= now,
      )
      .map(([id]) => id);
    if (!expired.length) return;
    db.update((x) => {
      if (!x.trash) return;
      for (const id of expired) delete x.trash[id];
    });
  }
  function deleteDraft(a) {
    const d = db.read(),
      versions = Object.values(d.books || {}).filter(
        (b) => b.id === a.id,
      ).length;
    const question =
      "把草稿「" +
      a.name +
      "」移入回收站？\n30 天内可以恢复。" +
      (versions
        ? "已发布的 " +
          versions +
          " 个版本和所有游戏存档不受影响，以后仍可从已发布作品继续编辑。"
        : "");
    if (!confirm(question)) return;
    const now = Date.now();
    db.update((d) => {
      d.trash ??= {};
      d.trash[a.id] = {
        draft: a,
        previous: d.previous?.[a.id] ?? null,
        recovery: d.recovery?.[a.id] ?? null,
        deletedAt: now,
        expiresAt: now + TRASH_DAYS * DAY_MS,
      };
      delete d.drafts[a.id];
      if (d.previous) delete d.previous[a.id];
      if (d.recovery) delete d.recovery[a.id];
    });
    trashOpen = true;
    center();
  }
  function restoreDraft(id) {
    const d = db.read(),
      t = d.trash?.[id];
    if (!t) throw Error("回收站里没有这份草稿");
    if (t.expiresAt <= Date.now()) {
      expireTrash();
      center();
      throw Error("这份草稿已超过保留期，已从回收站清理");
    }
    if (d.drafts[id])
      throw Error("最近草稿里已有同一份草稿，请先处理后再恢复回收站副本");
    db.update((d) => {
      d.drafts[id] = t.draft;
      if (t.previous) {
        d.previous ??= {};
        d.previous[id] = t.previous;
      }
      if (t.recovery) {
        d.recovery ??= {};
        d.recovery[id] = t.recovery;
      }
      delete d.trash[id];
    });
    trashOpen = Object.keys(db.read().trash || {}).length > 0;
    center();
  }
  function purgeTrash(id) {
    const t = db.read().trash?.[id];
    if (!t) return;
    if (
      !confirm(
        "彻底删除回收站里的草稿「" +
          (t.draft?.name || "未命名作品") +
          "」？此操作不能撤销；已发布作品和游戏存档不受影响。",
      )
    )
      return;
    db.update((d) => {
      delete d.trash[id];
    });
    trashOpen = Object.keys(db.read().trash || {}).length > 0;
    center();
  }
  function openEdit(a) {
    // Only repair editable copies. Published stories and live saves keep their IDs.
    if (a.id !== "demo-rain" && a.people.some(person => person.id === "qing") &&
        a.nodes.some(node => node.id === "qing")) {
      a = clone(a);
      const personId = uid();
      by(a.people, "qing").id = personId;
      for (const node of a.nodes)
        if (node.speaker === "qing") node.speaker = personId;
    }

    original = null;
    if (db.read().drafts[a.id])
      db.update((d) => {
        d.previous ??= {};
        d.recovery ??= {};
        d.previous[a.id] = d.recovery[a.id] || a;
        d.recovery[a.id] = a;
      });
    p = a;
    s = null;
    test = false;
    tab = p.kind === "经营" ? "资源" : "对话";
    graph = false;
    index = 0;
    undo = [];
    redo = [];
    saveDraft();
    edit();
  }
  function saveDraft() {
    p.modified = Date.now();
    dirty = true;
    const y = box.querySelector(".saved");
    if (y) y.textContent = "未保存";
    db.update((d) => {
      d.recovery ??= {};
      if (d.drafts[p.id] && !d.recovery[p.id])
        d.recovery[p.id] = d.drafts[p.id];
      d.drafts[p.id] = p;
    });
    dirty = false;
    if (y) y.textContent = "已保存";
  }
  function modify(fn, draw = true, group = null) {
    const now = Date.now();
    const continuing =
      group && lastEdit?.key === group && now - lastEdit.at < 900;
    if (!continuing) {
      undo.push(clone(p));
      if (undo.length > 60) undo.shift();
    }
    redo = [];
    fn();
    lastEdit = group ? { key: group, at: now } : null;
    syncHistoryButtons();
    saveDraft();
    if (draw) edit();
  }
  function syncHistoryButtons() {
    const undoButton = box.querySelector('button[data-history="undo"]');
    const redoButton = box.querySelector('button[data-history="redo"]');
    if (undoButton) undoButton.disabled = !undo.length;
    if (redoButton) redoButton.disabled = !redo.length;
  }
  function bind(x, obj, k, name, opts, draw = Array.isArray(opts)) {
    return field(
      x,
      name,
      obj[k],
      (v) =>
        modify(
          () => (obj[k] = v),
          draw,
          Array.isArray(opts) ? null : editGroup(obj, k),
        ),
      opts,
    );
  }
  function swap(a, b) {
    if (a.length) {
      b.push(p);
      p = a.pop();
      saveDraft();
      edit();
    }
  }
  function go(t, i = 0) {
    tab = t;
    index = i;
    edit();
    reveal(box.querySelector(".edit > section"),155,3);
  }
  const pick = (a, empty = "请选择") => [
    ["", empty],
    ...a.map((v) => [v.id, v.name]),
  ];
  function routes() {
    return [
      ["end", "结束游戏"],
      ["shop", "返回店铺"],
      ...p.nodes.map((i) => [i.id, i.name]),
    ];
  }
  function flowChoices(n) {
    return n.options.length ? n.options : [n];
  }
  function drawFlowMap(m) {
    flowRedraw = null;
    const entries = new Map();
    function addEntry(id, label) {
      if (!by(p.nodes, id)) return;
      const list = entries.get(id) || [];
      if (!list.includes(label)) list.push(label);
      entries.set(id, list);
    }
    addEntry(p.open, "起点");
    for (const [label, list] of [
      ["行动", p.actions],
      ["事件", p.events],
    ])
      for (const a of list)
        if (a.next) addEntry(a.next, label + "「" + a.name + "」入口");
    const levels = new Map(),
      queue = [];
    let visited = 0;
    function explore() {
      while (visited < queue.length) {
        const id = queue[visited++],
          n = by(p.nodes, id);
        for (const b of flowChoices(n))
          if (by(p.nodes, b.next) && !levels.has(b.next)) {
            levels.set(b.next, levels.get(id) + 1);
            queue.push(b.next);
          }
      }
    }
    for (const id of entries.keys()) {
      levels.set(id, 0);
      queue.push(id);
    }
    explore();
    const linkedIds = new Set(queue);
    const unused = p.nodes.filter((n) => !linkedIds.has(n.id));
    // 尚未接到开头/行动入口的段落也按各自的第一段作为临时起点排开，
    // 这样作者写下对白和选项后马上能看分支，而不是只见一张待接线清单。
    for (const n of p.nodes)
      if (!levels.has(n.id)) {
        levels.set(n.id, 0);
        queue.push(n.id);
        explore();
      }
    const reachable = queue.map((id) => by(p.nodes, id));
    const hasStory =
      p.nodes.some((n) => n.text.trim() || n.options.length) ||
      p.nodes.length > 1;
    const intro = el(m, "div", "", "flowIntro");
    note(
      intro,
      "从开头沿箭头往后看：每个箱子是一段对白，箱内小条是选项，箭头指向选完后的去向；点击箱名回到文字编辑。",
    );
    const branchCount = reachable.reduce(
      (sum, n) => sum + flowChoices(n).length,
      0,
    );
    const summary = el(
      intro,
      "span",
      "共 " +
        reachable.length +
        " 段 · " +
        branchCount +
        " 个去向" +
        (unused.length ? " · " + unused.length + " 段未接入" : ""),
      "flowSummary",
    );
    summary.setAttribute("aria-live", "polite");
    if (!hasStory) {
      const empty = el(
        m,
        "div",
        "还没有可展示的走向。先回到文字编辑写下一句对白或添加选项；之后这里会按真实内容自动连起来。",
        "flowEmpty",
      );
      return;
    }
    const legend = el(m, "div", "", "flowLegend");
    for (const [label, mark] of [
      ["正常去向", ""],
      ["回头或回路", "flowLegendBack"],
      ["虚线框：还没接到开头", "flowLegendDots"],
    ]) {
      const item = el(legend, "span");
      el(item, "i", "", mark);
      el(item, "span", label);
    }
    const map = el(m, "div", "", "flowMap");
    map.setAttribute("role", "group");
    map.setAttribute("aria-label", "作品走向图");
    const canvas = el(map, "div", "", "flowCanvas");
    const SVG = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", "flowEdgeLayer");
    svg.setAttribute("aria-hidden", "true");
    const defs = document.createElementNS(SVG, "defs");
    for (const [id, color] of [
      ["flowArrow", "#5c8377"],
      ["flowArrowBack", "#af6a38"],
    ]) {
      const marker = document.createElementNS(SVG, "marker");
      for (const [k, v] of Object.entries({
        id,
        markerWidth: "9",
        markerHeight: "9",
        refX: "8",
        refY: "4",
        orient: "auto",
        markerUnits: "strokeWidth",
      }))
        marker.setAttribute(k, v);
      const arrow = document.createElementNS(SVG, "path");
      arrow.setAttribute("d", "M 0 0 L 9 4 L 0 8 z");
      arrow.setAttribute("fill", color);
      marker.append(arrow);
      defs.append(marker);
    }
    svg.append(defs);
    canvas.append(svg);
    const columns = el(canvas, "div", "", "flowColumns");
    const sourceEls = new Map(),
      nodeEls = new Map(),
      endpointEls = new Map();
    const edges = [],
      unresolved = [];
    let usesEnd = false,
      usesShop = false;
    for (const n of reachable)
      for (const b of flowChoices(n)) {
        if (b.next === "end") usesEnd = true;
        if (b.next === "shop") usesShop = true;
      }
    const maxLevel = Math.max(...reachable.map((n) => levels.get(n.id)), 0);
    for (let level = 0; level <= maxLevel; level++) {
      const column = el(columns, "div", "", "flowColumn");
      for (const n of p.nodes.filter((n) => levels.get(n.id) === level)) {
        const card = el(column, "article", "", "flowNode");
        card.dataset.flowNode = n.id;
        nodeEls.set(n.id, card);
        if (p.nodes[index] === n) card.classList.add("current");
        if (!linkedIds.has(n.id)) card.classList.add("orphan");
        const tags = entries.get(n.id);
        if (tags?.length) el(card, "div", tags.join(" · "), "flowNodeTag");
        else if (!linkedIds.has(n.id))
          el(card, "div", "未接入 · 先看这一支的去向", "flowNodeTag");
        const nameButton = btn(card, n.name || "未命名段落", () => {
          graph = false;
          go("对话", p.nodes.indexOf(n));
        });
        nameButton.classList.add("flowName");
        const snippet = n.text.trim();
        el(
          card,
          "p",
          snippet
            ? snippet.length > 84
              ? snippet.slice(0, 84) + "…"
              : snippet
            : "（还没有正文）",
          "flowSnippet",
        );
        for (const b of flowChoices(n)) {
          const valid =
            b.next === "end" || b.next === "shop" || by(p.nodes, b.next);
          const target =
            b.next === "end"
              ? "结局"
              : b.next === "shop"
                ? "店铺"
                : by(p.nodes, b.next)?.name;
          const row = el(
            card,
            "div",
            "",
            "flowChoice" + (valid ? "" : " pending"),
          );
          row.dataset.flowSource = b.id;
          sourceEls.set(b.id, row);
          el(
            row,
            "strong",
            n.options.length ? b.name || "未命名选项" : "读完",
            "flowChoiceName",
          );
          el(
            row,
            "span",
            valid ? "→ " + target : "→ 未连接",
            "flowChoiceTarget",
          );
          if (valid) {
            const back = levels.has(b.next) && levels.get(b.next) <= level;
            edges.push({ from: b.id, to: b.next, back, source: row });
          } else unresolved.push(b.name || n.name);
        }
      }
    }
    if (usesEnd || usesShop) {
      const column = el(columns, "div", "", "flowColumn");
      column.style.flex = "0 0 155px";
      column.style.width = "155px";
      if (usesEnd) {
        const end = el(column, "div", "", "flowEndpoint");
        end.dataset.flowNode = "end";
        el(end, "strong", "结局");
        el(end, "small", "故事在这里结束");
        endpointEls.set("end", end);
      }
      if (usesShop) {
        const end = el(column, "div", "", "flowEndpoint");
        end.dataset.flowNode = "shop";
        el(end, "strong", "店铺");
        el(end, "small", "回到经营主页");
        endpointEls.set("shop", end);
      }
    }
    function drawEdges() {
      if (!canvas.isConnected) return;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(canvas.scrollWidth, Math.ceil(rect.width));
      const height = Math.max(canvas.scrollHeight, Math.ceil(rect.height));
      svg.setAttribute("width", width);
      svg.setAttribute("height", height);
      svg.setAttribute("viewBox", "0 0 " + width + " " + height);
      svg.querySelectorAll("path.flowEdge").forEach((el) => el.remove());
      for (const edge of edges) {
        const target = nodeEls.get(edge.to) || endpointEls.get(edge.to);
        if (!target) continue;
        const s = edge.source.getBoundingClientRect(),
          t = target.getBoundingClientRect();
        const sx = s.right - rect.left,
          sy = s.top - rect.top + s.height / 2,
          tx = t.left - rect.left,
          ty = t.top - rect.top + t.height / 2;
        let d;
        if (edge.back || tx <= sx) {
          const c = 64;
          d = `M ${sx} ${sy} C ${sx + c} ${sy + 26}, ${tx - c} ${ty + 26}, ${tx} ${ty}`;
        } else {
          const gap = Math.max(32, (tx - sx) * 0.46);
          d = `M ${sx} ${sy} C ${sx + gap} ${sy}, ${tx - gap} ${ty}, ${tx} ${ty}`;
        }
        const path = document.createElementNS(SVG, "path");
        path.setAttribute("class", "flowEdge" + (edge.back ? " back" : ""));
        path.setAttribute("d", d);
        svg.append(path);
      }
    }
    drawEdges();
    if (typeof requestAnimationFrame === "function")
      requestAnimationFrame(drawEdges);
    flowRedraw = drawEdges;
    if (unresolved.length)
      note(
        m,
        "提醒：有 " +
          unresolved.length +
          " 条去向还没连接，对应的小条显示为橙黄色。",
      );
    showUnused();
    function showUnused() {
      if (!unused.length) return;
      const wrap = el(m, "section", "", "flowUnused");
      title(wrap, "还没接到开头的段落（" + unused.length + "）");
      mini(
        wrap,
        "这些段落还没有从开头或入口连过来；接上之后才会进入上面的走向。",
      );
      const list = el(wrap, "div");
      for (const n of unused)
        btn(list, n.name || "未命名段落", () => {
          graph = false;
          go("对话", p.nodes.indexOf(n));
        });
    }
  }
  function edit() {
    if (original) {
      p = original;
      original = null;
    }
    test = false;
    temp = null;
    s = null;
    reading = "";
    auto = false;
    lastEdit = null;
    const h = screen("编辑作品", () => {
      if (dirty) saveDraft();
      center();
    }, editing);
    editing = true;
    box.classList.add("writingEditor");
    el(h, "small", dirty ? "未保存" : "已保存", "saved");
    const undoButton = btn(h, "撤销", () => swap(undo, redo));
    undoButton.dataset.history = "undo";
    undoButton.title = "撤销上一步（Ctrl+Z）";
    const redoButton = btn(h, "重做", () => swap(redo, undo));
    redoButton.dataset.history = "redo";
    redoButton.title = "重做（Ctrl+Shift+Z）";
    syncHistoryButtons();
    btn(
      h,
      "试玩",
      () => {
        saveDraft();
        playNew(p, true);
      },
      true,
    );
    if(p.nodes.length) btn(h,"轻松写作",()=>simpleWriter(p.nodes[tab==="对话"?index:0]?.id));
    btn(h, "发布", publish);
    mini(
      h,
      "自动保存 · Ctrl+S 保存 · Ctrl+Z 撤销 · Ctrl+Shift+Z 重做 · Ctrl+Enter 试玩",
    );
    const g = el(box, "div", "", "edit"),
      nav = el(g, "nav", "", "zjRail"),
      m = el(g, "section"),
      r = el(g, "aside");
    bind(nav, p, "name", "作品名", null, false);
    const groups = {
      人物: "people",
      资源: "items",
      对话: "nodes",
      行动: "actions",
      事件: "events",
      地点: "places",
      目标: "goals",
    };
    for (const t of ["开局", ...Object.keys(groups), "时间", "界面"])
      btn(nav, t, () => go(t), t === tab).setAttribute("aria-pressed", String(t === tab));
    const a = p[groups[tab]];
    field(nav, "快速查找", "", (v) => {
      const list = nav.querySelector(".lookup");
      list.replaceChildren();
      if (v.trim())
        for (const [key, prop] of Object.entries(groups))
          p[prop].forEach((entry, i) => {
            if (entry.name.includes(v.trim()))
              btn(list, key + " · " + entry.name, () => go(key, i));
          });
    });
    el(nav, "div", "", "lookup");
    const utilities = el(nav,"div","","zjUtilities");
    btn(utilities, "平台设置", () => settings(edit));
    btn(utilities, "检查作品", inspect);
    if (lastTrial?.id === p.id)
      btn(utilities, "按原条件重试", () => {
        const v = clone(p);
        if (lastTrial.start !== "shop" && !by(v.nodes, lastTrial.start))
          throw Error("原来的起点已经移除，请重新选择");
        for (const item of v.items)
          if (Object.hasOwn(lastTrial.values, item.id))
            item.value = lastTrial.values[item.id];
        original = p;
        playNew(v, true, lastTrial.start);
      });
    btn(utilities, "恢复草稿", recoverDraft);
    if (!a) return special(m, r);
    index = Math.max(0, Math.min(index, a.length - 1));
    const bar = row(m);
    bar.classList.add("itemTabs");
    a.forEach((v, i) =>
      btn(bar, v.name || "未命名", () => go(tab, i), i === index).setAttribute("aria-pressed", String(i === index)),
    );
    btn(bar, "＋ 添加" + tab, () =>
      modify(() => {
        a.push(newItem(tab, a.length + 1));
        index = a.length - 1;
      }),
    );
    const obj = a[index];
    if (!obj) {
      note(m, "点击上方按钮添加第一项。");
      return;
    }
    if (tab === "对话") {
      btn(bar, graph ? "切回文字" : "流程图", () => {
        graph = !graph;
        edit();
      });
      if (graph) {
        g.classList.add("flowMode");
        r.remove();
        drawFlowMap(m);
        return;
      }
      bind(m, obj, "name", "对话名称");
      field(
        m,
        "说话人",
        obj.speaker,
        (v) =>
          modify(() => {
            obj.speaker = v;
            delete obj.expression;
          }),
        pick(p.people, "旁白"),
      );
      bind(m, obj, "text", "正文", "long");
      landscapePicker(m, obj); 
      scenePicture(m, obj);
      bind(r, obj, "layout", "本段排版", [
        ["", "跟随作品"],
        "文字",
        "经营",
        "混合",
      ]);

      if (!obj.options.length) bind(m, obj, "next", "读完以后", routes());
      for (const o of obj.options) {
        let c = card(m);
        bind(c, o, "name", "选项文字");
        bind(c, o, "next", "下一步", routes());
        const linked = by(p.nodes, o.next);
        if (linked)
          btn(c, "仅此处改为独立副本", () =>
            modify(() => {
              const v = clone(linked);
              v.id = uid();
              v.name += " · 副本";
              for (const op of v.options) op.id = uid();
              p.nodes.push(v);
              o.next = v.id;
            }),
          );
        btn(c, "新建后续对白", () =>
          modify(() => {
            const v = newItem("对话", p.nodes.length + 1);
            p.nodes.push(v);
            o.next = v.id;
            index = p.nodes.length - 1;
          }),
        );
        rules(c, o);
        tools(c, obj.options, o);
      }
      btn(m, "＋ 添加选项", () =>
        modify(() =>
          obj.options.push({
            ...L.recipe("回答 " + (obj.options.length + 1)),
            next: "end",
          }),
        ),
      );
      btn(r, "从这里试玩", () => trial(obj.id));
      btn(r, "试着改开局数值", () => trial(p.open));
    } else {
      bind(m, obj, "name", tab + "名称");
      editorFields(m, r, obj);
    }
    const refs = [...p.actions, ...p.events, ...p.nodes].filter(
      (v) => v !== obj && JSON.stringify(v).includes('"' + obj.id + '"'),
    );
    title(r, "用在了哪里");
    for (const v of refs)
      btn(r, v.name, () =>
        go(
          p.nodes.includes(v) ? "对话" : p.events.includes(v) ? "事件" : "行动",
          (p.nodes.includes(v) ? p.nodes : p.events).includes(v)
            ? (p.nodes.includes(v) ? p.nodes : p.events).indexOf(v)
            : p.actions.indexOf(v),
        ),
      );
    if (!refs.length) mini(r, "目前没有其他内容引用");
    title(r, "当前" + tab);
    mini(r, "改名称不会断开已有连接。");
    tools(r, a, obj);
  }
  function tools(x, a, o) {
    const bar = row(x);
    bar.classList.add("zjItemTools");
    for (const [label, d] of [
      ["上移", -1],
      ["下移", 1],
    ])
      btn(
        bar,
        label,
        () =>
          modify(() => {
            const i = a.indexOf(o);
            a.splice(i, 1);
            a.splice(i + d, 0, o);
            if (!p.nodes.some((n) => n.options === a)) index = i + d;
          }),
        false,
        !a[a.indexOf(o) + d],
      );
    btn(bar, "复制", () =>
      modify(() => {
        const v = clone(o);
        v.id = uid();
        v.name += " · 副本";
        v.options?.forEach((i) => (i.id = uid()));
        a.push(v);
      }),
    );
    btn(bar, "移除", () => {
      if (JSON.stringify(p).split('"' + o.id + '"').length <= 2) {
        if (confirm("移除这项内容？可撤销。"))
          modify(() => a.splice(a.indexOf(o), 1));
        return;
      }
      x.querySelector(".usedBeforeRemove")?.remove();
      const removal = el(x, "section", "", "card usedBeforeRemove");
      note(
        removal,
        "“" +
          (o.name || "未命名") +
          "”正在被使用，不能直接移除。可以先把它替换为另一项，再一起修改关联；也可以取消。",
      );
      const others = a.filter((v) => v !== o);
      if (others.length) {
        const label = el(removal, "label", "替换为");
        const select = el(label, "select");
        select.setAttribute("aria-label", "替换为");
        for (const v of others)
          select.add(new Option(v.name || "未命名", v.id));
        btn(
          removal,
          "替换并移除",
          () => {
            const target = others.find((v) => v.id === select.value);
            if (!target) throw Error("请选择要替换的内容");
            if (
              !confirm(
                "把对“" +
                  (o.name || "未命名") +
                  "”的引用改到“" +
                  (target.name || "未命名") +
                  "”后再移除前者？可撤销。",
              )
            )
              return;
            modify(() => {
              replaceReferences(p, o.id, target.id);
              a.splice(a.indexOf(o), 1);
              if (index >= a.length) index = Math.max(0, a.length - 1);
            });
            warn(
              "已替换并移除：“" +
                (o.name || "未命名") +
                "” → “" +
                (target.name || "未命名") +
                "”。",
            );
          },
          true,
        );
      } else {
        note(removal, "同类别里没有可替换的项目。请先取消，添加另一项后再试。");
      }
      btn(removal, "取消移除", () => removal.remove());
      x.append(removal);
    }).classList.add("danger");
  }
  function replaceReferences(value, from, to) {
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i++) {
        if (value[i] === from) value[i] = to;
        else if (value[i] && typeof value[i] === "object")
          replaceReferences(value[i], from, to);
      }
    } else if (value && typeof value === "object") {
      for (const k of Object.keys(value)) {
        if (value[k] === from) value[k] = to;
        else if (value[k] && typeof value[k] === "object")
          replaceReferences(value[k], from, to);
      }
    }
  }
  function newItem(t, i) {
    const name = t + i,
      id = uid();
    if (t === "对话")
      return { id, name, speaker: "", text: "", options: [], next: "end" };
    if (t === "资源") return { id, name, value: 0, unit: "个" };
    if (t === "行动") return L.recipe(name);
    if (t === "事件") return { ...L.recipe(name), day: 2, hour: 540, order: 0 };
    if (t === "目标") return { ...L.recipe(name), day: 1 };
    return { id, name, info: "" };
  }
  function rules(x, a) {
    const b = el(x, "details");
    b.open = !!a.test.length || !!a.credit || !!a.effects.length;
    el(
      b,
      "summary",
      "条件与结果" + (a.test.length ? " · " + a.test.length + " 条条件" : ""),
    );
    for (const t of a.test) {
      bind(b, t, "item", "检查资源", pick(p.items), false);
      bind(b, t, "op", "比较", ["至少", "至多", "等于"], false);
      bind(b, t, "value", "需要多少");
      btn(b, "移除条件", () =>
        modify(() => a.test.splice(a.test.indexOf(t), 1)),
      );
    }
    btn(b, "＋ 条件", () => {
      modify(() => {
        if (!p.items.length) p.items.push(newItem("资源", 1));
        a.test.push({ item: p.items[0].id, op: "至少", value: 1 });
      });
    });
    moreRules(b, a);
  }

  const faces = [
    ["smilePic", "开心"],
    ["sadPic", "难过"],
    ["angryPic", "生气"],
    ["surprisePic", "惊讶"],
  ];
  function picture(person, node) {
    if (!person || node.position === "隐藏") return "";
    return (
      (faces.some(([k]) => k === node.expression) && person[node.expression]) ||
      person.portrait ||
      ""
    );
  }
  function expressions(panel, person) {
    const d = el(panel, "details");
    el(
      d,
      "summary",
      "添加表情图片 · 已有 " + faces.filter(([k]) => person[k]).length + " 张",
    );
    mini(
      d,
      "给同一个人准备不同表情，再到对话里逐段选择。移除表情后会改用默认立绘。",
    );
    for (const [key, label] of faces) {
      const line = card(d);
      const picker = el(el(line, "label", label + "表情"), "input");
      picker.type = "file";
      picker.accept = "image/*";
      picker.setAttribute("aria-label", label + "表情");
      if (person[key]) {
        const img = el(line, "img", "", "portraitPreview");
        img.src = person[key];
        img.alt = label;
        btn(line, "移除" + label + "表情", () =>
          modify(() => delete person[key]),
        );
      }
      picker.onchange = async () => {
        const file = picker.files[0],
          work = p;
        if (!file) return;
        try {
          const url = await backgroundFromFile(file);
          if (p !== work || !p.people.includes(person)) return;
          modify(() => (person[key] = url));
          warn(label + "表情已添加，在对话中选择即可使用。");
        } catch (e) {
          warn(e.message || "无法导入图片");
        }
      };
    }
  }
  const rainScenes = new Map([["rain-first","雨中末班车"],["rain-qing","黄伞小晴"],["rain-stay","共伞归途"],["rain-go","空座纸鹤"]]);
  const landscapes = new Map([
    ["tidefront","海街清晨"],["tidedough","窗前揉面"],["tideoven","贝壳面包"],["tidenight","渔港晚灯"],
    ["snowshop","初雪花店"],["snowbell","山茶与铃"],["snowgarden","星夜花房"],["snowbridge","晨光石桥"],
    ["cape","向风灯塔"], ["loft","阁楼来信"], ["sail","落日启航"], ["beacon","星海灯火"],
    ["books", "晨光书店"], ["train", "盛夏站台"],
    ["ferry", "晚霞渡口"], ["stars", "山顶流星"],
  ]);
  function drawLandscape(parent, node) {
    if (rainScenes.has(node.scenery)) {
      rainArt(parent, node.scenery.slice(5));
    } else if (landscapes.has(node.scenery)) {
      const view = el(parent, "div", "", "zjLandscape zj-" + node.scenery);
      view.setAttribute("role", "img");
      view.setAttribute("aria-label", landscapes.get(node.scenery));
    } else if (typeof node.sceneryPic === "string" &&
        /^data:image\/(png|jpeg|webp);base64,/.test(node.sceneryPic)) {
      const view = el(parent, "img", "", "zjLandscape");
      view.src = node.sceneryPic;
      view.alt = node.name + " · 场景插画";
    } else return false;
    return true;
  }
  function landscapePicker(parent, node) {
    const panel = card(parent);
    title(panel, "本段插画");
    mini(panel, "点一张图看大图。只影响这一段，发布和分享时会一起带上。");
    const grid = el(panel, "div", "", "zjSwatches");
    const actions = el(panel, "div", "", "zjArtActions");
    const preview = el(panel, "div", "", "zjArtPreview");
    const status = el(preview, "div");
    status.setAttribute("aria-live", "polite");
    const frame = el(preview, "div");
    function refresh() {
      frame.replaceChildren();
      const shown = drawLandscape(frame, node);
      status.textContent = shown ? "游玩预览 · " + (landscapes.get(node.scenery) || rainScenes.get(node.scenery) || "我的图片") : "当前无插画";
      clear.disabled = !shown;
      cover.disabled = !shown && p.coverNode !== node.id;
      cover.textContent = p.coverNode === node.id ? "取消作品封面" : "设为作品封面";
      for (const b of grid.children)
        b.setAttribute("aria-pressed", String(b.dataset.key === node.scenery));
    }
    function choose(key, url) {
      modify(() => {
        delete node.scenery;
        delete node.sceneryPic;
        if (key) node.scenery = key;
        if (url) node.sceneryPic = url;
      }, false);
      refresh();
    }
    for (const [key, name] of landscapes) {
      const b = btn(grid, "", () => choose(key));
      b.dataset.key = key;
      drawLandscape(b, {scenery:key});
      el(b, "span", name);
    }
    const file = el(actions, "input");
    file.type = "file";
    file.accept = "image/png,image/jpeg,image/webp";
    file.style.display = "none";
    btn(actions, "用自己的图片", () => file.click());
    const clear = btn(actions, "移除插画", () => choose());
    clear.classList.add("danger");
    const cover = btn(actions,"设为作品封面",()=>{
      modify(()=>{
        if (p.coverNode === node.id) delete p.coverNode;
        else p.coverNode = node.id;
      },false);
      refresh();
    });
    file.onchange = async () => {
      const chosen = file.files[0], owner = p;
      if (!chosen) return;
      file.value = "";
      try {
        const url = await backgroundFromFile(chosen);
        if (p === owner && panel.isConnected && p.nodes.includes(node)) choose("", url);
      } catch (e) { warn(e.message || "图片导入失败"); }
    };
    refresh();
  }
  function scenePicture(m, n) {
    const person = by(p.people, n.speaker);
    if (!person) return;
    const panel = card(m);
    const choices = faces.filter(([k]) => person[k]);
    const select = bind(panel, n, "expression", "这段的表情", [
      ["", "默认立绘"],
      ...choices,
    ]);
    select.value = choices.some(([k]) => k === n.expression)
      ? n.expression
      : "";
    const pos = bind(panel, n, "position", "立绘位置", [
      ["", "右侧"],
      "左侧",
      "居中",
      "隐藏",
    ]);
    pos.value = n.position || "";
    const url = picture(person, n);
    if (url) {
      const img = el(panel, "img", "", "portraitPreview");
      img.src = url;
      img.alt = "本段立绘预览";
      img.style.display = "block";
      img.style.marginInline =
        n.position === "左侧"
          ? "0 auto"
          : n.position === "居中"
            ? "auto"
            : "auto 0";
    } else
      mini(
        panel,
        n.position === "隐藏"
          ? "这段只显示名字和正文。"
          : "在人物页添加默认立绘或表情图片。",
      );
  }
  function editorFields(m, r, o) {
    if (tab === "人物" || tab === "地点") {
      bind(m, o, "info", "身份与备注");
      if (tab === "人物") {
        bind(m, o, "role", "身份");
        bind(
          m,
          o,
          "relation",
          "关系对象",
          pick(
            p.people.filter((x) => x !== o),
            "无",
          ),
        );
        bind(m, o, "bond", "关系说明");
        mini(
          m,
          "双方都在对白中出场后，玩家可以查看关系。身份和公开个人数值也会显示，备注仅自己可见。",
        );
        const portrait = card(m);
        title(portrait, "人物图片（立绘或头像）");
        note(
          portrait,
          "这段对白由" +
            (o.name || "该人物") +
            "说出口时显示在正文旁。图片只保存在本机，也会随作品分享包导出。",
        );
        if (o.portrait) {
          const preview = el(portrait, "img", "", "portraitPreview");
          preview.src = o.portrait;
          preview.alt = (o.name || "人物") + "的立绘预览";
          btn(portrait, "移除人物图片", () => {
            modify(() => {
              o.portrait = "";
            });
            warn("人物图片已移除。");
          });
        }
        const portraitPicker = el(
          portrait,
          "label",
          "选择人物图片（PNG、JPEG、WebP 等）",
        );
        const portraitFile = el(portraitPicker, "input");
        portraitFile.type = "file";
        portraitFile.accept = "image/*";
        portraitFile.setAttribute("aria-label", "选择人物图片");
        portraitFile.onchange = async () => {
          const chosen = portraitFile.files[0];
          if (!chosen) return;
          const owner = p;
          try {
            const url = await backgroundFromFile(chosen);
            if (p !== owner) return;
            modify(() => {
              o.portrait = url;
            });
            warn("人物图片已导入，会在试玩和游玩的对白旁显示。");
          } catch (e) {
            warn(e.message || "图片导入失败，请换一张。");
          }
        };
        mini(
          portrait,
          "建议用透明背景 PNG；会压缩为 WebP，宽不超过 1600、高不超过 1000 像素。SVG 和超大文件不会导入。",
        );
        expressions(portrait, o);
        btn(m, "添加个人数值", () =>
          modify(() => {
            p.items.push({
              ...newItem("资源", 1),
              name: o.name + "的信任",
              owner: o.id,
              hidden: true,
            });
            tab = "资源";
            index = p.items.length - 1;
          }),
        );
      }
      if (tab === "地点") routeEditor(m, o);
      return;
    }
    if (tab === "资源") {
      bind(m, o, "owner", "属于谁", pick(p.people, "店铺或全局"));
      bind(m, o, "unit", "单位");
      bind(m, o, "value", "开局数量");
      flag(m, o, "local", "各地点单独存放");
      flag(m, o, "hidden", "隐藏资料");
      let n = field(r, "试着扣除", 0, (v) => {
        out.textContent =
          v > o.value
            ? "还差 " + (v - o.value) + " " + o.unit
            : "剩余 " + (o.value - v);
      });
      const out = mini(r, "只预览，不扣货");
      return;
    }
    actionFields(m, r, o);
  }
  function previewDraft(draft) {
    openEdit(clone(draft));
    const problem = issues(p).find(entry => !entry[3]);
    if (problem) return inspect();
    playNew(p,true);
  }
  function locateTrial() {
    const id = s.end ? s.history.at(-1)?.id : s.at;
    const pos = p.nodes.findIndex(node=>node.id===id);
    graph = false;
    if (s.end && p.goals.some(g=>g.name===s.end)) {
      tab = "目标";
      index = p.goals.findIndex(g=>g.name===s.end);
    } else if(pos>=0) {
      tab = "对话";
      index = pos;
    } else {
      tab = "行动";
      index = 0;
    }
  }
  function revisePassage() {
    if(!test || !s || s.question || s.end) return;
    const current = by(p.nodes,s.at);
    if(!current) return;
    auto = false;
    reading = "";
    const draft = original || p;
    const work = clone(current);
    let changed = false;
    const cancel = ()=>{
      if(!changed || confirm("放弃这次尚未保存的修改？")) render();
    };
    const h = screen("修改本段",cancel);
    box.classList.add("revisionRoom");
    const save = btn(h,"保存并继续试玩",()=>{
      if(work.options.some(o=>!o.name.trim())) return warn("请填好每个选项的文字。");
      if(!changed) return render();
      const updated = clone(draft);
      const pos = updated.nodes.findIndex(n=>n.id===work.id);
      if(pos<0) throw Error("草稿里没有找到这一段。");
      updated.nodes[pos] = clone(work);
      updated.modified = Date.now();
      db.update(d=>{
        const stored = d.drafts[updated.id];
        if(!stored || stored.modified!==draft.modified)
          throw Error("草稿已经变化，未覆盖其他修改。");
        d.drafts[updated.id] = updated;
      });
      undo.push(clone(draft));
      if(undo.length>60) undo.shift();
      redo = [];
      lastEdit = null;
      if(original) {
        original = updated;
        p.nodes[pos] = clone(work);
      } else p = updated;
      locateTrial();
      render();
      warn("本段已保存到草稿，正式版本未改变。");
    },true);
    btn(h,"取消",cancel);
    const layout = el(box,"div","","split reviseLayout");
    const form = card(layout), sample = card(layout);
    el(form,"div","作者试玩　／　"+work.name,"tag");
    mini(form,"这里只修改草稿。保存后停在当前段落，已走过的路线和数值不变。");
    const show = ()=>{
      sample.replaceChildren();
      el(sample,"div","读者视角","tag");
      drawLandscape(sample,work);
      title(sample,by(p.people,work.speaker)?.name || "旁白");
      note(sample,work.text || "（还没有正文）","sampleText");
      for(const option of work.options) el(sample,"div",option.name,"sampleOption");
    };
    const touch = ()=>{changed=true;show()};
    const body = field(form,"正文",work.text,v=>{work.text=v;touch()},"long");
    body.maxLength = 20000;
    for(const [i,o] of work.options.entries())
      field(form,"选项 "+(i+1),o.name,v=>{o.name=v;touch()}).maxLength = 150;
    field(form,"本段插画",work.sceneryPic?"custom":work.scenery || "",v=>{
      delete work.scenery;
      delete work.sceneryPic;
      if(v==="custom") work.sceneryPic=current.sceneryPic;
      else if(v) work.scenery=v;
      touch();
    },[["","不使用插画"],...(current.sceneryPic?[["custom","原上传图片"]]:[]),...landscapes,...rainScenes]);
    mini(form,"要上传新图或修改分支，返回试玩后点「定位到编辑器」。");
    show();
    form.addEventListener("keydown",event=>{
      if((event.ctrlKey||event.metaKey)&&event.key==="Enter"){
        event.preventDefault();
        save.click();
      }
    });
  }
  function playNew(book, preview = false, at) {
    p = book;
    test = preview;
    temp = null;
    auto = false;
    reading = "";
    s = L.fresh(book);
    if (at) s.at = at;
    persist();
    render();
  }
  function persist(slot = "自动") {
    if (!test) {
      dirty = true;
      db.save(s, slot);
      dirty = false;
    }
  }
  function load(k) {
    const state = db.load(k);
    p = db.read().books[state.work + "@" + state.version];
    s = state;
    test = false;
    auto = false;
    reading = "";
    persist();
    render();
    if(!s.end && !s.question && s.history?.length){
      const recap=el(box,"details","","readRecap");
      el(recap,"summary","上次读到哪里？");
      for(const q of s.history.slice(-2)) historyLine(recap,q);
      box.querySelector(".head").after(recap);
    }
  }
  function historyLine(parent,q){
    const item=el(parent,"div","","readLine");
    el(item,"strong",by(p.people,q.speaker)?.name||"旁白");
    note(item,q.text);
  }
  function readingHistory(){
    reading="";
    screen("阅读历史",render);
    const panel=card(box);
    if(!s.history.length) return note(panel,"还没有读过的段落。");
    const list=el(box,"div","","readList");
    function show(v){
      list.replaceChildren();
      const term=v.trim().toLowerCase();
      for(const q of s.history){
        const who=by(p.people,q.speaker)?.name||"旁白";
        if((who+" "+q.text).toLowerCase().includes(term)) historyLine(list,q);
      }
      if(!list.children.length) note(list,"没有找到这句话，试试更短的词。");
    }
    const input=field(panel,"搜索人物或正文","",show);
    input.type="search";
    show("");
  }
  function execute(cmd, rev) {
    const was = s;
    const next = L.step(p, was, cmd, rev);
    if (
      next.at !== "shop" ||
      next.question ||
      next.end ||
      next.plan.length === 0
    )
      auto = false;
    if (
      next.question ||
      next.end ||
      next.at === "shop" ||
      by(p.nodes, next.at)?.options.length
    )
      reading = "";
    s = next;
    try {
      persist();
    } catch (e) {
      auto = false;
      reading = "";
      render();
      throw e;
    }
    render();
  }
  function render() {
    const newPassage = lastPassage !== s;
    lastPassage = s;
    const newlyFound = recordEnding();
    const h = screen((test ? "试玩 · " : "") + p.name, menu);
    back = menu;
    if (p.clock !== "无")
      mini(
        h,
        p.clock === "回合"
          ? "第 " + (s.now - p.start + 1) + " 回合"
          : L.time(s.now),
      );
    box.dataset.theme = p.theme;
    box.dataset.layout = by(p.nodes, s.at)?.layout || p.kind;
    if (p.background) {
      box.style.setProperty("--work-bg", 'url("' + p.background + '")');
      box.classList.add("has-bg");
    }
    if(test) {
      const tools = el(box,"section","","authorStrip");
      const caption = el(tools,"div");
      const node = by(p.nodes,s.at);
      el(caption,"strong","作者试玩 · "+(s.end || node?.name || "经营"));
      mini(caption,"只改草稿，不写入正式进度和图鉴。");
      if(node && !s.question && !s.end) btn(tools,"修改本段",revisePassage,true);
      btn(tools,"定位到编辑器",()=>{locateTrial();edit()});
    }
    if (test && prefs().stats) mini(h, "已执行 " + s.rev + " 步");
    if (test && prefs().debug)
      mini(
        h,
        "仅试玩 · " +
          p.items.map((i) => i.name + " " + L.qty(s, p, i.id)).join("　"),
      );
    if (test) {
      btn(h, "运行记录", () => {
        auto = false;
        reading = "";
        screen("试玩记录", render);
        for (const l of s.log) mini(box, l);
        for (const i of p.items) mini(box, i.name + " " + L.qty(s, p, i.id));
      });
      btn(h, "退出试玩", edit);
    }
    if (p.people.length) btn(h, "人物关系", contacts);
    btn(h, "菜单", menu);
    if (auto)
      btn(
        h,
        "停止托管",
        () => {
          auto = false;
          render();
        },
        true,
      );
    if (dirty)
      btn(h, "未保存 · 重试", () => {
        persist();
        render();
      });
    if (s.end) {
      if (p.id === "demo-market") illustration(box, "home", "明天，烤桂花面包");
      if (p.id === "demo-rain")
        rainArt(box, s.end === "一把伞的归途" ? "stay" : "go", s.end);
      endingPicture(box,p,p.goals.find(goal=>goal.name===s.end));
      const endingTitle = el(box, "h2", s.end);
      if (newPassage && reading !== "跳过") {
        reveal(box.querySelector(":scope > :is(.zjEndingPicture,.marketArt,.rainArt)"),250,4);
        reveal(endingTitle,220,5);
      }
      if (!test) {
        const found = endingRecords(p.id),
          targets = endingGoalNames(p);
        note(
          box,
          "结局图鉴：已发现 " +
            found.length +
            " 个结局" +
            (targets.length
              ? "（作者设 " + targets.length + " 个结局目标）"
              : ""),
          "endingSummary",
        );
        if (newlyFound) mini(box, "新结局已收入结局图鉴。");
      }
      if (!test && p.history) btn(box, "进度回看", () => timeline(s, render));
      btn(box, test ? "重试" : "再玩一局", () => playNew(p, test));
      btn(box, test ? "返回编辑" : "返回作品库", test ? edit : library);
      return;
    }
    if (s.question) return bill();
    if (s.at === "shop") return shop();
    const n = by(p.nodes, s.at);
    if (!n) throw Error("没有找到这一段");
    const rev = s.rev,
      g = el(box, "div", "", "split"),
      m = el(g, "section"),
      r = el(g, "aside", "", "zjRail");
    g.classList.add("readingSpread");
    const speaker = by(p.people, n.speaker);
    const illustrated = drawLandscape(m, n);
    if (!illustrated && p.id === "demo-rain") rainArt(m, n.id);
    const sceneImage = picture(speaker, n);
    if (p.id === "demo-market" && !illustrated && !sceneImage && n.position !== "隐藏")
      illustration(m, speaker?.id);
    if (sceneImage) {
      const figure = el(m, "figure", "", "characterPortrait");
      const portrait = el(figure, "img");
      portrait.src = sceneImage;
      if (n.position === "左侧")
        figure.style.cssText = "float:left;margin:0 1.2em 1em 0";
      if (n.position === "居中")
        figure.style.cssText = "float:none;margin:0 auto 1em";
      portrait.alt = (speaker.name || "人物") + "的立绘";
    }
    el(m, "div", speaker?.name || "旁白", "tag");
    note(el(m, "div", "", "story"), n.text || "（这里还没有写正文）");
    if (s.task)
      btn(m, "取消未完成任务", () => {
        s = L.step(p, s, "cancel", rev);
        persist();
        render();
      });
    if (n.options.length) {
      reading = "";
      title(r, "你会怎么做？");
      for (const a of n.options) actionButton(r, a, rev);
      if (n.options.every((a) => L.check(p, s, a))) {
        note(r, "这里没有可选回答。可以回到之前的进度。");
        btn(r, "打开菜单", menu);
      }
    } else {
      const next = () => execute("next", rev);
      btn(
        r,
        n.next === "end"
          ? "查看结局"
          : n.next === "shop"
            ? "返回店铺"
            : "下一句",
        next,
        true,
      );
      if (reading === "自动" || (reading === "跳过" && s.seen.includes(n.id)))
        timer = setTimeout(
          () => safe(next),
          reading === "跳过" ? 160 : prefs().delay || 3000,
        );
      else reading = "";
    }
    if (newPassage && reading !== "跳过") {
      reveal(m,210,4);
      reveal(r,160,0);
    }
    const t = row(el(box, "div", "", "foot"));
    btn(t,"历史",readingHistory);
    for (const k of ["自动", "跳过"])
      btn(
        t,
        reading === k ? "停止" + k : k,
        () => {
          reading = reading ? "" : k;
          render();
        },
        false,
        !!n.options.length,
      );
    btn(t, "隐藏界面", () => {
      reading = "";
      clearTimeout(timer);
      screen("阅读", render);
      note(box, n.text);
      btn(box, "显示界面", render);
    });
    btn(t, "快存", quick);
  }
  function quick() {
    if (test) temp = clone(s);
    else persist("快速");
    warn(test ? "已存到本次试玩" : "已快速保存");
  }
  function menu() {
    auto = false;
    reading = "";
    screen("已暂停", render);
    const spread=el(box,"div","","split pauseRoom");
    const summary=card(spread);
    shelfArt(summary,p);
    el(summary,"div",test ? "作者试玩 · 临时进度" : "正式游玩 · 第 "+p.version+" 版","tag");
    title(summary,p.name);
    mini(summary,(s.end || by(p.nodes,s.at)?.name || "经营")+" · 第 "+s.rev+" 步");
    const r = el(spread, "div", "", "zjRail");
    btn(r, "继续游戏", render, true);
    btn(r, "快存", quick);
    if (!test && p.history) btn(r, "进度回看", () => timeline(s, menu));
    if (test) {
      if (temp)
        btn(r, "读取试玩快存", () => {
          s = clone(temp);
          render();
        });
      btn(r, "退出试玩", edit);
    } else {
      btn(r, "存档管理", () => saves(true));
      btn(r,"保存并回作品库",()=>{persist();browseShelf("最近游玩")});
      btn(r, "保存并回作品详情", () => {
        persist();
        detail(p);
      });
    }
    btn(r, "返回主页", () => {
      if (!test) persist();
      homePage();
    });
    btn(r, "设置", () => settings(menu));
  }
  function actionButton(x, a, rev) {
    const missing = L.check(p, s, a);
    const control=btn(
      x,
      a.name + costLabel(a) + (missing ? " · " + missing : ""),
      () => {
        if (
          a.important &&
          !a.move &&
          !confirm("确定选择「" + a.name + "」？" + costLabel(a))
        )
          return;
        if (a.move) return journey(a, rev);
        execute(a.id, rev);
      },
      !missing,
      !!missing,
    );
    if(landscapes.has(a.imageKey)){
      const description=control.textContent;
      control.replaceChildren(); control.classList.add("tradeCard");
      drawLandscape(control,{scenery:a.imageKey});
      const caption=el(control,"span");
      el(caption,"strong",a.name);
      el(caption,"span",description.slice(a.name.length).trim());
    }
  }
  window.addEventListener("resize", () => flowRedraw?.());
  document.addEventListener("keydown", (e) => {
    if (!box.classList.contains("atelier")) return;
    if (editing && (e.ctrlKey || e.metaKey) && !e.altKey) {
      const key = e.key.toLowerCase();
      if (["z", "y", "s", "enter"].includes(key)) {
        e.preventDefault();
        if (e.repeat) return;
        if (key === "z") {
          if (e.shiftKey) swap(redo, undo);
          else swap(undo, redo);
        } else if (key === "y") {
          swap(redo, undo);
        } else if (key === "s") {
          saveDraft();
          warn("作品已保存。");
        } else {
          saveDraft();
          playNew(p, true);
        }
        return;
      }
    }
    if (e.repeat && ["Enter", " ", "Escape"].includes(e.key)) {
      e.preventDefault();
      return;
    }
    if (
      !e.repeat &&
      s &&
      back === menu &&
      !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    ) {
      const k = prefs().quickKey || "F5";
      if (e.key === k) {
        e.preventDefault();
        safe(quick);
        return;
      }
      if (e.key === (prefs().pauseKey || "F8")) {
        e.preventDefault();
        menu();
        return;
      }
    }
    if (e.key === "Escape" && back) {
      e.preventDefault();
      safe(back);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (
      document.hidden &&
      s &&
      back === menu &&
      box.classList.contains("atelier")
    )
      menu();
  });

  function flag(x, o, k, label) {
    btn(x, (o[k] ? "✓ " : "○ ") + label, () =>
      modify(() => {
        o[k] = !o[k];
        if (k === "credit" && o[k]) {
          o.hour ??= 540;
          p.clock = "天";
        }
        if (k === "history" && !o[k]) o.rewind = false;
        if (k === "rewind" && o[k]) o.history = true;
      }),
    );
  }
  function costLabel(a) {
    const list = [];
    if (a.cost) list.push("消耗 " + a.cost + " " + by(p.items, a.from)?.name);
    if (a.gain)
      list.push(
        (a.credit ? "记账 " : "获得 ") + a.gain + " " + by(p.items, a.to)?.name,
      );
    if (a.time && p.clock === "天") list.push(a.time + " 分钟");
    return list.length ? "　" + list.join(" / ") : "";
  }
  function moreRules(x, a) {
    flag(x, a, "any", "满足任意一条");
    flag(x, a, "important", "选择前再确认一次");
    if (p.nodes.some((n) => n.options.includes(a))) trade(x, a);
    for (const e of a.effects) {
      bind(x, e, "item", "改变的资源", pick(p.items), false);
      bind(x, e, "value", "变化量");
      flag(x, e, "set", "改成指定值");
      btn(x, "移除结果", () =>
        modify(() => a.effects.splice(a.effects.indexOf(e), 1)),
      );
    }
    btn(x, "＋ 结果", () =>
      modify(() => a.effects.push({ item: p.items[0]?.id || "", value: 1 })),
    );
  }
  function trade(x, a) {
    if (p.nodes.some((n) => n.options.includes(a))) {
      flag(x, a, "credit", "交货并记账");
      if (a.credit) {
        if (a.hour == null) a.hour = 540;
        clockField(x, a, "hour", "次日询问时间");
        bind(x, a, "notice", "到期询问内容");
        mini(x, "按每次交货单独记账。延期一天后自动收清。");
      }
    }
    const g = el(x, "div", "", "grid");
    bind(g, a, "from", "消耗什么", pick(p.items, "不消耗"), false);
    bind(g, a, "cost", "消耗数量");
    bind(g, a, "to", "得到什么", pick(p.items, "无"), false);
    bind(g, a, "gain", "得到数量");
  }
  function actionFields(m, r, a) {
    if (tab === "目标") {
      endingEditor(m,a);
      if(p.kind!=="文字"){
        flag(m,a,"publicProgress","在经营界面显示目标进度");
        mini(m,"只显示公开资源的数量条件，隐藏数值和结局名称不会提前揭晓。");
      }
      bind(m, a, "day", "最早第几天");
      mini(
        m,
        "从这一天起，满足以下条件即结束游戏。多个结局同时满足时，排在前面的优先。",
      );
      rules(m, a);
      return;
    }
    if(tab==="行动"){
      field(m,"行动配图",a.imageKey||"",v=>modify(()=>{
        if(v)a.imageKey=v;else delete a.imageKey;
      }),[["","不使用插画"],...landscapes]);
      if(a.imageKey) drawLandscape(el(m,"div","","tradeSample"),{scenery:a.imageKey});
    }
    trade(m, a);
    if (tab === "事件") {
      bind(m, a, "day", p.clock === "回合" ? "第几回合" : "第几天");
      if (p.clock !== "回合") clockField(m, a, "hour", "几点发生");
      bind(m, a, "order", "发生顺序", [
        [0, "账单前"],
        [1, "按排入顺序"],
        [2, "账单后"],
      ]);
      flag(m, a, "repeat", "每天重复");
    } else {
      if (p.clock === "天") bind(m, a, "time", "需要几分钟");
      flag(m, a, "auto", "允许托管");
      bind(m, a, "place", "在哪发生", pick(p.places, "任意地点"), false);
      bind(m, a, "move", "完成后前往", pick(p.places, "留在原地"), false);
      const deadline = el(m, "details");
      el(deadline, "summary", "限时委托");
      field(
        deadline,
        "截止到第几天（0 不限）",
        a.deadline ? Math.floor(a.deadline / 1440) + 1 : 0,
        (v) =>
          modify(
            () =>
              (a.deadline = v
                ? (v - 1) * 1440 + ((a.deadline || 0) % 1440 || 1439)
                : 0),
            false,
          ),
      );
      const tm = field(
        deadline,
        "截止时刻",
        L.time(a.deadline || 1439).slice(-5),
        (v) => {
          if (v)
            modify(
              () =>
                (a.deadline =
                  Math.floor((a.deadline || 0) / 1440) * 1440 +
                  Number(v.slice(0, 2)) * 60 +
                  Number(v.slice(3))),
              false,
            );
        },
      );
      tm.type = "time";
      mini(deadline, "过期后停止接单，已超时的行动不可开始。");
    }
    bind(m, a, "next", "完成后", routes());
    rules(m, a);
    mini(r, a.name + costLabel(a));
  }
  function clockField(x, o, k, name) {
    const t = field(
      x,
      name,
      [Math.floor(o[k] / 60), o[k] % 60]
        .map((x) => String(x).padStart(2, "0"))
        .join(":"),
      (v) => {
        if (v)
          modify(
            () => (o[k] = Number(v.slice(0, 2)) * 60 + Number(v.slice(3))),
            false,
          );
      },
    );
    t.type = "time";
  }
  function special(m, r) {
    if (tab === "时间") {
      bind(m, p, "clock", "计时方式", ["无", "天", "回合"]);
      if (p.clock === "天") clockField(m, p, "start", "开门时间");
      else
        mini(
          m,
          p.clock === "回合"
            ? "完成一次行动，推进一回合。"
            : "只在玩家做出选择时推进故事。",
        );
      title(r, "先后顺序");
      for (const a of [...p.events].sort(
        (a, b) => a.day - b.day || a.hour - b.hour || a.order - b.order,
      ))
        mini(r, L.time((a.day - 1) * 1440 + a.hour) + " " + a.name);
    } else if (tab === "开局") {
      bind(m, p, "intro", "作品简介", "long");
      bind(m, p, "author", "作者");
      coverEditor(m);
      bind(m, p, "open", "从哪里开始", routes());
      flag(m, p, "history", "允许进度回看");
      flag(m, p, "rewind", "允许从流程图进入旧进度");
      flag(m, p, "remix", "允许复制为新作品");
      const meter = el(m,"div","","zjShareMeter");
      const size = new Blob([shareData(p)]).size;
      const progress = el(meter,"progress");
      progress.max = MAX_PACKAGE;
      progress.value = size;
      progress.setAttribute("aria-label","分享包预估大小");
      mini(meter,"分享包约 " + (size / 1000000).toFixed(2) + " / 6 MB · " +
        (size > MAX_PACKAGE ? "请缩小自选图片，或改用内置插画" : "内置插画只记录名称，不重复占用图片空间"));
    } else layoutPage(m, r);
  }
  function stock(x) {
    const g = row(x);
    for (const i of p.items.filter((i) => !i.hidden))
      el(g, "strong", i.name + " " + L.qty(s, p, i.id) + i.unit + "　");
    for (const b of s.bills.filter((b) => b.state !== "已收"))
      mini(
        x,
        "第 " +
          b.id +
          " 笔 · " +
          b.state +
          " " +
          b.amount +
          " · " +
          L.time(b.due),
      );
  }
  function contacts() {
    auto = false;
    reading = "";
    screen("人物关系", render);
    const known = new Set(s.history.map((n) => n.speaker));
    known.add(by(p.nodes, s.at)?.speaker);
    const people = p.people.filter((o) => known.has(o.id));
    if (!people.length)
      note(box, "还没遇到人物。和他们交谈后，资料会出现在这里。");
    for (const o of people) {
      const m = card(box);
      title(m, o.name + (o.role ? " · " + o.role : ""));
      if (p.id === "demo-market") illustration(m, o.id);
      if (o.portrait) {
        const img = el(m, "img", "", "portraitPreview");
        img.src = o.portrait;
        img.alt = o.name;
      }
      if (p.id === "demo-rain" && o.id === "qing") rainArt(m, "qing");
      const target = by(people, o.relation);
      if (target)
        note(m, "与" + target.name + "的关系：" + (o.bond || "已认识"));
      else if (o.relation) mini(m, "认识对方后解锁关系说明");
      for (const other of people.filter(
        (v) => v.relation === o.id && v !== target,
      ))
        mini(
          m,
          other.name + "与" + o.name + "的关系：" + (other.bond || "已认识"),
        );
      for (const i of p.items.filter((i) => i.owner === o.id && !i.hidden))
        note(m, i.name + "　" + L.qty(s, p, i.id) + (i.unit || ""));
      const bills = s.bills.filter((b) => b.person === o.id);
      for (const b of bills)
        mini(
          m,
          "账款 · " +
            b.amount +
            " " +
            by(p.items, b.item)?.name +
            " · " +
            b.state,
        );
    }
  }
  function journey(a, rev) {
    auto = false;
    reading = "";
    screen("出发前确认", render);
    if (p.id === "demo-market") illustration(box, a.move);
    const m = card(box);
    title(
      m,
      (by(p.places, s.place)?.name || "当前位置") +
        " → " +
        by(p.places, a.move)?.name,
    );
    note(m, a.name);
    const fare = by(p.items, a.from);
    if (a.cost && fare) {
      const have = L.qty(s, p, a.from);
      note(m, "路费 · " + fare.name + " " + a.cost + (fare.unit || ""));
      mini(
        m,
        "现有 " + have + "，支付后剩余 " + (have - a.cost) + (fare.unit || ""),
      );
    } else note(m, "免路费");
    if (p.clock === "天")
      note(
        m,
        "路上 " + a.time + " 分钟，预计 " + L.time(s.now + a.time) + " 到达",
      );
    else note(m, p.clock === "回合" ? "占用 1 回合" : "立即到达");
    if (a.gain)
      mini(
        m,
        (a.credit ? "记账 " : "获得 ") + a.gain + " " + by(p.items, a.to)?.name,
      );
    btn(m, "确认出发", () => execute(a.id, rev), true);
    btn(m, "留在这里", render);
  }
  function routeEditor(m, o) {
    const targets = p.places.filter((x) => x !== o);
    if (!targets.length) {
      mini(m, "再添加一个地点，就能设置往返路线。");
      return;
    }
    const d = el(m, "details");
    el(d, "summary", "从这里新增路线");
    const dest = field(
      d,
      "去哪里",
      targets[0].id,
      () => {},
      pick(targets).slice(1),
    );
    const from = field(
      d,
      "用什么付路费",
      "",
      () => {},
      pick(
        p.items.filter((i) => !i.hidden),
        "免费",
      ),
    );
    const cost = field(d, "单程路费", 0, () => {});
    cost.min = 0;
    const time = p.clock === "天" ? field(d, "单程几分钟", 15, () => {}) : null;
    if (time) time.min = 0;
    const add = (both) => {
      const price = cost.valueAsNumber,
        minutes = time ? time.valueAsNumber : 0;
      if (![price, minutes].every((v) => Number.isSafeInteger(v) && v >= 0))
        throw Error("路费和时间请填写非负整数");
      if (price && !from.value) throw Error("请选择用什么付路费");
      const target = by(targets, dest.value);
      const route = (x, y) => ({
        ...L.recipe(
          "前往" + y.name,
          price ? from.value : "",
          price,
          "",
          0,
          minutes,
        ),
        place: x.id,
        move: y.id,
        auto: false,
      });
      modify(() => {
        p.actions.push(route(o, target));
        if (both) p.actions.push(route(target, o));
      });
      warn("路线已添加，可在「行动」里修改。");
    };
    btn(d, "添加单程", () => add(false));
    btn(d, "添加往返", () => add(true), true);
    for (const a of p.actions.filter((a) => a.place === o.id && a.move))
      btn(d, a.name + costLabel(a), () => {
        tab = "行动";
        index = p.actions.indexOf(a);
        edit();
      });
  }
  function batchable(a) {
    return (
      a.auto &&
      !a.off &&
      !a.important &&
      !a.credit &&
      !a.move &&
      a.next === "shop" &&
      (!a.place || a.place === s.place) &&
      (a.cost || a.gain) &&
      !a.effects.length
    );
  }
  function batch() {
    screen("批量操作", render);
    const list = p.actions.filter(batchable);
    const m = card(box);
    const choice = field(m, "做什么", list[0].id, refresh, pick(list).slice(1));
    const count = field(m, "做几次", 1, refresh);
    count.min = 1;
    count.max = 500;
    const bar = row(m),
      summary = card(m);
    for (const n of [1, 5, 10, 0])
      btn(bar, n ? n + " 次" : "最多", () => {
        count.value = n || Math.max(1, maximum(current()));
        refresh();
      });
    const current = () => by(list, choice.value);
    function maximum(a) {
      const net = a.cost - (a.from === a.to ? a.gain : 0),
        have = L.qty(s, p, a.from);
      if (have < a.cost) return 0;
      return net > 0
        ? Math.min(500, 1 + Math.floor((have - a.cost) / net))
        : 500;
    }
    const start = btn(
      m,
      "开始批量操作",
      () => {
        if (!refresh()) return;
        if (s.plan.length && !confirm("替换还没做完的托管计划？")) return;
        s.plan = Array(count.valueAsNumber).fill(current().id);
        s.limit = 0;
        auto = true;
        persist();
        render();
      },
      true,
    );
    mini(
      m,
      "按当前库存估算，每次单独结算。遇到选择或材料不足会暂停，也可以随时停止托管。",
    );
    function refresh() {
      summary.replaceChildren();
      const a = current(),
        n = count.valueAsNumber,
        max = maximum(a);
      const reason =
        L.check(p, s, a) ||
        (!Number.isInteger(n) || n < 1 || n > 500
          ? "请输入 1 到 500 的整数"
          : n > max
            ? "库存不够，请减少次数"
            : "");
      start.disabled = !!reason;
      title(summary, "当前最多安排 " + max + " 次");
      if (reason) {
        note(summary, reason);
        return false;
      }
      if (a.cost)
        note(
          summary,
          "共消耗 " + by(p.items, a.from).name + " × " + a.cost * n,
        );
      if (a.gain)
        note(
          summary,
          "预计获得 " + by(p.items, a.to).name + " × " + a.gain * n,
        );
      if (p.clock === "天")
        mini(
          summary,
          "共 " +
            a.time * n +
            " 分钟，预计 " +
            L.time(s.now + a.time * n) +
            " 完成",
        );
      if (p.clock === "回合") mini(summary, "共 " + n + " 回合");
      return true;
    }
    refresh();
  }
  function shop() {
    const rev = s.rev;
    stock(box);
    for(const goal of p.goals.filter(g=>g.publicProgress)){
      const visible=goal.test.filter(t=>{const i=by(p.items,t.item);return i&&!i.hidden});
      if(!visible.length)continue;
      const banner=el(box,"section","","tideGoal");
      el(banner,"strong","经营目标"+(visible.length>1?(goal.any?" · 满足任意一项":" · 全部满足"):""));
      for(const t of visible){
        const item=by(p.items,t.item), value=L.qty(s,p,t.item);
        const label=item.name+" "+value+item.unit+"　目标"+t.op+" "+t.value+item.unit;
        const line=el(banner,"div");
        el(line,"span",label);
        if(t.op==="至少"&&t.value>0){
          const meter=el(line,"progress");
          meter.max=t.value;meter.value=Math.max(0,value);meter.setAttribute("aria-label",label);
        }
      }
      if(goal.test.length!==visible.length || goal.day>1 || goal.place || goal.cost) mini(banner,"还需满足作品设定的其他条件。");
    }
    const g = el(box, "div", "", "split"),
      m = card(g),
      r = el(g, "div", "", "zjRail");
    if (p.id === "demo-market") {
      illustration(m, s.place, by(p.places, s.place)?.name);
      const cash = L.qty(s, p, "cash"),
        letter = L.qty(s, p, "letter");
      note(
        m,
        letter && cash >= 30
          ? s.place === "home"
            ? "回信和钱都齐了，交给阿禾吧。"
            : "回信已经收好，步行回家找阿禾。"
          : "收摊前　现金 " +
              cash +
              " / 30 元　·　" +
              (letter ? "已拿到回信" : "去早市找小满拿信"),
      );
    } else {
      const location=by(p.places,s.place)?.name;
      if(p.actions.some(a=>a.imageKey)){
        const current=p.actions.find(a=>a.imageKey && s.log.at(-1)?.endsWith(" · "+a.name));
        if(current) drawLandscape(m,{scenery:current.imageKey});
        else bookCover(m,p);
        const available=p.actions.filter(a=>!a.off && (!a.place||a.place===s.place) && !L.check(p,s,a));
        if(!s.task&&!auto&&available.length===1) note(m,"现在可以做「"+available[0].name+"」。","tradeHint");
      }
      title(m,location || "营业记录");
    }
    for (const line of s.log.slice(-7)) mini(m, line);
    if (!s.log.length) note(m, "选择一项行动，查看这里的变化。");
    if (s.task) {
      note(m, "还剩 " + (s.task.due - s.now) + " 分钟");
      btn(r, "继续任务", () => execute("resume", rev));
      btn(r, "取消任务", () => execute("cancel", rev));
      return;
    }
    if (auto && s.plan.length) {
      if (
        s.limit &&
        (s.now >= s.limit ||
          s.now + (by(p.actions, s.plan[0])?.time || 0) > s.limit)
      ) {
        auto = false;
        s.plan = [];
        persist();
        render();
        warn("已到计划截止时间");
        return;
      }
      const a = by(p.actions, s.plan[0]);
      note(r, "剩余 " + s.plan.length + " 次 · 下一项 " + (a?.name || "收工"));
      timer = setTimeout(
        () =>
          safe(() => {
            if (a && L.check(p, s, a)) {
              auto = false;
              render();
              warn(L.check(p, s, a));
              return;
            }
            const [cmd, ...left] = s.plan;
            const next = L.step(p, s, cmd, rev);
            next.plan = next.plan.length ? left : [];
            s = next;
            if (s.question || s.at !== "shop" || !s.plan.length) auto = false;
            persist();
            render();
          }),
        500,
      );
      return;
    }
    if (s.plan.length) {
      btn(
        r,
        "继续托管",
        () => {
          auto = true;
          render();
        },
        true,
      );
      btn(r, "改为手动", () => {
        s.plan = [];
        persist();
        render();
      });
    }
    if (p.actions.some(batchable)) btn(r, "批量操作", batch, true);
    for (const a of p.actions.filter(
      (a) => !a.off && (!a.place || a.place === s.place),
    ))
      actionButton(r, a, rev);
    if (
      p.actions.some((a) => a.auto && !a.off && !a.important) ||
      p.clock === "天"
    )
      btn(r, "托管计划", plan);
    if (p.clock === "天")
      btn(el(r, "div", "", "foot"), "收工到次日", () => {
        const until = (Math.floor(s.now / 1440) + 1) * 1440 + p.start;
        const known = s.queue
          .filter((e) => e.at <= until && e.type === "event")
          .map((e) => by(p.events, e.ref))
          .filter((a) => a?.cost)
          .map((a) => a.name + costLabel(a));
        if (
          confirm(
            ["将到达 " + L.time(until) + "。遇到问题会停下来。", ...known].join(
              "\n",
            ),
          )
        )
          execute("sleep", rev);
      });
  }
  function plan() {
    const steps = [...s.plan],
      list = p.actions.filter((a) => a.auto && !a.off && !a.important);
    if (p.clock === "天") list.push({ name: "收工到次日", id: "sleep" });
    let count = 1,
      limit = 0;
    function draw() {
      screen("托管计划", render);
      note(box, "按你点击的顺序执行，遇到选择会暂停。");
      for (const a of list)
        btn(box, "加入" + a.name, () => {
          steps.push(a.id);
          draw();
        });
      if (!steps.length) mini(box, "还没有安排");
      steps.forEach((k, i) => {
        const b = row(box);
        mini(b, i + 1 + "　" + (by(list, k)?.name || "不可用"));
        btn(
          b,
          "向前",
          () => {
            steps.splice(i - 1, 0, steps.splice(i, 1)[0]);
            draw();
          },
          false,
          i === 0,
        );
        btn(
          b,
          "向后",
          () => {
            steps.splice(i + 1, 0, steps.splice(i, 1)[0]);
            draw();
          },
          false,
          i === steps.length - 1,
        );
        btn(b, "移除", () => {
          steps.splice(i, 1);
          draw();
        });
      });
      const first = by(list, steps[0]);
      if (first)
        note(
          box,
          "第一步　" +
            first.name +
            (first.id === "sleep" ? " · 下一天开门" : costLabel(first)),
        );
      btn(box, "撤回上一步", () => {
        steps.pop();
        draw();
      });
      field(box, "重复几轮", count, (v) => (count = v));
      if (p.clock === "天")
        field(box, "到第几天开门时停止（0 不限）", limit, (v) => (limit = v));
      btn(
        box,
        "开始托管",
        () => {
          if (count < 1 || count * steps.length > 500)
            throw Error("每次可安排 1 到 500 个动作");
          s.limit = limit ? (limit - 1) * 1440 + p.start : 0;
          s.plan = Array(count).fill(steps).flat();
          auto = true;
          persist();
          render();
        },
        true,
        !steps.length,
      );
    }
    draw();
  }
  function bill() {
    const b = by(s.bills, s.question),
      rev = s.rev;
    stock(box);
    const c = card(box);
    mini(c, "营业暂停 · 第 " + b.id + " 笔 · 待收 " + b.amount);
    title(c, by(p.people, b.person)?.name || "顾客");
    note(c, b.notice);
    btn(c, "延期一天", () => execute("delay", rev));
    btn(c, "现在收清", () => execute("collect", rev), true);
  }
  function recoverDraft() {
    const d = db.read(),
      v = d.previous?.[p.id] || d.recovery?.[p.id];
    if (!v) throw Error("还没有较早的副本");
    screen("恢复前预览", edit);
    title(box, v.name);
    mini(box, new Date(v.modified).toLocaleString());
    for (const n of v.nodes) note(box, n.text);
    btn(box, "恢复为独立副本", () =>
      openEdit({
        ...clone(v),
        version: 0,
        id: uid(),
        name: v.name + " · 恢复",
      }),
    );
  }
  function trial(start) {
    screen("临时试玩条件", edit);
    const v = clone(p);
    for (const i of v.items) field(box, i.name, i.value, (n) => (i.value = n));
    btn(
      box,
      "按这些条件开始",
      () => {
        lastTrial = {
          id: v.id,
          start,
          values: Object.fromEntries(v.items.map((i) => [i.id, i.value])),
        };
        playNew(v, true, start);
        p = v;
        original = real;
      },
      true,
    );
    const real = p;
  }
  let original = null,
    lastTrial = null;

  function inspect() {
    screen("检查作品", edit);
    const list = issues(p);
    for (const [t, i, msg, soft] of list) {
      const x = card(box);
      note(x, (soft ? "提醒 · " : "请修正 · ") + msg);
      btn(x, "定位并修改", () => go(t, i));
    }
    if (!list.length) note(box, "未发现断开的入口。请再从头试玩。");
  }
  function issues(v) {
    const out = [],
      occupied = new Set(),
      nodes = new Set(v.nodes.map((n) => n.id)),
      seen = new Set(),
      valid = (k) => ["shop", "end"].includes(k) || nodes.has(k);
    function add(t, i, msg, soft = false) {
      out.push([t, i, msg, soft]);
    }
    function walk(k) {
      if (seen.has(k)) return;
      seen.add(k);
      const n = by(v.nodes, k);
      if (n) for (const a of n.options.length ? n.options : [n]) walk(a.next);
      if (k === "shop") for (const a of v.actions) walk(a.next);
    }
    walk(v.open);
    for (const e of v.events) walk(e.next);
    const checked = new Set();
    for (const n of v.nodes) {
      if (checked.has(n.id) || !seen.has(n.id)) continue;
      let cursor = n;
      const chain = new Set();
      while (cursor && !cursor.options.length) {
        if (chain.has(cursor.id)) {
          add(
            "对话",
            v.nodes.indexOf(cursor),
            "连续播放会不停绕回这一段，请加选项或改变去向",
          );
          break;
        }
        if (checked.has(cursor.id)) break;
        chain.add(cursor.id);
        checked.add(cursor.id);
        cursor = by(v.nodes, cursor.next);
      }
    }
    if (
      v.actions.some(
        (a) =>
          a.next === "shop" &&
          !a.off &&
          !a.test.length &&
          !a.cost &&
          !a.time &&
          !a.gain &&
          !a.effects.length &&
          !a.move,
      )
    )
      add("行动", 0, "有行动没有任何结果，请补充效果或选择去向", true);
    if (!v.name.trim() || !valid(v.open) || v.open === "end")
      add("开局", 0, "请填写作品名和可用的开局");
    const item = (k) => by(v.items, k);
    const action = (a, t, i) => {
      const bad = (m) => add(t, i, a.name + " · " + m);
      if (a.important && a.auto && t === "行动")
        add(t, i, "需要确认的行动会从托管列表中排除", true);
      if (a.credit && a.hour === undefined) bad("请填写询问时间");
      if (!a.name.trim() || !valid(a.next)) bad("请填写名称并连接下一步");
      for (const [k, n] of [
        [a.from, a.cost],
        [a.to, a.gain],
      ]) {
        if (n < 0 || (n && !item(k))) bad("数量和资源没有配对");
        if (n && item(k)?.hidden)
          bad("公开交易不能使用隐藏数值，请改用剧情结果");
      }
      if (
        a.time < 0 ||
        ((a.time || a.credit || t === "事件") && v.clock === "无")
      )
        bad("请检查时长并启用时间");
      if (a.credit && (!a.gain || !a.cost || v.clock !== "天"))
        bad("交货记账需要货品、价款和按天计时");
      if (a.credit && a.effects.some((e) => e.item === a.to && e.value > 0))
        add(t, i, "这笔账可能重复收钱", true);
      if (a.test.concat(a.effects).some((e) => !item(e.item)))
        bad("条件或结果缺少资源");
      if ([a.place, a.move].some((k) => k && !by(v.places, k)))
        bad("请重新选择地点");
      if (
        t === "事件" &&
        (a.day < 1 ||
          (v.clock === "天" && (a.day - 1) * 1440 + a.hour < v.start))
      )
        bad("时间早于开局");
    };
    for (const [t, list] of Object.entries({
      人物: v.people,
      资源: v.items,
      行动: v.actions,
      对话: v.nodes,
      地点: v.places,
      目标: v.goals,
      事件: v.events,
    }))
      list.forEach((a, i) => {
        if (occupied.has(a.id) || !a.name.trim())
          add(t, i, "检查重复编号或空白名称");
        occupied.add(a.id);
        if (t === "资源" && a.value < 0) add(t, i, "开局数量不能为负");
        if (t === "对话") {
          if (!seen.has(a.id) && a.text.trim())
            add(t, i, "这段对白尚未接到开局", true);
          if (
            a.id === v.open &&
            a.options.length &&
            a.options.every((o) =>
              L.check(
                v,
                { stock: {}, now: v.start, place: v.places[0]?.id || "" },
                o,
              ),
            ) &&
            !v.events.length
          )
            add(t, i, "游戏一开始就没有可选回答，请补一个无条件的选项");
          if (a.speaker && !by(v.people, a.speaker)) add(t, i, "说话人不存在");
          if (!a.options.length && !valid(a.next)) add(t, i, "读完后没有去处");
          for (const o of a.options) action(o, t, i);
          if (
            a.options.length &&
            a.options.every((o) => o.cost || o.test.length)
          )
            add(t, i, "建议留一个无条件的选择", true);
        } else if (a.test) action(a, t, i);
      });
    if (seen.has("shop") && !v.actions.length && v.clock !== "天")
      add("行动", 0, "经营主页没有行动也不能收工");
    if (
      v.open === "shop" &&
      v.clock !== "天" &&
      v.actions.length &&
      !v.actions.some(
        (a) =>
          !a.off &&
          !L.check(
            v,
            { stock: {}, now: v.start, place: v.places[0]?.id || "" },
            a,
          ),
      )
    )
      add("行动", 0, "第一天没有能做的事，请检查开局数量或地点", true);
    if (v.actions.length && v.actions.every((a) => a.off) && seen.has("shop"))
      add("界面", 0, "需要至少一个可使用的行动");
    return out;
  }
  function layoutPage(m, r) {
    const picture = card(m);
    title(picture, "作品背景图");
    note(
      picture,
      "背景会显示在文字、经营和混合作品的试玩和游玩画面里。图片只保存在本机，导出作品时会随分享包一起导出。",
    );
    if (p.background) {
      const preview = el(picture, "img", "", "backgroundPreview");
      preview.src = p.background;
      preview.alt = "当前作品背景图";
      btn(picture, "移除背景图", () => {
        modify(() => {
          p.background = "";
        });
        warn("背景图已移除。");
      });
    }
    const picker = el(picture, "label", "选择背景图（PNG、JPEG、WebP 等）");
    const file = el(picker, "input");
    file.type = "file";
    file.accept = "image/*";
    file.setAttribute("aria-label", "选择背景图");
    file.onchange = async () => {
      const chosen = file.files[0];
      if (!chosen) return;
      const owner = p;
      try {
        const url = await backgroundFromFile(chosen);
        if (p !== owner) return;
        modify(() => {
          p.background = url;
        });
        warn("背景图已导入，会在试玩和游玩时显示。");
      } catch (e) {
        warn(e.message || "图片导入失败，请换一张。");
      }
    };
    mini(
      picture,
      "较大图片会自动缩小压缩，宽不超过 1600、高不超过 1000 像素。SVG 和超大文件不会导入。",
    );
    title(m, "选择作品的样子");
    bind(m, p, "kind", "默认排版", ["文字", "经营", "混合"]);
    bind(m, p, "theme", "配色", ["暖纸", "浅色", "深色"]);
    mini(m, "换排版会保留原来的内容和行动。单段对白可在右侧另选排版。");
    title(m, "玩家能看到什么");
    for (const item of p.items)
      btn(m, (item.hidden ? "隐藏 · " : "公开 · ") + item.name, () =>
        modify(() => (item.hidden = !item.hidden)),
      );
    title(m, "右侧行动");
    for (const a of p.actions) {
      const c = card(m);
      bind(c, a, "name", "按钮文字");
      mini(c, a.name + costLabel(a));
      flag(c, a, "off", "暂时收起");
      btn(c, "修改绑定的行动", () => go("行动", p.actions.indexOf(a)));
      tools(c, p.actions, a);
    }
    btn(m, "添加行动", () =>
      modify(() => {
        tab = "行动";
        index = p.actions.length;
        p.actions.push(newItem(tab, index + 1));
      }),
    );
    title(r, "开局预览");
    const sample = card(r);
    sample.dataset.theme = p.theme;
    mini(sample, p.kind);
    for (const i of p.items.filter((i) => !i.hidden))
      mini(sample, i.name + " " + i.value + i.unit);
    if (p.open === "shop") {
      for (const a of p.actions.filter((a) => !a.off))
        mini(sample, a.name + costLabel(a));
    } else note(sample, by(p.nodes, p.open)?.text || "先在对话页写下开场白");
    btn(r, "试玩", () => playNew(p, true), true);
  }
  async function backgroundFromFile(file) {
    if (
      !file ||
      !file.type.startsWith("image/") ||
      file.type === "image/svg+xml"
    )
      throw Error("请选一张 PNG、JPEG、WebP 等图片（不支持 SVG）");
    if (file.size > 20 * 1024 * 1024)
      throw Error("这张图片超过 20MB，请先裁小后再导入");
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw Error("这张图片无法读取，请换一张 PNG、JPEG 或 WebP 图片");
    }
    try {
      const scale = Math.min(1, 1600 / bitmap.width, 1000 / bitmap.height);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw Error("无法处理这张图片");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let url = canvas.toDataURL("image/webp", 0.82);
      for (const quality of [0.68, 0.55]) {
        if (url.length <= MAX_BACKGROUND) break;
        url = canvas.toDataURL("image/webp", quality);
      }
      if (!url.startsWith("data:image/webp") || url.length > MAX_BACKGROUND)
        throw Error("图片压缩后仍然太大，请先裁小后再导入");
      return url;
    } finally {
      bitmap.close?.();
    }
  }
  function settings(ret = homePage) {
    const defaults = {
        size: 17,
        delay: 3000,
        motion: "auto",
        quickKey: "F5",
        pauseKey: "F8",
        debug: false,
        stats: false,
      },
      before = prefs(),
      cfg = { ...defaults, ...before },
      initial = clone(cfg);
    let originalFull = !!document.fullscreenElement,
      changed = false,
      pending,
      proOpen = false;
    function isDirty() {
      return (
        changed || Object.keys(defaults).some((k) => cfg[k] !== initial[k])
      );
    }
    function syncState() {
      const state = box.querySelector(".settingsState");
      if (!state) return;
      const dirty = isDirty();
      state.textContent = dirty ? "已即时预览 · 尚未应用" : "当前为已保存设置";
      state.classList.toggle("pending", dirty);
    }
    function done(accept) {
      clearTimeout(pending);
      if (accept) {
        if (cfg.quickKey === cfg.pauseKey)
          throw Error("快存和暂停不能用同一个按键");
        db.update((d) => (d.prefs = cfg));
      } else if (changed && originalFull !== !!document.fullscreenElement)
        toggle();
      ret();
    }
    function toggle() {
      const op = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      op.catch(() => warn("窗口未能切换，请试试 F11"));
    }
    let settingsDrawn = false;
    function draw() {
      const h = screen("设置", () => done(false), settingsDrawn);
      settingsDrawn = true;
      motionSetting(cfg.motion);
      const lead = el(box, "div", "", "settingsLead");
      note(
        lead,
        "更改会先在本页即时预览，只有点“应用并返回”才会保存。取消或返回会放弃本次更改。",
      );
      const state = el(
        lead,
        "span",
        isDirty() ? "已即时预览 · 尚未应用" : "当前为已保存设置",
        "settingsState" + (isDirty() ? " pending" : ""),
      );
      state.setAttribute("aria-live", "polite");
      const g = el(box, "div", "", "split settingsGrid"),
        c = el(g, "div", "", "settingsMain"),
        r = el(g, "div", "", "settingsSide");
      const reading = card(c);
      title(reading, "阅读与显示");
      note(reading, "调整正文与选项的可读性，以及自动阅读时每句停留多久。");
      field(
        reading,
        "字号",
        cfg.size,
        (v) => {
          cfg.size = v;
          box.style.setProperty("--size", v + "px");
          syncState();
        },
        [
          [15, "小"],
          [17, "标准"],
          [21, "大"],
          [25, "特大"],
        ],
      );
      field(
        reading,
        "自动阅读间隔",
        cfg.delay,
        (v) => {
          cfg.delay = v;
          syncState();
        },
        [
          [1500, "短（1.5 秒）"],
          [3000, "标准（3 秒）"],
          [5000, "长（5 秒）"],
        ],
      );
      field(reading,"过渡动画",cfg.motion,value=>{
        cfg.motion = value;
        motionSetting(value);
        reveal(box.querySelector(".readingSample"),210,4);
        syncState();
      },[["auto","轻柔 · 跟随系统"],["off","关闭 · 立即切换"]]);
      mini(reading,"系统开启减少动态效果时，自动关闭过渡动画。");
      const win = card(c);
      title(win, "窗口");
      note(win, "切换后先预览，确认无碍再应用；F11 也能切换全屏。");
      btn(win, "切换全屏", () => {
        if (!changed) originalFull = !!document.fullscreenElement;
        changed = true;
        toggle();
        clearTimeout(pending);
        pending = setTimeout(() => {
          if (originalFull !== !!document.fullscreenElement) toggle();
          changed = false;
          syncState();
        }, 15000);
        warn("15 秒内点「应用并返回」保留当前显示，否则自动还原");
        syncState();
      });
      mini(win, "窗口模式下可拖动边缘改变大小。");
      const keys = card(c);
      title(keys, "快捷键");
      note(
        keys,
        "只在游戏或试玩画面、且焦点不在输入框时生效。Esc 始终可以暂停或返回。",
      );
      const keyRow = el(keys, "div", "", "settingsKeys");
      for (const [k, n] of [
        ["quickKey", "快存"],
        ["pauseKey", "暂停"],
      ])
        field(
          keyRow,
          n,
          cfg[k],
          (v) => {
            cfg[k] = v;
            syncState();
            if (cfg.pauseKey === cfg.quickKey) warn("按键重复，请换一个");
          },
          ["F2", "F4", "F5", "F6", "F7", "F8", "F9"],
        );
      mini(keys, "快存和暂停必须使用不同按键；Esc 和 F11 是固定的系统操作。");
      const preview = card(r);
      title(preview, "阅读预览");
      const sample = el(preview, "div", "", "readingSample");
      el(sample, "span", "旁白", "tag");
      note(sample, "下午好，今天想去哪里？");
      mini(preview, "预览会随字号即时变化；试玩和正式游玩使用同一套阅读设置。");
      const data = card(r);
      title(data, "数据与卸载");
      note(
        data,
        "作品、草稿、设置和游戏进度都保存在本机数据目录，不会从这里上传。",
      );
      const help = el(data, "div", "", "settingsNotes");
      note(help, "卸载便携版：关闭《造境集》后，删除造境集的 EXE 文件即可。");
      note(
        help,
        "只删程序不会清除进度。作品、设置和存档都保存在程序同目录的“造境集数据”文件夹里；要彻底清理，请先备份，再删除这个文件夹。",
      );
      note(help, "旧版《河岸两边》的存档仍在旧版的“删除存档”中管理。");
      mini(
        data,
        "回收站里的草稿也是本机数据；保留 30 天后自动清理，已发布作品和游戏存档不受影响。",
      );
      const pro = el(data, "details", "", "advancedOptions");
      pro.open = proOpen;
      pro.ontoggle = () => {
        proOpen = pro.open;
      };
      el(pro, "summary", "高级试玩选项");
      mini(pro, "只在试玩中生效，不会改变玩家正式游玩的界面。");
      for (const [k, n] of [
        ["debug", "试玩时显示资源和运行记录"],
        ["stats", "试玩时显示已执行步数"],
      ])
        btn(pro, (cfg[k] ? "✓ " : "○ ") + n, () => {
          cfg[k] = !cfg[k];
          proOpen = true;
          draw();
        });
      const actions = row(box);
      actions.classList.add("settingsActions");
      btn(actions, "恢复本页默认", () => {
        if (confirm("恢复阅读与快捷键默认值？不会改动存档。")) {
          Object.assign(cfg, defaults);
          box.style.setProperty("--size", cfg.size + "px");
          proOpen = false;
          draw();
        }
      });
      btn(actions, "取消", () => done(false));
      btn(actions, "应用并返回", () => done(true), true);
    }
    draw();
  }
  let shelfKind = "全部玩法", filter = "",
    query = "";
  function marketStory() {
    const b = L.bakery(false);
    Object.assign(b, {
      id: "demo-market",
      version: 1,
      source: "示例作品",
      remix: true,
      kind: "混合",
      name: "赶早集",
      open: "dawn",
      intro: "趁早市还热闹，替阿禾烤一篮面包。带着 30 元和小满的回信回家。",
    });
    b.places = [
      { id: "home", name: "河岸面包房" },
      { id: "market", name: "桥头早市" },
    ];
    b.people = [
      { id: "he", name: "阿禾", role: "面包师", relation: "man", bond: "姐妹" },
      { id: "man", name: "小满", role: "摊主" },
    ];
    b.items[1].value = 8;
    b.items[2].value = 6;
    b.items.push({ id: "letter", name: "回信", unit: "封", value: 0 });
    const [bake, sell, buy] = b.actions;
    bake.place = buy.place = "home";
    sell.place = "market";
    b.actions.push(
      {
        ...L.recipe("坐车去早市", "cash", 2, "", 0, 15),
        place: "home",
        move: "market",
        auto: false,
      },
      {
        ...L.recipe("沿河走去早市", "", 0, "", 0, 40),
        place: "home",
        move: "market",
        auto: false,
      },
      {
        ...L.recipe("找小满拿回信"),
        place: "market",
        auto: false,
        next: "reply",
        test: [{ item: "letter", op: "等于", value: 0 }],
      },
      {
        ...L.recipe("步行回家", "", 0, "", 0, 40),
        place: "market",
        move: "home",
        auto: false,
      },
      {
        ...L.recipe("交给阿禾，收摊"),
        place: "home",
        auto: false,
        next: "close",
        test: [
          { item: "letter", op: "至少", value: 1 },
          { item: "cash", op: "至少", value: 30 },
        ],
      },
    );
    b.nodes = [
      {
        id: "dawn",
        name: "清晨",
        speaker: "he",
        text: "面团发好了！点「批量操作」做 6 个面包，去早市卖掉。记得找小满拿回信，带够 30 元再回来。",
        next: "shop",
        options: [],
      },
      {
        id: "reply",
        name: "桥头",
        speaker: "man",
        text: "我姐又让你跑腿啦？信里是她念叨了半年的桂花酱方子。悄悄带回去，给她个惊喜。",
        next: "shop",
        options: [L.recipe("收好回信", "", 0, "letter", 1)],
      },
      {
        id: "close",
        name: "桂花香",
        speaker: "he",
        text: "阿禾摊开信纸，笑着从柜台下摸出一罐糖。明天的第一炉，就烤桂花面包。",
        next: "end",
        options: [],
      },
    ];
    return b;
  }

  function rainArt(parent, key, label = "") {
    const desc = {
      first: "雨中的末班车",
      qing: "撑黄伞的小晴",
      stay: "两人沿河共撑一把伞",
      go: "空座上的纸鹤",
    };
    if (!Object.hasOwn(desc, key)) return;
    const pic = el(parent, "div", label, "rainArt rain-" + key);
    pic.setAttribute("role", "img");
    pic.setAttribute("aria-label", label || desc[key]);
  }
  function rainStory() {
    const b = L.project();
    Object.assign(b, {
      id: "demo-rain",
      version: 1,
      name: "雨天的约定 · 插画篇",
      source: "示例作品",
      intro: "最后一班车靠站了。十年前和你折纸鹤的人，问你能不能再等十分钟。",
      remix: true,
    });
    b.people = [{ id: "qing", name: "小晴", role: "旧同桌" }];
    b.items = [
      { id: "promise", name: "约定", unit: "", value: 0, hidden: true },
    ];
    const beat = (id, name, text, speaker = "", next = "end") => ({
      id,
      name,
      text,
      speaker,
      next,
      options: [],
    });
    const start = beat(
      "first",
      "末班车",
      "晚上九点四十。司机朝你招了招手。手机震了一下，是小晴发来的语音。",
      "",
      "qing",
    );
    const ask = beat(
      "qing",
      "十分钟",
      "“旧教室明天就要拆了。我在最后一排的桌肚里找到了个东西……你能再等我十分钟吗？”",
      "qing",
    );
    const stay = beat(
      "stay",
      "沿河回家",
      "第九分钟，一把黄伞撞进站台。小晴把一只蓝纸鹤塞进你手心。展开来，是你十年前写的字：哪天我们吵架了，谁先找到它，谁就来接对方回家。",
    );
    const go = beat(
      "go",
      "靠窗的空位",
      "你回了句‘明早校门口见’，赶在关门前上了车。你从本子上撕下一页，折了只蓝纸鹤放在邻座。小晴发来一张照片。她掌心那只，和你折的一样歪。",
    );
    ask.options = [
      { ...L.recipe("留下，再等十分钟"), next: "stay" },
      { ...L.recipe("上车，约她明早见"), next: "go" },
    ];
    for (const [node, value, name, line] of [
      [stay, 1, "一把伞的归途", "把伞往她那边推一点"],
      [go, 2, "明早见", "拍张照片发给她"],
    ]) {
      node.options = [
        {
          ...L.recipe(line),
          effects: [{ item: "promise", set: true, value }],
          next: "end",
        },
      ];
      b.goals.push({
        ...L.recipe(name),
        day: 1,
        test: [{ item: "promise", op: "等于", value }],
      });
    }
    b.nodes = [start, ask, stay, go];
    return b;
  }
  function tideDesk(){
    screen("开一家面包房",center);
    const grid=el(box,"div","","split simpleSplit tideDesk");
    const form=card(grid),sample=card(grid);
    title(form,"给小店定个价");
    mini(form,"用默认值就能开张。试着改一两个数字，看看每次补货后能剩多少钱。");
    const values={name:"海街第一炉",price:5,cost:2,target:16,flour:2};
    const controls=[];
    for(const [key,label] of [["name","作品名"],["flour","开张时有几份面粉"],["price","一个面包卖几元"],["cost","进一份面粉花几元"],["target","攒到几元就达成目标"]]){
      const t=field(form,label,values[key],v=>{values[key]=v;refresh()});
      if(key==="name") t.maxLength=70;
      else { t.min=1; t.max=9999; controls.push(t); }
    }
    const message=note(form,"");
    message.role="status";
    const go=btn(form,"生成我的开店草稿",()=>{
      if(!refresh())return;
      const {name,price,cost,target,flour}=values;
      openEdit(tideBook(name.trim(),price,cost,target,flour));
    },true);
    mini(form,"生成后自动保存。在「行动」换配图和价格，在「目标」改通关条件。");
    drawLandscape(sample,{scenery:"tidefront"});
    const heading=title(sample,""), summary=note(sample,"");
    const result=el(sample,"div","","tideProfit");
    function refresh(){
      const {name,price,cost,target,flour}=values;
      heading.textContent=name.trim()||"未命名小店";
      const issue=!name.trim()?"给作品起个名字吧。":controls.some(t=>!t.value||!t.validity.valid)?"请填写 1 到 9999 的整数。":price<=cost&&target>flour*price?"卖完现有面包还不够达成目标。请提高售价、降低进货价或调低目标。":"";
      message.textContent=issue; go.disabled=!!issue;
      summary.textContent=issue?"":flour+" 份面粉能做 "+flour+" 个面包，全部卖掉能收到 "+flour*price+" 元。";
      result.textContent=issue?"请先调整开店设置":(price>cost?"每卖一个再补货，余下 "+(price-cost)+" 元。":price===cost?"补货后刚好回本。":"补货会亏钱，现有面粉足够达成目标。")+" 目标是手里有 "+target+" 元。";
      return !issue;
    }
    refresh();
  }
  function tideBook(name="海街第一炉",price=5,cost=2,target=16,flour=2){
    const b=L.bakery(false);
    b.id=uid(); b.name=name;
    b.intro="天刚亮，第一班渡船就要靠岸了。用手里的 "+flour+" 份面粉开张，攒到 "+target+" 元，给老店换一盏新灯。";
    b.open=b.coverNode="first";
    Object.assign(b.nodes[0],{scenery:"tidefront",next:"shop",text:b.intro+"\n\n先揉面烘烤，再把面包卖出去。面粉用光了，记得留 "+cost+" 元进货。"});
    by(b.items,"flour").value=flour;
    Object.assign(b.actions[0],{name:"揉面烘烤",imageKey:"tidedough"});
    Object.assign(b.actions[1],{name:"卖面包",gain:price,imageKey:"tideoven"});
    Object.assign(b.actions[2],{name:"进面粉",cost,imageKey:"tidefront"});
    b.goals.push({...L.recipe("港口亮起一盏新灯"),day:1,publicProgress:true,imageKey:"tidenight",test:[{item:"cash",op:"至少",value:target}]});
    return b;
  }
  function ensureExamples() {
    if(!db.read().books["demo-tide@1"]) db.update(d=>{
      d.books["demo-tide@1"]={...tideBook(),id:"demo-tide",author:"造境集",source:"示例作品",version:1,remix:true};
    });
    if(!db.read().books["demo-camellia@1"]) db.update(d=>{
      d.books["demo-camellia@1"]={...winterStory(),id:"demo-camellia",author:"造境集",source:"示例作品",version:1,remix:true};
    });
    if (!db.read().books["demo-rain@1"])
      db.update((x) => {
        x.books["demo-rain@1"] = rainStory();
      });

    const d = db.read();
    if (!d.books["demo-market@1"])
      db.update((x) => {
        x.books["demo-market@1"] = marketStory();
      });
    if (["demo-dialogue","demo-shop","demo-credit"].every(id=>d.books[id+"@1"])) return;
    const demo = L.project();
    demo.id = "demo-dialogue";
    demo.name = "雨天的约定";
    demo.intro = "末班车快到了。你会留下来等朋友吗？";
    demo.nodes[0].text =
      "雨水从站台的屋檐滴落。小晴发来消息：“能不能再等我十分钟？”";
    for (const [id, name, text] of [
      ["stay", "留下", "你收起车票。雨幕里出现了一把熟悉的黄伞。"],
      ["go", "赶车", "你坐在了靠窗的位置，给小晴留了一句“明天见”。"],
    ]) {
      demo.nodes[0].options.push({ ...L.recipe(name), next: id });
      demo.nodes.push({
        id,
        name,
        text,
        speaker: "",
        options: [],
        next: "end",
      });
    }
    db.update((x) => {
      for (const b of [demo, L.bakery(false), L.bakery()]) {
        b.version = 1;
        b.source = "示例作品";
        b.remix = true;
        x.books[b.id + "@1"] ??= b;
      }
    });
  }
  function records(book) {
    return Object.entries(db.read().saves)
      .filter(([, r]) => r?.s?.work === book.id && r.s.version === book.version)
      .sort((a, b) => b[1].time - a[1].time);
  }
  function endingRecords(bookId) {
    const list = db.read().endings?.[bookId]?.found;
    return Array.isArray(list) ? list : [];
  }
  function endingGoalNames(book) {
    return [
      ...new Set(
        (book.goals || [])
          .map((g) => String(g.name || "").trim())
          .filter(Boolean),
      ),
    ];
  }
  function recordEnding() {
    if (test || !s?.end || !p?.id) return false;
    if (endingRecords(p.id).some((x) => x?.name === s.end)) return false;
    db.update((d) => {
      d.endings ??= {};
      const entry = (d.endings[p.id] ??= { found: [] });
      if (!Array.isArray(entry.found)) entry.found = [];
      if (!entry.found.some((x) => x?.name === s.end))
        entry.found.push({ name: s.end, at: Date.now(), version: p.version });
    });
    return true;
  }
  function library() {
    ensureExamples();
    const d=db.read(), recent=recentIndex(d), marked=new Set(d.favorites || []);
    const recentByWork=new Map();
    for(const progress of recent.values()){
      const prior=recentByWork.get(progress.book.id);
      if(!prior || prior.rec.time<progress.rec.time) recentByWork.set(progress.book.id,progress);
    }
    const h=screen("作品库",homePage);
    box.classList.add("shelfRoom");
    btn(h,"创作中心",center);
    btn(h,"导入作品",()=>importBook(library));
    if(!filter) filter="全部作品";
    const tabs=row(box);
    tabs.classList.add("shelfTabs");
    const filters=["全部作品","最近游玩","我的收藏","我的发布","示例作品","已导入"];
    const controls=el(box,"div","","shelfSearch");
    const search=field(controls,"搜索作品、作者或简介",query,v=>{query=v;paint()});
    search.type="search";
    field(controls,"玩法",shelfKind,v=>{shelfKind=v;if(v==="人生" && filter==="最近游玩") filter="全部作品";paint()},["全部玩法","文字","经营","混合","人生"]);
    btn(controls,"重置",()=>browseShelf());
    const status=mini(box,"");
    status.setAttribute("role","status");
    const legacyEntry=btn(box,"县城人生 · 查看独立存档",()=>summerPage(library));
    const g=el(box,"div","","grid bookGrid");
    for(const k of filters) btn(tabs,k,()=>{filter=k;paint()});
    const summer={id:"@summer",name:"盛夏未满",kind:"人生",source:"示例作品",intro:"从求职序章开始，或直接安排学徒生活。",version:1};
    const books=[...Object.values(d.books),summer];
    const latest=new Map();
    for(const b of books) latest.set(b.id,Math.max(latest.get(b.id)||0,b.version));
    function paint(){
      for(const button of tabs.children){
        const active=button.textContent===filter;
        button.classList.toggle("main",active);
        button.setAttribute("aria-pressed",String(active));
      }
      const term=query.trim().toLocaleLowerCase();
      legacyEntry.hidden=filter!=="最近游玩" || !!term || shelfKind!=="全部玩法";
      const list=books.filter(b=>{
        if(shelfKind!=="全部玩法" && b.kind!==shelfKind) return false;
        if(term && ![b.name,b.author,b.intro].join(" ").toLocaleLowerCase().includes(term)) return false;
        if(filter==="最近游玩") return recent.has(b.id+"@"+b.version);
        if(filter==="我的收藏") return marked.has(b.id);
        return filter==="全部作品" || b.source===filter;
      });
      const time=b=>recent.get(b.id+"@"+b.version)?.rec.time || 0;
      list.sort((a,b)=>filter==="最近游玩"?time(b)-time(a):b.version-a.version);
      const found=new Set();
      g.replaceChildren();
      for(const b of list){
        if(found.has(b.id)) continue;
        found.add(b.id);
        const c=card(g);
        const image=shelfArt(c,b);
        const sync=favoriteControl(image,b.id,active=>{
          if(active) marked.add(b.id); else marked.delete(b.id);
          if(filter==="我的收藏") paint();
        });
        sync(marked.has(b.id));
        el(c,"div",b.kind+"　·　"+(b===summer?"旧人生":("第 "+b.version+" 版")),"tag");
        title(c,b.name);
        mini(c,b.author || b.source);
        note(c,b.intro || "");
        const actions=row(c);
        actions.classList.add("shelfActions");
        if(b===summer){
          btn(actions,"进入盛夏未满",()=>summerPage(library),true);
          btn(actions,"进入旧版",()=>Studio.legacy());
          continue;
        }
        const progress=recent.get(b.id+"@"+b.version) || recentByWork.get(b.id);
        if(progress){
          const hint=mini(c,"第 "+progress.book.version+" 版 · "+progressLabel(progress.rec)+(latest.get(b.id)>progress.book.version?" · 有新版本":""));
          actions.before(hint);
          const caption=progress.rec.s.end?"查看结局":"继续这局";
          btn(actions,progress.book.version===b.version?caption:caption+" · 第 "+progress.book.version+" 版",()=>load(progress.key),true);
        }
        btn(actions,"查看详情",()=>detail(b),!progress);
        if(b.source==="我的发布") btn(actions,"继续编辑",()=>openEdit(d.drafts[b.id] || clone(b)));
      }
      status.textContent=filter+" · "+found.size+" 部"+(filter==="最近游玩"?"　按上次存档版本继续。":"");
      if(!found.size){
        const empty=card(g);
        title(empty,term||shelfKind!=="全部玩法"?"没有符合条件的作品":filter==="我的收藏"?"还没有收藏":"这里还没有作品");
        if(filter==="我的收藏") mini(empty,"点击封面上的星标，作品就会出现在这里。");
        btn(empty,"查看全部作品",()=>browseShelf(),true);
        if(filter==="我的发布") btn(empty,"去创作中心",center);
      }
    }
    paint();
  }
  function detail(book) {
    p = book;
    s = null;
    test = false;
    const h = screen(book.name, library);
    box.classList.add("detailRoom");
    const versions = Object.values(db.read().books)
      .filter((b) => b.id === book.id)
      .sort((a, b) => b.version - a.version);
    for (const v of versions)
      btn(
        h,
        "第 " + v.version + " 版",
        () => detail(v),
        v.version === book.version,
      ).setAttribute("aria-pressed", String(v.version === book.version));
    btn(h, "返回主页", homePage);
    const g = el(box, "div", "", "split"),
      l = card(g),
      r = el(g, "div", "", "zjRail");
    g.classList.add("bookDetail");
    favoriteControl(h,book.id)(db.read().favorites?.includes(book.id));
    title(r,"正式游玩");
    mini(r,"第 "+book.version+" 版 · 进度和结局会保存在本机");
    el(l, "div", book.kind + " · " + (book.author || book.source), "tag");
    if (book.id === "demo-market") illustration(l, "market");
    if (book.id === "demo-rain") rainArt(l, "first");
    bookCover(l,book);
    title(l, book.name);
    note(l, book.intro || "");
    const branches=book.nodes.filter(n=>n.options.length>1).length;
    mini(l,book.kind==="经营"?"先看可用资源，再选择今天要做的事。":book.kind==="混合"?"跟随剧情做选择，进入经营时留意手头的资源。":branches?"有 "+branches+" 处多选项段落。想回顾前文，点「历史」。":"跟着正文往下读。想回顾前文，点「历史」。");
    const found = endingRecords(book.id),
      targets = endingGoalNames(book);
    const gal = el(l, "details", "", "endingGallery");
    if (matchMedia("(max-width:830px)").matches) g.append(gal);
    gal.open = found.length > 0;
    el(
      gal,
      "summary",
      "结局图鉴 · 已发现 " +
        found.length +
        " 个" +
        (targets.length ? " / 作者设 " + targets.length + " 个结局目标" : ""),
    );
    if (found.length) {
      for (const e of [...found].sort((a, b) => a.at - b.at)) {
        if (book.id === "demo-rain")
          rainArt(gal, e.name === "一把伞的归途" ? "stay" : "go");
        endingPicture(gal,book,book.goals.find(goal=>goal.name===e.name));
        const row = el(gal, "div", "", "endingRow");
        el(row, "strong", e.name || "结局");
        mini(row, "首次收录 " + new Date(e.at).toLocaleString());
      }
    } else note(gal, "还没有发现结局。换一条路线或再玩一局试试。");
    if (!found.length && targets.length)
      mini(gal, "这个版本设了 " + targets.length + " 个有名字的结局目标。");
    const rr = records(book);
    if (rr.length) {
      const [k, rec] = rr[0];
      mini(l, new Date(rec.time).toLocaleString() + "　" + rec.slot);
      btn(r, rec.s.end ? "查看结局" : "继续这局", () => load(k), true);
    }
    btn(r, "新开一局", () => playNew(book), !rr.length);
    if (rr.length) {
      mini(r, "保留已有各局");
      btn(r, "存档管理", () => saves(false));
      if (book.history)
        btn(r, "进度回看", () => timeline(rr[0][1].s, () => detail(book)));
    }
    if (book.source === "我的发布") {
      const studio = el(r,"section","","authorDesk");
      title(studio,"作者工作台");
      mini(studio,"修改保存在最新草稿。再次发布时会生成新版本。");
      btn(studio,"试玩最新草稿",()=>previewDraft(db.read().drafts[book.id] || book),true);
      btn(studio, "继续编辑", () =>
        openEdit(db.read().drafts[book.id] || clone(book)),
      );
      btn(studio,"从此版另存副本",()=>openEdit({
        ...clone(book),id:uid(),version:0,source:"草稿",name:book.name+" · 第 "+book.version+" 版副本"
      }));
      btn(studio, "导出分享包", () => exportBook(book));
      mini(studio,"另存和导出使用当前所选的第 "+book.version+" 版。");
    }
    if (book.remix && book.source !== "我的发布") {
      const studio = el(r,"section","","authorDesk");
      title(studio,"改编工作台");
      mini(studio,"作者允许改编。每次都会新建独立草稿，保留原作和你的游玩记录。");
      const makeCopy = () => ({
          ...clone(book),
          ...(book.id === "demo-rain" ? {nodes: clone(book.nodes).map(node => ({...node, scenery: "rain-" + node.id})), goals: clone(book.goals).map(goal=>({...goal,endingNode:goal.name==="一把伞的归途"?"stay":"go"})),coverNode:"first"} : {}),
          id: uid(),
          name: book.name + " · 副本",
          version: 0,
          author: "",
          origin: book.name + " · " + book.author,
          source: "草稿",
      });
      btn(studio,"复制并试玩",()=>previewDraft(makeCopy()),true);
      btn(studio,"复制为我的作品",()=>openEdit(makeCopy()));
    }
  }
  function saves(inGame) {
    const h = screen("存档管理", inGame ? menu : () => detail(p)),
      rr = records(p);
    if (inGame) {
      title(box, "保存当前进度");
      const bar = row(box);
      for (let n = 1; n <= 6; n++) {
        const slot = "手动 " + n,
          existing = rr.find(
            ([, r]) => r.s.branch === s.branch && r.slot === slot,
          );
        btn(bar, slot + (existing ? " · 已有" : " · 空位"), () => {
          if (
            existing &&
            !confirm(
              "将 " +
                L.time(existing[1].s.now) +
                " 的进度替换成 " +
                L.time(s.now) +
                " 的进度？",
            )
          )
            return;
          persist(slot);
          saves(true);
        });
      }
    }
    const runs = new Set(),
      branches = new Map();
    for (const [, r] of [...rr].reverse()) {
      runs.add(r.s.run);
      if (!branches.has(r.s.branch)) branches.set(r.s.branch, []);
    }
    for (const pair of rr) branches.get(pair[1].s.branch).push(pair);
    let index = 0;
    const numbered = [...runs];
    for (const group of branches.values()) {
      const c = card(box);
      title(
        c,
        "第 " +
          (numbered.indexOf(group[0][1].s.run) + 1) +
          " 局 · 路线 " +
          ++index,
      );
      for (const [k, r] of group) {
        const line = row(c);
        mini(
          line,
          r.slot +
            "　" +
            new Date(r.time).toLocaleString() +
            "　" +
            (p.clock === "天" ? L.time(r.s.now) : "第 " + r.s.rev + " 步"),
        );
        btn(line, "读取此档", () => {
          const v = db.load(k);
          if (inGame && !confirm("读取这份存档？当前进度已自动保留。")) return;
          if (inGame && dirty) persist();
          load(k);
        });
      }
    }
  }
  function timeline(state, ret) {
    screen("进度回看", ret);
    for (const h of state.history) note(box, h.text);
    if (!state.history.length) mini(box, "尚无已读对白");
    if (!p.rewind) return;
    title(box, "可以回到的选择");
    for (const [i, pt] of (state.points || []).entries()) {
      const c = card(box);
      note(
        c,
        pt.question
          ? "第 " + pt.question + " 笔账 · 到期询问"
          : by(p.nodes, pt.at)?.text,
      );
      btn(c, "进入此进度", () => {
        if (!confirm("保留原路线并从这里继续？")) return;
        s = { ...clone(pt), branch: uid(), points: state.points.slice(0, i) };
        auto = false;
        test = false;
        reading = "";
        persist();
        render();
      });
    }
  }
  function publish() {
    if (dirty) saveDraft();
    const checks = issues(p);
    if (checks.some((x) => !x[3])) {
      inspect();
      return;
    }
    if (
      checks.length &&
      !confirm(checks.map((x) => x[2]).join("\n") + "\n仍要发布到本机？")
    )
      return;
    const book = clone(p);
    book.version =
      1 +
      Math.max(
        0,
        ...Object.values(db.read().books)
          .filter((b) => b.id === book.id)
          .map((b) => b.version),
      );
    book.source = "我的发布";
    try {
      const data = shareData(book);
      if (new Blob([data]).size > MAX_PACKAGE)
        throw Error("分享包超过 6 MB，请把较大的自选图片换成内置图，或缩小图片后再上传。");
      validatePackage(data);
    } catch (error) {
      warn("未发布 · " + error.message);
      return;
    }
    db.update((d) => {
      d.books[book.id + "@" + book.version] = book;
      d.drafts[book.id] = book;
    });
    query=""; shelfKind="全部玩法";
    filter = "我的发布";
    detail(book);
  }
  function shareData(book) {
    const b = clone(book);
    for (const x of [...b.people, ...b.places]) delete x.info;
    delete b.modified;
    delete b.source;
    return JSON.stringify({ format: "zaojing-1", book: b }, null, 2);
  }
  function exportBook(book) {
    const blob = new Blob(
      [shareData(book)],
      { type: "application/json" },
    );
    const link = el(box, "a");
    link.href = URL.createObjectURL(blob);
    link.download = "作品-" + book.id + "-" + book.version + ".json";
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  function validatePackage(raw) {
    const need = (ok, msg = "作品格式不完整，未导入") => {
      if (!ok) throw Error(msg);
    };
    need(raw.length <= MAX_PACKAGE, "作品包过大");
    const file = JSON.parse(raw);
    need(
      file?.format === "zaojing-1" && Object.keys(file).length === 2,
      "只支持造境集第一版作品包",
    );
    const b = file.book;
    const object = (o, keys) =>
      need(
        o &&
          typeof o === "object" &&
          !Array.isArray(o) &&
          Object.keys(o).every((k) => keys.split(" ").includes(k)),
        "作品含有不支持的字段",
      );
    const text = (x, n = 4000) => need(typeof x === "string" && x.length <= n);
    const number = (x) => need(Number.isSafeInteger(x) && x >= 0 && x <= 1e9);
    const ident = (x) =>
      need(
        typeof x === "string" &&
          /^[a-zA-Z0-9-]{1,80}$/.test(x) &&
          ![
            "constructor",
            "prototype",
            "toString",
            "shop",
            "end",
            "sleep",
            "next",
            "resume",
            "cancel",
          ].includes(x),
      );
    const list = (a, fn) => {
      need(Array.isArray(a) && a.length <= 400);
      for (const x of a) fn(x);
    };
    const seen = new Set();
    function named(o, keys) {
      object(o, "id name " + keys);
      ident(o.id);
      need(!seen.has(o.id));
      seen.add(o.id);
      text(o.name, 150);
      for (const [k, v] of Object.entries(o)) {
        if (["test", "effects", "options"].includes(k)) continue;
        if (
          [
            "important",
            "auto",
            "credit",
            "off",
            "repeat",
            "any",
            "local",
            "publicProgress",
            "hidden",
          ].includes(k)
        )
          need(typeof v === "boolean");
        else if (
          [
            "cost",
            "gain",
            "time",
            "deadline",
            "hour",
            "day",
            "order",
            "value",
          ].includes(k)
        )
          number(v);
        else if (k === "sceneryPic" || k === "portrait" || faces.some(([key]) => key === k)) {
          text(v, MAX_BACKGROUND);
          need(
            v === "" ||
              /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
            "图片格式无效",
          );
        } else text(v, 20000);
      }
    }
    object(
      b,
      "id version name kind theme background coverNode intro author remix history rewind clock start open people places items actions events nodes goals origin",
    );
    ident(b.id);
    number(b.version);
    need(b.version > 0);
    number(b.start);
    need(b.start < 1440);
    for (const k of [
      "name",
      "intro",
      "author",
      "open",
      "kind",
      "theme",
      "clock",
    ])
      text(b[k]);
    if (b.origin !== undefined) text(b.origin);
    if (b.coverNode !== undefined && b.coverNode !== "") ident(b.coverNode);
    if (b.background !== undefined) {
      text(b.background, MAX_BACKGROUND);
      need(
        b.background === "" ||
          /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
            b.background,
          ),
        "作品背景图格式无效",
      );
    }
    for (const k of ["remix", "history", "rewind"])
      need(typeof b[k] === "boolean");
    need(
      ["文字", "经营", "混合"].includes(b.kind) &&
        ["天", "无", "回合"].includes(b.clock),
    );
    list(b.people, (o) =>
      named(
        o,
        "role relation bond portrait smilePic sadPic angryPic surprisePic",
      ),
    );
    list(b.places, (o) => named(o, ""));
    list(b.items, (o) => {
      named(o, "value unit owner local hidden");
      text(o.unit, 50);
      number(o.value);
    });
    function action(a, isGoal = false) {
      named(
        a,
        "from cost to gain time next auto important test effects any place move deadline credit notice hour day order repeat off imageKey" + (isGoal === true ? " endingNode publicProgress" : ""),
      );
      if("imageKey" in a) need(landscapes.has(a.imageKey),"行动或结局插画无效");
      if("publicProgress" in a) need(typeof a.publicProgress==="boolean");
      for (const val of [a.time, a.cost, a.gain]) number(val);
      for (const k of [a.from, a.to, a.next]) text(k, 80);
      if (a.hour !== undefined) need(a.hour < 1440);
      list(a.test, (t) => {
        object(t, "op value item");
        ident(t.item);
        number(t.value);
        need(["至少", "至多", "等于"].includes(t.op));
      });
      list(a.effects, (t) => {
        object(t, "item value set");
        ident(t.item);
        number(Math.abs(t.value));
        need(
          typeof t.value === "number" &&
            (!("set" in t) || typeof t.set === "boolean"),
        );
      });
    }
    list(b.actions, action);
    list(b.events, (a) => {
      action(a);
      number(a.day);
      number(a.hour);
      number(a.order);
    });
    list(b.goals, goal => {
      action(goal,true);
      if (goal.endingNode !== undefined && goal.endingNode !== "") ident(goal.endingNode);
    });
    list(b.nodes, (n) => {
      named(n, "speaker text next layout options expression position scenery sceneryPic");
      if ("scenery" in n) need((landscapes.has(n.scenery) || rainScenes.has(n.scenery)) && !("sceneryPic" in n), "本段插画无效");
      if (n.expression) need(faces.some(([k]) => k === n.expression));
      if (n.position) need(["左侧", "居中", "隐藏"].includes(n.position));
      text(n.text, 20000);
      list(n.options, action);
    });
    const err = issues(b).find((x) => !x[3]);
    need(!err, err?.[2]);
    return b;
  }
  function importBook(ret) {
    screen("导入作品", ret);
    note(box, "选择造境集导出的作品文件。检查完成后由你决定是否导入。");
    const input = el(box, "input");
    input.type = "file";
    input.accept = ".json";
    const g = card(box);
    input.onchange = async () => {
      const f = input.files[0];
      g.replaceChildren();
      if (!f) return;
      try {
        if (f.size > MAX_PACKAGE) throw Error("作品包过大");
        const b = validatePackage(await f.text());
        if (!g.isConnected || input.files[0] !== f) return;
        const key = b.id + "@" + b.version,
          old = db.read().books[key];
        bookCover(g,b);
        title(g, b.name);
        mini(g, (b.author || "未署名") + " · 第 " + b.version + " 版");
        note(g, b.remix ? "作者允许复制创作" : "仅供游玩");
        if (old) {
          const cmp = clone(old);
          delete cmp.source;
          delete cmp.modified;
          for (const a of [...cmp.people, ...cmp.places]) delete a.info;
          if (JSON.stringify(cmp) !== JSON.stringify(b))
            throw Error("同一编号与版本已有不同内容，原作品未改动");
          btn(g, "打开已有作品", () => detail(old));
          return;
        }
        if (b.id.startsWith("demo-"))
          throw Error("示例编号保留给平台，请导出自己的副本");
        btn(
          g,
          "确认导入",
          () => {
            b.source = "已导入";
            db.update((d) => {
              if (d.books[key]) throw Error("版本已存在");
              d.books[key] = b;
            });
            query=""; shelfKind="全部玩法";
            filter = "已导入";
            detail(b);
          },
          true,
        );
      } catch (e) {
        warn(e instanceof SyntaxError ? "文件已损坏，未导入" : e.message);
      }
    };
  }
  return { home: homePage };
})();
