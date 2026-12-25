# The Library

The **Library** button in the toolbar opens a window that keeps your trees at hand: the files you
opened last, and collections: lists of trees that stay until you remove them.

When no tree is open, the start page shows the same lists under the buttons that import a tree or
open a project: a tab for Recent and for each collection, with the five files of each that were
opened last (**Show all** lists the rest of a collection; Recent shows five). Collections are made and changed in the Library window;
**Manage collections** on the start page opens it.

## The file list

In the Library window each file is a row with columns: its name with its folder under it, when it
was last opened, its number of leaves, the types of its datasets, and the collections it is in (in a
collection, the other collections it is in). A narrow window leaves out the leaves and the
collections, and a very narrow one the date too.

For a Biloba project (`.toml`), the datasets column has a small symbol for each type of dataset in
it, with a number when there are several of one type; point at a symbol to see its type. The
color says what the datasets do:

- green: they style the tree itself (`leaf_label`, `node`, `branch`, `colored_range`);
- violet: tracks drawn beside the leaves (`colored_strip`, `heatmap`, `bar`, `binary`, `gene_order`,
  `MSA`);
- amber: the time axis (`timescale`).

Hand-made styles and style rules are datasets too, so they show as well. The desktop app reads
the types from the files each time the Library is shown, and only from those changed since it last
did; files in a GitHub repository show none, and in the web version only the examples do.

## Recent

The ten files opened or saved last, newest first, without the files open now: those are listed
at the top of the window, under **Open now**. Click one to open it. The **×** of a row takes it
off the list; the file itself is not touched. In the desktop app, **Show in folder** (the open
folder) shows the file in your file manager; files in Recent and in collections both have it.

Files opened from a link to the web version or as an example are not listed: they have no place
on your computer.

## Collections

A collection is a named list of tree and project files, for a paper, a group of organisms or a
course. A file can be in several collections. A collection only points at a file, which stays
where it is.

The Library starts with one collection, **Examples**: projects that come with Biloba, to see what
it can do or to start from. An example opens as an untitled copy: Save asks where to keep it, so
the example itself never changes. Examples is an ordinary collection: rename it, add your own
files to it, or delete it. When an update of Biloba brings new examples, all examples are put back
into it once, also those you deleted. The web version shows Examples too, but
cannot change it; making and changing collections needs the desktop app.

- **Create**: click **+** beside *Collections*, type a name and press Enter. A new collection goes
  to the end of the list.
- **Reorder**: drag a collection by the handle at its left. With the handle focused, the arrow keys
  move it up and down.
- **Rename**: double-click the collection, or use the pencil button above its files.
- **Delete**: the bin button above its files. Only the list goes; the files stay on disk.
- **Add files**, in any of these ways:
  - **Add files** above the list picks files on disk without opening them. Their number of leaves
    shows once they have been opened.
  - **Add to collection** (the folder with a +) of a file in Recent or in another collection lists
    every collection with a checkbox, and has a field to make a new one.
  - Drag a file from the list on the right onto a collection on the left.
  - The files open now are listed at the top of the Library window, and each one that has been
    saved can be added with its **Add to collection** button. A file that has never been saved has no place on
    disk yet: save it first.
- **Remove a file**: the **×** of its row in the collection.

The collections column shows the other collections a file is in. Opening or saving a file updates
its date and number of leaves in every collection that holds it.

## Search

The box at the top of the Library's left column searches every file of Recent and of the
collections, each once. A file is found when every word you type is in its name or, for a Biloba
project (`.toml`), in its notes; case does not matter. Files found by their name come first; a
match in the notes is shown under the file name, with the words around it. Click a list on the
left, or press Escape, to end the search.

The notes searched are those saved in the file: projects are read when you start typing, each
time the Library is opened, and only their start, where the notes are, so a project with a large
tree is not read whole. Notes written since the last save are not found yet. Files in a GitHub
repository, and in the web version all files but the examples, are found by name only.

## Moved or deleted files

When the Library is shown, it checks that its files still exist. A file that is gone is marked
*File not found*. **Locate file** (the magnifier) lets you pick where it is now; Recent and every
collection then use the new place. Files in a GitHub repository are not checked; opening one that
was deleted reports an error.

## Backup and import

**Backup library**, at the bottom right of the Library window, puts your trees and collections in
one zip file, to back them up or move them to another computer. Tick the collections to back up;
all are ticked at first. The zip file, named `Biloba_library_<date>.zip`, holds:

- a `library` folder with a copy of every tree and project file of those collections, each once,
  even when it is in several of them. Files with the same name from different folders are
  numbered: `tree.nwk`, `tree-2.nwk`.
- `library.json` beside it, listing the collections and their files.

Examples are copied too, and so are files in a GitHub repository, which are downloaded while you
are signed in to GitHub. A file that cannot be read, such as one that was moved or deleted, or a
GitHub file while you are signed out, is left out and keeps its old place in the list. After an
import, every copied file is a file on your computer, including former examples and GitHub files.

### Automatic backups

The same dialog can back up the library on a schedule. It is off until you switch on **Back up
automatically**; the first time, Biloba asks for the folder the backups go into. Then choose:

- **How often**: every day, every 3 days, every week or every month. The first backup is made at
  once; later ones when one is due, at start or while Biloba is running (it checks every hour).
- **Delete old backups**: after 3, 5, 10 or 30 cycles, or never. Biloba keeps that many of the
  newest automatic backups in the folder and deletes older ones.

An automatic backup holds the collections ticked in this dialog (a collection you make later is
ticked) and is named `Biloba_library_backup_<date>.zip`. Only
files with such names are ever deleted, so zip files you saved yourself and other files in the
folder are left alone. If a backup fails, for example because the folder was removed, Biloba says
so once and tries again at the next start.

**Import library** reads such a zip file and asks what to do with its collections:

- **Append** adds them after your collections; a collection whose name you already use gets a
  number, as `Paper (2)`.
- **Overwrite** removes your current collections first. Only the lists go; the files on disk are
  not touched.

Then pick a folder: the trees are put in a new folder inside it, named after the zip file, and the
imported collections point at them there. Nothing already on disk is overwritten.

## Where collections are kept

The desktop app keeps collections in `library.json` in its settings folder. The path is shown at
the bottom of the Library; click it to show the file in your file manager. It is a plain JSON file
that can be backed up or copied to another computer; copy it while Biloba is closed, as Biloba
writes the file again after every change.

| System | Folder |
|---|---|
| Windows | `%APPDATA%\com.biloba.desktop` |
| macOS | `~/Library/Application Support/com.biloba.desktop` |
| Linux | `~/.config/com.biloba.desktop` |

If the file cannot be read, for example after a hand edit that broke it, Biloba starts a new
library, with only the Examples collection, and keeps the old file beside it as
`library-unreadable-<number>.json`.

Recent is stored separately and holds at most twenty files. The web version keeps no collections:
it has Recent and the Examples collection only.
