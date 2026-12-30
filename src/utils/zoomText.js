// The scale meant by a typed zoom percentage ("150", "150%", "87.5 %", also full-width digits),
// or null when it is not a positive number.
export function parseZoomText(text) {
  const match = /^(\d+(?:\.\d*)?|\.\d+)\s*%?$/.exec(String(text).normalize("NFKC").trim());
  const percent = match ? Number(match[1]) : 0;
  return percent > 0 && Number.isFinite(percent) ? percent / 100 : null;
}

// The zoom as a percentage; below 10%, where whole numbers are too coarse, with two digits.
export function zoomText(scale) {
  const percent = scale * 100;
  return `${percent < 10 ? Number(percent.toPrecision(2)) : Math.round(percent)}%`;
}
