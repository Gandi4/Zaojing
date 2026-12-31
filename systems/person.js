// 每个模块只写入传入的本局状态。性格由日常习惯累积。
const Person = {
  initial() {
    return { health: 85, mood: 75, study: 0, discipline: 50, outgoing: 50 };
  },
  education(p) {
    return p.study >= 30 ? "职业专科" : p.study >= 10 ? "中职" : "初中";
  },
  update(s, a) {
    const p = s.sim.person;
    const rest = a.id === "rest",
      social = ["contact", "network", "family", "care"].includes(a.id);
    p.health = clamp(p.health + (rest ? 5 : s.energy < 20 ? -4 : 0));
    p.mood = clamp(p.mood + (rest ? 6 : social ? 4 : a.energy < 0 ? -3 : 0));
    if (a.id === "study") p.study++;
    p.discipline = clamp(
      p.discipline + (["study", "shift"].includes(a.id) ? 2 : rest ? -1 : 0),
    );
    p.outgoing = clamp(p.outgoing + (social ? 2 : a.id === "study" ? -1 : 0));
  },
  actions(s) {
    const p = s.sim.person;
    return [
      {
        id: "study",
        label: "进修一天",
        energy: -15,
        money: -20,
        craft: p.discipline >= 65 ? 3 : 2,
        locked: p.study >= 30,
      },
    ];
  },
};
