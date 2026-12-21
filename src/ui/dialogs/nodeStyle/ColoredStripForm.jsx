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
import { translateOptions, useLanguage } from "../../../i18n.jsx";

// Colored strip settings for the chosen clade.
export function ColoredStripForm() {
  const { t } = useLanguage();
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
        <Form.Item label={t("Dataset name")}>
          <Input value={manualColoredStripDatasetName} disabled />
        </Form.Item>
        <Form.Item label={t("Strip label")}>
          <Input value={draft.label} onChange={(event) => onDraftChange({ label: event.target.value })} />
        </Form.Item>
        <Form.Item label={t("Strip color")}>
          <FloatingStyleColorPicker value={draft.color} showText onChange={(color) => onDraftChange({ color: colorToHex(color, draft.color) })} />
        </Form.Item>
        <Form.Item label={t("Spacing before strip")}>
          <InputNumber
            step={1}
            value={coerceNumber(draft.marginLeft, 1)}
            onChange={(marginLeft) => onDraftChange({ marginLeft: coerceNumber(marginLeft, draft.marginLeft) })}
          />
        </Form.Item>
      </div>
      <Divider plain>{t("Strip")}</Divider>
      <div className="strip-style-grid">
        <Form.Item label={t("Style")}>
          <Select value={stripStyle} options={translateOptions(coloredStripStyleOptions, t)} onChange={(stripStyle) => onDraftChange({ stripStyle })} />
        </Form.Item>
        <Form.Item label={t("Start position")}>
          <Select value={stripStartPosition} options={translateOptions(coloredStripStartOptions, t)} onChange={(startPosition) => onDraftChange({ startPosition })} />
        </Form.Item>
        <Form.Item label={t("Strip width")}>
          <Space.Compact block>
            <InputNumber
              min={1}
              step={1}
              value={Math.max(1, coerceNumber(draft.stripWidth ?? draft.boxWidth, defaultColoredStripWidth))}
              onChange={(stripWidth) => onDraftChange({ stripWidth: Math.max(1, coerceNumber(stripWidth, draft.stripWidth ?? draft.boxWidth)) })}
            />
            <span className="compact-suffix">{t("px")}</span>
          </Space.Compact>
        </Form.Item>
        {stripStyle === "box" ? (
          <>
            <Form.Item label={t("Box border width")}>
              <Space.Compact block>
                <InputNumber
                  min={0}
                  step={0.5}
                  value={Math.max(0, coerceNumber(draft.boxBorderWidth, 1))}
                  onChange={(boxBorderWidth) => onDraftChange({ boxBorderWidth: Math.max(0, coerceNumber(boxBorderWidth, draft.boxBorderWidth)) })}
                />
                <span className="compact-suffix">{t("px")}</span>
              </Space.Compact>
            </Form.Item>
            <Form.Item label={t("Box border color")}>
              <FloatingStyleColorPicker outline value={draft.boxBorderColor} showText onChange={(color) => onDraftChange({ boxBorderColor: colorToHex(color, draft.boxBorderColor) })} />
            </Form.Item>
          </>
        ) : (
          <Form.Item label={t("Line width")}>
            <Space.Compact block>
              <InputNumber
                min={1}
                step={0.5}
                value={Math.max(1, coerceNumber(draft.lineWidth, 2))}
                onChange={(lineWidth) => onDraftChange({ lineWidth: Math.max(1, coerceNumber(lineWidth, draft.lineWidth)) })}
              />
              <span className="compact-suffix">{t("px")}</span>
            </Space.Compact>
          </Form.Item>
        )}
      </div>
      <Divider plain>{t("Label")}</Divider>
      <div className="strip-label-flags">
        <Checkbox checked={stripShowLabels} onChange={(event) => onDraftChange({ showLabels: event.target.checked })}>
          {t("Show labels")}
        </Checkbox>
        <Checkbox checked={stripLabelColorAuto} onChange={(event) => onDraftChange({ labelColorAuto: event.target.checked })}>
          {t("Auto color inside strip")}
        </Checkbox>
      </div>
      {stripShowLabels && (
        <div className="strip-style-grid">
          <Form.Item label={t("Label size")}>
            <Space.Compact block>
              <InputNumber
                min={1}
                step={1}
                value={Math.max(1, coerceNumber(draft.labelFontSize, 10))}
                onChange={(labelFontSize) => onDraftChange({ labelFontSize: Math.max(1, coerceNumber(labelFontSize, draft.labelFontSize)) })}
              />
              <span className="compact-suffix">{t("pt")}</span>
            </Space.Compact>
          </Form.Item>
          <Form.Item label={t("Label color")}>
            <FloatingStyleColorPicker value={draft.labelColor} showText onChange={(color) => onDraftChange({ labelColor: colorToHex(color, draft.labelColor) })} />
          </Form.Item>
          <Form.Item label={t("Label position")}>
            <Select value={stripLabelPosition} options={translateOptions(coloredStripLabelPositionOptions, t)} onChange={(labelPosition) => onDraftChange({ labelPosition })} />
          </Form.Item>
          <Form.Item label={t("Label rotation")}>
            <Space.Compact block>
              <InputNumber
                step={1}
                value={coerceNumber(draft.labelRotation, 90)}
                onChange={(labelRotation) => onDraftChange({ labelRotation: coerceNumber(labelRotation, draft.labelRotation) })}
              />
              <span className="compact-suffix">{t("deg")}</span>
            </Space.Compact>
          </Form.Item>
          <Form.Item label={t("Label offset X")}>
            <Space.Compact block>
              <InputNumber
                step={1}
                value={coerceNumber(draft.labelOffsetX, 0)}
                onChange={(labelOffsetX) => onDraftChange({ labelOffsetX: coerceNumber(labelOffsetX, draft.labelOffsetX) })}
              />
              <span className="compact-suffix">{t("px")}</span>
            </Space.Compact>
          </Form.Item>
          <Form.Item label={t("Label offset Y")}>
            <Space.Compact block>
              <InputNumber
                step={1}
                value={coerceNumber(draft.labelOffsetY, 0)}
                onChange={(labelOffsetY) => onDraftChange({ labelOffsetY: coerceNumber(labelOffsetY, draft.labelOffsetY) })}
              />
              <span className="compact-suffix">{t("px")}</span>
            </Space.Compact>
          </Form.Item>
        </div>
      )}
    </div>
  );
}
