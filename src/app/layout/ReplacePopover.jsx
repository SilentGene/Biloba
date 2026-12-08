import { Regex, X } from "lucide-react";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

// Find and replace for leaf labels.
export function ReplacePopover() {
  const { t } = useLanguage();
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
      aria-label={t("Replace leaf labels")}
    >
      <button
        type="button"
        className="replace-popover-close"
        aria-label={t("Close replace")}
        title={t("Close")}
        onClick={closeReplacePopover}
      >
        <X size={15} />
      </button>
      <label>
        <span>{t("Find")}</span>
        <input
          value={replaceDraft.find}
          placeholder={replaceDraft.regex ? t("Regular expression") : t("Label text")}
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
        <span>{t("Replace with")}</span>
        <input
          value={replaceDraft.replacement}
          placeholder={t("Target label")}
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
          title={t("Use regular expression")}
          onClick={() => {
            setReplaceDraft((value) => ({ ...value, regex: !value.regex }));
            setReplaceCursorId(null);
          }}
        >
          <Regex size={16} />
        </button>
        <button type="button" className="replace-action" onClick={replaceNextTipLabel}>
          {t("Replace")}
        </button>
        <button type="button" className="replace-action primary" onClick={replaceAllTipLabels}>
          {t("Replace All")}
        </button>
      </div>
    </div>
  );
}
