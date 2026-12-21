import { useState } from "react";
import { Alert, Button, InputNumber, Modal, Switch, Tooltip } from "antd";
import { Check, Copy } from "lucide-react";
import { useAppContext } from "../AppContext.js";

// Preferences → AI connection: lets AI clients on this computer (Claude Code, Claude Desktop, …)
// operate the app through MCP (useAutomationBridge, src-tauri/src/mcp.rs).
export function McpDialog() {
  const { mcp, mcpDialogOpen, renewMcpToken, setMcpDialogOpen, setMcpEnabled, setMcpPort, t } = useAppContext();
  const [copied, setCopied] = useState(null);
  const [showToken, setShowToken] = useState(false);

  const claudeCommand = `claude mcp add --scope user --transport http biloba ${mcp.url} --header "Authorization: Bearer ${mcp.token}"`;
  const clientConfig = JSON.stringify({
    mcpServers: {
      biloba: { type: "http", url: mcp.url, headers: { Authorization: `Bearer ${mcp.token}` } }
    }
  }, null, 2);

  async function copy(id, text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied((value) => (value === id ? null : value)), 1500);
    } catch {}
  }

  const copyButton = (id, text) => (
    <Button size="small" icon={<Copy size={14} aria-hidden="true" />} onClick={() => copy(id, text)}>
      {copied === id ? t("Copied") : t("Copy")}
    </Button>
  );

  // A code snippet across the full width, with a copy icon in its top right corner.
  const snippet = (id, text) => (
    <div className="mcp-dialog-snippet">
      <pre>{text}</pre>
      <Tooltip title={copied === id ? t("Copied") : t("Copy")}>
        <Button
          className="mcp-dialog-snippet-copy"
          type="text"
          size="small"
          aria-label={t("Copy")}
          icon={copied === id ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          onClick={() => copy(id, text)}
        />
      </Tooltip>
    </div>
  );

  return (
    <Modal
      title={t("AI connection")}
      open={mcpDialogOpen}
      onCancel={() => setMcpDialogOpen(false)}
      footer={null}
      width={620}
      destroyOnHidden
    >
      <div className="mcp-dialog">
        <p>{t("Lets an AI assistant on this computer (such as Claude Code, Claude Desktop, Codex, or Gemini) open, annotate and save trees in Biloba through MCP. You see every change, and Ctrl+Z undoes it.")}</p>
        {!mcp.available ? (
          <Alert type="info" showIcon message={t("The AI connection needs the desktop app.")} />
        ) : (
          <>
            <div className="mcp-dialog-row">
              <Switch checked={mcp.enabled} onChange={setMcpEnabled} aria-label={t("Allow AI connections")} />
              <span>{t("Allow AI connections")}</span>
              <span className={`mcp-dialog-state${mcp.running ? " is-on" : ""}`}>
                {mcp.running ? t("Listening on {url}", { url: mcp.url }) : t("Off")}
              </span>
            </div>
            {mcp.error && (mcp.freePort ? (
              <Alert
                type="warning"
                showIcon
                message={t("Port {port} is already in use, perhaps by another program or another Biloba window. Port {freePort} is free.", { port: mcp.port, freePort: mcp.freePort })}
                description={t("AI clients set up with the old port need the new address.")}
                action={<Button size="small" type="primary" onClick={() => setMcpPort(mcp.freePort)}>{t("Use port {port}", { port: mcp.freePort })}</Button>}
              />
            ) : (
              <Alert type="error" showIcon message={mcp.error} />
            ))}
            <div className="mcp-dialog-row">
              <span>{t("Port")}</span>
              <InputNumber
                min={1024}
                max={65535}
                value={mcp.port}
                onChange={(value) => Number.isInteger(value) && setMcpPort(value)}
                aria-label={t("Port")}
              />
            </div>
            <div className="mcp-dialog-row">
              <span>{t("Token")}</span>
              <code className="mcp-dialog-token">{showToken ? mcp.token : "•".repeat(24)}</code>
              <Button size="small" onClick={() => setShowToken((value) => !value)}>{showToken ? t("Hide") : t("Show")}</Button>
              {copyButton("token", mcp.token)}
              <Button size="small" onClick={renewMcpToken}>{t("New token")}</Button>
            </div>
            <p className="mcp-dialog-muted">{t("Only programs on this computer that know the token can connect; web pages cannot. A new token disconnects clients set up with the old one.")}</p>
            <h4>{t("Claude Code")}</h4>
            {snippet("claude", claudeCommand)}
            <h4>{t("Other MCP clients")}</h4>
            {snippet("config", clientConfig)}
            <p className="mcp-dialog-muted">{t("Without the app running, AI clients can use the standalone server instead: npm run mcp in the Biloba source folder.")}</p>
          </>
        )}
      </div>
    </Modal>
  );
}
