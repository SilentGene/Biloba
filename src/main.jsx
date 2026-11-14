import { createRoot } from "react-dom/client";
import { ConfigProvider, theme } from "antd";
import "antd/dist/reset.css";
import "./styles.css";
import { installDesktopApi } from "./desktopApi.js";
import { LanguageProvider } from "./i18n.jsx";
import { antPopupBaseZIndex } from "./ui/ColorPicker.jsx";
import { App } from "./app/App.jsx";
installDesktopApi();

// Prevent the embedded webview from showing its browser context menu
// (Reload, Save as, Print, and similar commands) anywhere in the app.
document.addEventListener("contextmenu", (event) => event.preventDefault());

const rootElement = document.getElementById("root");
const root = window.__bilobaRoot || createRoot(rootElement);
window.__bilobaRoot = root;
root.render(
  <LanguageProvider>
    <ConfigProvider
      theme={{
        algorithm: theme.compactAlgorithm,
        token: {
          colorPrimary: "#336633",
          colorInfo: "#336633",
          colorText: "#223029",
          colorBorder: "#d5dbd0",
          borderRadius: 6,
          controlHeight: 30,
          fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
          zIndexPopupBase: antPopupBaseZIndex
        }
      }}
    >
      <App />
    </ConfigProvider>
  </LanguageProvider>
);
