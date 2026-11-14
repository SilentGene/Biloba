import { createContext, useContext } from "react";

// What the node style dialog's forms read: the dialog, its draft and the apply actions.
export const NodeStyleDialogContext = createContext(null);

export function useNodeStyleDialogContext() {
  const value = useContext(NodeStyleDialogContext);
  if (!value) throw new Error("useNodeStyleDialogContext must be used inside NodeStyleDialogContext.Provider");
  return value;
}
