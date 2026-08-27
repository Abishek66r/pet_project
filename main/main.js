const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  screen,
  ipcMain,
  nativeImage,
  shell,
} = require("electron");
const path = require("path");
const fs = require("fs");
const { getTasks, confirmTask, dateKey } = require("../services/taskTracker");

const APP_DIR = path.join(app.getPath("appData"), "desk-pet");
const STATE_FILE = path.join(APP_DIR, "state.json");
const DEFAULT_STATE = {
  settings: {
    timesheetEnabled: true,
    trutimeEnabled: true,
    studyEnabled: true,
    trutimeMorning: "09:30",
    trutimeEvening: "17:30",
    studyTime: "16:00",
    visitFrequency: 15,
    waterFrequency: 60,
    startup: false,
    alwaysOnTop: true,
    sound: false,
    petScale: 1,
    animationSpeed: 1,
    quietUntil: null,
    quietHoursStart: "20:00",
    quietHoursEnd: "08:00",
    apiKey: "",
  },
  position: null,
  taskDates: {
    day: dateKey(),
    week: dateKey(),
    tasks: { timesheet: false, trutime: false, study: false },
  },
};
let state;
let petWindow;
let widgetWindow;
let tray;
let reminderTimer;
let lastReminder = {};

function loadState() {
  fs.mkdirSync(APP_DIR, { recursive: true });
  try {
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    state = {
      ...DEFAULT_STATE,
      ...saved,
      settings: { ...DEFAULT_STATE.settings, ...(saved.settings || {}) },
      taskDates: { ...DEFAULT_STATE.taskDates, ...(saved.taskDates || {}) },
    };
  } catch {
    state = structuredClone(DEFAULT_STATE);
  }
  getTasks(state);
}
function saveState() {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}
function isQuiet() {
  if (state.settings.quietUntil && Date.now() < state.settings.quietUntil)
    return true;
  if (state.settings.quietUntil && Date.now() >= state.settings.quietUntil)
    state.settings.quietUntil = null;
  const hour = new Date().getHours();
  const [start] = state.settings.quietHoursStart.split(":").map(Number);
  const [end] = state.settings.quietHoursEnd.split(":").map(Number);
  return start > end
    ? hour >= start || hour < end
    : hour >= start && hour < end;
}
function createPetWindow() {
  petWindow = new BrowserWindow({
    width: 300,
    height: 360,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    show: false,
    skipTaskbar: true,
    alwaysOnTop: state.settings.alwaysOnTop,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  petWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
  petWindow.on("closed", () => {
    petWindow = null;
  });
  const { bounds } = screen.getPrimaryDisplay();
  const position = state.position || {
    x: bounds.x + bounds.width - 340,
    y: bounds.y + bounds.height - 410,
  };
  petWindow.setPosition(position.x, position.y);
}
function createWidget() {
  widgetWindow = new BrowserWindow({
    width: 70,
    height: 70,
    transparent: true,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  widgetWindow.loadFile(path.join(__dirname, "..", "renderer", "widget.html"));
  widgetWindow.setPosition(24, 220);
}
function summon() {
  if (!petWindow) return;
  const point = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(point);
  const [width, height] = petWindow.getSize();
  const x = Math.max(
    display.bounds.x + 8,
    Math.min(
      point.x - width / 2,
      display.bounds.x + display.bounds.width - width - 8,
    ),
  );
  const y = Math.max(
    display.bounds.y + 8,
    Math.min(
      point.y - height / 2,
      display.bounds.y + display.bounds.height - height - 8,
    ),
  );
  petWindow.setPosition(Math.round(x), Math.round(y));
  petWindow.showInactive();
  petWindow.webContents.send("ui:summoned");
}
function reminder(kind, message, task, actions) {
  const key = `${kind}-${dateKey()}-${Math.floor(Date.now() / 3600000)}`;
  if (lastReminder[kind] === key || isQuiet()) return;
  lastReminder[kind] = key;
  petWindow?.showInactive();
  petWindow?.webContents.send("reminder:show", {
    kind,
    message,
    task,
    actions,
  });
}
function checkReminders() {
  const now = new Date();
  const day = now.getDay();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const tasks = getTasks(state, now);
  const s = state.settings;
  const minuteOfDay = now.getHours() * 60 + now.getMinutes();
  if (
    s.timesheetEnabled &&
    day === 5 &&
    now.getHours() >= 10 &&
    !tasks.timesheet
  )
    reminder(
      "timesheet",
      "Hey! Don't forget to submit your timesheet today!",
      "timesheet",
      ["confirm"],
    );
  if (
    s.trutimeEnabled &&
    day >= 1 &&
    day <= 6 &&
    [s.trutimeMorning, s.trutimeEvening].includes(time) &&
    !tasks.trutime
  )
    reminder(
      "trutime",
      "Quick check: Have you updated your TruTime entries today?",
      "trutime",
      ["confirm"],
    );
  if (s.studyEnabled && time === s.studyTime && !tasks.study)
    reminder(
      "study",
      "Remember your growth! Have you spent at least 2 hours studying today?",
      "study",
      ["confirm", "later"],
    );
  if (s.waterFrequency && minuteOfDay % Number(s.waterFrequency) === 0)
    reminder("water", "Hi, time for a quick glass of water!", null, []);
  if (s.visitFrequency && minuteOfDay % Number(s.visitFrequency) === 0) {
    const visitNumber = Math.floor(minuteOfDay / Number(s.visitFrequency));
    if (visitNumber % 2 === 0)
      reminder("checkin", "Hi, how are you holding up today?", null, []);
    else
      reminder(
        "stretch",
        "You've been typing a while. Quick stretch break?",
        null,
        [],
      );
  }
}
function setStartup(enabled) {
  const startupDir = app.getPath("appData").includes("Library")
    ? path.join(app.getPath("home"), "Library", "LaunchAgents")
    : path.join(
        process.env.APPDATA || "",
        "Microsoft",
        "Windows",
        "Start Menu",
        "Programs",
        "Startup",
      );
  if (process.platform === "win32") {
    const shortcut = path.join(startupDir, "Desk Pet.lnk");
    if (enabled)
      shell.writeShortcutLink(shortcut, {
        target: process.execPath,
        args: "--hidden-start",
      });
    else if (fs.existsSync(shortcut)) fs.unlinkSync(shortcut);
  } else if (process.platform === "darwin") {
    fs.mkdirSync(startupDir, { recursive: true });
    const plist = path.join(startupDir, "com.officedeskpet.companion.plist");
    if (enabled)
      fs.writeFileSync(
        plist,
        `<?xml version="1.0"?><plist version="1.0"><dict><key>Label</key><string>com.officedeskpet.companion</string><key>ProgramArguments</key><array><string>${process.execPath}</string><string>--hidden-start</string></array><key>RunAtLoad</key><true/></dict></plist>`,
      );
    else if (fs.existsSync(plist)) fs.unlinkSync(plist);
  }
}
function buildTray() {
  const icon = nativeImage.createFromPath(
    path.join(__dirname, "..", "assets", "pet.svg"),
  );
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
  tray.setToolTip("Desk Pet");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Summon Pet", click: summon },
      {
        label: "Open Chat",
        click: () => {
          petWindow?.showInactive();
          petWindow?.webContents.send("ui:chat");
        },
      },
      {
        label: "Today's Task Status",
        click: () => {
          petWindow?.showInactive();
          petWindow?.webContents.send("ui:tasks");
        },
      },
      { type: "separator" },
      {
        label: "Settings",
        click: () => {
          petWindow?.showInactive();
          petWindow?.webContents.send("ui:settings");
        },
      },
      {
        label: "Pause (Quiet Mode)",
        submenu: [
          { label: "30 minutes", click: () => pauseFor(30) },
          { label: "1 hour", click: () => pauseFor(60) },
          { label: "Until tomorrow", click: () => pauseUntilTomorrow() },
          {
            label: "Resume",
            click: () => {
              state.settings.quietUntil = null;
              saveState();
            },
          },
        ],
      },
      {
        label: "Reset Position",
        click: () => {
          state.position = { x: 100, y: 100 };
          saveState();
          petWindow?.setPosition(100, 100);
        },
      },
      { type: "separator" },
      { label: "Quit", click: () => app.quit() },
    ]),
  );
}
function pauseFor(minutes) {
  state.settings.quietUntil = Date.now() + minutes * 60000;
  saveState();
}
function pauseUntilTomorrow() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(8, 0, 0, 0);
  state.settings.quietUntil = tomorrow.getTime();
  saveState();
}

app.whenReady().then(() => {
  loadState();
  createPetWindow();
  createWidget();
  buildTray();
  reminderTimer = setInterval(checkReminders, 60000);
  if (process.argv.includes("--hidden-start")) return;
  setTimeout(summon, 400);
});
app.on("window-all-closed", (event) => event.preventDefault());
app.on("before-quit", () => {
  if (petWindow)
    state.position = petWindow
      .getPosition()
      .reduce((p, value, index) => ({ ...p, [index ? "y" : "x"]: value }), {});
  saveState();
  clearInterval(reminderTimer);
});

ipcMain.handle("state:get", () => ({ ...state, tasks: getTasks(state) }));
ipcMain.handle("settings:save", (_event, settings) => {
  state.settings = { ...state.settings, ...settings };
  setStartup(Boolean(state.settings.startup));
  petWindow?.setAlwaysOnTop(Boolean(state.settings.alwaysOnTop));
  saveState();
  return { ...state, tasks: getTasks(state) };
});
ipcMain.handle("task:confirm", (_event, task) => {
  confirmTask(state, task);
  saveState();
  return getTasks(state);
});
ipcMain.handle("reminder:later", () => {
  state.settings.quietUntil = Date.now() + 30 * 60000;
  saveState();
});
ipcMain.handle("pet:summon", summon);
ipcMain.handle("pet:position", (_event, position) => {
  state.position = position;
  saveState();
});
ipcMain.handle("window:alwaysOnTop", (_event, value) => {
  state.settings.alwaysOnTop = Boolean(value);
  petWindow?.setAlwaysOnTop(Boolean(value));
  saveState();
});
ipcMain.handle("startup:set", (_event, value) => {
  state.settings.startup = Boolean(value);
  setStartup(Boolean(value));
  saveState();
});
