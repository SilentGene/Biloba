import { EllipsisVertical } from "lucide-react";
import { MaskedIcon } from "../../ui/toolbar/controls.jsx";
import { useAppContext } from "../AppContext.js";
import { useLanguage } from "../../i18n.jsx";

function ToolIcon({ tool }) {
  if (tool.iconSrc) return <MaskedIcon className="menu-item-icon" src={tool.iconSrc} />;
  const Icon = tool.icon;
  return <Icon className="more-menu-icon" size={15} aria-hidden="true" />;
}

// The More button at the end of the toolbar, shown when the last tools do not fit (Toolbar).
// Its menu lists them in toolbar order: a plain tool is one row; a dropdown tool is a heading
// with its choices under it.
export function MoreTools({ tools }) {
  const { t } = useLanguage();
  const { openMenu, setOpenMenu } = useAppContext();
  const open = openMenu === "more";
  const label = t("More");

  function run(action) {
    setOpenMenu(null);
    action();
  }

  return (
    <div className="dropdown-tool more-tool" data-overflow-more>
      <button
        className={`tool-button ${open ? "active" : ""}`}
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpenMenu((value) => (value === "more" ? null : "more"))}
      >
        <EllipsisVertical size={18} />
        <span className="tool-label">
          <span className="tool-label-text">{label}</span>
        </span>
      </button>
      {open && (
        <div className="toolbar-menu more-menu" role="menu">
          {tools.map((tool) => (tool.items ? (
            <div key={tool.key} className="more-menu-group" role="group" aria-label={tool.label}>
              <div className={`more-menu-heading ${tool.disabled ? "disabled" : ""}`}>
                <ToolIcon tool={tool} />
                <span>{tool.label}</span>
              </div>
              {tool.items.map((item) => (
                <button
                  key={item.id}
                  className="toolbar-menu-item more-menu-choice"
                  role="menuitem"
                  title={item.title}
                  disabled={tool.disabled}
                  onClick={() => run(() => tool.onSelect(item.id))}
                >
                  <span className="toolbar-menu-item-main">
                    {item.iconSrc && <MaskedIcon className="menu-item-icon" src={item.iconSrc} />}
                    <span>
                      <strong>
                        {item.label}
                        {tool.selectedId === item.id && <span className="menu-check">{t("Selected")}</span>}
                      </strong>
                      {item.hint && <span className="menu-item-hint">{item.hint}</span>}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <button
              key={tool.key}
              className={`toolbar-menu-item more-menu-action ${tool.active ? "active" : ""}`}
              role="menuitem"
              disabled={tool.disabled}
              onClick={() => run(tool.onClick)}
            >
              <span className="toolbar-menu-item-main">
                <ToolIcon tool={tool} />
                <strong>{tool.label}</strong>
              </span>
            </button>
          )))}
        </div>
      )}
    </div>
  );
}
