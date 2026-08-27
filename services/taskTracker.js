const DEFAULT_TASKS = {
  timesheet: false,
  trutime: false,
  study: false,
};

function dateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function weekKey(date = new Date()) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() - copy.getDay());
  return dateKey(copy);
}

function getTasks(state, date = new Date()) {
  const today = dateKey(date);
  const week = weekKey(date);
  if (state.taskDates?.day !== today) {
    state.taskDates = { day: today, week, tasks: { ...DEFAULT_TASKS } };
  }
  if (state.taskDates.week !== week) {
    state.taskDates.week = week;
    state.taskDates.tasks.timesheet = false;
  }
  return state.taskDates.tasks;
}

function confirmTask(state, task, date = new Date()) {
  const tasks = getTasks(state, date);
  if (task in tasks) tasks[task] = true;
  return tasks;
}

module.exports = { DEFAULT_TASKS, dateKey, weekKey, getTasks, confirmTask };
