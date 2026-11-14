import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import translationsTsv from "./translations.tsv?raw";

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

function parseTranslationsTsv(source) {
  const [headerLine = "", ...dataLines] = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  const languages = headerLine.split("\t").map((value) => value.trim());
  const dictionaries = Object.fromEntries(languages.slice(1).map((language) => [language, {}]));
  const seen = new Set();

  dataLines.forEach((line, rowIndex) => {
    if (!line.trim()) return;
    const cells = line.split("\t");
    const english = cells[0]?.trim();
    if (!english) return;
    if (seen.has(english)) {
      console.warn(`Duplicate English translation key on TSV row ${rowIndex + 2}: ${english}`);
    }
    seen.add(english);
    languages.slice(1).forEach((language, columnIndex) => {
      const translation = cells[columnIndex + 1]?.trim();
      if (translation) dictionaries[language][english] = translation;
    });
  });

  return dictionaries;
}

const messages = parseTranslationsTsv(translationsTsv);
const caseInsensitiveMessages = Object.fromEntries(
  Object.entries(messages).map(([language, dictionary]) => {
    const index = new Map();
    Object.entries(dictionary).forEach(([key, translation]) => {
      const normalizedKey = key.toLocaleLowerCase("en");
      const existing = index.get(normalizedKey);
      if (existing && existing !== translation) {
        console.warn(`Translation keys differ only by case for ${language}: ${key}`);
        return;
      }
      index.set(normalizedKey, translation);
    });
    return [language, index];
  })
);

function initialLanguage() {
  const saved = window.localStorage.getItem(storageKey);
  if (languageOptions.some((option) => option.id === saved)) return saved;
  return "en";
}

function interpolate(template, values = {}) {
  return template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? `{${key}}`);
}

function translateValue(value, language) {
  if (language === "en" || !value) return value;
  const dictionary = messages[language] || {};
  if (dictionary[value]) return dictionary[value];
  const normalizedValue = value.toLocaleLowerCase("en");
  const caseInsensitiveTranslation = caseInsensitiveMessages[language]?.get(normalizedValue);
  if (caseInsensitiveTranslation) return caseInsensitiveTranslation;
  for (const [source, target] of Object.entries(dictionary)) {
    if (!source.includes("{value}")) continue;
    const [prefix, suffix = ""] = source.split("{value}");
    const normalizedPrefix = prefix.toLocaleLowerCase("en");
    const normalizedSuffix = suffix.toLocaleLowerCase("en");
    if (!normalizedValue.startsWith(normalizedPrefix) || !normalizedValue.endsWith(normalizedSuffix)) continue;
    return target.replace("{value}", value.slice(prefix.length, value.length - suffix.length || undefined));
  }
  return value;
}

const LanguageContext = createContext(null);
const textOriginals = new WeakMap();
const textApplied = new WeakMap();
const attributeOriginals = new WeakMap();
const attributeApplied = new WeakMap();
const translatedAttributes = ["aria-label", "title", "placeholder"];

function shouldSkipElement(node) {
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  return !element || Boolean(element.closest("[data-i18n-skip], .cm-editor, .cm-content, script, style"));
}

function translateNode(node, language) {
  if (shouldSkipElement(node)) return;
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.parentElement?.closest("textarea, input")) return;
    const current = node.nodeValue;
    if (!current?.trim()) return;
    const previousApplied = textApplied.get(node);
    if (!textOriginals.has(node) || (previousApplied !== undefined && current !== previousApplied)) textOriginals.set(node, current);
    const original = textOriginals.get(node);
    const leading = original.match(/^\s*/)?.[0] || "";
    const trailing = original.match(/\s*$/)?.[0] || "";
    const translated = `${leading}${translateValue(original.trim(), language)}${trailing}`;
    textApplied.set(node, translated);
    if (current !== translated) node.nodeValue = translated;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const originals = attributeOriginals.get(node) || {};
  const applied = attributeApplied.get(node) || {};
  translatedAttributes.forEach((attribute) => {
    if (!node.hasAttribute(attribute)) return;
    const current = node.getAttribute(attribute);
    if (!(attribute in originals) || (attribute in applied && current !== applied[attribute])) originals[attribute] = current;
    const translated = translateValue(originals[attribute], language);
    applied[attribute] = translated;
    if (current !== translated) node.setAttribute(attribute, translated);
  });
  attributeOriginals.set(node, originals);
  attributeApplied.set(node, applied);
  if (node.matches("textarea, input")) return;
  node.childNodes.forEach((child) => translateNode(child, language));
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(initialLanguage);

  const setLanguage = (nextLanguage) => {
    if (!languageOptions.some((option) => option.id === nextLanguage)) return;
    window.localStorage.setItem(storageKey, nextLanguage);
    setLanguageState(nextLanguage);
  };

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = language === "en" ? "Biloba" : `Biloba · ${languageOptions.find((option) => option.id === language)?.label}`;
    const root = document.getElementById("root");
    if (!root) return undefined;
    translateNode(root, language);
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === "characterData") translateNode(mutation.target, language);
        mutation.addedNodes.forEach((node) => translateNode(node, language));
        if (mutation.type === "attributes") translateNode(mutation.target, language);
      });
    });
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: translatedAttributes });
    return () => observer.disconnect();
  }, [language]);

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: (key, values) => interpolate(translateValue(key, language), values)
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}
