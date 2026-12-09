import {
  BookOpen,
  Bot,
  Check,
  ChevronRight,
  Database,
  Info,
  Languages,
  RotateCw,
  Settings
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { IconButton } from "./controls.jsx";
import { languageOptions, msg, useLanguage } from "../../i18n.jsx";
import { documentationPage } from "../../desktopApi.js";

export const preferenceMenuItems = [
  { id: "documentation", label: msg("Documentation"), icon: BookOpen },
  { id: "dataset-guide", label: msg("Dataset guide"), icon: Database },
  { id: "ai-connection", label: msg("AI connection"), icon: Bot },
  { id: "language", label: msg("Language"), icon: Languages },
  { id: "updates", label: msg("Check for Updates"), icon: RotateCw },
  { id: "about", label: msg("About Biloba"), icon: Info }
];

// How long the Language submenu stays open while the pointer, after leaving the Language item,
// rests or moves toward the submenu over other items.
const SUBMENU_CLOSE_DELAY = 300;

// Whether point p lies in the triangle a, b, c.
function inTriangle(p, a, b, c) {
  const side = (u, v, w) => (u.x - w.x) * (v.y - w.y) - (v.x - w.x) * (u.y - w.y);
  const d1 = side(p, a, b);
  const d2 = side(p, b, c);
  const d3 = side(p, c, a);
  const negative = d1 < 0 || d2 < 0 || d3 < 0;
  const positive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(negative && positive);
}

// Keeps the Language submenu open while the pointer travels from the Language item to it,
// even across the gap or the neighbouring items ("menu aim"): leaving the item closes the
// submenu only once the pointer heads elsewhere or stops for SUBMENU_CLOSE_DELAY.
function useSubmenuAim(menuOpen) {
  const [open, setOpen] = useState(false);
  const itemRef = useRef(null);
  const submenuRef = useRef(null);
  const timerRef = useRef(0);
  const openRef = useRef(false);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const clearTimer = useCallback(() => {
    window.clearTimeout(timerRef.current);
    timerRef.current = 0;
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      setOpen(false);
      return undefined;
    }
    let last = null;
    const onMove = (event) => {
      const point = { x: event.clientX, y: event.clientY };
      const previous = last;
      last = point;
      const item = itemRef.current;
      if (item?.contains(event.target)) {
        clearTimer();
        setOpen(true);
        return;
      }
      const submenu = submenuRef.current;
      if (!openRef.current || !submenu || !previous) return;
      const rect = submenu.getBoundingClientRect();
      const towardSubmenu = point.x >= previous.x && inTriangle(
        point,
        previous,
        { x: rect.left, y: rect.top },
        { x: rect.left, y: rect.bottom }
      );
      clearTimer();
      if (towardSubmenu) {
        timerRef.current = window.setTimeout(() => setOpen(false), SUBMENU_CLOSE_DELAY);
      } else {
        setOpen(false);
      }
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      clearTimer();
    };
  }, [menuOpen, clearTimer]);

  return { open, setOpen, itemRef, submenuRef };
}

export function PreferencesMenu({ open, onToggle, onAbout, onAiConnection, onDatasetGuide, onUpdates }) {
  const { language, setLanguage, t } = useLanguage();
  const submenu = useSubmenuAim(open);

  return (
    <div className="preferences-menu-wrap">
      <IconButton icon={Settings} label={t("Preferences")} onClick={onToggle} />
      {open && (
        <div className="preferences-menu" role="menu" aria-label={t("Preferences")}>
          {preferenceMenuItems.map(({ id, label, icon: Icon }) => id === "language" ? (
            <div
              className={`preferences-language-item${submenu.open ? " open" : ""}`}
              key={id}
              ref={submenu.itemRef}
            >
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={submenu.open}
                onClick={() => submenu.setOpen(true)}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{t(label)}</span>
                <ChevronRight className="preferences-menu-chevron" size={14} aria-hidden="true" />
              </button>
              <div className="language-submenu" role="menu" aria-label={t("Language")} ref={submenu.submenuRef}>
                {languageOptions.map((option) => (
                  <button
                    key={option.id}
                    className="language-option"
                    type="button"
                    role="menuitemradio"
                    aria-checked={language === option.id}
                    onClick={() => {
                      setLanguage(option.id);
                      onToggle();
                    }}
                  >
                    <span lang={option.id}>{option.label}</span>
                    {language === option.id && <Check className="language-option-check" size={15} aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              key={id}
              type="button"
              role="menuitem"
              onClick={id === "about" ? onAbout
                : id === "dataset-guide" ? onDatasetGuide
                  : id === "ai-connection" ? onAiConnection
                  : id === "updates" ? onUpdates
                    : id === "documentation" ? () => {
                      onToggle();
                      window.biloba?.openProjectPage?.(documentationPage(language));
                    }
                      : undefined}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{t(label)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
