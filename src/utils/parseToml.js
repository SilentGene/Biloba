import { parse } from "smol-toml";

// smol-toml's tables have no prototype, so String(table) throws. A setting written as a table by
// mistake would then stop the drawing; with ordinary objects it is just an unknown value.
function ordinary(value) {
  if (Array.isArray(value)) return value.map(ordinary);
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, ordinary(item)]));
}

/**
 * Parse TOML text; throws smol-toml's TomlError.
 * @param {string} text
 * @returns {any}
 */
export function parseToml(text) {
  return ordinary(parse(text));
}
