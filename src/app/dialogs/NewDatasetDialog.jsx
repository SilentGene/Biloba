import { useEffect, useState } from "react";
import { Button, Input, Modal } from "antd";
import { Database, FileInput } from "lucide-react";
import { msg, useLanguage } from "../../i18n.jsx";
import { DatasetTypeSymbol } from "../../ui/DatasetTypeSymbols.jsx";
import { datasetGuideText } from "../../ui/datasetGuide/guideContent.js";
import { sheetTypeOrder } from "../../datasets/columnSchema.js";
import { datasetTypeKind } from "../../io/projectDatasetTypes.js";
import { useAppContext } from "../AppContext.js";

const groups = [
  { kind: "tree", label: msg("Tree styles") },
  { kind: "track", label: msg("Tracks beside the leaves") },
  { kind: "time", label: msg("Time axis") }
];

// What each type is for, short enough to be read whole on its card (the guide's summary is the tooltip).
const typeHints = {
  leaf_label: msg("Color, resize or rename leaf labels"),
  node: msg("Mark leaves or nodes with symbols"),
  branch: msg("Color, dash or thicken branches"),
  colored_range: msg("Shade the area behind a clade"),
  colored_strip: msg("Mark groups with a strip or bracket"),
  heatmap: msg("Show values as colored cells"),
  bar: msg("Show values as bars"),
  binary: msg("Show which genes or traits are present"),
  gene_order: msg("Compare gene clusters as rows of arrows"),
  timescale: msg("Show geological periods on the time axis")
};

// "New dataset": pick a type and a name, then fill in the table; or import a dataset file instead.
export function NewDatasetDialog() {
  const { language, t } = useLanguage();
  const { newDatasetOpen, openDatasetFiles, openNewDatasetSheet, setDatasetGuideOpen, setNewDatasetOpen } = useAppContext();
  const guide = datasetGuideText(language);
  const [root, setRoot] = useState("colored_strip");
  const [name, setName] = useState("");
  const [named, setNamed] = useState(false);

  useEffect(() => {
    if (!newDatasetOpen) return;
    setRoot("colored_strip");
    setName(guide.types.colored_strip.name);
    setNamed(false);
  }, [guide, newDatasetOpen]);

  function choose(type) {
    setRoot(type);
    if (!named) setName(guide.types[type].name);
  }

  const create = () => {
    if (name.trim()) openNewDatasetSheet(root, name.trim());
  };

  const importFile = () => {
    setNewDatasetOpen(false);
    openDatasetFiles();
  };

  return (
    <Modal
      className="new-dataset-modal"
      title={t("New dataset")}
      open={newDatasetOpen}
      width={820}
      okText={t("Create")}
      cancelText={t("Cancel")}
      okButtonProps={{ disabled: !name.trim() }}
      onOk={create}
      onCancel={() => setNewDatasetOpen(false)}
      footer={(_, { OkBtn, CancelBtn }) => (
        <div className="new-dataset-footer">
          <Button icon={<FileInput size={15} />} onClick={importFile}>{t("Import dataset file…")}</Button>
          <Button icon={<Database size={15} />} onClick={() => setDatasetGuideOpen(true)}>{t("Dataset guide")}</Button>
          <CancelBtn />
          <OkBtn />
        </div>
      )}
      destroyOnHidden
    >
      <div className="new-dataset-body">
        {groups.map((group) => (
          <section key={group.kind} className="new-dataset-group">
            <h3>{t(group.label)}</h3>
            <div className="new-dataset-types" role="radiogroup" aria-label={t(group.label)}>
              {sheetTypeOrder.filter((type) => datasetTypeKind(type) === group.kind).map((type) => (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={root === type}
                  className={`new-dataset-type${root === type ? " is-selected" : ""}`}
                  title={guide.types[type].summary}
                  onClick={() => choose(type)}
                  onDoubleClick={() => { choose(type); if (name.trim() || !named) openNewDatasetSheet(type, (named ? name : guide.types[type].name).trim()); }}
                >
                  <span className="new-dataset-type-name"><DatasetTypeSymbol type={type} />{guide.types[type].name}</span>
                  <small>{t(typeHints[type])}</small>
                </button>
              ))}
            </div>
          </section>
        ))}
        <label className="new-dataset-name">
          <span>{t("Dataset name")}</span>
          <Input
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setNamed(true);
            }}
            onPressEnter={create}
          />
        </label>
      </div>
    </Modal>
  );
}
