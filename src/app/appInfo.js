import { msg, t } from "../i18nCore.js";
// Fixed facts about the app shown in its dialogs and menus.

export const pruneModes = [
  { id: "tips", label: msg("By tip count"), hint: msg("Keep an exact number of tips") },
  { id: "percent", label: msg("By tree length"), hint: msg("Keep a percentage of the original total branch length") }
];

export const currentYear = new Date().getFullYear();

export function currentPlatformName() {
  const platform = navigator.userAgentData?.platform || navigator.platform || t("Unknown platform");
  if (/win/i.test(platform)) return "Windows";
  if (/mac/i.test(platform)) return "macOS";
  if (/linux/i.test(platform)) return "Linux";
  return platform;
}
