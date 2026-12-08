import { Check, ChevronRight, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MaskedIcon } from "../toolbar/controls.jsx";
import { useLanguage } from "../../i18n.jsx";

export function NodeMenuButton({ icon: Icon, iconSrc, imageSrc, label, onClick, hasSubmenu = false, swatch, copied = false }) {
  return (
    <button className={`node-menu-button ${copied ? "copied" : ""}`} type="button" onClick={onClick}>
      {swatch
        ? <span className="node-menu-swatch" style={{ background: swatch }} />
        : imageSrc
          ? <img className="node-menu-image-icon" src={imageSrc} alt="" aria-hidden="true" />
          : iconSrc
            ? <MaskedIcon className="node-menu-icon" src={iconSrc} />
            : <Icon size={14} />}
      <span>{label}</span>
      {hasSubmenu && <ChevronRight className="node-menu-chevron" size={13} aria-hidden="true" />}
    </button>
  );
}

export function CopyNodeMenuButton({ icon, label, onCopy }) {
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef(null);

  useEffect(() => () => {
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
    }
  }, []);

  async function handleCopy() {
    const didCopy = await onCopy?.();
    if (!didCopy) return;
    setCopied(true);
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      resetTimerRef.current = null;
    }, 1600);
  }

  return (
    <NodeMenuButton
      icon={copied ? Check : icon}
      label={label}
      onClick={handleCopy}
      copied={copied}
    />
  );
}

export function NodeMenuTitle({ title, onCopy }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef(null);

  useEffect(() => () => {
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
    }
  }, []);

  async function handleCopy() {
    const didCopy = await onCopy?.();
    if (!didCopy) return;
    setCopied(true);
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      resetTimerRef.current = null;
    }, 1600);
  }

  return (
    <div className="node-menu-title">
      <strong>{title}</strong>
      <button
        className={`node-menu-copy ${copied ? "copied" : ""}`}
        type="button"
        aria-label={copied ? t("{name} copied", { name: title }) : t("Copy {name}", { name: title })}
        title={copied ? t("Copied") : t("Copy")}
        onClick={handleCopy}
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
      </button>
    </div>
  );
}
