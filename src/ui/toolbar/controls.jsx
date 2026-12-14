import { ChevronDown, X } from "lucide-react";
import { useLanguage } from "../../i18n.jsx";

export function IconButton({ icon: Icon, label, onClick, variant = "default", disabled = false }) {
  return <button className={`icon-button ${variant === "plain" ? "plain" : ""}`} aria-label={label} title={label} onClick={onClick} disabled={disabled}><Icon size={17} /></button>;
}

export function ToolButton({ icon: Icon, iconSrc, label, onClick, active = false, disabled = false, suffix = false }) {
  return (
    <button className={`tool-button ${active ? "active" : ""}`} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {iconSrc ? <MaskedIcon className="tool-image-icon" src={iconSrc} /> : <Icon size={18} />}
      <span className="tool-label">
        <span className="tool-label-text">{label}</span>
        {suffix && <ChevronDown className="tool-chevron" size={11} aria-hidden="true" />}
      </span>
    </button>
  );
}

export function prepareMenuLabelScroll(event) {
  const label = event.currentTarget;
  const text = label.querySelector(".menu-item-label-text");
  if (!text) return;
  const distance = Math.min(0, label.clientWidth - text.scrollWidth);
  label.style.setProperty("--scroll-distance", `${distance}px`);
}

export function DropdownTool({ icon: Icon, iconSrc, label, open, onToggle, items, onSelect, onRemove, renderActions, selectedId, disabled = false, emptyText, menuClassName = "" }) {
  const { t } = useLanguage();
  const selectedItem = items.find((item) => item.id === selectedId);
  const buttonIconSrc = selectedItem?.iconSrc || iconSrc;

  return (
    <div className="dropdown-tool">
      <button className={`tool-button ${open ? "active" : ""}`} aria-label={label} title={label} aria-expanded={open} onClick={onToggle} disabled={disabled}>
        {buttonIconSrc ? <MaskedIcon className="tool-image-icon" src={buttonIconSrc} /> : <Icon size={18} />}
        <span className="tool-label">
          <span className="tool-label-text">{label}</span>
          <ChevronDown className="tool-chevron" size={11} aria-hidden="true" />
        </span>
      </button>
      {open && !disabled && (
        <div className={`toolbar-menu ${menuClassName}`.trim()} role="menu">
          {items.length ? items.map((item) => (
            <div key={item.id} className={`toolbar-menu-row ${onRemove ? "removable" : ""}`}>
              <button className="toolbar-menu-item" role="menuitem" title={item.title} onClick={() => onSelect(item.id)}>
                <span className="toolbar-menu-item-main">
                  {item.iconSrc && <MaskedIcon className="menu-item-icon" src={item.iconSrc} />}
                  <span>
                    <strong>
                      <span
                        className={`menu-item-label ${item.scrollLongLabel ? "scrollable" : ""}`}
                        style={item.scrollDuration ? { "--scroll-duration": item.scrollDuration } : undefined}
                        onMouseEnter={item.scrollLongLabel ? prepareMenuLabelScroll : undefined}
                      >
                        <span className="menu-item-label-text">{item.label}</span>
                      </span>
                      {selectedId === item.id && <span className="menu-check">{t("Selected")}</span>}
                    </strong>
                    {item.detail && <span className="menu-item-detail">{item.detail}</span>}
                    <span className="menu-item-hint">{item.extensions || item.hint}</span>
                  </span>
                </span>
              </button>
              {renderActions?.(item)}
              {onRemove && (
                <button
                  className="toolbar-menu-remove"
                  type="button"
                  aria-label={t("Remove {name} from recent files", { name: item.label })}
                  title={t("Remove from Recent")}
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove(item.id);
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          )) : (
            <div className="toolbar-menu-empty">{emptyText ?? t("No items")}</div>
          )}
        </div>
      )}
    </div>
  );
}

// Icon paths are relative to the page ("./tool-icons/…") so the app works under a sub-path
// (GitHub Pages serves it at /Biloba/). A url() in a CSS variable would resolve against the
// stylesheet in assets/ instead, so the path is made absolute against the page first.
function pageUrl(src) {
  return typeof document === "undefined" ? src : new URL(src, document.baseURI).href;
}

export function MaskedIcon({ className, src }) {
  return (
    <span
      className={`masked-icon ${className}`}
      style={{
        "--icon-mask": `url("${pageUrl(src)}")`
      }}
      aria-hidden="true"
    />
  );
}
