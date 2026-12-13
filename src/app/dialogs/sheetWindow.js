import { t } from "../../i18nCore.js";

// Position the native dialog itself, leaving the table free to handle selection and scrolling.
export function sheetWindow(dialog) {
  const bar = document.createElement("div");
  bar.className = "sheet-titlebar";
  const title = document.createElement("h2");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.textContent = t("Compact view");
  bar.append(title, toggle);
  let drag = null;

  function place(x, y) {
    const left = Math.max(8, Math.min(x, window.innerWidth - dialog.offsetWidth - 8));
    const top = Math.max(8, Math.min(y, window.innerHeight - dialog.offsetHeight - 8));
    Object.assign(dialog.style, { margin: "0", inset: "auto", left: left + "px", top: top + "px" });
  }

  toggle.onclick = () => {
    const compact = dialog.classList.toggle("sheet-compact");
    toggle.textContent = compact ? t("Full view") : t("Compact view");
    if (compact) place(12, (window.innerHeight - dialog.offsetHeight) / 2);
    else dialog.removeAttribute("style");
  };
  bar.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary || event.target.closest("button")) return;
    const rect = dialog.getBoundingClientRect();
    drag = { id: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    bar.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  bar.onpointermove = (event) => {
    if (drag?.id === event.pointerId) place(event.clientX - drag.dx, event.clientY - drag.dy);
  };
  bar.onlostpointercapture = bar.onpointercancel = bar.onpointerup = () => { drag = null; };
  const constrain = () => {
    if (!dialog.open || !dialog.style.left) return;
    const rect = dialog.getBoundingClientRect();
    place(rect.left, rect.top);
  };
  const observer = new ResizeObserver(constrain);
  observer.observe(dialog);
  window.addEventListener("resize", constrain);
  dialog.addEventListener("close", () => {
    observer.disconnect();
    window.removeEventListener("resize", constrain);
  }, { once: true });

  return (text, allowCompact = true) => {
    title.textContent = text;
    toggle.hidden = !allowCompact;
    return bar;
  };
}
