# Time trees

A time tree (a dated, or chronogram, tree) has branch lengths in units of time, such as the
trees written by BEAST, MCMCTree, MrBayes, LSD2 or `chronos`. Biloba recognises them, shows the
age of each node, and draws a time axis, node bars with the age uncertainty and a geological time
scale. All of it is set in the **Time Tree** section of the right-hand panel (the clock icon).

## Recognising a time tree

When a tree is opened, Biloba checks two things:

- whether all tips are equally far from the root (an ultrametric tree), and
- whether its nodes carry age intervals, such as BEAST's `height_95%_HPD` or MCMCTree's `95%`
  annotations.

Either is enough. The note at the top of the Time Tree section says which one it found, or why
the tree is not recognised. **Branch lengths are time** overrides the check: *Yes* for a dated tree
whose tips were sampled at different times, *No* for a tree that only happens to be ultrametric.
Time trees count as rooted.

Opening a tree file whose nodes have age intervals turns the time axis and the node bars on.

Bayesian support is read too: BEAST's `posterior` and MrBayes's `prob` are shown as the support
values of the nodes (Branch Label section) when a node has no other support value.

## Ages

The age of a node is how long before the youngest tip it lies: the youngest tip is 0 and ages grow
towards the root.

| Setting | Meaning |
|---|---|
| Scale | *Factor* multiplies the ages, for example by 100 when MCMCTree's time unit is 100 million years. *Root age* scales them so the root has the age you give. |
| Count as | *Ages before present* count back from the youngest tip; *Dates* count forward, for trees of samples taken over time (the youngest tip is then a date such as 2020.5). |
| Age of youngest tip / Date of youngest tip | Where the counting starts, for example 0, or the age of the youngest fossil. |
| Unit | Written on the axis, for example Ma. |

The ages are shown wherever a node is described: in the tooltip of a node, and as branch labels
(Branch Label section → *Node age* or *Age interval*, with the decimal places you choose).

## Node bars

Node bars show the age interval of each node, for example its 95% highest posterior density,
along the time axis. They are drawn in the rectangular and circular layouts.

- **Interval**: which annotation to use, when the tree has several. *Auto* picks the most likely
  one (`height_95%_HPD` before other ranges).
- **At tips too**: also for tips that have an interval (tips sampled at different times).
- **Style**: a semi-transparent *Bar*, or an *Error bar* with caps; with its fill, border and
  thickness.

If many intervals do not contain their node's age, the section warns that the branch lengths may
be in other units than the intervals.

## Time axis and grid

The axis runs along the branch length direction, below or above the tree in the rectangular
layout and along a radius in the circular one. Its tick interval, unlabelled ticks between them,
decimal places, text, color, line width and title can all be set. For trees that are not time
trees the same axis shows the distance from the root (*Show distance axis*). The scale bar is
hidden while the axis is shown.

The grid draws lines across the tree at the axis's ticks (circles in the circular layout). Its
**Style** is *Solid*, *Dashed*, or *Bands*, which also shades every other interval between labelled
ticks; the color and width of the lines can be set, and the lines can be drawn at the unlabelled
ticks too.

## Geological time scale

A time scale shows named intervals of time, such as geological periods, as colored bands beside
the axis or behind the tree. It is an ordinary dataset of type `timescale`, so it is saved with the
project and can be edited like any other dataset; see
[Timescale](../formats/dataset.md#dataset-timescale) for its columns and settings.

The quickest way to add one is from the Time Tree section, under **Geological time scale**:
choose the ranks (eon, era, period, epoch, age) and click **Add as dataset**. Biloba writes a
timescale dataset with the intervals of the International Chronostratigraphic Chart (ICS) that fall
within the tree's ages, in the chart's official colors, and turns the time axis on. The ages of the
chart are in millions of years, so this needs the unit Ma and ages before present.

In the dataset's own settings (click it in the Datasets list):

- **Position**: *Below* or *Above* (rows beside the axis), or *Behind* (the finest rank as bands
  behind the whole tree).
- **Row height**, **row gap**, **opacity** and **border** of the bands.
- **Labels**: shown when they fit, with their size and color; *Auto label color* picks black or
  white, whichever reads better on each band.
- **Grid**: the same grid settings as in the Time Tree section, for convenience.

Clicking a band beside the axis opens the dataset's settings in the panel.

The bands are drawn only while the time axis is shown, and not in the unrooted layout. Their ages
and colors come from the ICS chart (International Commission on Stratigraphy, CC BY 4.0).
