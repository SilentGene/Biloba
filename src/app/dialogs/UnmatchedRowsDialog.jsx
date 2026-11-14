import { Modal } from "antd";
import { useAppContext } from "../AppContext.js";

// Lists dataset rows that matched nothing in the tree.
export function UnmatchedRowsDialog() {
  const { setUnmatchedRowsDialog, unmatchedRowsDialog } = useAppContext();
  return (
    <Modal
      open={Boolean(unmatchedRowsDialog)}
      title={unmatchedRowsDialog ? `Unmatched rows in “${unmatchedRowsDialog.datasetName}”` : "Unmatched dataset rows"}
      footer={null}
      onCancel={() => setUnmatchedRowsDialog(null)}
    >
      {unmatchedRowsDialog && (
        <div className="dataset-warning">
          <p>{unmatchedRowsDialog.unmatched} rows could not be matched to the current tree:</p>
          <ul>
            {unmatchedRowsDialog.unmatchedRows.map((row, index) => (
              <li key={`${row.lineNumber ?? index}-${row.id || row.tipNode || "unknown"}`}>
                <code>{row.sourceLine || row.id || row.tipNode || "(empty row)"}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
