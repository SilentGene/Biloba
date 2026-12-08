import { ColorPicker as AntColorPicker } from "antd";
import { DS_SCALE_CATEGORY10_COLORS } from "../utils/color.js";
import { msg, translateOptions, useLanguage } from "../i18n.jsx";

export const COLOR_PICKER_PRESETS = [
  {
    label: msg("Preset Palette"),
    colors: DS_SCALE_CATEGORY10_COLORS
  }
];

// `outline`: the button shows the color as a hollow square, for border colors, so it cannot be
// mistaken for the fill color next to it.
export function ColorPicker({ presets, outline = false, className, ...props }) {
  const { t } = useLanguage();
  const mergedPresets = translateOptions(presets ? [...COLOR_PICKER_PRESETS, ...presets] : COLOR_PICKER_PRESETS, t);
  const classes = [className, outline ? "color-picker-outline" : ""].filter(Boolean).join(" ") || undefined;

  return <AntColorPicker {...props} className={classes} presets={mergedPresets} />;
}

export const antPopupBaseZIndex = 1300;

export const floatingStyleColorPickerStyles = {
  popup: {
    root: { zIndex: antPopupBaseZIndex + 10 }
  }
};

export function FloatingStyleColorPicker(props) {
  return <ColorPicker {...props} styles={floatingStyleColorPickerStyles} />;
}
