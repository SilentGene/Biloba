// The Biloba home page: switches between English and Simplified Chinese. The language chosen
// when the page starts is set by the inline script in index.html's <head>.

const STORAGE_KEY = "biloba-site-lang";

// Documentation links carry data-docs="<page>" and point at the English or Chinese docs.
function applyLanguage(lang) {
  const zh = lang === "zh";
  document.documentElement.classList.toggle("zh", zh);
  document.documentElement.lang = zh ? "zh-CN" : "en";
  for (const link of document.querySelectorAll("a[data-docs]")) {
    link.href = (zh ? "docs/zh_CN/" : "docs/") + link.dataset.docs;
  }
}

applyLanguage(document.documentElement.classList.contains("zh") ? "zh" : "en");

document.getElementById("lang-switch").addEventListener("click", () => {
  const lang = document.documentElement.classList.contains("zh") ? "en" : "zh";
  applyLanguage(lang);
  try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* storage may be unavailable */ }
});
