// An automation session: runs commands (./commands.js) on an editor state with its undo history
// (state/editorHistory.js). The standalone MCP server keeps that state in memory; in the app the
// session works on the app's own store (useAutomationBridge), so edits show at once and are undone
// with Ctrl+Z like the user's own.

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

/** A store kept in memory (the standalone server, tests). */
export function memoryEditorStore(initial = emptyEditorHistoryState()) {
  let state = initial;
  return {
    getState: () => state,
    dispatch: (action) => {
      state = editorHistoryReducer(state, action);
    }
  };
}

/**
 * @typedef {object} AutomationHost
 * @property {(path: string) => Promise<string>} [readText]
 * @property {(path: string, content: string) => Promise<string>} [writeText] Resolves to the path written.
 */

/**
 * @param {{
 *   host?: AutomationHost,
 *   store?: { getState: () => any, dispatch: (action: any) => void },
 *   extraCommands?: Record<string, { kind: string, run: Function }>,
 *   context?: Record<string, any>
 * }} [options]
 *   host: file access for open_file, add_dataset (path) and save. store: the editor history state
 *   and a dispatch that applies an action at once (getState sees it immediately); default: in
 *   memory. extraCommands: commands only this host has (the app's screenshot). context: passed to
 *   every command (e.g. runTreeTask).
 */
export function createAutomationSession({ host, store = memoryEditorStore(), extraCommands = {}, context: baseContext = {} } = {}) {
  const getState = () => store.getState();

  function context(extra = {}) {
    return { host, history: historyForActiveFile(getState()), ...baseContext, ...extra };
  }

  function commandFor(name) {
    return extraCommands[name] || commands[name] || null;
  }

  // Applies a command's outcome; returns whether the editor state changed.
  function apply(outcome) {
    const before = getState().present;
    if (outcome.update) store.dispatch({ type: outcome.mode === "navigate" ? "navigate" : "set", update: outcome.update });
    for (const action of outcome.actions || []) store.dispatch(action);
    return getState().present !== before;
  }

  /**
   * Runs one command.
   * @param {string} name
   * @param {Record<string, any>} [args]
   * @param {{ onProgress?: (fraction: number) => void }} [extra]
   * @returns {Promise<any>} The command's result; edits add `changed`.
   */
  async function run(name, args = {}, extra = {}) {
    if (name === "undo" || name === "redo") return undoRedo(name, args || {});
    if (name === "run_commands") return runCommands(args?.steps, extra);
    const command = commandFor(name) || fail(`Unknown command "${name}".`);
    const outcome = await command.run(getState().present, args || {}, context(extra));
    if (command.kind === "read") return outcome.result;
    const changed = apply(outcome);
    return command.kind === "edit" ? { changed, ...outcome.result } : outcome.result;
  }

  function undoRedo(name, args) {
    const steps = Math.max(1, Math.min(200, Math.round(Number(args.steps) || 1)));
    let done = 0;
    for (; done < steps; done += 1) {
      const before = getState();
      store.dispatch({ type: name });
      if (getState() === before) break;
    }
    const history = historyForActiveFile(getState());
    return { [name === "undo" ? "undone" : "redone"]: done, can_undo: history.past.length > 0, can_redo: history.future.length > 0 };
  }

  /**
   * Several edits as one undo step; if one fails, none is applied.
   * @param {{ command?: string, tool?: string, args?: Record<string, any> }[]} steps
   */
  async function runCommands(steps, extra = {}) {
    if (!Array.isArray(steps) || !steps.length) fail("steps must be a non-empty list of { command, args }.");
    const start = getState().present;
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
    let changed = false;
    if (working !== start) {
      store.dispatch({ type: "set", update: () => working });
      changed = getState().present !== start;
    }
    return { changed, steps: results };
  }

  return {
    run,
    /** Whether a command (or undo/redo/run_commands) changes the editor state. */
    isEdit(name) {
      if (["undo", "redo", "run_commands"].includes(name)) return true;
      const kind = commandFor(name)?.kind;
      return kind === "edit" || kind === "file";
    },
    get state() {
      return getState();
    },
    get present() {
      return getState().present;
    }
  };
}
