const fs = require("node:fs"),
  vm = require("node:vm"),
  assert = require("node:assert/strict");
const scripts = [
  ...fs.readFileSync("index.html", "utf8").matchAll(/<script src="([^"]+)"/g),
]
  .map((m) => m[1])
  .filter((f) => f !== "game.js");
const api = vm.runInNewContext(
  scripts.map((f) => fs.readFileSync(f, "utf8")).join("\n") +
    "\n;({startGame,choose,applyRoutine,Simulation,restore,serialize,calendar,fields})",
  { structuredClone },
);
function run(strategy, seed, years = 10) {
  const profile = Object.fromEntries(
    Object.entries(api.fields).map(([k, v]) => [k, v[0]]),
  );
  let s = api.startGame(profile, seed);
  for (const id of ["attend", "stay", "sign", "escort"]) s = api.choose(s, id);
  let top = 0;
  for (let i = 0; i < 365 * years; i++) {
    const { job: j, person: p, home: h } = s.sim;
    const available = api.Simulation.actions(s)
      .filter((a) => !a.locked)
      .map((a) => a.id);
    let id = "rest";
    if (strategy === "零工") id = "work";
    if (strategy === "出勤") id = "shift";
    if (strategy === "兼顾") {
      if (available.includes("promote") && j.rank < 3) id = "promote";
      else if (j.shifts < 15) id = "shift";
      else if (h.parents[0].health < 65) id = "family";
      else if (h.parents[1].health < 65) id = "care";
      else if (p.study < 30) id = "study";
      else if (j.peers < 60) id = "network";
    }
    api.applyRoutine(s, available.includes(id) ? id : "rest");
    if (j.rank === 3 && !top) top = i + 1;
    assert(s.cash >= 0 && s.debt >= 0 && h.cash >= 0 && h.debt >= 0);
  }
  const { home: h } = s.sim;
  return {
    strategy,
    seed,
    net: s.cash - s.debt,
    family: h.cash - h.debt,
    health: h.parents.map((x) => x.health).join("/"),
    top,
  };
}
for (const seed of [42, 17, 809, 2026]) {
  const [idle, gig, job, growth] = ["休息", "零工", "出勤", "兼顾"].map(
    (name) => run(name, seed),
  );
  assert(
    idle.net < 0 && gig.net > 0 && job.net > gig.net && growth.net > job.net,
  );
  assert(growth.top >= 450 && growth.top <= 900);
  assert(growth.family > job.family);
  assert(job.health.split("/").every((n) => Number(n) > 0));
  console.table([idle, gig, job, growth]);
}
// v3 中同月可做超过 12 次零工，旧规则必须按原样回放。
const profile = Object.fromEntries(
  Object.entries(api.fields).map(([k, v]) => [k, v[0]]),
);
const history = [
  ["trial", "attend"],
  ["hospital", "stay"],
  ["list", "sign"],
  ["visit", "escort"],
];
for (let i = 0; i < 14; i++) history.push(["@day", "rest"], ["@day", "work"]);
history.push(["@day", "rest"]);
const v3 = { version: 3, profile, history, seed: 42, legacy: 0 };
const migrated = api.restore(JSON.stringify(v3));
assert.equal(migrated.sim.home.parents[0].health, 61);
assert.equal(migrated.cash, 750);
api.applyRoutine(migrated, "rest");
assert.equal(
  JSON.stringify(api.restore(api.serialize(migrated))),
  JSON.stringify(migrated),
);

// 以真实历史回放测试各路线与旧版月结。
function testMobility() {
  const begin = (place = "农村") => {
    let s = api.startGame({ ...profile, 家乡: place, 家庭: "有积蓄" }, 42);
    for (const [event, id] of history.slice(0, 4)) s = api.choose(s, id);
    return s;
  };
  const action = (s, id) => api.Simulation.actions(s).find((a) => a.id === id);
  const act = (s, id) => api.applyRoutine(s, id);
  const roundtrip = (s) =>
    assert.equal(
      JSON.stringify(api.restore(api.serialize(s))),
      JSON.stringify(s),
    );
  const rural = begin(),
    city = begin("县城");
  assert.equal(action(city, "shop").money - action(rural, "shop").money, 20);
  assert.equal(action(rural, "farm").money - action(city, "farm").money, 15);
  assert(action(city, "office").locked);
  assert(action(city, "inherit").locked);
  for (const id of ["farm", "shop", "adult", "familySkill"]) {
    act(rural, "rest");
    act(rural, id);
  }
  assert(action(rural, "familySkill").locked);
  assert.equal(rural.sim.mobility.trips, 1);
  roundtrip(rural);
  const before = rural.cash;
  act(rural, "move");
  while (api.calendar(rural.day).month === 7) act(rural, "rest");
  assert.equal(rural.cash, before - 200 - 486);
  assert.equal(rural.sim.mobility.place, "县城");
  assert.equal(rural.profile.家乡, "农村");
  roundtrip(rural);
  const old = begin();
  while (old.day < 34) act(old, "rest");
  const v4 = api.restore(
    JSON.stringify({ ...JSON.parse(api.serialize(old)), version: 4 }),
  );
  assert.equal(v4.cash, 400);
  roundtrip(v4);
  const s = city;
  for (let i = 0; i < 730; i++) {
    const next = ["office", "study", "shop"].find(
      (id) => !action(s, id).locked,
    );
    act(s, next ?? "rest");
  }
  assert(s.sim.mobility.skills.office >= 120);
  assert(s.sim.mobility.level >= 3);
  const total = s.cash + s.sim.home.cash;
  act(s, "inherit");
  assert.equal(s.cash + s.sim.home.cash, total);
  assert(action(s, "inherit").locked);
  roundtrip(s);
  for (let i = 0; i < 100; i++) act(s, "rest");
  assert.equal(s.sim.mobility.level, 1);
  roundtrip(s);
  const minor = begin();
  minor.day = -1;
  assert(!action(minor, "adult"));
  assert.throws(() => act(minor, "adult"));
  console.log("OK mobility, costs, inheritance, occupations and migration");
}
testMobility();

// v6 以相同开局对照新旧规则。每一步都通过生产行动校验。
function testLabor() {
  const start = () => {
    let s = api.startGame({ ...profile, 家庭: "有积蓄" }, 42);
    for (const [, id] of history.slice(0, 4)) s = api.choose(s, id);
    return s;
  };
  const act = api.applyRoutine;
  const untilMonth = (s) => {
    const month = api.calendar(s.day).month;
    while (api.calendar(s.day).month === month) act(s, "rest");
  };
  const checkSave = (s) =>
    assert.equal(
      JSON.stringify(api.restore(api.serialize(s))),
      JSON.stringify(s),
    );
  const s = start();
  act(s, "contract");
  for (let i = 0; i < 2; i++) {
    while (s.sim.job.shifts < 12)
      act(s, s.energy < 25 || s.sim.person.mood < 30 ? "rest" : "shift");
    untilMonth(s);
  }
  assert.equal(s.sim.labor.insured, 2);
  assert(s.ledger.some((x) => x.label === "劳动保障缴费" && x.amount === -43));
  assert(s.sim.relations.pressure > 0);
  const pressure = s.sim.relations.pressure;
  act(s, "review");
  assert(s.sim.relations.pressure < pressure);
  act(s, "discuss");
  act(s, "discuss");
  act(s, "shareCare");
  assert.equal(s.sim.relations.shared, 1);
  for (let n = 0; n < 3 && s.sim.job.rank; n++) untilMonth(s);
  assert.equal(s.sim.job.rank, 0);
  assert.equal(s.sim.labor.benefits, 2);
  assert(s.ledger.some((x) => x.label === "解除合同补偿" && x.amount === 200));
  untilMonth(s);
  assert(s.ledger.some((x) => x.label === "失业补助" && x.amount === 400));
  act(s, "returnJob");
  assert.equal(s.sim.job.rank, 1);
  assert.equal(s.sim.labor.benefits, 0);
  checkSave(s);
  const old = start();
  for (let i = 0; i < 3; i++) untilMonth(old);
  const migrated = api.restore(
    JSON.stringify({ ...JSON.parse(api.serialize(old)), version: 5 }),
  );
  assert.equal(migrated.sim.labor.losses, 0);
  assert.equal(migrated.sim.job.rank, 1);
  act(migrated, "contract");
  checkSave(migrated);
  const sick = start();
  act(sick, "contract");
  sick.sim.person.health = 50;
  act(sick, "sick");
  act(sick, "sick");
  assert.equal(sick.sim.job.earned, 90);
  assert.throws(() => act(sick, "sick"));
  const mentor = start();
  mentor.sim.job.rank = 3;
  mentor.sim.job.experience = 479;
  assert.throws(() => act(mentor, "path-shift"));
  act(mentor, "shift");
  act(mentor, "rest");
  act(mentor, "path-shift");
  act(mentor, "shift");
  assert.equal(mentor.sim.job.earned, 490);
  for (const id of ["work", "farm", "shop", "office", "adult"]) {
    const t = start();
    t.sim.mobility.skills[id] = id === "adult" ? 30 : 180;
    if (id === "office") t.sim.person.study = 10;
    const pay = () => api.Simulation.actions(t).find((a) => a.id === id).money;
    const base = pay();
    act(t, "path-" + id);
    assert.throws(() => act(t, "path-" + id));
    if (id === "adult") assert.equal(t.sim.person.study, 10);
    else assert(pay() > base);
  }
  console.log("OK labor, bias, family, careers and v5 replay");
}
testLabor();
