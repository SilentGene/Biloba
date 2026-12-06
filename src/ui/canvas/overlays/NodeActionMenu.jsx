import {
  Copy,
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

// The node menu: copy, collapse, rotate, reroot, prune and style actions.
export function NodeActionMenu() {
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
          onCopy={() => copyNodeMenuText(menuTitle, `Copied ${menuTitle}`)}
        />
      )}
      {nodeMenu.source === "leaf-label" && (
        <NodeMenuButton icon={Type} label="Edit leaf text" onClick={() => chooseNodeMenuAction({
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
              label="Copy descendant leaf labels"
              onCopy={() => copyNodeMenuText(
                leafLabelsInClade(menuMeta.node.collapsedSnapshot || menuMeta.node).join("\n"),
                `Copied ${menuMeta.leafCount} leaf labels`
              )}
            />
            <NodeMenuButton imageSrc="./tool-icons/icon-edit_collapse_triangle.svg" label="Edit collapse triangle" onClick={() => chooseNodeMenuAction("clade-text")} />
            </>
          )}
          <span>Structure editing</span>
          <NodeMenuButton iconSrc="./tool-icons/icon-collapse.svg" label={menuMeta.node.collapsed ? "Expand Clade" : "Collapse clade"} onClick={() => chooseNodeMenuAction("collapse")} />
          <NodeMenuButton iconSrc="./tool-icons/icon-rotate-children.svg" label="Rotate children" onClick={() => chooseNodeMenuAction("rotate")} />
          <NodeMenuButton icon={GitFork} iconSrc="./tool-icons/icon-reroot.svg" label="Reroot here" onClick={() => chooseNodeMenuAction("reroot")} />
          <NodeMenuButton iconSrc="./tool-icons/icon-prune-node.svg" label="Prune node" onClick={() => chooseNodeMenuAction("prune")} />
        </>
      )}
      <span>Style editing</span>
      {nodeMenu.source !== "leaf-label" && (
        <>
          <div className={`node-menu-submenu ${["ranges", "existing-ranges"].includes(activeNodeSubmenu) ? "active" : ""}`} data-node-submenu="ranges">
            <NodeMenuButton imageSrc="./tool-icons/icon-colored-ranges.svg" label="Colored ranges" hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "ranges" ? null : "ranges")} />
            <div className="node-menu-popout">
              <NodeMenuButton icon={PlusCircle} label="Create a new range" onClick={() => chooseNodeMenuAction("create-colored-range")} />
              {coloredRanges.length > 0 && (
                <div className={`node-menu-submenu ${activeNodeSubmenu === "existing-ranges" ? "active" : ""}`} data-node-submenu="existing-ranges">
                  <NodeMenuButton icon={Tags} label="Add to Range" hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "existing-ranges" ? "ranges" : "existing-ranges")} />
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
            <NodeMenuButton imageSrc="./tool-icons/icon-colored-strip.svg" label="Colored strips" hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "strips" ? null : "strips")} />
            <div className="node-menu-popout">
              <NodeMenuButton icon={PlusCircle} label="Create a new strip" onClick={() => chooseNodeMenuAction("create-colored-strip")} />
            </div>
          </div>
          <div className={`node-menu-submenu ${activeNodeSubmenu === "branches" ? "active" : ""}`} data-node-submenu="branches">
            <NodeMenuButton imageSrc="./tool-icons/icon-title-branch.svg" label="Branches" hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "branches" ? null : "branches")} />
            <div className="node-menu-popout">
              <NodeMenuButton icon={GitBranch} label="This node" onClick={() => chooseNodeMenuAction({ type: "branch-style", scope: "node" })} />
              <NodeMenuButton icon={GitBranch} label="Whole clade" onClick={() => chooseNodeMenuAction({ type: "branch-style", scope: "clade" })} />
            </div>
          </div>
        </>
      )}
      {!menuMeta.node.children.length && !menuMeta.node.collapsed ? (
        <>
          <NodeMenuButton imageSrc="./tool-icons/icon-leaf-label.svg" label="Leaf Label" onClick={() => chooseNodeMenuAction({ type: "label-style", scope: "node", kind: "tip" })} />
          {nodeMenu.source !== "leaf-label" && (
            <NodeMenuButton imageSrc="./tool-icons/icon-node.svg" label="Nodes" onClick={() => chooseNodeMenuAction({ type: "node-style", scope: "node" })} />
          )}
        </>
      ) : (
        <>
          <NodeMenuButton imageSrc="./tool-icons/icon-leaf-label.svg" label="Leaf labels" onClick={() => chooseNodeMenuAction({ type: "label-style", scope: "clade", kind: "tip" })} />
          <div className={`node-menu-submenu ${activeNodeSubmenu === "nodes" ? "active" : ""}`} data-node-submenu="nodes">
            <NodeMenuButton imageSrc="./tool-icons/icon-node.svg" label="Nodes" hasSubmenu onClick={() => setActiveNodeSubmenu((value) => value === "nodes" ? null : "nodes")} />
            <div className="node-menu-popout">
              <NodeMenuButton icon={Palette} label="This node" onClick={() => chooseNodeMenuAction({ type: "node-style", scope: "node" })} />
              <NodeMenuButton icon={Palette} label="All nodes in this clade" onClick={() => chooseNodeMenuAction({ type: "node-style", scope: "clade" })} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
