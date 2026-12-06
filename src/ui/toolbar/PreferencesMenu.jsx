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
import { IconButton } from "./controls.jsx";
import { languageOptions, useLanguage } from "../../i18n.jsx";
import { documentationPage } from "../../desktopApi.js";

export const preferenceMenuItems = [
  { id: "documentation", label: "Documentation", icon: BookOpen },
  { id: "dataset-guide", label: "Dataset guide", icon: Database },
  { id: "ai-connection", label: "AI connection", icon: Bot },
  { id: "language", label: "Language", icon: Languages },
  { id: "updates", label: "Check for Updates", icon: RotateCw },
  { id: "about", label: "About Biloba", icon: Info }
];

export function PreferencesMenu({ open, onToggle, onAbout, onAiConnection, onDatasetGuide }) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div className="preferences-menu-wrap">
      <IconButton icon={Settings} label={t("Preferences")} onClick={onToggle} />
      {open && (
        <div className="preferences-menu" role="menu" aria-label={t("Preferences")}>
          {preferenceMenuItems.map(({ id, label, icon: Icon }) => id === "language" ? (
            <div className="preferences-language-item" key={id}>
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
              >
                <Icon size={16} aria-hidden="true" />
                <span>{t(label)}</span>
                <ChevronRight className="preferences-menu-chevron" size={14} aria-hidden="true" />
              </button>
              <div className="language-submenu" role="menu" aria-label={t("Language")}>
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
