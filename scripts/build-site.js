// Lays out the GitHub Pages site in dist/ around the web version, which
// `vite build --outDir dist/app` has already built (npm run build:pages does both):
//   dist/            the home page (site/) and its images
//   dist/app/        the web version, with the example projects it opens by ?open=
//   dist/docs/       the documentation, added afterwards by `python docs/build.py --out dist/docs`
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

if (!existsSync(join(dist, "app", "index.html"))) {
  console.error("dist/app/index.html is missing: build the web version first (vite build --outDir dist/app).");
  process.exit(1);
}

function copy(from, to) {
  mkdirSync(dirname(join(dist, to)), { recursive: true });
  cpSync(join(root, from), join(dist, to), { recursive: true });
}

for (const name of readdirSync(join(root, "site"))) copy(join("site", name), name);
copy("docs/_static/favicon.png", "favicon.png");
copy("public/logo-360px.png", "images/logo.png");
copy("examples/showcase/Biloba_showcase.jpg", "images/showcase.jpg");
copy("docs/_static/datasets", "images/datasets");
// Opened by app/?open=examples/showcase/<name>.toml (the example trees of the home page and READMEs).
for (const name of readdirSync(join(root, "examples/showcase"))) {
  if (name.endsWith(".toml")) copy(`examples/showcase/${name}`, `app/examples/showcase/${name}`);
}

console.log("Home page laid out in dist/ around the web version in dist/app/.");
