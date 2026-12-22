// The scale meant by a typed zoom percentage ("150", "150%", "87.5 %", also full-width digits),
// or null when it is not a positive number.
export function parseZoomText(text) {
  const match = /^(\d+(?:\.\d*)?|\.\d+)\s*%?$/.exec(String(text).normalize("NFKC").trim());
  const percent = match ? Number(match[1]) : 0;
  return percent > 0 && Number.isFinite(percent) ? percent / 100 : null;
}
