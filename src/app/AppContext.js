import { createContext, useContext } from "react";

// Everything the app's regions (toolbar, sidebar, workspace, dialogs) read and call.
export const AppContext = createContext(null);

export function useAppContext() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useAppContext must be used inside AppContext.Provider");
  return value;
}
