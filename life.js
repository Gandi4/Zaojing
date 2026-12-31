// 时间和债务均按游戏日结算，使用 UTC 避免本地时区改变日期。
const dayMs = 86400000;
const epoch = Date.UTC(2000, 5, 28);
function calendar(day) {
  const d = new Date(epoch + day * dayMs);
  const year = d.getUTCFullYear() - 2000;
  const month = d.getUTCMonth() + 1,
    date = d.getUTCDate();
  return {
    age: 18 + year - Number(month < 6 || (month === 6 && date < 28)),
    month: year * 12 + month,
    label: "第" + (year + 1) + "年 " + month + "月" + date + "日",
  };
}
const clamp = (n) => Math.min(100, Math.max(0, n));
const impacts = {
  attend: { days: 2, energy: -24, craft: 6 },
  oddJob: { days: 2, energy: -30, craft: 2 },
  stay: { energy: -22, father: 10 },
  nurse: { energy: -12, craft: 5, father: 3 },
  share: { energy: -16, father: 5, kin: 4, social: 4 },
  sign: { energy: -12, social: 5 },
  apply: { energy: -8, social: 2 },
  practice: { energy: -15, craft: 5, kin: -3 },
  escort: { energy: -10, father: 6 },
};
function newLife(profile) {
  const cash = startingMoney[profile.家庭];
  return {
    day: 0,
    cash,
    debt: 0,
    due: null,
    energy: 100,
    craft: profile.天赋 === "动手" ? 60 : 40,
    social: profile.天赋 === "表达" ? 60 : 40,
    father: 50,
    kin: 50,
    ledger: [{ day: 0, label: "开局", amount: cash, borrow: 0, paid: 0 }],
  };
}
function settle(s, label, amount = 0, paid = 0) {
  const borrow = Math.max(0, -s.cash - amount);
  if (borrow && !s.debt) s.due = calendar(s.day).month + 1;
  s.cash += amount + borrow - paid;
  s.debt += borrow - paid;
  if (!s.debt) s.due = null;
  s.ledger.push({ day: s.day, label, amount, borrow, paid });
}
function advance(s, label, effect) {
  for (const k of ["energy", "craft", "social", "father", "kin"])
    s[k] = clamp(s[k] + (effect[k] ?? 0));
  if (effect.money) settle(s, label, effect.money);
  for (let i = 0; i < (effect.days ?? 1); i++) {
    const prev = calendar(s.day);
    s.day++;
    if (calendar(s.day).month !== prev.month) {
      if (s.sim && (!s.world || !WorldRules.solo(s))) Economy.close(s);
      if (s.world?.rules?.monthly)
        settle(s, "每月固定收支", s.world.rules.monthly);
      if (s.debt && prev.month >= s.due) {
        settle(s, "月末还款", 0, Math.min(s.cash, s.debt));
        if (s.debt) s.due++;
      }
      s.ledger.push({
        day: s.day,
        label: "月初结余 ¥" + s.cash + " · 待还 ¥" + s.debt,
        amount: 0,
        borrow: 0,
        paid: 0,
      });
    }
  }
}
function routines(s) {
  return [
    { id: "rest", label: "休息一天", energy: 35 },
    {
      id: "work",
      label: "做一天零工",
      money: 60 + Math.floor(s.craft / 10) * 5,
      energy: -25,
      craft: 1,
    },
    { id: "family", label: "陪伴父亲", energy: -10, father: 5 },
    {
      id: "contact",
      label: "走访亲戚",
      energy: -10,
      kin: s.social >= 60 ? 6 : 4,
      social: 2,
    },
    {
      id: "help",
      label: "请家人分担家务",
      energy: 45,
      kin: -5,
      locked: s.kin < 50 || s.father < 55,
    },
    { id: "repay", label: "用余款还债", days: 0, locked: !s.cash || !s.debt },
  ].map((a) => ({ ...a, locked: a.locked || s.energy + (a.energy ?? 0) < 0 }));
}
