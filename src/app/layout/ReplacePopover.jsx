import { Regex, X } from "lucide-react";
import { useAppContext } from "../AppContext.js";

// Find and replace for leaf labels.
export function ReplacePopover() {
  const {
    closeReplacePopover,
    isReplacePopoverClosing,
    replaceAllTipLabels,
    replaceDraft,
    replaceNextTipLabel,
    setReplaceCursorId,
    setReplaceDraft
  } = useAppContext();
  return (
    <div
      className={`replace-popover ${isReplacePopoverClosing ? "closing" : "open"}`}
      role="dialog"
      aria-label="Replace leaf labels"
    >
      <button
        type="button"
        className="replace-popover-close"
        aria-label="Close replace"
        title="Close"
        onClick={closeReplacePopover}
      >
        <X size={15} />
      </button>
      <label>
        <span>Find</span>
        <input
          value={replaceDraft.find}
          placeholder={replaceDraft.regex ? "Regular expression" : "Label text"}
          autoComplete="off"
          onChange={(event) => {
            setReplaceDraft((value) => ({ ...value, find: event.target.value }));
            setReplaceCursorId(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") replaceNextTipLabel();
            if (event.key === "Escape") closeReplacePopover();
          }}
        />
      </label>
      <label>
        <span>Replace with</span>
        <input
          value={replaceDraft.replacement}
          placeholder="Target label"
          autoComplete="off"
          onChange={(event) => {
            setReplaceDraft((value) => ({ ...value, replacement: event.target.value }));
            setReplaceCursorId(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") replaceNextTipLabel();
            if (event.key === "Escape") closeReplacePopover();
          }}
        />
      </label>
      <div className="replace-actions">
        <button
          type="button"
          className={`regex-toggle ${replaceDraft.regex ? "active" : ""}`}
          aria-pressed={replaceDraft.regex}
          title="Use regular expression"
          onClick={() => {
            setReplaceDraft((value) => ({ ...value, regex: !value.regex }));
            setReplaceCursorId(null);
          }}
        >
          <Regex size={16} />
        </button>
        <button type="button" className="replace-action" onClick={replaceNextTipLabel}>
          Replace
        </button>
        <button type="button" className="replace-action primary" onClick={replaceAllTipLabels}>
          Replace All
        </button>
      </div>
    </div>
  );
}
