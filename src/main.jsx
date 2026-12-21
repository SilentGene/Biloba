import { createRoot } from "react-dom/client";
import { ConfigProvider, theme } from "antd";
import "antd/dist/reset.css";
import "./styles.css";
import { installDesktopApi } from "./desktopApi.js";
import { LanguageProvider, useLanguage } from "./i18n.jsx";
import deDE from "antd/locale/de_DE";
import enUS from "antd/locale/en_US";
import esES from "antd/locale/es_ES";
import frFR from "antd/locale/fr_FR";
import jaJP from "antd/locale/ja_JP";
import koKR from "antd/locale/ko_KR";
import zhCN from "antd/locale/zh_CN";
import zhTW from "antd/locale/zh_TW";
import { antPopupBaseZIndex } from "./ui/ColorPicker.jsx";
import { App } from "./app/App.jsx";
installDesktopApi();

// Prevent the embedded webview from showing its browser context menu
// (Reload, Save as, Print, and similar commands) anywhere in the app.
document.addEventListener("contextmenu", (event) => event.preventDefault());

// Ant Design's own texts (OK / Cancel of confirm dialogs, empty lists, pagination) follow the app language.
const antLocales = { en: enUS, "zh-CN": zhCN, "zh-TW": zhTW, ja: jaJP, ko: koKR, es: esES, fr: frFR, de: deDE };

function AntConfig({ children }) {
  const { language } = useLanguage();
  return (
    <ConfigProvider
      locale={antLocales[language] ?? enUS}
      theme={{
        algorithm: theme.compactAlgorithm,
        token: {
          colorPrimary: "#336633",
          colorInfo: "#336633",
          // Ant Design derives a dark grey-green from colorInfo for info alerts; use a light green instead.
          colorInfoBg: "#f1f6ee",
          colorInfoBorder: "#d3e2cb",
          colorText: "#223029",
          colorBorder: "#d5dbd0",
          borderRadius: 6,
          controlHeight: 30,
          fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
          zIndexPopupBase: antPopupBaseZIndex
        }
      }}
    >
      {children}
    </ConfigProvider>
  );
}

const rootElement = document.getElementById("root");
const root = window.__bilobaRoot || createRoot(rootElement);
window.__bilobaRoot = root;
root.render(
  <LanguageProvider>
    <AntConfig>
      <App />
    </AntConfig>
  </LanguageProvider>
);
