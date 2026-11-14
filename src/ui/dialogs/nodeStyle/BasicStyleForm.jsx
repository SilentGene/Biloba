import { Checkbox, Form, Input, InputNumber, Select, Space } from "antd";
import { CollapseTriangleForm } from "./CollapseTriangleForm.jsx";
import { ColoredRangeForm } from "./ColoredRangeForm.jsx";
import { ColoredStripForm } from "./ColoredStripForm.jsx";
import { FloatingStyleColorPicker } from "../../ColorPicker.jsx";
import { SymbolStyleControls } from "../../inspector/controls.jsx";
import { coerceNumber } from "../../../utils/numbers.js";
import { colorToHex } from "../../../utils/color.js";
import { useNodeStyleDialogContext } from "../NodeStyleDialogContext.js";

const defaultLabelBackground = "#fff5d6";

// Branch, leaf label and node style settings, and which forms to show.
export function BasicStyleForm() {
  const { dialog, draft, onDraftChange } = useNodeStyleDialogContext();
  return (
    <Form layout="vertical" className="node-style-form">
      {dialog.type === "range" && (
        <ColoredRangeForm />
      )}
      {dialog.type === "strip" && (
        <ColoredStripForm />
      )}
      {dialog.type === "branch" && (
        <>
          <Form.Item label="Color">
            <FloatingStyleColorPicker value={draft.color} showText onChange={(color) => onDraftChange({ color: colorToHex(color, draft.color) })} />
          </Form.Item>
          <Form.Item label="Line style">
            <Select
              value={draft.lineStyle}
              options={[
                { value: "solid", label: "Solid" },
                { value: "dashed", label: "Dashed" },
                { value: "dotted", label: "Dotted" }
              ]}
              onChange={(lineStyle) => onDraftChange({ lineStyle })}
            />
          </Form.Item>
          <Form.Item label="Width factor">
            <InputNumber
              min={0.25}
              step={0.25}
              changeOnWheel
              value={draft.widthFactor}
              onChange={(widthFactor) => onDraftChange({ widthFactor: coerceNumber(widthFactor, draft.widthFactor) })}
            />
          </Form.Item>
        </>
      )}
      {dialog.type === "label" && (
        <>
          <Form.Item label="Color">
            <FloatingStyleColorPicker value={draft.color} showText onChange={(color) => onDraftChange({ color: colorToHex(color, draft.color) })} />
          </Form.Item>
          <Form.Item label="Background">
            <Space>
              <Checkbox
                checked={Boolean(draft.background)}
                onChange={(event) => onDraftChange({
                  background: event.target.checked ? draft.backgroundMemory || defaultLabelBackground : "",
                  backgroundMemory: draft.background || draft.backgroundMemory
                })}
              />
              <FloatingStyleColorPicker
                disabled={!draft.background}
                value={draft.background || draft.backgroundMemory || defaultLabelBackground}
                showText
                onChange={(color) => onDraftChange({ background: colorToHex(color, draft.background) })}
              />
            </Space>
          </Form.Item>
          <Form.Item label="Text">
            <Input
              placeholder={dialog.scope === "clade" ? "Leave blank to keep each current label" : "Edit label"}
              value={draft.text}
              onChange={(event) => onDraftChange({ text: event.target.value })}
            />
          </Form.Item>
          <Space className="node-style-checks" wrap>
            <Checkbox checked={draft.bold} onChange={(event) => onDraftChange({ bold: event.target.checked })}>Bold</Checkbox>
            <Checkbox checked={draft.italic} onChange={(event) => onDraftChange({ italic: event.target.checked })}>Italic</Checkbox>
          </Space>
          <Form.Item label="Size factor">
            <InputNumber
              min={0.25}
              step={0.25}
              changeOnWheel
              value={draft.sizeFactor}
              onChange={(sizeFactor) => onDraftChange({ sizeFactor: coerceNumber(sizeFactor, draft.sizeFactor) })}
            />
          </Form.Item>
        </>
      )}
      {dialog.type === "text-only" && (
        <Form.Item label="Text" htmlFor="node-text-only-input">
          <Input.TextArea id="node-text-only-input" rows={3} value={draft.text}
            onChange={(event) => onDraftChange({ text: event.target.value })} />
        </Form.Item>
      )}
      {dialog.type === "clade-text" && (
        <CollapseTriangleForm />
      )}
      {dialog.type === "node" && (
        <SymbolStyleControls values={draft} onChange={onDraftChange} />
      )}
    </Form>
  );
}
