import { Upload } from "lucide-react";

// Shown over the canvas or the start screen while files are dragged over it.
// The parent adds the "dataset-drag-active" class to make it visible.
export function DropOverlay({ active, title, hint }) {
  return (
    <div className="dataset-drop-overlay" aria-hidden={!active}>
      <div>
        <span className="drop-overlay-icon">
          <Upload size={22} />
        </span>
        <strong>{title}</strong>
        <span>{hint}</span>
      </div>
    </div>
  );
}
