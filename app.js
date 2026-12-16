const STORAGE_KEY = "fitplan-state-v1";

const defaultState = {
  profile: {
    heightCm: 178,
    weightKg: 88,
    goal: "fat_loss",
    minSessionsPerWeek: 3
  },
  readiness: null,
  logs: [],
  restDays: [],
  trainingMax: {
    squat: 160,
    bench: 110,
    row: 90
  },
  tmAuto: {},
  tmNotice: null,
  session: null
};

let state = loadState();

const MAIN_LIFT_CONFIG = {
  squat: { exercise: "深蹲", targetSets: 3, targetReps: 5, increment: 5 },
  bench: { exercise: "卧推", targetSets: 3, targetReps: 5, increment: 2.5 },
  row: { exercise: "海豹划船", targetSets: 3, targetReps: 6, increment: 5 }
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      profile: { ...defaultState.profile, ...(parsed.profile || {}) },
      trainingMax: { ...defaultState.trainingMax, ...(parsed.trainingMax || {}) },
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      restDays: Array.isArray(parsed.restDays) ? parsed.restDays : []
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 本地存储不可用时，应用仍可本次使用
  }
}

function byId(id) {
  return document.getElementById(id);
}

function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}

function formatDate(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
  }).format(d);
}

let calendarMonth = new Date();
calendarMonth.setDate(1);
let calendarSelectedDate = todayISO();

function pad2(value) {
  return String(value).padStart(2, "0");
}

function restForDate(iso) {
  return (state.restDays || []).find((day) => day.date === iso) || null;
}

function todaysRest() {
  return restForDate(todayISO());
}

function computeReadiness({ sleep, fatigue, soreness, pain }) {
  let color = "green";
  const reasons = [];

  if (sleep < 5) {
    color = "red";
    reasons.push("睡眠不足 5 小时");
  }
  if (fatigue >= 9) {
    color = "red";
    reasons.push("主观疲劳 ≥ 9");
  }
  if (pain >= 4) {
    color = "red";
    reasons.push("疼痛 ≥ 4，且可能改变动作");
  }

  if (color !== "red") {
    if (sleep < 6) {
      color = "yellow";
      reasons.push("睡眠 5-6 小时");
    }
    if (fatigue >= 7) {
      color = "yellow";
      reasons.push("主观疲劳 7-8");
    }
    if (soreness >= 4) {
      color = "yellow";
      reasons.push("肌肉酸痛 ≥ 4");
    }
    if (pain >= 2) {
      color = "yellow";
      reasons.push("轻度疼痛 2-3");
    }
  }

  if (reasons.length === 0) reasons.push("睡眠、疲劳、酸痛、疼痛均在可接受范围");
  return { color, reasons };
}

function adviceFor(color) {
  if (color === "red") {
    return "今天不做主项。改技术练习、活动度或低强度有氧；如果出现刺痛或放射痛，建议就医。";
  }
  if (color === "yellow") {
    return "主项降 5-10%，辅项减 1 组。不做力竭，RIR 至少留 2 次。优先动作质量，不追重量。";
  }
  return "按计划练。主项 75-85% e1RM，3-6 次，RIR 1-2；今天优先深蹲/卧推的动作质量。";
}

const EXERCISE_PATTERN = {
  "深蹲": "squat",
  "暂停深蹲": "squat",
  "前蹲": "squat",
  "腿举": "squat",
  "哈克深蹲": "squat",
  "史密斯深蹲": "squat",
  "腿屈伸": "squat",
  "保加利亚分腿蹲": "single_leg",
  "箭步蹲": "single_leg",
  "罗马尼亚硬拉": "hinge",
  "直腿硬拉": "hinge",
  "硬拉": "hinge",
  "腿弯举": "hinge",
  "臀桥": "hinge",
  "臀推": "hinge",
  "卧推": "horizontal_push",
  "暂停卧推": "horizontal_push",
  "上斜哑铃卧推": "horizontal_push",
  "哑铃卧推": "horizontal_push",
  "器械推胸": "horizontal_push",
  "史密斯卧推": "horizontal_push",
  "双杠臂屈伸": "horizontal_push",
  "推举": "vertical_push",
  "哑铃肩推": "vertical_push",
  "海豹划船": "horizontal_pull",
  "胸垫上斜哑铃划船": "horizontal_pull",
  "胸支撑划船": "horizontal_pull",
  "坐姿划船": "horizontal_pull",
  "坐姿绳索划船": "horizontal_pull",
  "单臂哑铃划船": "horizontal_pull",
  "杠铃划船": "horizontal_pull",
  "引体向上": "vertical_pull",
  "高位下拉": "vertical_pull",
  "绳索下压": "arms",
  "绳索弯举": "arms",
  "侧平举": "shoulders",
  "面拉": "shoulders",
  "卷腹": "core",
  "平板支撑": "core",
  "GHD平行保持": "core",
  "GHD 平行保持": "core"
};

const EXERCISE_SUGGESTIONS = [
  "深蹲",
  "卧推",
  "海豹划船",
  "罗马尼亚硬拉",
  "保加利亚分腿蹲",
  "腿举",
  "哈克深蹲",
  "哑铃卧推",
  "器械推胸",
  "引体向上",
  "高位下拉",
  "坐姿划船",
  "面拉",
  "平板支撑",
  "GHD平行保持"
];

const TIME_BASED_HINTS = ["支撑", "保持", "GHD", "静蹲", "悬垂", "等长"];

function isTimeBasedExerciseName(name) {
  const normalized = String(name || "").toLowerCase();
  return TIME_BASED_HINTS.some((hint) => normalized.includes(hint.toLowerCase()));
}

const SESSION_TEMPLATES = {
  lower: {
    title: "下肢 · 深蹲主导",
    minutes: 60,
    exercises: [
      { name: "深蹲", type: "main", tmKey: "squat", reps: "5", note: "主项 · 动作质量优先" },
      { name: "罗马尼亚硬拉", type: "accessory", reps: "8", repRange: [8, 10], startLoad: 70, increment: 5, note: "髋主导，腰不代偿" },
      { name: "保加利亚分腿蹲", type: "accessory", reps: "10/侧", repRange: [8, 12], startLoad: 10, increment: 2.5, perSide: true, bodyweight: "optional", note: "左腿先做；也可自重" },
      { name: "腿弯举", type: "accessory", reps: "12", repRange: [10, 15], startLoad: null, increment: 2.5, note: "离心 3 秒；首次按 RIR 2 选重量" },
      { name: "卷腹", type: "accessory", reps: "12", repRange: [10, 15], startLoad: 0, bodyweight: true, increment: 0, note: "呼气收紧" }
    ]
  },
  upperPush: {
    title: "上肢推 · 卧推主导",
    minutes: 55,
    exercises: [
      { name: "卧推", type: "main", tmKey: "bench", reps: "5", note: "主项 · 肩胛稳定" },
      { name: "上斜哑铃卧推", type: "accessory", reps: "8", repRange: [8, 12], startLoad: 25, increment: 2.5, perSide: true, note: "不追求力竭" },
      { name: "绳索下压", type: "accessory", reps: "12", repRange: [10, 15], startLoad: 60, increment: 2.5, note: "肘固定" },
      { name: "侧平举", type: "accessory", reps: "12", repRange: [12, 15], startLoad: 7.5, increment: 2.5, perSide: true, note: "轻重量，不耸肩" },
      { name: "面拉", type: "accessory", reps: "15", repRange: [12, 15], startLoad: 20, increment: 2.5, note: "肩后束" }
    ]
  },
  upperPull: {
    title: "上肢拉 · 海豹划船主导",
    minutes: 55,
    exercises: [
      { name: "海豹划船", type: "main", tmKey: "row", reps: "6", note: "主项 · 胸垫支撑" },
      { name: "引体向上", type: "accessory", reps: "8", repRange: [6, 10], startLoad: 0, bodyweight: true, increment: 0, note: "做不了就高位下拉" },
      { name: "单臂哑铃划船", type: "accessory", reps: "8/侧", repRange: [8, 12], startLoad: 27.5, increment: 2.5, perSide: true, note: "左臂先做" },
      { name: "坐姿划船", type: "accessory", reps: "10", repRange: [10, 12], startLoad: 60, increment: 5, note: "肩胛后缩" },
      { name: "绳索弯举", type: "accessory", reps: "12", repRange: [10, 15], startLoad: null, increment: 2.5, note: "不借力；首次按 RIR 2 选重量" }
    ]
  }
};

function patternFor(exercise) {
  return EXERCISE_PATTERN[exercise] || "other";
}

function volumeGroup(pattern) {
  if (["lower", "squat", "hinge", "single_leg"].includes(pattern)) return "lower";
  if (["push", "horizontal_push", "vertical_push"].includes(pattern)) return "push";
  if (["pull", "horizontal_pull", "vertical_pull"].includes(pattern)) return "pull";
  return null;
}

function weeklyVolume() {
  const since = new Date();
  since.setDate(since.getDate() - 6);
  const sinceISO = since.toISOString().slice(0, 10);
  const counts = { lower: 0, push: 0, pull: 0 };

  for (const log of state.logs) {
    if (!log.date || log.date < sinceISO) continue;
    if (log.type === "cardio") continue;
    const pattern = log.pattern || patternFor(log.exercise);
    const group = volumeGroup(pattern);
    const sets = Number(log.sets) || 0;
    if (group) counts[group] += sets;
  }

  return counts;
}

function weeklyCardioMinutes() {
  const since = new Date();
  since.setDate(since.getDate() - 6);
  const sinceISO = since.toISOString().slice(0, 10);
  return state.logs
    .filter((log) => log.type === "cardio" && log.date && log.date >= sinceISO)
    .reduce((sum, log) => sum + (Number(log.duration) || 0), 0);
}

function roundTo2p5(value) {
  return Math.round(value / 2.5) * 2.5;
}

function mainLoad(key, pct) {
  const trainingMax = Number(state.trainingMax?.[key]) || 0;
  if (!trainingMax) return "按感觉";
  return `${roundTo2p5(trainingMax * pct)}kg`;
}

function latestStrengthLog(exerciseName) {
  const today = todayISO();
  const name = String(exerciseName || "").trim().toLowerCase();
  return (
    state.logs
      .filter(
        (log) =>
          log.type !== "cardio" &&
          log.exercise &&
          String(log.exercise).trim().toLowerCase() === name &&
          log.date &&
          log.date < today
      )
      .slice()
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))[0] || null
  );
}

function mainKeyForExercise(name) {
  const normalized = String(name || "").trim().toLowerCase();
  return (
    Object.keys(MAIN_LIFT_CONFIG).find(
      (key) => MAIN_LIFT_CONFIG[key].exercise.toLowerCase() === normalized
    ) || null
  );
}

function mainSessionHistory(config) {
  const name = String(config.exercise || "").trim().toLowerCase();
  const byDate = new Map();
  for (const log of state.logs || []) {
    if (!log || log.type === "cardio" || !log.exercise || !log.date) continue;
    if (String(log.exercise).trim().toLowerCase() !== name) continue;
    const sets = Number(log.sets) || 0;
    const reps = Number(log.reps) || 0;
    const rpeNumber = Number(log.rpe);
    const rpe = Number.isFinite(rpeNumber) && rpeNumber > 0 ? rpeNumber : 99;
    const entry = byDate.get(log.date) || {
      date: log.date,
      sets: 0,
      reps: Infinity,
      rpe: 0
    };
    entry.sets += sets;
    entry.reps = Math.min(entry.reps, reps);
    entry.rpe = Math.max(entry.rpe, rpe);
    byDate.set(log.date, entry);
  }
  return [...byDate.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function mainSessionQualifies(session, config) {
  return (
    session.sets >= config.targetSets &&
    session.reps >= config.targetReps &&
    session.rpe <= 8
  );
}

function maybeAdjustMainTM(key) {
  const config = MAIN_LIFT_CONFIG[key];
  if (!config) return false;
  const history = mainSessionHistory(config);
  if (history.length < 2) return false;
  const [latest, previous] = history;
  const applied = state.tmAuto?.[key] || {};
  if (applied.lastDate && latest.date <= applied.lastDate) return false;
  if (applied.lastDate && previous.date <= applied.lastDate) return false;
  if (!mainSessionQualifies(latest, config) || !mainSessionQualifies(previous, config)) {
    return false;
  }
  const from = Number(state.trainingMax?.[key]) || 0;
  if (!from) return false;
  const to = roundTo2p5(from + config.increment);
  state.trainingMax = { ...(state.trainingMax || {}), [key]: to };
  state.tmAuto = {
    ...(state.tmAuto || {}),
    [key]: { lastDate: latest.date, from, to, appliedAt: todayISO() }
  };
  state.tmNotice = { key, name: config.exercise, from, to, date: latest.date };
  state.session = null;
  saveState();
  return true;
}

function maybeAdjustAllMainTM() {
  let changed = false;
  Object.keys(MAIN_LIFT_CONFIG).forEach((key) => {
    if (maybeAdjustMainTM(key)) changed = true;
  });
  return changed;
}

function renderTrainingMax() {
  const map = { squat: "tmSquat", bench: "tmBench", row: "tmRow" };
  Object.keys(map).forEach((key) => {
    const input = byId(map[key]);
    if (input) input.value = state.trainingMax?.[key] ?? "";
  });
}

function renderTmNotice() {
  const notice = state.tmNotice;
  const text =
    notice && notice.to
      ? `主项 TM 自动调整：${notice.name} ${notice.from} → ${notice.to}kg（连续两次主项 RPE≤8）`
      : "";
  const sessionNotice = byId("tmNotice");
  if (sessionNotice) {
    sessionNotice.textContent = text;
    sessionNotice.hidden = !text;
  }
  const settingsStatus = byId("tmAutoStatus");
  if (settingsStatus) {
    settingsStatus.textContent = text ? `最近：${text}` : "尚未触发自动调整。";
  }
}

function resolveAccessory(exercise, color) {
  const range = Array.isArray(exercise.repRange) ? exercise.repRange : null;
  const [minReps, maxReps] = range || [null, null];
  const increment = Number(exercise.increment) || 0;
  const perSide = Boolean(exercise.perSide);
  let weight = exercise.startLoad === undefined || exercise.startLoad === null ? null : Number(exercise.startLoad);
  if (exercise.bodyweight === true) weight = 0;
  let targetReps = null;
  let reason = "";
  const last = latestStrengthLog(exercise.name);
  const lastRpe = last ? Number(last.rpe) || 8 : null;
  const lastRir = last ? Math.max(0, 10 - lastRpe) : null;
  const lastReps = last ? Number(last.reps) || 0 : null;
  const lastWeight = last ? Number(last.weight) || 0 : null;
  const bodyweightMode =
    exercise.bodyweight === true ||
    (exercise.bodyweight === "optional" && last && lastWeight === 0);

  if (bodyweightMode) weight = 0;

  if (last && range) {
    if (bodyweightMode) {
      weight = 0;
      if (lastReps >= maxReps && lastRir >= 2) {
        targetReps = maxReps;
        reason = `上次自重×${lastReps}（RPE ${lastRpe}）已达标，可加负重或保持 ${maxReps} 次`;
      } else {
        targetReps = Math.min(maxReps, Math.max(minReps, lastReps + 1));
        reason = `上次自重×${lastReps}（RPE ${lastRpe}），今天加到 ${targetReps} 次`;
      }
    } else if (lastWeight === 0) {
      weight = exercise.startLoad === undefined ? null : exercise.startLoad;
      targetReps = minReps;
      reason = "上次重量记为 0，按起始重量/RIR 重新选，不写死";
    } else {
      weight = lastWeight;
      if (lastRpe >= 9.5) {
        weight = roundTo2p5(weight * 0.95);
        targetReps = minReps;
        reason = `上次 ${lastWeight}kg×${lastReps}（RPE ${lastRpe}）偏重，降 5% 从 ${minReps} 次开始`;
      } else if (lastReps >= maxReps && lastRir >= 2) {
        weight = roundTo2p5(weight + increment);
        targetReps = minReps;
        reason = `上次 ${lastWeight}kg×${lastReps}（RPE ${lastRpe}）达标，加 ${increment}kg，回到 ${minReps} 次`;
      } else if (lastReps < minReps) {
        targetReps = minReps;
        reason = `上次 ${lastWeight}kg×${lastReps} 未到 ${minReps} 次，维持重量`;
      } else {
        targetReps = Math.min(maxReps, lastReps + 1);
        reason = `上次 ${lastWeight}kg×${lastReps}（RPE ${lastRpe}），维持重量，加到 ${targetReps} 次`;
      }
    }
  } else if (last) {
    reason = `上次 ${lastWeight}kg×${lastReps}（RPE ${lastRpe}），保持动作质量`;
  } else {
    reason = weight === null ? "无历史记录，按 RIR 2 自选重量" : "无历史记录，按起始重量，RIR 2 微调";
  }

  if (color === "yellow") {
    if (weight !== null && weight > 0) {
      weight = roundTo2p5(weight * 0.95);
      reason += "；黄灯降 5%、少 1 组";
    } else {
      reason += "；黄灯少 1 组";
    }
  }

  let reps = exercise.reps;
  if (range && targetReps !== null) {
    reps = perSide ? `${targetReps}/侧` : String(targetReps);
  }

  let load;
  if (weight === null) load = "自选";
  else if (weight === 0) load = perSide ? "自重/侧" : "自重";
  else load = `${weight}kg${perSide ? "/侧" : ""}`;

  return { load, reps, reason };
}

function buildSession(color, manualFocus = "auto") {
  const counts = weeklyVolume();
  const wantsRecovery = manualFocus === "recovery";
  const manual = ["lower", "push", "pull"].includes(manualFocus);

  if (color === "red" || wantsRecovery) {
    const reason =
      color === "red"
        ? "红灯：今天不安排主项。先把睡眠、疼痛和疲劳拉回来；如果出现刺痛或放射痛，建议就医。"
        : "你手动选择了恢复日。今天不排主项，用活动度、低强度有氧和呼吸训练把状态拉回来。";
    return {
      date: todayISO(),
      type: "recovery",
      manualFocus: wantsRecovery ? "recovery" : "auto",
      title: "恢复日 · 不练主项",
      meta: "20-30 分钟 · 低强度",
      exercises: [
        { name: "胸椎旋转", sets: 2, reps: "8/侧", load: "自重", rir: "-", note: "慢，不憋气" },
        { name: "髋关节活动度", sets: 2, reps: "8/侧", load: "自重", rir: "-", note: "无痛范围" },
        { name: "低强度有氧", sets: 1, reps: "20-30 分钟", load: "能说话", rir: "-", note: "游泳/单车/快走" },
        { name: "呼吸训练", sets: 1, reps: "5 分钟", load: "仰卧", rir: "-", note: "延长呼气" }
      ],
      why: reason
    };
  }

  let focus = manual ? manualFocus : "lower";
  if (!manual) {
    if (counts.push < counts[focus]) focus = "push";
    if (counts.pull < counts[focus]) focus = "pull";
  }

  const key = { lower: "lower", push: "upperPush", pull: "upperPull" }[focus];

  const template = SESSION_TEMPLATES[key];
  const pct = color === "green" ? 0.8 : 0.725;
  const accessorySets = color === "green" ? 3 : 2;

  const exercises = template.exercises.map((exercise) => {
    const sets = exercise.type === "main" ? 3 : accessorySets;
    if (exercise.type === "main" && exercise.tmKey) {
      return {
        ...exercise,
        sets,
        load: mainLoad(exercise.tmKey, pct),
        rir: color === "green" ? "2" : "3"
      };
    }
    if (exercise.type === "accessory") {
      const resolved = resolveAccessory(exercise, color);
      return {
        ...exercise,
        sets,
        load: resolved.load,
        reps: resolved.reps,
        reason: resolved.reason,
        rir: color === "green" ? "2" : "3"
      };
    }
    return { ...exercise, sets, load: exercise.load || "", rir: "-" };
  });

  const label = { lower: "下肢", push: "推", pull: "拉" }[focus];
  return {
    date: todayISO(),
    type: key,
    manualFocus: manual ? manualFocus : "auto",
    title: template.title,
    meta: `约 ${template.minutes} 分钟 · 本周${label} ${counts[focus]} 组`,
    exercises,
    why: `${
      manual
        ? `你手动选了${label}；本周下肢 ${counts.lower} 组、推 ${counts.push} 组、拉 ${counts.pull} 组。`
        : `本周下肢 ${counts.lower} 组、推 ${counts.push} 组、拉 ${counts.pull} 组；今天补最少的${label}。`
    }${
      color === "green"
        ? "绿灯：主项 80% e1RM，RIR 2。"
        : "黄灯：主项降 7.5%，辅项减 1 组，RIR 3。"
    }辅项按最近一次同动作记录 + RPE 自动调：到次数上限且 RIR≥2 就加重；RPE≥9.5 降 5%；否则先加次数。`
  };
}

function renderSession() {
  const card = byId("sessionCard");
  if (todaysRest() || !state.session || state.session.date !== todayISO()) {
    card.hidden = true;
    return;
  }

  card.hidden = false;
  byId("focusChoice").value = state.session.manualFocus || "auto";
  byId("sessionTitle").textContent = state.session.title;
  byId("sessionMeta").textContent = state.session.meta;
  byId("sessionList").innerHTML = state.session.exercises
    .map((exercise) => {
      const dose = `${exercise.sets} × ${exercise.reps}`;
      const rirValue = Number(exercise.rir);
      const rirDetail =
        exercise.rir !== "-" && Number.isFinite(rirValue)
          ? `RIR ${exercise.rir}（约RPE ${10 - rirValue}）`
          : exercise.rir !== "-"
            ? `RIR ${exercise.rir}`
            : "";
      const detail = [exercise.load, rirDetail].filter(Boolean).join(" · ");
      return `
        <div class="exercise-row">
          <div>
            <strong>${escapeHtml(exercise.name)}</strong>
            <div class="muted">${escapeHtml(exercise.note || "")}</div>
            ${exercise.reason ? `<div class="muted load-reason">${escapeHtml(exercise.reason)}</div>` : ""}
          </div>
          <div class="exercise-dose">
            <strong>${escapeHtml(dose)}</strong>
            <span>${escapeHtml(detail)}</span>
          </div>
        </div>
      `;
    })
    .join("");
  byId("sessionWhy").textContent = state.session.why;
}

function renderDate() {
  byId("dateLabel").textContent = formatDate(todayISO());
}

function renderReadiness() {
  const badge = byId("readinessBadge");
  const card = byId("readinessResult");
  badge.className = "badge";
  card.hidden = true;

  if (!state.readiness) {
    badge.textContent = "未记录";
    return;
  }

  const { color, reasons, sleep, fatigue, soreness, pain } = state.readiness;
  badge.textContent = color === "green" ? "绿" : color === "yellow" ? "黄" : "红";
  badge.classList.add(color);
  card.hidden = false;
  byId("readinessDot").className = `dot ${color}`;
  byId("readinessLabel").textContent =
    color === "green" ? "绿灯：按计划执行" : color === "yellow" ? "黄灯：降级执行" : "红灯：停主项";
  byId("readinessReasons").textContent = reasons.join("；");
  byId("todayAdvice").textContent = adviceFor(color);

  byId("sleepHours").value = sleep;
  byId("fatigue").value = fatigue;
  byId("soreness").value = soreness;
  byId("pain").value = pain;
  byId("fatigueOut").textContent = fatigue;
  byId("sorenessOut").textContent = soreness;
  byId("painOut").textContent = pain;
}

function formatStrengthDose(log) {
  const weight = Number(log.weight) ? `${log.weight}kg` : "自重";
  const isSeconds = log.repsUnit === "sec" || (!log.repsUnit && isTimeBasedExerciseName(log.exercise));
  const unit = isSeconds ? "秒" : "次";
  return `${weight} × ${log.reps}${unit} × ${log.sets} 组`;
}

function renderLogs() {
  const list = byId("logList");
  const count = byId("logCount");
  const cardioMinutes = weeklyCardioMinutes();
  count.textContent = `${state.logs.length} 条${cardioMinutes ? ` · 本周有氧 ${cardioMinutes} 分钟` : ""}`;

  if (state.logs.length === 0) {
    list.innerHTML = '<p class="empty">还没有记录。练完一组就记，30 秒。</p>';
    return;
  }

  list.innerHTML = [...state.logs]
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .slice(0, 10)
    .map((log) => {
      if (log.type === "cardio") {
        const parts = [`${log.duration} 分钟`];
        if (log.distance) parts.push(`${log.distance} km`);
        if (log.avgHr) parts.push(`${log.avgHr} bpm`);
        if (log.rpe) parts.push(`RPE ${log.rpe}`);
        return `
          <div class="log-item">
            <div>
              <strong>${escapeHtml(log.exercise)}</strong>
              <div class="muted">${parts.join(" · ")}</div>
            </div>
            <div class="log-meta">${log.date}${log.kcal ? ` · ${log.kcal} kcal` : ""}${log.note ? `<br>${escapeHtml(log.note)}` : ""}</div>
          </div>
        `;
      }
      const side = log.side === "left" ? "左" : log.side === "right" ? "右" : "双侧";
      return `
        <div class="log-item">
          <div>
            <strong>${escapeHtml(log.exercise)}</strong>
            <div class="muted">${formatStrengthDose(log)} · RPE ${log.rpe} · ${side}${log.note ? ` · ${escapeHtml(log.note)}` : ""}</div>
          </div>
          <div class="log-meta">${log.date}${log.pain > 0 ? ` · 痛 ${log.pain}` : ""}</div>
        </div>
      `;
    })
    .join("");
}

function renderProfile() {
  const p = state.profile;
  byId("heightCm").value = p.heightCm ?? "";
  byId("weightKg").value = p.weightKg ?? "";
  byId("goal").value = p.goal;
  byId("minSessions").value = p.minSessionsPerWeek ?? 3;
}

function renderRestStatus() {
  const button = byId("restBtn");
  if (!button) return;
  const rest = todaysRest();
  const status = byId("restStatus");
  if (rest) {
    button.textContent = "取消今天休息";
    byId("restReason").value = rest.reason;
    status.textContent = `今天已标记休息：${rest.reason}`;
  } else {
    button.textContent = "标记今天休息";
    status.textContent = "休息不是漏练；计划休息就记下来。";
  }
}

function renderCalendarDay() {
  const iso = calendarSelectedDate;
  byId("calendarDayTitle").textContent = formatDate(iso);
  const logs = state.logs.filter((log) => log.date === iso);
  const rest = restForDate(iso);
  const parts = [];

  if (rest) {
    parts.push(`<p class="muted">休息：${escapeHtml(rest.reason)}</p>`);
  }

  if (logs.length) {
    parts.push(`
      <div class="log-list">
        ${logs
          .map((log) => {
            if (log.type === "cardio") {
              const bits = [`${log.duration} 分钟`];
              if (log.distance) bits.push(`${log.distance} km`);
              if (log.avgHr) bits.push(`${log.avgHr} bpm`);
              if (log.kcal) bits.push(`${log.kcal} kcal`);
              return `
                <div class="log-item">
                  <div>
                    <strong>${escapeHtml(log.exercise)}</strong>
                    <div class="muted">${bits.join(" · ")}</div>
                  </div>
                  <div class="log-meta">${log.note ? escapeHtml(log.note) : "有氧"}</div>
                </div>
              `;
            }
            return `
              <div class="log-item">
                <div>
                  <strong>${escapeHtml(log.exercise)}</strong>
                  <div class="muted">${formatStrengthDose(log)} · RPE ${log.rpe}</div>
                </div>
                <div class="log-meta">${log.note ? escapeHtml(log.note) : "力量"}</div>
              </div>
            `;
          })
          .join("")}
      </div>
    `);
  } else if (!rest) {
    parts.push('<p class="muted">没有记录。计划休息就标记为休息，不要直接空着。</p>');
  }

  if (iso <= todayISO()) {
    const label = logs.length ? "继续补记这一天" : "补记这一天";
    parts.push(
      `<button class="secondary calendar-backfill" type="button" data-backfill="${iso}">${label}</button>`
    );
  }

  byId("calendarDayDetail").innerHTML = parts.join("");
}

function renderCalendar() {
  const label = byId("calendarMonthLabel");
  if (!label) return;

  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  label.textContent = `${year}年${month + 1}月`;

  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < offset; i += 1) {
    cells.push('<span class="cal-day empty"></span>');
  }

  for (let day = 1; day <= days; day += 1) {
    const iso = `${year}-${pad2(month + 1)}-${pad2(day)}`;
    const logs = state.logs.filter((log) => log.date === iso);
    const hasStrength = logs.some((log) => log.type !== "cardio");
    const hasCardio = logs.some((log) => log.type === "cardio");
    const rest = restForDate(iso);
    const classes = ["cal-day"];
    if (iso === todayISO()) classes.push("today");
    if (iso === calendarSelectedDate) classes.push("selected");
    if (rest) classes.push("is-rest");

    const dots = [
      hasStrength ? '<i class="dot strength"></i>' : "",
      hasCardio ? '<i class="dot cardio"></i>' : "",
      rest ? '<i class="dot rest"></i>' : ""
    ].join("");

    cells.push(`
      <button class="${classes.join(" ")}" data-date="${iso}" type="button">
        <span>${day}</span>
        <span class="cal-dots">${dots}</span>
      </button>
    `);
  }

  const grid = byId("calendarGrid");
  grid.innerHTML = cells.join("");
  grid.querySelectorAll("[data-date]").forEach((button) => {
    button.addEventListener("click", () => {
      calendarSelectedDate = button.dataset.date;
      renderCalendar();
    });
  });

  renderCalendarDay();
}

function renderAll() {
  renderDate();
  renderReadiness();
  renderSession();
  renderLogs();
  renderRestStatus();
  renderCalendar();
  renderProfile();
  renderTrainingMax();
  renderTmNotice();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}

function setupRest() {
  byId("restBtn").addEventListener("click", () => {
    const existing = todaysRest();
    if (existing) {
      state.restDays = (state.restDays || []).filter((day) => day.date !== todayISO());
    } else {
      state.restDays = [
        ...(state.restDays || []),
        { date: todayISO(), reason: byId("restReason").value }
      ];
    }
    saveState();
    renderRestStatus();
    renderSession();
    renderCalendar();
  });
}

function setupCalendar() {
  const selectFirstOfMonth = () => {
    calendarSelectedDate = `${calendarMonth.getFullYear()}-${pad2(calendarMonth.getMonth() + 1)}-01`;
  };

  byId("prevMonth").addEventListener("click", () => {
    calendarMonth.setMonth(calendarMonth.getMonth() - 1);
    selectFirstOfMonth();
    renderCalendar();
  });

  byId("nextMonth").addEventListener("click", () => {
    calendarMonth.setMonth(calendarMonth.getMonth() + 1);
    selectFirstOfMonth();
    renderCalendar();
  });

  byId("thisMonth").addEventListener("click", () => {
    const now = new Date();
    calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    calendarSelectedDate = todayISO();
    renderCalendar();
  });

  byId("calendarDayDetail").addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("[data-backfill]") : null;
    if (!button) return;
    const dateInput = byId("logDate");
    if (!dateInput) return;
    dateInput.value = button.dataset.backfill;
    dateInput.max = todayISO();
    const logTab = document.querySelector('.tab[data-view="log"]');
    if (logTab) logTab.click();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function setupTabs() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === tab));
      document.querySelectorAll(".view").forEach((view) => view.classList.remove("active"));
      byId(`view-${tab.dataset.view}`).classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

function setupReadiness() {
  const fatigue = byId("fatigue");
  const soreness = byId("soreness");
  const pain = byId("pain");

  const syncOutputs = () => {
    byId("fatigueOut").textContent = fatigue.value;
    byId("sorenessOut").textContent = soreness.value;
    byId("painOut").textContent = pain.value;
  };

  [fatigue, soreness, pain].forEach((input) => input.addEventListener("input", syncOutputs));

  byId("readinessForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const sleep = Number(byId("sleepHours").value) || 0;
    const result = computeReadiness({
      sleep,
      fatigue: Number(fatigue.value),
      soreness: Number(soreness.value),
      pain: Number(pain.value)
    });
    state.readiness = {
      date: todayISO(),
      sleep,
      fatigue: Number(fatigue.value),
      soreness: Number(soreness.value),
      pain: Number(pain.value),
      painLocation: byId("painLocation").value.trim(),
      color: result.color,
      reasons: result.reasons
    };
    state.session = buildSession(result.color, byId("focusChoice").value);
    saveState();
    renderReadiness();
    renderSession();
  });

  byId("focusChoice").addEventListener("change", () => {
    if (!state.readiness) return;
    state.session = buildSession(state.readiness.color, byId("focusChoice").value);
    saveState();
    renderSession();
  });

  syncOutputs();
}

function setupLogForm() {
  const typeSelect = byId("logType");
  const strengthFields = byId("strengthFields");
  const cardioFields = byId("cardioFields");
  const exerciseInput = byId("exercise");
  const suggestions = byId("exerciseSuggestions");
  const repsUnit = byId("repsUnit");
  const repsLabel = byId("repsLabel");
  const repsInput = byId("reps");
  const dateInput = byId("logDate");
  let repsUnitTouched = false;

  if (dateInput) {
    dateInput.value = todayISO();
    dateInput.max = todayISO();
  }

  const syncLogType = () => {
    const isCardio = typeSelect.value === "cardio";
    strengthFields.hidden = isCardio;
    cardioFields.hidden = !isCardio;
  };

  const syncRepsUnit = () => {
    const isSeconds = repsUnit.value === "sec";
    repsLabel.textContent = isSeconds ? "时长（秒）" : "次数";
    repsInput.placeholder = isSeconds ? "例如 60" : "例如 8";
  };

  const autoRepsUnit = () => {
    const isTimeBased = isTimeBasedExerciseName(exerciseInput.value);
    if (isTimeBased) {
      repsUnit.value = "sec";
    } else if (!repsUnitTouched) {
      repsUnit.value = "reps";
    }
    syncRepsUnit();
  };

  const hideSuggestions = () => {
    suggestions.hidden = true;
    suggestions.innerHTML = "";
  };

  const showSuggestions = () => {
    const query = exerciseInput.value.trim().toLowerCase();
    if (!query) {
      hideSuggestions();
      return;
    }
    const matches = EXERCISE_SUGGESTIONS.filter((name) => name.toLowerCase().includes(query)).slice(0, 4);
    if (!matches.length) {
      hideSuggestions();
      return;
    }
    suggestions.innerHTML = matches
      .map(
        (name) =>
          `<button type="button" class="suggestion" data-value="${escapeHtml(name)}">${escapeHtml(name)}</button>`
      )
      .join("");
    suggestions.hidden = false;
  };

  exerciseInput.addEventListener("input", () => {
    showSuggestions();
    autoRepsUnit();
  });
  exerciseInput.addEventListener("focus", () => {
    if (exerciseInput.value.trim()) showSuggestions();
  });
  exerciseInput.addEventListener("blur", () => {
    setTimeout(hideSuggestions, 150);
  });
  suggestions.addEventListener("click", (event) => {
    const button = event.target.closest ? event.target.closest("button[data-value]") : null;
    if (!button) return;
    exerciseInput.value = button.dataset.value || "";
    hideSuggestions();
    autoRepsUnit();
  });

  repsUnit.addEventListener("change", () => {
    repsUnitTouched = true;
    syncRepsUnit();
  });

  typeSelect.addEventListener("change", syncLogType);
  syncLogType();
  syncRepsUnit();

  byId("logForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const type = typeSelect.value;
    const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    const today = todayISO();
    const logDate = dateInput?.value || today;
    if (dateInput) {
      dateInput.max = today;
      if (logDate > today) {
        dateInput.focus();
        return;
      }
    }

    if (type === "cardio") {
      const exercise = byId("cardioName").value.trim();
      const duration = Number(byId("cardioDuration").value) || 0;
      if (!exercise) {
        byId("cardioName").focus();
        return;
      }
      if (!duration) {
        byId("cardioDuration").focus();
        return;
      }

      state.logs.unshift({
        id,
        date: logDate,
        type: "cardio",
        exercise,
        duration,
        distance: Number(byId("cardioDistance").value) || 0,
        avgHr: Number(byId("cardioHr").value) || 0,
        kcal: Number(byId("cardioKcal").value) || 0,
        rpe: Number(byId("cardioRpe").value) || 6,
        note: byId("cardioNote").value.trim()
      });
    } else {
      const exercise = exerciseInput.value.trim();
      if (!exercise) {
        exerciseInput.focus();
        return;
      }

      const weightRaw = byId("weight").value.trim();
      const repsRaw = repsInput.value.trim();
      const setsRaw = byId("sets").value.trim();
      const rpeRaw = byId("rpe").value.trim();
      const weight = Number(weightRaw);
      const reps = Number(repsRaw);
      const sets = Number(setsRaw);
      const rpe = Number(rpeRaw);

      if (weightRaw === "" || !Number.isFinite(weight) || weight < 0) {
        byId("weight").focus();
        return;
      }
      if (repsRaw === "" || !Number.isFinite(reps) || reps < 1) {
        repsInput.focus();
        return;
      }
      if (setsRaw === "" || !Number.isFinite(sets) || sets < 1) {
        byId("sets").focus();
        return;
      }
      if (rpeRaw === "" || !Number.isFinite(rpe) || rpe < 1 || rpe > 10) {
        byId("rpe").focus();
        return;
      }

      const manualPattern = byId("logPattern").value;
      state.logs.unshift({
        id,
        date: logDate,
        type: "strength",
        exercise,
        pattern: manualPattern === "auto" ? patternFor(exercise) : manualPattern,
        weight,
        reps,
        repsUnit: repsUnit.value,
        sets,
        rpe,
        side: byId("side").value,
        pain: Number(byId("logPain").value) || 0,
        note: byId("logNote").value.trim()
      });

      const mainKey = mainKeyForExercise(exercise);
      if (mainKey) maybeAdjustMainTM(mainKey);
    }

    state.restDays = (state.restDays || []).filter((day) => day.date !== logDate);
    saveState();
    normalizeSession();
    renderLogs();
    renderRestStatus();
    renderSession();
    renderCalendar();
    renderTrainingMax();
    renderTmNotice();
    byId("logForm").reset();
    if (dateInput) {
      dateInput.value = logDate;
      dateInput.max = todayISO();
    }
    repsUnitTouched = false;
    repsUnit.value = "reps";
    syncRepsUnit();
    hideSuggestions();
    byId("cardioRpe").value = 6;
    syncLogType();
  });
}

function setupProfile() {
  byId("profileForm").addEventListener("submit", (event) => {
    event.preventDefault();
    state.profile = {
      ...state.profile,
      heightCm: Number(byId("heightCm").value) || null,
      weightKg: Number(byId("weightKg").value) || null,
      goal: byId("goal").value,
      minSessionsPerWeek: Number(byId("minSessions").value) || 3
    };
    saveState();
    renderProfile();
    const button = event.submitter;
    if (button) {
      const original = button.textContent;
      button.textContent = "已保存";
      setTimeout(() => { button.textContent = original; }, 1200);
    }
  });
}

function setupTrainingMax() {
  const form = byId("tmForm");
  if (!form) return;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const next = {
      squat: Number(byId("tmSquat").value),
      bench: Number(byId("tmBench").value),
      row: Number(byId("tmRow").value)
    };
    if (Object.values(next).some((value) => !Number.isFinite(value) || value <= 0)) return;
    const previous = state.trainingMax || {};
    const changedKeys = Object.keys(next).filter(
      (key) => Number(previous[key]) !== next[key]
    );
    state.trainingMax = next;
    if (changedKeys.length) {
      const today = todayISO();
      const nextAuto = { ...(state.tmAuto || {}) };
      changedKeys.forEach((key) => {
        nextAuto[key] = { ...(nextAuto[key] || {}), lastDate: today, resetAt: today };
      });
      state.tmAuto = nextAuto;
      state.tmNotice = null;
      state.session = null;
    }
    saveState();
    normalizeSession();
    renderAll();
    const button = event.submitter;
    if (button) {
      const original = button.textContent;
      button.textContent = "已保存";
      setTimeout(() => {
        button.textContent = original;
      }, 1200);
    }
  });
}

function setupData() {
  byId("exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `fitplan-backup-${todayISO()}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  });

  byId("importFile").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed.profile || !Array.isArray(parsed.logs)) throw new Error("格式不对");
      state = {
        ...structuredClone(defaultState),
        ...parsed,
        profile: { ...defaultState.profile, ...(parsed.profile || {}) },
        logs: parsed.logs,
        restDays: Array.isArray(parsed.restDays) ? parsed.restDays : []
      };
      saveState();
      renderAll();
      alert("导入成功");
    } catch {
      alert("导入失败：请选择 FitPlan 导出的 JSON 备份");
    } finally {
      event.target.value = "";
    }
  });

  byId("clearBtn").addEventListener("click", () => {
    if (!confirm("确定清空本机所有 FitPlan 数据？建议先导出备份。")) return;
    state = structuredClone(defaultState);
    saveState();
    renderAll();
  });
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((registration) => registration.update())
      .catch(() => {});
  });
}

function normalizeSession() {
  const validTypes = ["lower", "upperPush", "upperPull", "recovery"];
  const manualFocus = state.session?.manualFocus || "auto";
  if (state.session && !validTypes.includes(state.session.type)) {
    state.session = null;
  }
  if (state.session?.exercises?.some((exercise) => exercise.type === "accessory" && !exercise.reason)) {
    state.session = null;
  }
  if (!state.session && state.readiness && state.readiness.date === todayISO()) {
    state.session = buildSession(state.readiness.color, manualFocus);
    saveState();
  }
}

maybeAdjustAllMainTM();
normalizeSession();
setupTabs();
setupReadiness();
setupLogForm();
setupRest();
setupCalendar();
setupProfile();
setupTrainingMax();
setupData();
renderAll();
registerServiceWorker();
