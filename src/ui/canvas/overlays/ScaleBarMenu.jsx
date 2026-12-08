import { useCanvasContext } from "../CanvasContext.js";
import { useLanguage } from "../../../i18n.jsx";

// The small form for setting the scale bar length.
export function ScaleBarMenu() {
  const { t } = useLanguage();
  const { applyScaleBarDraft, resetScaleBarValue, scaleMenu, setScaleMenu, viewHeight, viewWidth } = useCanvasContext();
  return (
    <form
      className="scale-menu"
      style={{ left: `${(scaleMenu.x / viewWidth) * 100}%`, top: `${(scaleMenu.y / viewHeight) * 100}%` }}
      onSubmit={applyScaleBarDraft}
    >
      <label>
        <span>{t("Scale value")}</span>
        <input
          autoFocus
          type="number"
          min="0"
          step="any"
          value={scaleMenu.draft}
          onChange={(event) => setScaleMenu((value) => value ? { ...value, draft: event.target.value } : value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setScaleMenu(null);
          }}
        />
      </label>
      <div className="scale-menu-actions">
        <button type="button" onClick={resetScaleBarValue}>{t("Auto")}</button>
        <button type="submit">{t("Apply")}</button>
      </div>
    </form>
  );
}
