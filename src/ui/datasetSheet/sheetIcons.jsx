// Icons of the table editor's toolbar, drawn like the lucide icons around them (24-unit grid,
// rounded strokes in the text color) on one motif: a table of rows, with what the tool does to it.

function SheetIcon({ size = 16, children, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

// Add row: a row added under the table.
export function RowAppendIcon(props) {
  return (
    <SheetIcon {...props}>
      <rect x="3" y="3" width="18" height="11" rx="2" />
      <path d="M3 8.5h18" />
      <path d="M12 16.5v5M9.5 19h5" />
    </SheetIcon>
  );
}

// Insert rows above the selection.
export function RowInsertAboveIcon(props) {
  return (
    <SheetIcon {...props}>
      <path d="M12 2.5v5M9.5 5h5" />
      <rect x="3" y="10" width="18" height="11" rx="2" />
      <path d="M3 15.5h18" />
    </SheetIcon>
  );
}

// Delete the selected rows.
export function RowDeleteIcon(props) {
  return (
    <SheetIcon {...props}>
      <rect x="3" y="3" width="18" height="11" rx="2" />
      <path d="M3 8.5h18" />
      <path d="M10 17l4 4M14 17l-4 4" />
    </SheetIcon>
  );
}

// Add column: a column added at the right of the table.
export function ColumnAppendIcon(props) {
  return (
    <SheetIcon {...props}>
      <rect x="3" y="3" width="11" height="18" rx="2" />
      <path d="M8.5 3v18" />
      <path d="M19 9.5v5M16.5 12h5" />
    </SheetIcon>
  );
}

// Color by value: rows that each get a color of their own.
export function ColorByValueIcon(props) {
  return (
    <SheetIcon {...props}>
      <rect x="3" y="3.5" width="5" height="5" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="3" y="9.5" width="5" height="5" rx="1.2" fill="currentColor" fillOpacity="0.55" stroke="none" />
      <rect x="3" y="15.5" width="5" height="5" rx="1.2" fill="currentColor" fillOpacity="0.25" stroke="none" />
      <path d="M11.5 6h9.5M11.5 12h9.5M11.5 18h9.5" />
    </SheetIcon>
  );
}

// Add all tips: the tips of a tree, each leading to a row of the table.
export function TipRowsIcon(props) {
  return (
    <SheetIcon {...props}>
      <path d="M2 12h2.5M4.5 6v12M4.5 6h4M4.5 12h4M4.5 18h4" />
      <rect x="11.5" y="3" width="10" height="18" rx="1.8" />
      <path d="M11.5 9h10M11.5 15h10" />
    </SheetIcon>
  );
}
