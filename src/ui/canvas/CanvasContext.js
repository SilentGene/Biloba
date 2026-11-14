import { createContext, useContext } from "react";

// What the canvas overlays (tooltip, node menu, scale bar menu, legend frame) read from TreeCanvas.
export const CanvasContext = createContext(null);

export function useCanvasContext() {
  const value = useContext(CanvasContext);
  if (!value) throw new Error("useCanvasContext must be used inside CanvasContext.Provider");
  return value;
}
