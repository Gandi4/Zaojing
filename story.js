const fields = {
  家乡: ["县城", "农村"],
  性别: ["女", "男"],
  家庭: ["负债", "收支相抵", "有积蓄"],
  外貌: ["清秀", "朴素", "醒目"],
  天赋: ["动手", "表达"],
  人脉: ["无人引荐", "熟人引荐"],
};

const startingMoney = { 负债: 80, 收支相抵: 360, 有积蓄: 1200 };

const events = [
  {
    id: "trial",
    title: "末班车之前",
    body: (s) =>
      "县里的维修厂只招两名带薪学徒。试工要连着去两天。" +
      (s.家乡 === "农村"
        ? "收工时回村的末班车已经走了，在县城住两晚要花160元。"
        : "收工后你能走回家住。"),
    choices: (s) => [
      {
        id: "attend",
        label: "去试工",
        effects: {
          money: s.家乡 === "农村" ? -160 : 0,
          skill: s.天赋 === "动手" ? 2 : 1,
        },
      },
      { id: "oddJob", label: "先在附近接零工", effects: { money: 180 } },
    ],
  },
  {
    id: "market",
    when: (s) => s.profile.家况 === "父母健康",
    title: "赶集的早晨",
    body: () =>
      "锅里还温着两只包子。爸妈推着车去赶集，招呼你有空来吃碗凉粉。街口的修车摊也摆出来了。",
    choices: () => [
      {
        id: "breakfast",
        label: "一起逛早市，挑个西瓜",
        effects: { father: 6, energy: 10, care: 1 },
      },
      {
        id: "repair",
        label: "跟摊主学补车胎",
        effects: { craft: 4, skill: 1 },
      },
    ],
  },
  {
    id: "hospital",
    when: (s) => s.profile.家况 !== "父母健康",
    title: "谁来陪床",
    body: (s) =>
      "父亲摔伤了。" +
      (s.性别 === "女"
        ? "姑妈说，闺女照顾人最细心。"
        : "姑妈说，儿子就该把护工钱出了。") +
      "明天还有一场技术培训。",
    choices: (s) => [
      {
        id: "stay",
        label:
          s.性别 === "女" ? "自己陪床，错过培训" : "我来陪床，培训下次再去",
        effects: { care: 2 },
      },
      {
        id: "nurse",
        label: s.性别 === "女" ? "请护工，继续培训" : "我出护工费，照常培训",
        effects: { money: -240, skill: 1 },
      },
      {
        id: "share",
        label: "召集亲戚轮班，只上半天课",
        effects: { care: 1, skill: s.天赋 === "表达" ? 1 : 0 },
      },
    ],
  },
  {
    id: "list",
    title: "名单上的名字",
    body: (s) =>
      (s.人脉 === "熟人引荐"
        ? "师傅愿意替你递材料。"
        : "公告贴出来时，报名只剩一天。") +
      "小余发现，公示名单上有个没参加试工的人。她问你愿不愿一起署名要求公开评分。",
    choices: (s) => [
      {
        id: "sign",
        label: "一起署名，去县里递交材料",
        effects: { money: -40, voice: 1 },
      },
      {
        id: "apply",
        label: "先争取自己的补录名额",
        effects: { skill: s.人脉 === "熟人引荐" ? 2 : 1 },
      },
    ],
  },
  {
    id: "evening",
    when: (s) => !!s.answers.market,
    title: "河堤上起风了",
    body: () =>
      "明天才放榜。小余拎着两瓶汽水，问你去不去河边看露天电影。家里那台旧风扇也等着你试试手。",
    choices: () => [
      {
        id: "movie",
        label: "带上小板凳去看电影",
        effects: { energy: 12, social: 4 },
      },
      {
        id: "fan",
        label: "和爸爸一起修风扇",
        effects: { father: 4, skill: 1, craft: 3 },
      },
    ],
  },
  {
    id: "visit",
    title: "病房里的电话",
    when: (state) => state.answers.hospital === "stay",
    body: () =>
      "放榜前一天，父亲从枕头下摸出一张纸条。你陪床那晚，隔壁床的修理工留下了电话。他愿意趁午休给你补一堂实操课。可送父亲回家的车也在中午到。",
    choices: () => [
      { id: "practice", label: "请亲戚送父亲，去补课", effects: { skill: 1 } },
      { id: "escort", label: "亲自送父亲回家", effects: { care: 1 } },
    ],
  },
];

function ending({ voice, skill, care, money, answers }) {
  return [
    voice ? "你和小余拿到了评分表，厂里同意复核。" : "厂里只公布了录取名单。",
    skill + voice >= 3 ? "你收到了入职通知。" : "你还在候补名单上。",
    answers.evening
      ? answers.evening === "movie"
        ? "小余给你留了张电影海报。"
        : "饭桌边的风扇又转起来了。"
      : answers.visit === "escort"
        ? "回家路上，父亲把复诊的日子写在了你的手心。"
        : care
          ? "父亲说，住院时有人陪他聊天，日子过得快。"
          : "父亲把护工的收据夹进了旧账本。",
    money < 0 ? "下个月还要还清借款。" : "",
  ].join("");
}
