"""Sphinx configuration for the Biloba documentation.

Build both languages with:  python docs/build.py
English is the source; translations live in locale/<lang>/LC_MESSAGES/*.po
(see docs/README.md).
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

project = "Biloba"
author = "Heyu Lin"
copyright = "2026, Heyu Lin"
# Keep the version in one place: the app's package.json.
release = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["version"]
version = release

extensions = [
    "myst_parser",
]

# Pages are written in Markdown (MyST); reStructuredText also works.
source_suffix = {
    ".md": "markdown",
    ".rst": "restructuredtext",
}
myst_enable_extensions = [
    "colon_fence",
    "deflist",
]
# Give headings up to ### anchors, so links like (#how-nodes-are-named) work.
myst_heading_anchors = 3

exclude_patterns = [
    "_build",
    ".venv",
    "Thumbs.db",
    ".DS_Store",
    "README.md",
]

# Translations (sphinx-intl). English is the source language; every other
# language is built with -D language=<code> into _build/html/<code>/.
language = "en"
locale_dirs = ["locale/"]
gettext_compact = False  # one .po file per page
gettext_uuid = False
# Languages offered in the sidebar switch: code -> label.
doc_languages = {"en": "English", "zh_CN": "简体中文"}

html_theme = "furo"
html_title = f"Biloba {release}"
html_static_path = ["_static"]
# The app icon: in the sidebar above the title, and as the browser tab icon.
html_logo = "_static/logo.png"
html_favicon = "_static/favicon.png"
templates_path = ["_templates"]
html_sidebars = {
    "**": [
        "sidebar/brand.html",
        "sidebar/search.html",
        "sidebar/scroll-start.html",
        "sidebar/navigation.html",
        "sidebar/languages.html",
        "sidebar/scroll-end.html",
    ]
}


def _language_links(app, pagename, templatename, context, doctree):
    """Relative links to the same page in every language.

    English is built at the output root, other languages in <root>/<code>/.
    """
    current = app.config.language or "en"
    to_root = "../" * pagename.count("/") + ("" if current == "en" else "../")
    links = []
    for code, label in doc_languages.items():
        prefix = "" if code == "en" else f"{code}/"
        links.append({
            "code": code,
            "label": label,
            "url": f"{to_root}{prefix}{pagename}.html",
            "current": code == current,
        })
    context["language_links"] = links


def setup(app):
    app.connect("html-page-context", _language_links)
