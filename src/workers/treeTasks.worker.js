import { treeTasks } from "./treeTasks.js";

// Runs one slow tree operation off the main thread so the app stays responsive.
// In:  { task, args }
// Out: { progress } (at most every 100 ms), then { result } or { error }.
self.onmessage = (event) => {
  const { task, args } = event.data;
  let lastProgress = 0;
  const onProgress = (fraction) => {
    const now = performance.now();
    if (now - lastProgress < 100) return;
    lastProgress = now;
    self.postMessage({ progress: Math.max(0, Math.min(1, fraction)) });
  };
  try {
    const run = treeTasks[task];
    if (!run) throw new Error(`Unknown tree task "${task}"`);
    self.postMessage({ result: run(args, onProgress) });
  } catch (error) {
    self.postMessage({ error: error?.message || String(error) });
  }
};
