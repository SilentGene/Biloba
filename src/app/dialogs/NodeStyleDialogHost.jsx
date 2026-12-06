import { NodeStyleDialog } from "../../ui/dialogs/NodeStyleDialog.jsx";
import { useAppContext } from "../AppContext.js";

// Connects the node style dialog to the app's style actions.
export function NodeStyleDialogHost() {
  const {
    applyBranchDraft,
    applyCladeTextDraft,
    applyColoredStripDraft,
    applyLabelDraft,
    applyNodeDraft,
    applyRangeDraft,
    setStyleDialog,
    styleDialog
  } = useAppContext();
  return (
    <NodeStyleDialog
      dialog={styleDialog}
      onCancel={() => setStyleDialog(null)}
      onDraftChange={(patch) => setStyleDialog((value) => value ? { ...value, draft: { ...value.draft, ...patch } } : value)}
      onApplyRange={applyRangeDraft}
      onApplyStrip={applyColoredStripDraft}
      onApplyBranch={applyBranchDraft}
      onApplyLabel={applyLabelDraft}
      onApplyNode={applyNodeDraft}
      onApplyCladeText={applyCladeTextDraft}
    />
  );
}
