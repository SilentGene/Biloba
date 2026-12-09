// The Biloba home page: switches between English and Simplified Chinese from the language menu
// in the top bar. The language chosen when the page starts is set by the inline script in
// index.html's <head>.

const STORAGE_KEY = "biloba-site-lang";
const toggle = document.getElementById("lang-switch");
const menu = document.getElementById("lang-options");
const options = [...menu.querySelectorAll("button[data-lang]")];

// Documentation links carry data-docs="<page>" and point at the English or Chinese docs.
function applyLanguage(lang) {
  const zh = lang === "zh";
  document.documentElement.classList.toggle("zh", zh);
  document.documentElement.lang = zh ? "zh-CN" : "en";
  for (const link of document.querySelectorAll("a[data-docs]")) {
    link.href = (zh ? "docs/zh_CN/" : "docs/") + link.dataset.docs;
  }
  for (const option of options) option.setAttribute("aria-checked", String(option.dataset.lang === lang));
}

function setMenuOpen(open) {
  menu.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  if (open) (options.find((o) => o.getAttribute("aria-checked") === "true") || options[0]).focus();
}

applyLanguage(document.documentElement.classList.contains("zh") ? "zh" : "en");

toggle.addEventListener("click", () => setMenuOpen(menu.hidden));

for (const option of options) {
  option.addEventListener("click", () => {
    applyLanguage(option.dataset.lang);
    try { localStorage.setItem(STORAGE_KEY, option.dataset.lang); } catch { /* storage may be unavailable */ }
    setMenuOpen(false);
    toggle.focus();
  });
}

// Close on a click elsewhere, on Escape, and move between options with the arrow keys.
document.addEventListener("click", (event) => {
  if (!menu.hidden && !event.target.closest(".lang-menu")) setMenuOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (menu.hidden) return;
  if (event.key === "Escape") {
    setMenuOpen(false);
    toggle.focus();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const index = options.indexOf(document.activeElement);
    options[(index + step + options.length) % options.length].focus();
  }
});
