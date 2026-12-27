import { t } from "../i18nCore.js";

/**
 * The text of a caught error. Failed desktop commands reject with a plain string, which has no message.
 * @param {any} error
 * @returns {string}
 */
export function errorText(error) {
  return String(error?.message || error || t("Unknown error"));
}
