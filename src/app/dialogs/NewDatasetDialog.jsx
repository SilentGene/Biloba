import { useEffect, useState } from "react";
import { Input, Modal } from "antd";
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

// "New dataset": pick a type and a name, then fill in the table.
export function NewDatasetDialog() {
  const { language, t } = useLanguage();
  const { newDatasetOpen, openNewDatasetSheet, setNewDatasetOpen } = useAppContext();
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

  return (
    <Modal
      className="new-dataset-modal"
      title={t("New dataset")}
      open={newDatasetOpen}
      width={760}
      okText={t("Create")}
      cancelText={t("Cancel")}
      okButtonProps={{ disabled: !name.trim() }}
      onOk={create}
      onCancel={() => setNewDatasetOpen(false)}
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
                  <small>{guide.types[type].summary}</small>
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
