import {
  Copy,
  ExternalLink,
  GitBranch,
  GitFork,
  Palette,
  PlusCircle,
  Tags,
  Type
} from "lucide-react";
import { CopyNodeMenuButton, NodeMenuButton, NodeMenuTitle } from "../NodeMenu.jsx";
import { labelTextFromStyle } from "../../../model/styles.js";
import { leafLabelsInClade } from "../../../model/tree.js";
import { useCanvasContext } from "../CanvasContext.js";
import { useLanguage } from "../../../i18n.jsx";

// The node menu: copy, collapse, rotate, reroot, prune and style actions.
export function NodeActionMenu() {
  const { t } = useLanguage();
  const {
    activeNodeSubmenu,
    chooseNodeMenuAction,
    coloredRanges,
    copyNodeMenuText,
    labelStyleForNode,
    menuMeta,
    menuTitle,
    nodeMenu,
    nodeMenuPosition,
    nodeMenuRef,
    setActiveNodeSubmenu,
    updateNodeSubmenu
  } = useCanvasContext();
  return (
    <div
      ref={nodeMenuRef}
      className="node-action-menu"
      onMouseOver={updateNodeSubmenu}
      onMouseLeave={() => setActiveNodeSubmenu(null)}
      onFocusCapture={updateNodeSubmenu}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActiveNodeSubmenu(null);
      }}
      style={{
        left: nodeMenuPosition?.left ?? nodeMenu.x,
        top: nodeMenuPosition?.top ?? nodeMenu.y
      }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {menuTitle.trim() && (
        <NodeMenuTitle
          title={menuTitle}
          onCopy={() => copyNodeMenuText(menuTitle, t("Copied {name}", { name: menuTitle }))}
        />
      )}
      {nodeMenu.source === "leaf-label" && (
        <NodeMenuButton icon={Type} label={t("Edit leaf text")} onClick={() => chooseNodeMenuAction({
          type: "text-only", kind: "tip",
          text: labelTextFromStyle(labelStyleForNode(menuMeta.node.id, "tip"), menuMeta.node.name || menuMeta.node.id)
        })} />
      )}
      {nodeMenu.source !== "leaf-label" && (
        <>
          {(menuMeta.node.children.length > 0 || menuMeta.node.collapsed) && (
            <>
            <CopyNodeMenuButton
              icon={Copy}
              label={t("Copy descendant leaf labels")}
              onCopy={() => copyNodeMenuText(
                leafLabelsInClade(menuMeta.node.collapsedSnapshot || menuMeta.node).join("\n"),
                t("Copied {count} leaf labels", { count: menuMeta.leafCount })
              )}
            />
            {leafLabelsInClade(menuMeta.node.collapsedSnapshot || menuMeta.node).length > 1 && (
              <NodeMenuButton icon={ExternalLink} label={t("Open clade in new tab")} onClick={() => chooseNodeMenuAction("open-clade")} />
            )}
            <NodeMenuButton imageSrc="./tool-icons/icon-edit_collapse_triangle.svg" label={t("Edit collapse triangle")} onClick={() => chooseNodeMenuAction("clade-text")} />
            </>
          )}
          <span>{t("Structure editing")}</span>
          <NodeMenuButton iconSrc="./tool-icons/icon-collapse.svg" label={menuMeta.node.collapsed ? t("Expand Clade") : t("Collapse clade")} onClick={() => chooseNodeMenuAction("collapse")} />
          <NodeMenuButton iconSrc="./tool-icons/icon-rotate-children.svg" label={t("Rotate children")} onClick={() => chooseNodeMenuAction("rotate")} />
          <NodeMenuButton icon={GitFork} iconSrc="./tool-icons/icon-reroot.svg" label={t("Reroot here")} onClick={() => chooseNodeMenuAction("reroot")} />
          <NodeMenuButton iconSrc="./tool-icons/icon-prune-node.svg" label={t("Prune node")} onClick={() => chooseNodeMenuAction("prune")} />
        </>
      )}
      <span>{t("Style editing")}</span>
      {nodeMenu.source !== "leaf-label" && (
        <>
          <div className={`node-menu-submenu ${["ranges", "existing-ranges"].includes(activeNodeSubmenu) ? "active" : ""}`} data-node-submenu="ranges">
            <NodeMenuButton imageSrc="./tool-icons/icon-colored-ranges.svg" label={t("Colored ranges")} hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "ranges" ? null : "ranges")} />
            <div className="node-menu-popout">
              <NodeMenuButton icon={PlusCircle} label={t("Create a new range")} onClick={() => chooseNodeMenuAction("create-colored-range")} />
              {coloredRanges.length > 0 && (
                <div className={`node-menu-submenu ${activeNodeSubmenu === "existing-ranges" ? "active" : ""}`} data-node-submenu="existing-ranges">
                  <NodeMenuButton icon={Tags} label={t("Add to Range")} hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "existing-ranges" ? "ranges" : "existing-ranges")} />
                  <div className="node-menu-popout">
                    {coloredRanges.map((range) => (
                      <NodeMenuButton
                        key={range.id}
                        icon={Tags}
                        label={range.label}
                        swatch={range.color}
                        onClick={() => chooseNodeMenuAction({ type: "add-colored-range", rangeId: range.id })}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className={`node-menu-submenu ${activeNodeSubmenu === "strips" ? "active" : ""}`} data-node-submenu="strips">
            <NodeMenuButton imageSrc="./tool-icons/icon-colored-strip.svg" label={t("Colored strips")} hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "strips" ? null : "strips")} />
            <div className="node-menu-popout">
              <NodeMenuButton icon={PlusCircle} label={t("Create a new strip")} onClick={() => chooseNodeMenuAction("create-colored-strip")} />
            </div>
          </div>
          <div className={`node-menu-submenu ${activeNodeSubmenu === "branches" ? "active" : ""}`} data-node-submenu="branches">
            <NodeMenuButton imageSrc="./tool-icons/icon-title-branch.svg" label={t("Branches")} hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "branches" ? null : "branches")} />
            <div className="node-menu-popout">
              <NodeMenuButton icon={GitBranch} label={t("This node")} onClick={() => chooseNodeMenuAction({ type: "branch-style", scope: "node" })} />
              <NodeMenuButton icon={GitBranch} label={t("Whole clade")} onClick={() => chooseNodeMenuAction({ type: "branch-style", scope: "clade" })} />
            </div>
          </div>
        </>
      )}
      {!menuMeta.node.children.length && !menuMeta.node.collapsed ? (
        <>
          <NodeMenuButton imageSrc="./tool-icons/icon-title-leaf_text.svg" label={t("Leaf Label")} onClick={() => chooseNodeMenuAction({ type: "label-style", scope: "node", kind: "tip" })} />
          {nodeMenu.source !== "leaf-label" && (
            <NodeMenuButton imageSrc="./tool-icons/icon-node.svg" label={t("Nodes")} onClick={() => chooseNodeMenuAction({ type: "node-style", scope: "node" })} />
          )}
        </>
      ) : (
        <>
          <NodeMenuButton imageSrc="./tool-icons/icon-title-leaf_text.svg" label={t("Leaf labels")} onClick={() => chooseNodeMenuAction({ type: "label-style", scope: "clade", kind: "tip" })} />
          <div className={`node-menu-submenu ${activeNodeSubmenu === "nodes" ? "active" : ""}`} data-node-submenu="nodes">
            <NodeMenuButton imageSrc="./tool-icons/icon-node.svg" label={t("Nodes")} hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "nodes" ? null : "nodes")} />
            <div className="node-menu-popout">
              <NodeMenuButton icon={Palette} label={t("This node")} onClick={() => chooseNodeMenuAction({ type: "node-style", scope: "node" })} />
              <NodeMenuButton icon={Palette} label={t("All nodes in this clade")} onClick={() => chooseNodeMenuAction({ type: "node-style", scope: "clade" })} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
