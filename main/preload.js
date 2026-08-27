const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("deskPet", {
  getState: () => ipcRenderer.invoke("state:get"),
  saveSettings: (settings) => ipcRenderer.invoke("settings:save", settings),
  confirmTask: (task) => ipcRenderer.invoke("task:confirm", task),
  remindLater: () => ipcRenderer.invoke("reminder:later"),
  summon: () => ipcRenderer.invoke("pet:summon"),
  setPosition: (position) => ipcRenderer.invoke("pet:position", position),
  setWindowBehavior: (alwaysOnTop) =>
    ipcRenderer.invoke("window:alwaysOnTop", alwaysOnTop),
  setStartup: (enabled) => ipcRenderer.invoke("startup:set", enabled),
  onReminder: (callback) =>
    ipcRenderer.on("reminder:show", (_event, reminder) => callback(reminder)),
  onOpenChat: (callback) => ipcRenderer.on("ui:chat", callback),
  onOpenTasks: (callback) => ipcRenderer.on("ui:tasks", callback),
  onOpenSettings: (callback) => ipcRenderer.on("ui:settings", callback),
});
