// Fixed facts about the app shown in its dialogs and menus.

export const pruneModes = [
  { id: "tips", label: "By tip count", hint: "Keep an exact number of tips" },
  { id: "percent", label: "By tree length", hint: "Keep a percentage of the original total branch length" }
];

export const currentYear = new Date().getFullYear();

export function currentPlatformName() {
  const platform = navigator.userAgentData?.platform || navigator.platform || "Unknown platform";
  if (/win/i.test(platform)) return "Windows";
  if (/mac/i.test(platform)) return "macOS";
  if (/linux/i.test(platform)) return "Linux";
  return platform;
}
