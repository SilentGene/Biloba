# Biloba documentation

Sphinx sources for the Biloba documentation. Pages are Markdown (MyST). English is the source
language; translations are gettext `.po` files (sphinx-intl) under `locale/`.

## Build

```bash
python -m venv docs/.venv
docs/.venv/Scripts/pip install -r docs/requirements.txt   # Windows; bin/pip elsewhere
docs/.venv/Scripts/python docs/build.py
```

English goes to `docs/_build/html/`, Simplified Chinese to `docs/_build/html/zh_CN/`. Open
`docs/_build/html/index.html`; the sidebar's Language section switches between them. The build
treats warnings as errors. `--out DIR` builds into another folder.

On every push to `main`, `.github/workflows/pages.yml` builds the docs into `dist/docs` and
publishes them with the home page (`site/`) and the web version (`app/`):
`https://<owner>.github.io/<repo>/docs/` and
`.../docs/zh_CN/`. A build warning fails the deployment.

## Layout

- `index.md`: the start page and table of contents. Add new pages to a toctree here.
- `user-guide/`: how to use Biloba.
- `formats/`: dataset and project file specifications.
- `development/`: advanced usage (shown as "Advanced usage" in the sidebar).
- `locale/zh_CN/LC_MESSAGES/`: Chinese translations, one `.po` file per page.
- `conf.py`: configuration; `doc_languages` lists the languages in the sidebar switch.
- `_templates/sidebar/languages.html`: the language switch; `_templates/sidebar/github.html`: the
  Links section (GitHub, Releases, web version, website). `GITHUB_URL` in `conf.py` also sets the footer
  icon and the "view source" / "edit" buttons of each page.
- `build.py`: builds every language, or updates the `.po` files.

## Translating

1. Write or change the English page.
2. Run `docs/.venv/Scripts/python docs/build.py --update`. This re-extracts the English text and
   updates every `.po` file: new paragraphs get an empty `msgstr`, changed ones are marked
   `#, fuzzy`.
   It first rewrites the dataset pages `formats/dataset/*.md` (an overview, `index.md`, and one
   page per type, so the sidebar lists the types) from the in-app dataset guide
   (`node scripts/dataset-docs.js`) and fills their Chinese from the guide's Simplified
   Chinese text (the sections written in the script carry their Chinese there too), so these
   pages need no hand translation. Do not edit them by hand: change `src/ui/datasetGuide/` or
   the script instead. Only `formats/dataset/time-trees.md` there is written (and translated) by
   hand.
3. Fill in the empty `msgstr` entries, update the fuzzy ones and remove their `#, fuzzy` line
   (fuzzy entries are not used). Keep inline code, links and `**bold**` as they are; in Chinese
   text put the closing `**` before a full-width punctuation mark, not after it, or the bold is
   not closed.
4. Build. Paragraphs without a translation are shown in English.

To add a language, add its code to `LANGUAGES` in `build.py` and to `doc_languages` in
`conf.py`, then run `build.py --update`.
