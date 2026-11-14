import { useCanvasContext } from "../CanvasContext.js";

// The small form for setting the scale bar length.
export function ScaleBarMenu() {
  const { applyScaleBarDraft, resetScaleBarValue, scaleMenu, setScaleMenu, viewHeight, viewWidth } = useCanvasContext();
  return (
    <form
      className="scale-menu"
      style={{ left: `${(scaleMenu.x / viewWidth) * 100}%`, top: `${(scaleMenu.y / viewHeight) * 100}%` }}
      onSubmit={applyScaleBarDraft}
    >
      <label>
        <span>Scale value</span>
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
        <button type="button" onClick={resetScaleBarValue}>Auto</button>
        <button type="submit">Apply</button>
      </div>
    </form>
  );
}
