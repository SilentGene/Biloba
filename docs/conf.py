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
GITHUB_URL = "https://github.com/SilentGene/Biloba"
_GITHUB_ICON = (
    '<svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 16 16">'
    '<path fill-rule="evenodd" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 '
    '0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 '
    '1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15'
    '-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82'
    '.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93'
    '-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"></path></svg>'
)
html_theme_options = {
    # The buttons at the top right of each page ("view source", "edit") open the page on GitHub.
    "source_repository": GITHUB_URL + "/",
    "source_branch": "main",
    "source_directory": "docs/",
    # A GitHub icon in the footer of every page.
    "footer_icons": [
        {"name": "GitHub", "url": GITHUB_URL, "html": _GITHUB_ICON, "class": ""},
    ],
}
html_css_files = ["custom.css"]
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
        "sidebar/github.html",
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
    context["github_url"] = GITHUB_URL


def setup(app):
    app.connect("html-page-context", _language_links)
