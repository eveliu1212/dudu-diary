const storageKey = "ibs-cycle-notebook-v1";

const phases = [
  { name: "Menstruation", label: "🩸 月经期", description: "这个阶段常见腹痛、腹泻、身体更敏感。适合特别留意冰冷、辛辣、油腻和高刺激食物。" },
  { name: "Follicular", label: "🌱 卵泡期", description: "很多人这个阶段会相对稳定。它很适合作为判断食物反应的基础参照。" },
  { name: "Ovulation", label: "🌼 排卵期", description: "这通常是一个较短窗口，胀气或盆腔不适可能会让食物反应变得不太好分辨。" },
  { name: "Luteal", label: "🌙 黄体期", description: "月经前可能更容易便秘、胀气、嘴馋或疼痛敏感，适合重点观察触发食物。" },
];

const state = loadState();

const el = (id) => document.getElementById(id);
const phaseLabel = Object.fromEntries(phases.map((phase) => [phase.name, phase.label]));
const mealLabels = {
  Breakfast: "早餐",
  MorningTea: "上午茶",
  Lunch: "午餐",
  AfternoonTea: "下午茶",
  Dinner: "晚餐",
  Snack: "零食/加餐",
  LateSnack: "夜宵/零食",
  Drink: "饮品",
};
const tagLabels = {
  dairy: "乳制品",
  caffeine: "咖啡因",
  spicy: "辛辣",
  fried: "油炸/高油",
  sugar: "高糖",
  cold: "冰冷",
  beans: "豆类",
  gluten: "面食/麸质",
  onionGarlic: "葱蒜洋葱",
  alcohol: "酒精",
};
const reactionLabels = {
  pain: "腹痛",
  bloating: "胀气",
  diarrhea: "腹泻",
  constipation: "便秘",
  reflux: "反酸",
  nausea: "恶心",
  fatigue: "疲惫",
};
const delayLabels = {
  within30: "30 分钟内",
  oneToThree: "1-3 小时",
  halfDay: "半天内",
  nextDay: "第二天",
};
const flowLabels = {
  Spotting: "点滴出血",
  Light: "少量",
  Medium: "中等",
  Heavy: "较多",
};
let feedbackTimer;

function loadState() {
  const fallback = {
    settings: { periodStart: "", cycleLength: 28, periodLength: 5 },
    entries: [],
  };

  try {
    return JSON.parse(localStorage.getItem(storageKey)) || fallback;
  } catch {
    return fallback;
  }
}

function saveState() {
  try {
    const serialized = JSON.stringify(state);
    localStorage.setItem(storageKey, serialized);
    return localStorage.getItem(storageKey) === serialized;
  } catch {
    return false;
  }
}

function isoToday() {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(startIso, endIso) {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  return Math.floor((end - start) / 86400000);
}

function cycleInfo(dateIso) {
  const { periodStart, cycleLength, periodLength } = state.settings;
  if (!periodStart) {
    return { day: null, phase: "Unknown" };
  }

  const diff = daysBetween(periodStart, dateIso);
  const normalized = ((diff % cycleLength) + cycleLength) % cycleLength;
  const day = normalized + 1;
  const ovulationStart = Math.max(periodLength + 3, cycleLength - 15);
  const ovulationEnd = Math.min(cycleLength, cycleLength - 12);

  let phase = "Luteal";
  if (day <= periodLength) phase = "Menstruation";
  else if (day < ovulationStart) phase = "Follicular";
  else if (day <= ovulationEnd) phase = "Ovulation";

  return { day, phase };
}

function symptomScore(entry) {
  const reactionBoost = (entry.reactionTypes || []).length * 2;
  return Number(entry.pain) + Number(entry.bloating) + Number(entry.urgency) + reactionBoost;
}

function normalizeFoods(value) {
  return value
    .split(/[,，、]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function bindRanges() {
  ["pain", "bloating", "urgency"].forEach((id) => {
    const input = el(id);
    const output = el(`${id}Out`);
    input.addEventListener("input", () => {
      output.value = input.value;
      output.textContent = input.value;
    });
  });
}

function getCheckedValues(name) {
  return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);
}

function clearCheckedValues(name) {
  document.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
    input.checked = false;
  });
}

function hydrate() {
  el("periodStart").value = state.settings.periodStart;
  el("cycleLength").value = state.settings.cycleLength;
  el("periodLength").value = state.settings.periodLength;
  el("entryDate").value = isoToday();
  render();

  if (!canUseStorage()) {
    showFeedback("⚠️ 当前浏览器没有开放本地保存。记录这次能看到，但下次进入可能会消失。", "warning", false);
  }
}

function canUseStorage() {
  try {
    const testKey = `${storageKey}-test`;
    localStorage.setItem(testKey, "ok");
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

function showFeedback(message, type = "success", autoHide = true) {
  const feedback = el("saveFeedback");
  if (!feedback) return;
  clearTimeout(feedbackTimer);
  feedback.textContent = message;
  feedback.className = `save-feedback show ${type === "warning" ? "warning" : ""}`;

  if (autoHide) {
    feedbackTimer = setTimeout(() => {
      feedback.textContent = "";
      feedback.className = "save-feedback";
    }, 3600);
  }
}

function renderCycleSummary() {
  const info = cycleInfo(isoToday());
  el("cycleDay").textContent = info.day || "--";
  el("todayStamp").textContent = `今天 · ${isoToday()}`;
  el("cyclePhase").textContent = info.phase === "Unknown" ? "🌙 设置月经开始日" : phaseLabel[info.phase];
  el("cycleHint").textContent = info.day
    ? `今天是第 ${info.day} 天，按 ${state.settings.cycleLength} 天周期计算。✨`
    : "填写最近一次月经开始日期后，就能计算周期阶段。";
}

function buildInsights() {
  const grouped = {};
  phases.forEach((phase) => {
    grouped[phase.name] = {};
  });

  state.entries.forEach((entry) => {
    const score = symptomScore(entry);
    const tags = entry.foodTags || [];
    tags.forEach((tag) => {
      const phaseFoods = grouped[entry.phase] || {};
      const record = phaseFoods[tag] || { count: 0, score: 0, severe: 0, reactions: 0, examples: new Set() };
      record.count += 1;
      record.score += score;
      if (score >= 16) record.severe += 1;
      if ((entry.reactionTypes || []).length || entry.reactionDelay) record.reactions += 1;
      entry.foods.slice(0, 2).forEach((food) => record.examples.add(food));
      phaseFoods[tag] = record;
      grouped[entry.phase] = phaseFoods;
    });
  });

  return phases.map((phase) => {
    const foods = Object.entries(grouped[phase.name])
      .map(([tag, record]) => ({
        tag,
        label: tagLabels[tag] || tag,
        count: record.count,
        average: record.score / record.count,
        severe: record.severe,
        reactions: record.reactions,
        examples: [...record.examples].slice(0, 3),
      }))
      .filter((item) => item.count >= 2 || item.average >= 10 || item.reactions >= 1)
      .sort((a, b) => b.average + b.reactions - (a.average + a.reactions))
      .slice(0, 5);

    return { ...phase, foods };
  });
}

function renderInsights() {
  const insights = buildInsights();
  el("insights").innerHTML = insights
    .map((phase) => {
      const foods = phase.foods.length
        ? phase.foods
            .map((item) => {
              const label = item.average >= 14 || item.reactions >= 2 ? "avoid" : "watch";
              const examples = item.examples.length ? `例：${item.examples.join("，")}` : "继续观察";
              return `<div class="food-chip ${item.average >= 16 ? "high" : ""}">
                <span>${item.label}</span>
                <span>${label === "avoid" ? "🚫 建议避开" : "👀 需要留意"} | ${item.count} 次 | 平均 ${item.average.toFixed(1)}</span>
                <small>${examples}</small>
              </div>`;
            })
            .join("")
        : `<p>🌱 暂时还没有明显规律。记录时勾选“食物类型标签”，这个阶段的提醒会慢慢长出来。</p>`;

      return `<article class="phase">
        <h3>${phase.label}</h3>
        <p>${phase.description}</p>
        ${foods}
      </article>`;
    })
    .join("");
}

function renderEntries() {
  if (!state.entries.length) {
    el("entries").innerHTML = `<div class="empty">🧺 还没有记录。连续记录几周后，留意清单会慢慢变得更有用。</div>`;
    return;
  }

  el("entries").innerHTML = state.entries
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((entry) => {
      const note = entry.notes ? ` 🧸 备注：${entry.notes}` : "";
      const stool = entry.stool ? ` 📝 大便形态 ${entry.stool}。` : "";
      const flow = entry.flow ? ` 🌙 经血：${flowLabels[entry.flow] || entry.flow}。` : "";
      const tags = (entry.foodTags || []).map((tag) => tagLabels[tag] || tag);
      const reactions = (entry.reactionTypes || []).map((reaction) => reactionLabels[reaction] || reaction);
      const tagText = tags.length ? `<div class="entry-tags">🏷️ ${tags.join(" · ")}</div>` : "";
      const reactionText =
        reactions.length || entry.reactionDelay
          ? `<div class="entry-reactions">🌧️ 反应：${reactions.join(" · ") || "未选择类型"}${entry.reactionDelay ? ` · ${delayLabels[entry.reactionDelay] || entry.reactionDelay}` : ""}</div>`
          : "";
      return `<article class="entry">
        <div>
          <strong>📅 ${entry.date} | ${mealLabels[entry.mealType] || entry.mealType} | ${entry.foods.join("，")}</strong>
          ${tagText}
          ${reactionText}
          <div class="entry-meta">
            ${phaseLabel[entry.phase] || "❔ 未知阶段"}，第 ${entry.cycleDay || "--"} 天 | 🤕 腹痛 ${entry.pain}，🎈 胀气 ${entry.bloating}，🚨 便意急迫 ${entry.urgency}。${stool}${flow}${note}
          </div>
        </div>
        <button aria-label="删除记录" data-delete="${entry.id}">×</button>
      </article>`;
    })
    .join("");
}

function render() {
  renderCycleSummary();
  renderInsights();
  renderEntries();
}

function addEntry(event) {
  event.preventDefault();
  const date = el("entryDate").value;
  const info = cycleInfo(date);
  const entry = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    date,
    mealType: el("mealType").value,
    foods: normalizeFoods(el("foods").value),
    foodTags: getCheckedValues("foodTags"),
    pain: Number(el("pain").value),
    bloating: Number(el("bloating").value),
    urgency: Number(el("urgency").value),
    reactionDelay: el("reactionDelay").value,
    reactionTypes: getCheckedValues("reactionTypes"),
    stool: el("stool").value,
    flow: el("flow").value,
    notes: el("notes").value.trim(),
    cycleDay: info.day,
    phase: info.phase,
  };

  state.entries.push(entry);
  const saved = saveState();
  event.target.reset();
  el("entryDate").value = isoToday();
  clearCheckedValues("foodTags");
  clearCheckedValues("reactionTypes");
  ["pain", "bloating", "urgency"].forEach((id) => {
    el(id).value = 0;
    el(`${id}Out`).textContent = "0";
  });
  render();
  showFeedback(
    saved
      ? `✅ 已记录：${entry.foods.join("，")}。下次打开也会保存在这台设备里。`
      : "⚠️ 已添加到当前页面，但没有成功保存到浏览器。请先导出数据，或换 Safari 普通模式再试。",
    saved ? "success" : "warning",
    saved,
  );
}

function saveSettings() {
  state.settings.periodStart = el("periodStart").value;
  state.settings.cycleLength = Number(el("cycleLength").value) || 28;
  state.settings.periodLength = Number(el("periodLength").value) || 5;

  state.entries = state.entries.map((entry) => {
    const info = cycleInfo(entry.date);
    return { ...entry, cycleDay: info.day, phase: info.phase };
  });

  const saved = saveState();
  render();
  showFeedback(saved ? "✅ 周期设置已保存。" : "⚠️ 周期设置没有成功保存，请检查浏览器存储权限。", saved ? "success" : "warning");
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ibs-cycle-notebook-${isoToday()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function clearData() {
  if (!confirm("确定要清空所有记录和设置吗？")) return;
  state.settings = { periodStart: "", cycleLength: 28, periodLength: 5 };
  state.entries = [];
  const saved = saveState();
  hydrate();
  showFeedback(saved ? "已清空全部记录。" : "当前页面已清空，但浏览器保存状态不稳定。", saved ? "success" : "warning");
}

document.addEventListener("click", (event) => {
  const id = event.target.dataset.delete;
  if (!id) return;
  state.entries = state.entries.filter((entry) => entry.id !== id);
  const saved = saveState();
  render();
  showFeedback(saved ? "已删除这条记录。" : "已从当前页面删除，但浏览器保存状态不稳定。", saved ? "success" : "warning");
});

el("entryForm").addEventListener("submit", addEntry);
el("saveSettings").addEventListener("click", saveSettings);
el("exportData").addEventListener("click", exportData);
el("clearData").addEventListener("click", clearData);

bindRanges();
hydrate();
