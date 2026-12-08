import { DropdownTool, ToolButton } from "../../ui/toolbar/controls.jsx";
import { useAppContext } from "../AppContext.js";

// One tool of useToolbarTools drawn as a toolbar button; data-overflow-key lets
// useToolbarOverflow measure it.
export function ToolbarTool({ tool }) {
  const { openMenu, setOpenMenu } = useAppContext();
  if (tool.items) {
    return (
      <div className="toolbar-tool" data-overflow-key={tool.key}>
        <DropdownToolButton tool={tool} open={openMenu === tool.menu} setOpenMenu={setOpenMenu} />
      </div>
    );
  }
  return (
    <div className={tool.wrapperClassName || "toolbar-tool"} data-overflow-key={tool.key}>
      <ToolButton
        icon={tool.icon}
        iconSrc={tool.iconSrc}
        label={tool.label}
        active={tool.active}
        onClick={tool.onClick}
        disabled={tool.disabled}
      />
    </div>
  );
}

function DropdownToolButton({ tool, open, setOpenMenu }) {
  return (
    <DropdownTool
      icon={tool.icon}
      iconSrc={tool.iconSrc}
      label={tool.label}
      open={open}
      onToggle={() => setOpenMenu((value) => (value === tool.menu ? null : tool.menu))}
      items={tool.items}
      selectedId={tool.selectedId}
      onSelect={tool.onSelect}
      disabled={tool.disabled}
    />
  );
}
