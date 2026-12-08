import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import translationsTsv from "./translations.tsv?raw";
import { parseTranslationsTsv, setCurrentLanguage, setTranslations, sourceLanguage, translate } from "./i18nCore.js";

export { msg, t, translateOptions } from "./i18nCore.js";

const storageKey = "biloba.language";

export const languageOptions = [
  { id: "en", label: "English" },
  { id: "zh-CN", label: "简体中文" },
  { id: "zh-TW", label: "繁體中文" },
  { id: "ja", label: "日本語" },
  { id: "ko", label: "한국어" },
  { id: "es", label: "Español" },
  { id: "fr", label: "Français" },
  { id: "de", label: "Deutsch" }
];

setTranslations(parseTranslationsTsv(translationsTsv).dictionaries);

function initialLanguage() {
  const saved = window.localStorage.getItem(storageKey);
  const language = languageOptions.some((option) => option.id === saved) ? saved : sourceLanguage;
  setCurrentLanguage(language);
  return language;
}

const LanguageContext = createContext(null);

// Only text passed to t() is translated (keys are the English text, rows in translations.tsv).
// Components take t from useLanguage() so they render again when the language changes; plain modules
// import t from i18nCore.js, which uses the language current at the time of the call.
export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(initialLanguage);

  const setLanguage = (nextLanguage) => {
    if (!languageOptions.some((option) => option.id === nextLanguage)) return;
    window.localStorage.setItem(storageKey, nextLanguage);
    setCurrentLanguage(nextLanguage);
    setLanguageState(nextLanguage);
  };

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = language === sourceLanguage ? "Biloba" : `Biloba · ${languageOptions.find((option) => option.id === language)?.label}`;
  }, [language]);

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: (key, values) => translate(language, key, values)
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}

/**
 * Fills {name} placeholders of an already translated text with React elements, for sentences that
 * contain links, buttons or bold numbers: rich(t(text), { total: <strong>3</strong> }).
 * @param {string} text
 * @param {Record<string, React.ReactNode>} values
 */
export function rich(text, values) {
  return text.split(/(\{\w+\})/g).map((part, index) => {
    const name = part.match(/^\{(\w+)\}$/)?.[1];
    if (!name || !(name in values)) return part;
    return <React.Fragment key={index}>{values[name]}</React.Fragment>;
  });
}
