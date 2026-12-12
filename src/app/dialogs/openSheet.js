import { summarizeDatasetMatches } from "../../datasets/matchSummary.js";
import { withDatasetData } from "../../datasets/formModel.js";
import { openDatasetSheet } from "./datasetSheet.js";
import { datasetEditableText, datasetWithEditedText, editableTomlValue } from "../../datasets/editing.js";
import { datasetRootByType } from "../../datasets/parse.js";
import { datasetTable, tomlTextBlock } from "../../datasets/toml.js";
import { upgradeLegacyTableHeader, splitDatasetRow } from "../../datasets/table.js";
import { parseAlignedFasta } from "../../datasets/msa.js";

export function openSheet(context, dataset) {
  openDatasetSheet(context, dataset, {
    matches: summarizeDatasetMatches,
    replaceBody: withDatasetData,
    editable: datasetEditableText,
    apply: datasetWithEditedText,
    value: editableTomlValue,
    roots: datasetRootByType,
    table: datasetTable,
    block: tomlTextBlock,
    upgrade: upgradeLegacyTableHeader,
    split: splitDatasetRow,
    fasta: parseAlignedFasta,
  });
}
