import {
  Checkbox,
  Form,
  Input,
  InputNumber,
  Popover,
  Space
} from "antd";
import { CircleHelp } from "lucide-react";
import { FloatingStyleColorPicker } from "../../ColorPicker.jsx";
import { colorToHex } from "../../../utils/color.js";
import { useNodeStyleDialogContext } from "../NodeStyleDialogContext.js";
import { useLanguage } from "../../../i18n.jsx";

// Text and colors of a collapsed clade's triangle.
export function CollapseTriangleForm() {
  const { dialog, draft, onDraftChange } = useNodeStyleDialogContext();
  const { t } = useLanguage();
  return (
    <div className="collapse-triangle-form">
      <Form.Item label={
        <span className="clade-name-label">
          {t("Clade name")}
          <Popover
            trigger="click"
            placement="top"
            content={<div className="clade-name-help">{t("The name of this internal node, saved as its label in Newick (with a support value: INT1[&support=90]). Shown as the clade description when this node is collapsed.")}</div>}
          >
            <button type="button" className="clade-name-help-button" aria-label={t("About Clade name")} onClick={(event) => { event.preventDefault(); event.stopPropagation(); }}>
              <CircleHelp size={13} />
            </button>
          </Popover>
        </span>
      } htmlFor="clade-description-text">
        <Input id="clade-description-text" value={draft.text} placeholder={t("Shown when collapsed")} onChange={(event) => onDraftChange({ text: event.target.value })} />
      </Form.Item>
      <section className="collapse-triangle-section" aria-labelledby="clade-text-style-heading">
        <h3 id="clade-text-style-heading">{t("Text style")}</h3>
        <div className="collapse-triangle-fields">
      <Form.Item label={t("Font color")}>
        <FloatingStyleColorPicker value={draft.color} showText onChange={(color) => onDraftChange({ color: colorToHex(color, draft.color) })} />
      </Form.Item>
      <Form.Item label={t("Font size")} htmlFor="clade-description-size">
        <InputNumber id="clade-description-size" min={1} max={200} value={draft.fontSize} onChange={(value) => onDraftChange({ fontSize: value ?? 14 })} />
      </Form.Item>
        </div>
      <Space className="collapse-triangle-text-checks" wrap>
        <Checkbox checked={draft.bold} onChange={(event) => onDraftChange({ bold: event.target.checked })}>{t("Bold")}</Checkbox>
        <Checkbox checked={draft.italic} onChange={(event) => onDraftChange({ italic: event.target.checked })}>{t("Italic")}</Checkbox>
      </Space>
        <div className="collapse-triangle-fields">
      <Form.Item label={t("Horizontal offset")} htmlFor="clade-description-x">
        <InputNumber id="clade-description-x" min={-10000} max={10000} value={draft.offsetX} onChange={(value) => onDraftChange({ offsetX: value ?? 12 })} />
      </Form.Item>
      <Form.Item label={t("Vertical offset")} htmlFor="clade-description-y">
        <InputNumber id="clade-description-y" min={-10000} max={10000} value={draft.offsetY} onChange={(value) => onDraftChange({ offsetY: value ?? 0 })} />
      </Form.Item>
        </div>
      </section>
      <section className="collapse-triangle-section" aria-labelledby="clade-triangle-style-heading">
        <h3 id="clade-triangle-style-heading">{t("Triangle style")}</h3>
        <div className="collapse-triangle-fields">
      <Form.Item label={t("Border color")}>
        <FloatingStyleColorPicker outline value={draft.triangleBorderColor || dialog.triangleBorderColor} showText onChange={(color) => onDraftChange({ triangleBorderColor: colorToHex(color, dialog.triangleBorderColor) })} />
      </Form.Item>
      <Form.Item label={t("Border width")} htmlFor="clade-triangle-border-width">
        <InputNumber id="clade-triangle-border-width" min={0} max={100} step={0.5} value={draft.triangleBorderWidth ?? dialog.triangleBorderWidth} onChange={(value) => onDraftChange({ triangleBorderWidth: value ?? dialog.triangleBorderWidth })} />
      </Form.Item>
      <Form.Item label={t("Fill color")}>
        <FloatingStyleColorPicker value={draft.triangleFillColor || "#737373"} showText onChange={(color) => onDraftChange({ triangleFillColor: colorToHex(color, "#737373") })} />
      </Form.Item>
        </div>
      </section>
    </div>
  );
}
