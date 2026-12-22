import {
  Checkbox,
  Form,
  Input,
  InputNumber,
  Space,
  Tag
} from "antd";
import { FloatingStyleColorPicker } from "../../ColorPicker.jsx";
import { clampNumber } from "../../../utils/numbers.js";
import { colorToHex } from "../../../utils/color.js";
import { coloredRangeScopeOptions } from "../../../datasets/config.js";
import { manualColoredRangeDatasetName } from "../../../datasets/manual.js";
import { useNodeStyleDialogContext } from "../NodeStyleDialogContext.js";
import { translateOptions, useLanguage } from "../../../i18n.jsx";

// Colored range settings for the chosen clade.
export function ColoredRangeForm() {
  const { t } = useLanguage();
  const {
    draft,
    onDraftChange,
    rangeBorderOpacity,
    rangeBorderWidth,
    rangeEdgeAlignedLabel,
    rangeFillOpacity,
    rangeLabelFontSize,
    rangeRoundedCorner,
    rangeScope,
    rangeShowLabel
  } = useNodeStyleDialogContext();
  return (
    <div className="range-style-form">
      <div className="range-style-header">
        <Form.Item label={t("Dataset name")}>
          <Input value={manualColoredRangeDatasetName} disabled />
        </Form.Item>
        <Form.Item label={t("Label")}>
          <Input value={draft.label} onChange={(event) => onDraftChange({ label: event.target.value })} />
        </Form.Item>
      </div>
      <div className="range-scope-row">
        <Form.Item label={t("Range")}>
          <Tag.CheckableTagGroup
            value={rangeScope}
            options={translateOptions(coloredRangeScopeOptions, t)}
            onChange={(rangeScope) => onDraftChange({ rangeScope: rangeScope || "clade" })}
            className="range-scope-tags"
          />
        </Form.Item>
        <div className="range-scope-checks">
          <Checkbox checked={rangeRoundedCorner} onChange={(event) => onDraftChange({ roundedCorner: event.target.checked })}>
            {t("Rounded Corner")}
          </Checkbox>
          <Checkbox checked={draft.gradient === true} onChange={(event) => onDraftChange({ gradient: event.target.checked })}>
            {t("Gradient fill")}
          </Checkbox>
        </div>
      </div>
      <div className="range-style-main">
        <div className="range-style-controls">
          <Form.Item label={t("Color")}>
            <FloatingStyleColorPicker value={draft.color} showText onChange={(color) => onDraftChange({ color: colorToHex(color, draft.color) })} />
          </Form.Item>
          <Form.Item label={t("Fill opacity")}>
            <InputNumber
              min={0}
              max={1}
              step={0.01}
              value={rangeFillOpacity}
              onChange={(fillOpacity) => onDraftChange({ fillOpacity: clampNumber(fillOpacity, 0, 1, rangeFillOpacity) })}
            />
          </Form.Item>
          <div className="range-label-controls">
            <Checkbox checked={draft.showBorder !== false} onChange={(event) => onDraftChange({ showBorder: event.target.checked })}>
              {t("Show Border")}
            </Checkbox>
          </div>
          {draft.showBorder !== false && (
            <Form.Item label={t("Border color")}>
              <FloatingStyleColorPicker
                outline
                value={draft.borderColor || draft.color}
                showText
                onChange={(color) => onDraftChange({ borderColor: colorToHex(color, draft.borderColor || draft.color) })}
              />
            </Form.Item>
          )}
          <Form.Item label={t("Border opacity")}>
            <InputNumber
              min={0}
              max={1}
              step={0.01}
              value={rangeBorderOpacity}
              onChange={(borderOpacity) => onDraftChange({ borderOpacity: clampNumber(borderOpacity, 0, 1, rangeBorderOpacity) })}
            />
          </Form.Item>
          <Form.Item label={t("Border width")}>
            <Space.Compact block>
              <InputNumber
                min={0}
                step={0.1}
                value={rangeBorderWidth}
                onChange={(borderWidth) => onDraftChange({ borderWidth: clampNumber(borderWidth, 0, 100, rangeBorderWidth) })}
              />
              <span className="compact-suffix">{t("px")}</span>
            </Space.Compact>
          </Form.Item>
          <div className="range-label-controls">
            <Checkbox checked={rangeShowLabel} onChange={(event) => onDraftChange({ showLabel: event.target.checked })}>
              {t("Show Label")}
            </Checkbox>
            {rangeShowLabel && (
              <Form.Item className="range-label-font-size-control">
                <Space.Compact block>
                  <InputNumber
                    min={1}
                    step={1}
                    value={rangeLabelFontSize}
                    onChange={(labelFontSize) => onDraftChange({ labelFontSize: clampNumber(labelFontSize, 1, 200, rangeLabelFontSize) })}
                  />
                  <span className="compact-suffix">{t("pt")}</span>
                </Space.Compact>
              </Form.Item>
            )}
            {rangeShowLabel && (
              <Checkbox checked={rangeEdgeAlignedLabel} onChange={(event) => onDraftChange({ edgeAlignedLabel: event.target.checked })}>
                {t("Rotate Label")}
              </Checkbox>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
