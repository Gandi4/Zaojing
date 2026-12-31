// v1 只包含剧情选择。v2 额外记录日常行动，按顺序重建全部数值。
// v3 保留旧版行动前缀长度，升级前不补扣费用。
const saveVersion = 12;
const registry = new Map(events.map((e) => [e.id, e]));
if (registry.size !== events.length) throw Error("重复事件编号");
function startGame(profile, seed = Math.floor(Math.random() * 4294967296)) {
  for (const [key, values] of Object.entries(fields))
    if (!values.includes(profile[key])) throw Error("无效档案");
  return {
    fatigueSteps: 0,
    profile: Object.fromEntries(
      [
        ...Object.keys(fields),
        ...(profile.家况 === "父母健康" ? ["家况"] : []),
      ].map((k) => [k, profile[k]]),
    ),
    ...newLife(profile),
    seed,
    legacy: 0,
    priorSteps: 0,
    classicSteps: 0,
    preLabor: 0,
    skill: 0,
    care: 0,
    voice: 0,
    answers: {},
    history: [],
    queue: events.map((e) => e.id),
  };
}
// 快速开局是独立起点，不伪造序章选择和收支。
function startAtDesk(s) {
  if (s.history.length) throw Error("开局位置错误");
  s.day = 5;
  s.queue = [];
  s.history.push(["@start", "apprentice"]);
  Simulation.init(s);
  s.sim.job.rank = 1;
  return s;
}
function currentEvent(s) {
  return s.queue
    .map((id) => registry.get(id))
    .find((e) => !e.when || e.when(s));
}
function choicesFor(s, event) {
  const choices = event.choices(s.profile, s);
  if (
    !choices.length ||
    new Set(choices.map((c) => c.id)).size !== choices.length
  )
    throw Error("选项配置错误 " + event.id);
  return choices;
}
function choose(state, id) {
  const event = currentEvent(state);
  if (!event) throw Error("事件已结束");
  const choice = choicesFor(state, event).find((c) => c.id === id);
  if (!choice) throw Error("无效选择");
  const s = structuredClone(state);
  s.queue = s.queue.slice(s.queue.indexOf(event.id) + 1);
  s.answers[event.id] = id;
  s.history.push([event.id, id]);
  for (const key of ["skill", "care", "voice"])
    s[key] += choice.effects[key] ?? 0;
  advance(s, choice.label, { ...impacts[id], ...choice.effects });
  if (!currentEvent(s)) s.outcome = ending({ ...s, money: s.cash - s.debt });
  if (s.outcome) Simulation.init(s);
  return s;
}
function daily(state, id) {
  const next = applyRoutine(structuredClone(state), id);
  if (state.week)
    Week.record(
      state,
      next,
      Simulation.actions(state).find((a) => a.id === id),
    );
  return next;
}
function applyRoutine(state, id, legacy = false) {
  if (currentEvent(state)) throw Error("请先完成当前章节");
  const a = (legacy ? routines(state) : Simulation.actions(state)).find(
    (a) => a.id === id && !a.locked,
  );
  if (!a) throw Error("行动不可用");
  const s = state;
  s.history.push(["@day", id]);
  if (id === "repay") settle(s, a.label, 0, Math.min(s.cash, s.debt));
  else if (legacy) advance(s, a.label, a);
  else Simulation.step(s, a);
  return s;
}
// 切换只改变往后的视角，回放始终从开局身份开始。
function setPerspective(s, sex) {
  if (!fields.性别.includes(sex)) throw Error("无效性别");
  if (s.profile.性别 === sex) return s;
  s.initialSex ??= s.profile.性别;
  s.profile.性别 = sex;
  s.history.push(["@gender", sex]);
  return s;
}
function serialize({
  world,
  initialSex,
  readMail,
  week,
  profile,
  history,
  seed,
  legacy,
  priorSteps,
  classicSteps,
  preLabor,
  fatigueSteps,
}) {
  return JSON.stringify({
    version: saveVersion,
    world,
    readMail,
    week,
    profile: initialSex ? { ...profile, 性别: initialSex } : profile,
    history,
    seed,
    legacy,
    priorSteps,
    classicSteps,
    preLabor,
    fatigueSteps,
  });
}
function restore(raw, observe) {
  const data = JSON.parse(raw);
  if (
    ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, saveVersion].includes(data.version) ||
    !Array.isArray(data.history)
  )
    throw Error("存档不兼容");
  const seed = data.version >= 3 ? data.seed : 42;
  const legacy =
    data.version >= 3
      ? data.legacy
      : data.history.filter((x) => x?.[0] === "@day").length;
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 4294967295 ||
    !Number.isInteger(legacy) ||
    legacy < 0
  )
    throw Error("存档参数错误");
  let state = startGame(data.profile, seed),
    days = 0;
  state.fatigueSteps =
    data.version < 8 ? data.history.length : data.fatigueSteps;
  if (
    !Number.isSafeInteger(state.fatigueSteps) ||
    state.fatigueSteps < 0 ||
    state.fatigueSteps > data.history.length
  )
    throw Error("历史长度错误");
  state.legacy = legacy;
  state.priorSteps =
    data.version >= 4
      ? data.priorSteps
      : data.version === 3
        ? data.history.length
        : 0;
  if (
    !Number.isInteger(state.priorSteps) ||
    state.priorSteps < 0 ||
    state.priorSteps > data.history.length
  )
    throw Error("无效的旧版记录长度");
  state.classicSteps =
    data.version >= 5 ? data.classicSteps : data.history.length;
  if (
    !Number.isInteger(state.classicSteps) ||
    state.classicSteps < state.priorSteps ||
    state.classicSteps > data.history.length
  )
    throw Error("旧版历史长度错误");
  state.preLabor = data.version >= 6 ? data.preLabor : data.history.length;
  if (
    !Number.isInteger(state.preLabor) ||
    state.preLabor < state.classicSteps ||
    state.preLabor > data.history.length
  )
    throw Error("劳动规则版本错误");
  for (const step of data.history) {
    if (!Array.isArray(step) || step.length !== 2) throw Error("无效记录");
    const [event, id] = step;
    if (typeof observe === "function") observe(state, event, id);
    if (data.version >= 12 && event === "@walk") {
      Board.walk(state, id);
      continue;
    }
    if (data.version >= 12 && event === "@talk") {
      Board.talk(state, id);
      continue;
    }
    if (data.version >= 12 && event === "@scene") {
      Sandbox.choose(state, id);
      continue;
    }
    if (data.version >= 11 && event === "@order") {
      Business.accept(state, id);
      continue;
    }
    if (data.version >= 10 && event === "@start" && id === "apprentice") {
      startAtDesk(state);
      if (data.version >= 12 && data.world) Sandbox.start(state, data.world);
      continue;
    }
    if (data.version >= 9 && event === "@gender") {
      setPerspective(state, id);
      continue;
    }
    if (data.version >= 7 && event === "@hour") {
      const [key, h] = id.split(":");
      Clockwork.apply(state, key, Number(h));
      continue;
    }
    if (data.version >= 7 && event === "@night") {
      Clockwork.close(state);
      continue;
    }
    if (data.version >= 7 && event === "@story") {
      Chapter.apply(state, id);
      continue;
    }
    if (event === "@day" && data.version >= 2) {
      const old = days++ < legacy;
      if (old) delete state.sim;
      if (state.history.length < state.priorSteps) state.replayV3 = true;
      if (state.history.length < state.classicSteps) state.classic = true;
      if (state.history.length < state.preLabor) state.oldLabor = true;
      state = applyRoutine(state, id, old);
      delete state.oldLabor;
      delete state.classic;
      delete state.replayV3;
      if (old && days === legacy) Simulation.init(state);
    } else {
      if (currentEvent(state)?.id !== event) throw Error("事件不匹配");
      state = choose(state, id);
    }
  }
  if (state.sim) Scheduler.clearChecks(state);
  if (days < legacy) throw Error("行动记录缺失");
  if (Week.valid(state, data.week)) state.week = data.week;
  if (Array.isArray(data.readMail))
    state.readMail = data.readMail
      .filter((x) => typeof x === "string" && x.length < 80)
      .slice(-60);
  return state;
}
