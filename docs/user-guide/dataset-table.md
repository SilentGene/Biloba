# Editing datasets in a table

The rows of a dataset can be edited in a table, as in a spreadsheet: type into cells, paste
rows from Excel or another spreadsheet, fill a column, and see on the tree what the rows do.
The table edits the dataset's rows only; its settings are above it in the dataset's window, and
the file format is described in [Datasets](../formats/dataset/index.md).

## Opening the table

- **A dataset you have**: click it in the Datasets list. Its window shows the settings at the
  top and the table below them. (**Edit Dataset TOML manually** edits the same dataset as text.)
- **A new dataset**: click **+** beside *Datasets*. Pick a type (they are grouped as tree
  styles, tracks beside the leaves and the time axis) and give it a name; the table opens with
  the type's columns and no rows. **Import dataset file…** in the same window opens a dataset
  file instead.

MSA datasets, whose data is an alignment rather than rows, have no table. The label and symbol
style rules open the **Style Editor** window instead.

In a dataset's window, edits to the table are applied as you make them, like its settings: a
moment after each edit the tree is drawn again, and each such step can be undone with the app's
undo (Ctrl+Z outside the table). When the rows change elsewhere (a setting that is applied to
all rows, undo, or **Edit Dataset TOML manually**), the table shows them.

A new dataset is added only when you choose **Add dataset**. **Cancel** or the window's **×**
asks before leaving rows that were not added. If you switch to another file while that table is
open, it can be added only once you switch back.

## Moving and editing

Click a cell to select it; Shift+click or drag selects a block, and clicking a row number or a
column name selects the whole row or column. The `id` column stays at the left while the table
scrolls sideways.

| Keys | What they do |
|---|---|
| Arrow keys, Tab, Enter | Move the selection (with Shift: Tab and Enter go back) |
| Shift+arrow keys | Grow the selection |
| Ctrl+arrow keys, Ctrl+Home, Ctrl+End | Go to the edge of the table |
| Typing | Replaces the cell's value |
| F2 or double-click | Edits the value that is there |
| Enter / Tab, Esc | Keep the edit and move on / leave it |
| Delete, Backspace | Clear the selected cells |
| Ctrl+C, Ctrl+X, Ctrl+V | Copy, cut and paste |
| Ctrl+D | Fill down: copy the top row of the selection into the rows below it |
| Ctrl+G | Go to a row by its number |
| Ctrl+Z, Ctrl+Y | Undo and redo inside the table |

**Go to row** in the status bar under the table does the same as Ctrl+G: type a row number and
press Enter to select that row in the current column.

Above the table are buttons to undo and redo, add a row at the end, insert rows above the
selection and delete the selected rows. A right click on a cell or column name opens a menu
with these and the tools below.

### Pasting

Copied cells are pasted with the selected cell as their top-left corner, and the table grows
when the block reaches past its last row. When the first copied row is a header (it has an `id`
column, or all its names are columns of the type), the columns are matched by name, in any
order; names the table lacks are added as columns, and those that Biloba does not read are
listed. Without a header, cells past the last column are left out, except in heatmap, bar and
binary datasets, where they become new data columns.

### Filling

The small square at the bottom right of the selection is the fill handle. Drag it down, up or
sideways to repeat the selected cells over the cells you drag across. Double-click it to fill
down as far as the column beside it has values.

**Color by value** (in the toolbar and the right-click menu) gives every distinct value of one
column its own color in a color column, for example a color for each phylum. Choose the preset
palette or a color-blind safe one; colors already in the table are kept unless you tick
**Replace colors already in the table**. On a color cell, the right-click menu can also give
that color to every row with the same label.

### Columns

**Add column** adds one of the type's optional columns that the table does not have yet. In
heatmap, bar and binary datasets it adds a data column; data columns can be renamed and deleted
from the right-click menu of their name. The `id` column and columns that every row needs cannot
be deleted.

## What the table checks

Cells show their values the way Biloba reads them: color cells with a swatch, columns with a
fixed set of values (font styles, shapes, `true`/`false`) with a list to choose from. In the `id`
column, typing suggests the leaf names of the shown tree.

A value that Biloba would refuse, so that the dataset cannot be applied, is marked as an error;
a value that would be ignored is marked as a warning. Point at a marked cell to see why. The
status bar under the table counts errors and warnings; click a count to go to the next one
and read what is wrong with it.

## The table and the tree

A dot before a row's number shows whether the row matches a leaf or clade of the shown tree, and
the toolbar counts the rows that match. **Add all leaves** adds a row for every leaf that has none
yet, in the order of the tree, so that only the other columns are left to fill.

In the table of a new dataset, while **Show on tree** is on, the tree is drawn with the table
as it is, a moment after each edit, before the dataset is added; switch it off to see the tree
as it was. For trees with more than 5,000 leaves it starts off, as drawing them again after each
edit can be slow. The window **Edit Dataset TOML manually** has the same switch.
