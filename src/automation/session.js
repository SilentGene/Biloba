// An automation session: the editor state (with its undo history, state/editorHistory.js) that
// commands (./commands.js) read and change. The offline MCP server keeps one in memory; in the app
// the same commands run against the app's own store.

import { historyForActiveFile } from "../state/editorHistory.js";
import { editorHistoryReducer } from "../state/editorState.js";
import { createDefaultSettings } from "../model/settings.js";
import { commands } from "./commands.js";
import { AutomationError, fail } from "./targets.js";

export function emptyEditorHistoryState() {
  return {
    present: {
      treeTabs: [],
      activeTreeId: null,
      settings: createDefaultSettings(),
      datasets: [],
      selectedDataset: null,
      collapsedNodes: [],
      rotatedNodes: [],
      legends: [],
      notes: ""
    },
    histories: {}
  };
}

/**
 * @param {{ host?: { readText?: (path: string) => Promise<string>, writeText?: (path: string, content: string) => Promise<string> } }} [options]
 *   host: file access for open_file, add_dataset (path) and save.
 */
export function createAutomationSession({ host } = {}) {
  let state = emptyEditorHistoryState();

  function dispatch(action) {
    state = editorHistoryReducer(state, action);
  }

  function context(extra = {}) {
    return { host, history: historyForActiveFile(state), ...extra };
  }

  // Applies a command's outcome; returns whether the editor state changed.
  function apply(outcome) {
    const before = state.present;
    if (outcome.update) dispatch({ type: outcome.mode === "navigate" ? "navigate" : "set", update: outcome.update });
    for (const action of outcome.actions || []) dispatch(action);
    return state.present !== before;
  }

  /**
   * Runs one command.
   * @param {string} name
   * @param {Record<string, any>} [args]
   * @param {{ onProgress?: (fraction: number) => void }} [extra]
   * @returns {Promise<any>} The command's result; edits add `changed`.
   */
  async function run(name, args = {}, extra = {}) {
    if (name === "undo" || name === "redo") return undoRedo(name, args);
    if (name === "run_commands") return runCommands(args.steps, extra);
    const command = commands[name] || fail(`Unknown command "${name}".`);
    const outcome = await command.run(state.present, args || {}, context(extra));
    if (command.kind === "read") return outcome.result;
    const changed = apply(outcome);
    return command.kind === "edit" ? { changed, ...outcome.result } : outcome.result;
  }

  function undoRedo(name, args) {
    const steps = Math.max(1, Math.min(200, Math.round(Number(args.steps) || 1)));
    let done = 0;
    for (; done < steps; done += 1) {
      const before = state;
      dispatch({ type: name });
      if (state === before) break;
    }
    const history = historyForActiveFile(state);
    return { [name === "undo" ? "undone" : "redone"]: done, can_undo: history.past.length > 0, can_redo: history.future.length > 0 };
  }

  /**
   * Several edits as one undo step; if one fails, none is applied.
   * @param {{ command?: string, tool?: string, args?: Record<string, any> }[]} steps
   */
  async function runCommands(steps, extra = {}) {
    if (!Array.isArray(steps) || !steps.length) fail("steps must be a non-empty list of { command, args }.");
    const start = state.present;
    let working = start;
    const results = [];
    for (const [index, step] of steps.entries()) {
      const name = step?.command ?? step?.tool;
      const command = commands[name];
      if (!command) fail(`steps[${index}]: unknown command "${name}".`);
      if (command.kind !== "edit" && command.kind !== "read") fail(`steps[${index}]: ${name} cannot run inside run_commands (only edits and reads can).`);
      let outcome;
      try {
        outcome = await command.run(working, step.args || {}, context(extra));
      } catch (error) {
        if (error instanceof AutomationError) fail(`steps[${index}] (${name}) failed, nothing was changed: ${error.message}`);
        throw error;
      }
      if (outcome.update) working = outcome.update(working);
      results.push({ command: name, ...outcome.result });
    }
    const changed = working !== start;
    if (changed) dispatch({ type: "set", update: () => working });
    return { changed: changed && state.present !== start, steps: results };
  }

  return {
    run,
    get state() {
      return state;
    },
    get present() {
      return state.present;
    }
  };
}
