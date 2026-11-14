import {
  Checkbox,
  Divider,
  Form,
  Input,
  InputNumber,
  Select,
  Space
} from "antd";
import { FloatingStyleColorPicker } from "../../ColorPicker.jsx";
import { coerceNumber } from "../../../utils/numbers.js";
import { colorToHex } from "../../../utils/color.js";
import { coloredStripLabelPositionOptions, coloredStripStartOptions, coloredStripStyleOptions, defaultColoredStripWidth } from "../../../datasets/config.js";
import { manualColoredStripDatasetName } from "../../../datasets/manual.js";
import { useNodeStyleDialogContext } from "../NodeStyleDialogContext.js";

// Colored strip settings for the chosen clade.
export function ColoredStripForm() {
  const {
    draft,
    onDraftChange,
    stripLabelColorAuto,
    stripLabelPosition,
    stripShowLabels,
    stripStartPosition,
    stripStyle
  } = useNodeStyleDialogContext();
  return (
    <div className="strip-style-form">
      <div className="strip-style-grid">
        <Form.Item label="Dataset name">
          <Input value={manualColoredStripDatasetName} disabled />
        </Form.Item>
        <Form.Item label="Strip label">
          <Input value={draft.label} onChange={(event) => onDraftChange({ label: event.target.value })} />
        </Form.Item>
        <Form.Item label="Strip color">
          <FloatingStyleColorPicker value={draft.color} showText onChange={(color) => onDraftChange({ color: colorToHex(color, draft.color) })} />
        </Form.Item>
        <Form.Item label="Spacing before strip">
          <InputNumber
            step={1}
            value={coerceNumber(draft.marginLeft, 1)}
            onChange={(marginLeft) => onDraftChange({ marginLeft: coerceNumber(marginLeft, draft.marginLeft) })}
          />
        </Form.Item>
      </div>
      <Divider plain>Strip</Divider>
      <div className="strip-style-grid">
        <Form.Item label="Style">
          <Select value={stripStyle} options={coloredStripStyleOptions} onChange={(stripStyle) => onDraftChange({ stripStyle })} />
        </Form.Item>
        <Form.Item label="Start position">
          <Select value={stripStartPosition} options={coloredStripStartOptions} onChange={(startPosition) => onDraftChange({ startPosition })} />
        </Form.Item>
        <Form.Item label="Strip width">
          <Space.Compact block>
            <InputNumber
              min={1}
              step={1}
              value={Math.max(1, coerceNumber(draft.stripWidth ?? draft.boxWidth, defaultColoredStripWidth))}
              onChange={(stripWidth) => onDraftChange({ stripWidth: Math.max(1, coerceNumber(stripWidth, draft.stripWidth ?? draft.boxWidth)) })}
            />
            <span className="compact-suffix">px</span>
          </Space.Compact>
        </Form.Item>
        {stripStyle === "box" ? (
          <>
            <Form.Item label="Box border width">
              <Space.Compact block>
                <InputNumber
                  min={0}
                  step={0.5}
                  value={Math.max(0, coerceNumber(draft.boxBorderWidth, 1))}
                  onChange={(boxBorderWidth) => onDraftChange({ boxBorderWidth: Math.max(0, coerceNumber(boxBorderWidth, draft.boxBorderWidth)) })}
                />
                <span className="compact-suffix">px</span>
              </Space.Compact>
            </Form.Item>
            <Form.Item label="Box border color">
              <FloatingStyleColorPicker outline value={draft.boxBorderColor} showText onChange={(color) => onDraftChange({ boxBorderColor: colorToHex(color, draft.boxBorderColor) })} />
            </Form.Item>
          </>
        ) : (
          <Form.Item label="Line width">
            <Space.Compact block>
              <InputNumber
                min={1}
                step={0.5}
                value={Math.max(1, coerceNumber(draft.lineWidth, 2))}
                onChange={(lineWidth) => onDraftChange({ lineWidth: Math.max(1, coerceNumber(lineWidth, draft.lineWidth)) })}
              />
              <span className="compact-suffix">px</span>
            </Space.Compact>
          </Form.Item>
        )}
      </div>
      <Divider plain>Label</Divider>
      <div className="strip-label-flags">
        <Checkbox checked={stripShowLabels} onChange={(event) => onDraftChange({ showLabels: event.target.checked })}>
          Show labels
        </Checkbox>
        <Checkbox checked={stripLabelColorAuto} onChange={(event) => onDraftChange({ labelColorAuto: event.target.checked })}>
          Auto color inside strip
        </Checkbox>
      </div>
      {stripShowLabels && (
        <div className="strip-style-grid">
          <Form.Item label="Label size">
            <Space.Compact block>
              <InputNumber
                min={1}
                step={1}
                value={Math.max(1, coerceNumber(draft.labelFontSize, 10))}
                onChange={(labelFontSize) => onDraftChange({ labelFontSize: Math.max(1, coerceNumber(labelFontSize, draft.labelFontSize)) })}
              />
              <span className="compact-suffix">pt</span>
            </Space.Compact>
          </Form.Item>
          <Form.Item label="Label color">
            <FloatingStyleColorPicker value={draft.labelColor} showText onChange={(color) => onDraftChange({ labelColor: colorToHex(color, draft.labelColor) })} />
          </Form.Item>
          <Form.Item label="Label position">
            <Select value={stripLabelPosition} options={coloredStripLabelPositionOptions} onChange={(labelPosition) => onDraftChange({ labelPosition })} />
          </Form.Item>
          <Form.Item label="Label rotation">
            <Space.Compact block>
              <InputNumber
                step={1}
                value={coerceNumber(draft.labelRotation, 90)}
                onChange={(labelRotation) => onDraftChange({ labelRotation: coerceNumber(labelRotation, draft.labelRotation) })}
              />
              <span className="compact-suffix">deg</span>
            </Space.Compact>
          </Form.Item>
          <Form.Item label="Label shift">
            <Space.Compact block>
              <InputNumber
                step={1}
                value={coerceNumber(draft.labelShift, 0)}
                onChange={(labelShift) => onDraftChange({ labelShift: coerceNumber(labelShift, draft.labelShift) })}
              />
              <span className="compact-suffix">px</span>
            </Space.Compact>
          </Form.Item>
        </div>
      )}
    </div>
  );
}
