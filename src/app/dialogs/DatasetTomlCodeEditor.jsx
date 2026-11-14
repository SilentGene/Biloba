import CodeMirror from "@uiw/react-codemirror";
import { useMemo } from "react";
import { datasetTomlExtensions, showWhitespaceExtension } from "../../ui/datasetTomlEditor.js";

// The CodeMirror editor for a dataset's TOML. Loaded only when the dataset editor first opens,
// so CodeMirror stays out of the start-up bundle.
export default function DatasetTomlCodeEditor({ value, onChange, showWhitespace = false }) {
  const extensions = useMemo(
    () => showWhitespace ? [...datasetTomlExtensions, showWhitespaceExtension] : datasetTomlExtensions,
    [showWhitespace]
  );
  return (
    <CodeMirror
      className="dataset-source-editor"
      value={value}
      height="100%"
      theme="light"
      extensions={extensions}
      basicSetup={{
        lineNumbers: true,
        foldGutter: true,
        highlightActiveLine: true,
        highlightActiveLineGutter: true,
        bracketMatching: true,
        closeBrackets: true,
        autocompletion: false
      }}
      onChange={onChange}
    />
  );
}
