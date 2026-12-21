import { useMemo } from "react";
import { plainLabelText } from "../../../model/labelMarkup.js";
import { labelTextFromStyle, mergeDefinedStyleEntries } from "../../../model/styles.js";
import { nodeLabelValue as nodeLabelValueFor } from "../../../model/tree.js";
import { buildStyleIndex, stylesForNodes } from "../styleIndex.js";

// Which branch, label and node styles apply to each node.
// nodeValueContext: node ages and decimals for branch labels (model/tree.js NodeValueContext).
export function useStyleLookup({ branchStyles, labelStyles, leaves, nodeMeta, nodeStyles, nodeValueContext, outer, radialLayoutScale, settings }) {
  const branchIndex = useMemo(() => buildStyleIndex(branchStyles, nodeMeta), [branchStyles, nodeMeta]);
  const tipLabelIndex = useMemo(
    () => buildStyleIndex(labelStyles, nodeMeta, (style) => (style.kind || "tip") === "tip"),
    [labelStyles, nodeMeta]
  );
  const branchLabelIndex = useMemo(
    () => buildStyleIndex(labelStyles, nodeMeta, (style) => style.kind === "branch"),
    [labelStyles, nodeMeta]
  );
  const nodeIndex = useMemo(() => buildStyleIndex(nodeStyles, nodeMeta), [nodeStyles, nodeMeta]);

  function branchStyleForLink(link) {
    const matches = stylesForNodes(branchIndex, [link.childId, link.nodeId]);
    return matches.length ? matches[matches.length - 1] : null;
  }

  function labelStyleForNode(nodeId, kind) {
    if (kind === "branch") return mergeDefinedStyleEntries(stylesForNodes(branchLabelIndex, [nodeId], false));
    if (kind !== "tip") return null;
    return mergeDefinedStyleEntries(stylesForNodes(tipLabelIndex, [nodeId]));
  }

  const maxLeafLabelWidth = settings.showLabels
    ? Math.max(0, ...leaves.filter((leaf) => !leaf.collapsed).map((leaf) => {
        const style = labelStyleForNode(leaf.id, "tip");
        const label = plainLabelText(labelTextFromStyle(style, leaf.name || leaf.id));
        const size = style?.size ?? settings.labelSize * (style?.sizeFactor || 1);
        return Math.max(36, label.length * size * 0.58);
      }))
    : 0;

  const labelRadius = outer + 18;

  const radialDatasetBaseRadius = labelRadius
    + Math.max(0, settings.labelShift)
    + (settings.showLabels ? (maxLeafLabelWidth + 14) / radialLayoutScale : -8);

  const datasetTrackBaseRadius = radialDatasetBaseRadius;

  function explicitNodeStyleForNode(nodeId) {
    return mergeDefinedStyleEntries(stylesForNodes(nodeIndex, [nodeId]));
  }

  function nodeLabelValue(meta) {
    if (!meta) return null;
    return nodeLabelValueFor(meta.node, settings.nodeLabelSource, nodeValueContext || { decimals: settings.nodeLabelDecimals });
  }

  function shouldDrawNodeLabel(meta) {
    const value = nodeLabelValue(meta);
    if (!value?.text || !meta.node.children.length) return false;
    if (value.numeric === null) return true;
    return value.numeric >= settings.nodeLabelMin && value.numeric <= settings.nodeLabelMax;
  }

  return {
    branchStyleForLink, datasetTrackBaseRadius, explicitNodeStyleForNode, labelRadius,
    labelStyleForNode, nodeLabelValue, shouldDrawNodeLabel
  };
}
