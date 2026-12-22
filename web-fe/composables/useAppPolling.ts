type AppPollTask = {
  id: string;
  intervalMs: number;
  run: () => void | Promise<void>;
  refs: number;
  lastStartedAt: number;
  running: boolean;
};

const TICK_MS = 1000;

const tasks = new Map<string, AppPollTask>();
let timer: ReturnType<typeof setInterval> | null = null;
let pollWorkCount = 0;
let visibilityBound = false;

export const isAppPolling = () => pollWorkCount > 0;

const beginPollWork = () => {
  pollWorkCount += 1;
};

const endPollWork = () => {
  pollWorkCount = Math.max(0, pollWorkCount - 1);
};

const runTask = (task: AppPollTask) => {
  if (task.running) return;
  task.running = true;
  task.lastStartedAt = Date.now();
  beginPollWork();
  Promise.resolve()
    .then(() => task.run())
    .catch(() => {
      // A poll task keeps the last successful data when it fails.
    })
    .finally(() => {
      task.running = false;
      endPollWork();
    });
};

const tick = () => {
  if (!import.meta.client || document.hidden) return;
  const now = Date.now();
  for (const task of tasks.values()) {
    if (now - task.lastStartedAt < task.intervalMs) continue;
    runTask(task);
  }
};

const stopTimerIfIdle = () => {
  if (tasks.size > 0 || timer === null) return;
  clearInterval(timer);
  timer = null;
};

const ensureTimer = () => {
  if (!import.meta.client || timer !== null) return;
  timer = setInterval(tick, TICK_MS);
  if (!visibilityBound) {
    document.addEventListener("visibilitychange", tick);
    visibilityBound = true;
  }
};

export const registerAppPoll = (
  id: string,
  intervalMs: number,
  run: () => void | Promise<void>,
) => {
  const existing = tasks.get(id);
  if (existing) {
    existing.refs += 1;
    existing.intervalMs = intervalMs;
    existing.run = run;
  } else {
    tasks.set(id, {
      id,
      intervalMs,
      run,
      refs: 1,
      lastStartedAt: Date.now(),
      running: false,
    });
  }
  ensureTimer();

  return () => {
    const task = tasks.get(id);
    if (!task) return;
    task.refs -= 1;
    if (task.refs > 0) return;
    tasks.delete(id);
    stopTimerIfIdle();
  };
};
