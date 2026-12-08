import { treeTasks } from "./treeTasks.js";
import { msg } from "../i18nCore.js";

export class TaskCancelledError extends Error {
  constructor() {
    super("Cancelled");
    this.name = "TaskCancelledError";
  }
}

/**
 * Run a slow tree operation (see treeTasks.js) in a Web Worker.
 * Each run gets its own worker; cancelling stops it at once, wherever it is.
 * Without Worker support (tests), the task runs on this thread and cannot be cancelled midway.
 * @param {keyof typeof treeTasks} task
 * @param {object} args
 * @param {{ onProgress?: (fraction: number) => void }} [options]
 * @returns {{ promise: Promise<any>, cancel: () => void }}
 */
export function runTreeTask(task, args, { onProgress } = {}) {
  if (typeof Worker === "undefined") {
    let cancelled = false;
    const promise = Promise.resolve().then(() => {
      if (cancelled) throw new TaskCancelledError();
      const result = treeTasks[task](args, (fraction) => onProgress?.(fraction));
      if (cancelled) throw new TaskCancelledError();
      return result;
    });
    return { promise, cancel: () => { cancelled = true; } };
  }

  const worker = new Worker(new URL("./treeTasks.worker.js", import.meta.url), { type: "module" });
  let settle = null;
  const promise = new Promise((resolve, reject) => {
    settle = { resolve, reject };
    worker.onmessage = (event) => {
      const { progress, result, error } = event.data;
      if (progress !== undefined) {
        onProgress?.(progress);
        return;
      }
      worker.terminate();
      if (error !== undefined) reject(new Error(error));
      else resolve(result);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message || msg("The background task failed")));
    };
    worker.postMessage({ task, args });
  });
  const cancel = () => {
    worker.terminate();
    settle?.reject(new TaskCancelledError());
  };
  return { promise, cancel };
}
