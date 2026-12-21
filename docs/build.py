"""Build the Biloba documentation in every language, or refresh the .po files.

    python docs/build.py              # English into _build/html, others into _build/html/<code>
    python docs/build.py --out DIR    # the same into DIR (GitHub Pages builds into dist/docs)
    python docs/build.py --update     # re-extract English text and update locale/*/LC_MESSAGES/*.po

--update first rewrites the dataset pages formats/dataset/*.md (all but the hand-written
time-trees.md) from the in-app dataset guide (scripts/dataset-docs.js, needs Node) and fills their
Chinese translation from the guide's Simplified Chinese text.

Run it with the Python that has docs/requirements.txt installed.
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

DOCS = Path(__file__).resolve().parent
ROOT = DOCS.parent
BUILD = DOCS / "_build"
LANGUAGES = ["zh_CN"]  # besides English; keep in step with doc_languages in conf.py


def run(*args):
    print("+", " ".join(str(a) for a in args), flush=True)
    subprocess.run([str(a) for a in args], check=True)


# Paragraphs that are only code (`a`, `b`) or only an image stay as they are in every language.
UNTRANSLATED = re.compile(r"`[^`]*`([,/ ]+`[^`]*`)*|!\[[^\]]*\]\([^)]*\)")


# The dataset pages scripts/dataset-docs.js does not write (translated by hand).
HAND_WRITTEN_DATASET_PAGES = {"time-trees.po"}


def fill_dataset_po(translations_file, code="zh_CN"):
    """Put the dataset guide's Chinese text into formats/dataset/*.po.

    Every paragraph scripts/dataset-docs.js wrote has its translation in the JSON map; those
    entries are overwritten (so changes in the guide's Chinese text arrive), the rest are kept.
    """
    translations = json.loads(translations_file.read_text(encoding="utf-8"))
    # Sphinx extracts an escaped table pipe (\|) as a plain |.
    unescape = {k.replace(r"\|", "|"): v.replace(r"\|", "|") for k, v in translations.items()}
    translations.update(unescape)
    po_dir = DOCS / "locale" / code / "LC_MESSAGES" / "formats" / "dataset"
    for po_file in sorted(po_dir.glob("*.po")):
        if po_file.name not in HAND_WRITTEN_DATASET_PAGES:
            fill_po(po_file, translations)


def fill_po(po_file, translations):
    from babel.messages.pofile import read_po, write_po

    with po_file.open("rb") as f:
        catalog = read_po(f)
    for message in catalog:
        if not message.id:
            continue
        if message.id in translations:
            message.string = translations[message.id]
        elif (not message.string or message.fuzzy) and UNTRANSLATED.fullmatch(message.id):
            message.string = message.id
        else:
            continue
        message.flags.discard("fuzzy")
    catalog.obsolete.clear()
    with po_file.open("wb") as f:
        write_po(f, catalog, width=76)
    left = sum(1 for m in catalog if m.id and (not m.string or m.fuzzy))
    print(f"{po_file.relative_to(DOCS)}: {left} entries still need a translation", flush=True)


def update_po():
    BUILD.mkdir(exist_ok=True)
    translations = BUILD / "dataset-guide.zh_CN.json"
    run("node", ROOT / "scripts" / "dataset-docs.js", translations)
    run(sys.executable, "-m", "sphinx", "-b", "gettext", DOCS, BUILD / "gettext")
    for code in LANGUAGES:
        run(sys.executable, "-m", "sphinx_intl", "update",
            "-p", BUILD / "gettext", "-d", DOCS / "locale", "-l", code)
    fill_dataset_po(translations)


def build_html(out):
    # Each language keeps its doctrees apart, so the builds do not reuse each other's.
    run(sys.executable, "-m", "sphinx", "-W", "-b", "html",
        "-d", BUILD / "doctrees" / "en", DOCS, out)
    for code in LANGUAGES:
        run(sys.executable, "-m", "sphinx", "-W", "-b", "html", "-D", f"language={code}",
            "-d", BUILD / "doctrees" / code, DOCS, out / code)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build the Biloba documentation.")
    parser.add_argument("--update", action="store_true", help="update the .po files instead of building")
    parser.add_argument("--out", type=Path, default=BUILD / "html", help="output folder (default: docs/_build/html)")
    args = parser.parse_args()
    if args.update:
        update_po()
    else:
        build_html(args.out.resolve())
