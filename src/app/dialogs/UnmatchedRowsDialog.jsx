import { Modal } from "antd";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

// Lists dataset rows that matched nothing in the tree.
export function UnmatchedRowsDialog() {
  const { t } = useLanguage();
  const { setUnmatchedRowsDialog, unmatchedRowsDialog } = useAppContext();
  return (
    <Modal
      open={Boolean(unmatchedRowsDialog)}
      title={unmatchedRowsDialog ? t("Unmatched rows in “{name}”", { name: unmatchedRowsDialog.datasetName }) : t("Unmatched dataset rows")}
      footer={null}
      onCancel={() => setUnmatchedRowsDialog(null)}
    >
      {unmatchedRowsDialog && (
        <div className="dataset-warning">
          <p>{t("{count} rows could not be matched to the current tree:", { count: unmatchedRowsDialog.unmatched })}</p>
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
