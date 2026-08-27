const PET_ASSET = "../assets/pet.svg";
let appState;
const $ = (id) => document.getElementById(id);
const show = (id) => {
  $(id).hidden = false;
};
const hide = (id) => {
  $(id).hidden = true;
};

const replies = {
  hi: "Hi, I am right here. What would make the next hour feel a little easier?",
  hello: "Hello. Tiny companion, fully offline, ready when you are.",
  tired:
    "That sounds like a good moment for water and a two-minute reset. You do not have to solve everything at once.",
  stressed:
    "Take one slow breath with me. Pick the smallest next task and let that be enough for now.",
  water:
    "A glass of water is a very reasonable next move. I will stay here while you grab it.",
  break:
    "Stand up, roll your shoulders, and look at something far away for a few seconds.",
  timesheet:
    "Friday timesheet mission: submit it, then tap the confirmation so I can stop nudging you.",
  trutime: "A quick TruTime check now can save future-you a little friction.",
  study:
    "Your two-hour goal can be a few focused blocks. Starting for ten minutes still counts as starting.",
};
function offlineReply(text) {
  const lower = text.toLowerCase();
  const hit = Object.keys(replies).find((key) => lower.includes(key));
  return (
    replies[hit] ||
    "I am listening. Keep it simple: one task, one breath, one next step."
  );
}
function addMessage(text, from = "pet") {
  const bubble = document.createElement("div");
  bubble.className = `message ${from}`;
  bubble.textContent = text;
  $("messages").appendChild(bubble);
  $("messages").scrollTop = $("messages").scrollHeight;
}
function renderTasks() {
  const tasks = appState?.tasks || {};
  const items = [
    ["timesheet", "Timesheet", "Friday"],
    ["trutime", "TruTime entries", "Today"],
    ["study", "Study goal", "2 hours"],
  ];
  $("taskList").innerHTML = items
    .map(
      ([key, title, detail]) =>
        `<div class="task-item ${tasks[key] ? "done" : ""}"><button class="task-check" data-task="${key}" aria-label="Confirm ${title}">${tasks[key] ? "✓" : ""}</button><div><strong>${title}</strong><small>${tasks[key] ? "Completed" : detail}</small></div></div>`,
    )
    .join("");
  document.querySelectorAll("[data-task]").forEach((button) =>
    button.addEventListener("click", async () => {
      appState.tasks = await window.deskPet.confirmTask(button.dataset.task);
      renderTasks();
    }),
  );
}
function applySettings() {
  const settings = appState.settings;
  document.querySelectorAll("[data-setting]").forEach((input) => {
    const key = input.dataset.setting;
    if (input.type === "checkbox") input.checked = Boolean(settings[key]);
    else input.value = settings[key];
    const output = input.parentElement.querySelector("output");
    if (output) output.textContent = input.value;
  });
  $("petWrap").style.setProperty("--pet-scale", settings.petScale);
  document.documentElement.style.setProperty(
    "--speed",
    settings.animationSpeed,
  );
}
function renderReminder(reminder) {
  show("speech");
  $("speechText").textContent = reminder.message;
  $("speechActions").innerHTML = "";
  if (reminder.task) {
    const confirm = document.createElement("button");
    confirm.className = "action-btn";
    confirm.textContent =
      reminder.task === "study"
        ? "✓ 2 Hours Completed"
        : reminder.task === "trutime"
          ? "✓ TruTime Updated"
          : "✓ Timesheet Submitted";
    confirm.onclick = async () => {
      appState.tasks = await window.deskPet.confirmTask(reminder.task);
      renderTasks();
      hide("speech");
    };
    $("speechActions").appendChild(confirm);
  }
  if (reminder.kind === "study") {
    const later = document.createElement("button");
    later.className = "later-btn";
    later.textContent = "Remind Later";
    later.onclick = () => {
      window.deskPet.remindLater();
      hide("speech");
    };
    $("speechActions").appendChild(later);
  }
  $("petWrap").classList.add("notice");
  setTimeout(() => $("petWrap").classList.remove("notice"), 700);
}
function openChat() {
  show("chatPanel");
  hide("tasksPanel");
  hide("settingsPanel");
  if (!$("messages").children.length)
    addMessage("Hi. I keep things local and low-key. What is on your mind?");
}
function openPanel(id) {
  show(id);
  ["chatPanel", "tasksPanel", "settingsPanel"]
    .filter((other) => other !== id)
    .forEach(hide);
}
window.addEventListener("DOMContentLoaded", async () => {
  appState = await window.deskPet.getState();
  applySettings();
  renderTasks();
  $("petStage").addEventListener("dblclick", () => window.deskPet.summon());
  $("petStage").addEventListener("mousedown", (event) => {
    if (event.target.closest("button,.speech")) return;
    $("petStage").classList.add("dragging");
    const start = { x: event.screenX, y: event.screenY };
    const origin = { x: window.screenX, y: window.screenY };
    const move = (e) =>
      window.moveTo(
        origin.x + e.screenX - start.x,
        origin.y + e.screenY - start.y,
      );
    const up = () => {
      $("petStage").classList.remove("dragging");
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      window.deskPet.setPosition({ x: window.screenX, y: window.screenY });
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  });
  $("chatForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const text = $("chatInput").value.trim();
    if (!text) return;
    addMessage(text, "user");
    $("chatInput").value = "";
    setTimeout(() => addMessage(offlineReply(text)), 180);
  });
  document
    .querySelectorAll("[data-close]")
    .forEach((button) =>
      button.addEventListener("click", () => hide(button.dataset.close)),
    );
  $("closeSpeech").addEventListener("click", () => hide("speech"));
  $("saveSettings").addEventListener("click", async () => {
    const changes = {};
    document.querySelectorAll("[data-setting]").forEach((input) => {
      changes[input.dataset.setting] =
        input.type === "checkbox"
          ? input.checked
          : input.type === "range" || input.tagName === "SELECT"
            ? Number(input.value)
            : input.value;
    });
    appState = await window.deskPet.saveSettings(changes);
    applySettings();
    hide("settingsPanel");
  });
  document.querySelectorAll('input[type="range"]').forEach((input) =>
    input.addEventListener("input", () => {
      const output = input.parentElement.querySelector("output");
      if (output) output.textContent = input.value;
    }),
  );
  window.deskPet.onReminder(renderReminder);
  window.deskPet.onOpenChat(openChat);
  window.deskPet.onOpenTasks(() => openPanel("tasksPanel"));
  window.deskPet.onOpenSettings(() => openPanel("settingsPanel"));
});
