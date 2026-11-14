import { NodeStyleDialog } from "../../ui/dialogs/NodeStyleDialog.jsx";
import { cladeKeyForNode } from "../../cladeAnnotations.js";
import { useAppContext } from "../AppContext.js";

// Connects the node style dialog to the app's style actions.
export function NodeStyleDialogHost() {
  const {
    applyBranchDraft,
    applyColoredStripDraft,
    applyLabelDraft,
    applyNodeDraft,
    applyRangeDraft,
    setCladeAnnotations,
    setStatus,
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
      onApplyCladeText={(draft) => {
        setCladeAnnotations((items) => [
          ...items.filter((item) => item.nodeId !== styleDialog.node.id),
          { ...draft, nodeId: styleDialog.node.id, cladeKey: cladeKeyForNode(styleDialog.node) }
        ]);
        setStyleDialog(null);
        setStatus("Updated collapsed triangle");
      }}
    />
  );
}
