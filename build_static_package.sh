#!/bin/bash

set -e
set -x

export MSYS_NO_PATHCONV=1

# This script builds a static package for hosting pxt-ev3 editor.
# The URL path can be given as argument if not at root of site.
URL=$(echo $1 | sed -E 's|/+$||' | sed -E '/^$/! s|^([^/])|/\1|')

PXT=$(which pxt || echo node_modules/pxt/pxt)
if ! [ -e $PXT ]
then npm install pxt
fi

# Run pxt site generator
$PXT staticpkg --locs-src translations --route "$URL/"
OUTDIR=built/packaged$URL

# Copy translated Markdown docs/tutorials into $OUTDIR/docs/_locales/<lang>/
if [ -d translations ]; then
    node -e '
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const outdir = process.argv[1];
const docsOut = path.join(outdir, "docs");
const transRoot = "translations";

let augmentDocs = null;
const pxtlibPath = path.join("node_modules", "pxt-core", "built", "pxtlib.js");
if (fs.existsSync(pxtlibPath)) {
    try {
        vm.runInThisContext(fs.readFileSync(pxtlibPath, "utf8"));
        if (typeof pxt !== "undefined" && pxt.docs && typeof pxt.docs.augmentDocs === "function") {
            augmentDocs = pxt.docs.augmentDocs;
        }
    } catch (e) {
        console.warn("Could not load pxtlib augmentDocs:", e.message);
    }
}

function walkMd(dir, relBase, out) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        const relPath = relBase ? relBase + "/" + entry.name : entry.name;
        if (entry.isDirectory()) {
            walkMd(fullPath, relPath, out);
        } else if (entry.name.endsWith(".md")) {
            out.push({ relPath, fullPath });
        }
    }
}

for (const lang of fs.readdirSync(transRoot)) {
    if (lang === "en") continue;
    const ev3Dir = path.join(transRoot, lang, "ev3");
    if (!fs.existsSync(ev3Dir) || !fs.statSync(ev3Dir).isDirectory()) continue;

    const mdEntries = [];
    walkMd(path.join(ev3Dir, "docs"), "", mdEntries);

    const libsDir = path.join(ev3Dir, "libs");
    if (fs.existsSync(libsDir)) {
        for (const pkg of fs.readdirSync(libsDir)) {
            walkMd(path.join(libsDir, pkg, "docs"), "", mdEntries);
        }
    }

    let copied = 0;
    for (const item of mdEntries) {
        let md = fs.readFileSync(item.fullPath, "utf8");
        if (!md.trim()) continue;

        if (augmentDocs && /^\s*#+\s*@extends/m.test(md)) {
            const basePath = path.join(docsOut, item.relPath);
            if (fs.existsSync(basePath)) {
                try {
                    const baseMd = fs.readFileSync(basePath, "utf8");
                    md = augmentDocs(baseMd, md);
                } catch (e) {
                    console.warn("augmentDocs failed for " + lang + "/" + item.relPath + ": " + e.message);
                }
            }
        }

        md = md.replace(/\"\/static\//g, "\"/docs/static/");
        const dstPath = path.join(docsOut, "_locales", lang, item.relPath);
        fs.mkdirSync(path.dirname(dstPath), { recursive: true });
        fs.writeFileSync(dstPath, md, "utf8");
        copied++;
    }
    console.log("Copied " + copied + " localized .md files for " + lang);
}
' "$OUTDIR"
fi

# Copy static document files to both /docs/static and /static so both relative and /docs/-prefixed paths work
mkdir -p $OUTDIR/docs/static $OUTDIR/static
if [ -d node_modules/pxt-core/common-docs/static ]; then
    cp -R node_modules/pxt-core/common-docs/static/. $OUTDIR/docs/static/
    cp -R node_modules/pxt-core/common-docs/static/. $OUTDIR/static/
fi
cp -R docs/static/. $OUTDIR/docs/static/
cp -R docs/static/. $OUTDIR/static/

# Patch cdnUrl
find "$OUTDIR" -type f \( -name '*.html' -o -name '*.json' -o -name '*.webmanifest' \) -print0 | while IFS= read -r -d '' f
do
    sed -i "s#@cdnUrl@/blob/[a-z0-9]*/#$URL/docs/#g" "$f" || true
    sed -i "s#@cdnUrl@#$URL#g" "$f" || true
done

if [ x$URL != x ]
then
    # Fix relative paths in docs, tutorials, static assets and scripts
    find "$OUTDIR" -type f \( -name '*.html' -o -name '*.md' -o -name '*.js' -o -name '*.json' \) -print0 | while IFS= read -r -d '' f
    do
        sed -i -E "s#([\"'])/static/#\1$URL/static/#g" "$f" || true
        sed -i -E "s#([\"'])/docs/static/#\1$URL/docs/static/#g" "$f" || true
        sed -i -E "s#([\"'])/docfiles/#\1$URL/docfiles/#g" "$f" || true
        sed -i -E "s#([\"'])/docs/#\1$URL/docs/#g" "$f" || true
        sed -i -E "s#([\"'])/tutorials/#\1$URL/tutorials/#g" "$f" || true
    done
fi

# Fix relative favicon paths and non-HTML file links (.pdf.html -> .pdf) in docs/*.html
DOC_FAVICON_PREFIX="${URL:-}/docs/static/"
find "$OUTDIR/docs" -type f -name '*.html' -print0 2>/dev/null | while IFS= read -r -d '' f
do
    sed -i "s#href=\"docs/static/#href=\"${DOC_FAVICON_PREFIX}#g" "$f" || true
    sed -i -E 's#href="([^"]*)\.(pdf|zip|uf2|hex|png|jpg|jpeg|gif|svg|mp4|mp3|wav|json|txt)\.html"#href="\1.\2"#g' "$f" || true
done

# Rewrite root-relative codecard URLs in static docs/*.html to /docs/...html
node -e '
const fs = require("fs");
const path = require("path");
const basePrefix = (process.argv[1] || "").replace(/\/+$/, "");
const docsDir = path.join(process.argv[2], "docs");

function normalizeCardUrl(url) {
    if (!url || url[0] !== "/" || url.startsWith("//") || url.startsWith("/pkg/")) {
        return url;
    }
    const match = /^([^?#]+)([?#].*)?$/.exec(url);
    if (!match) return url;
    let p = match[1];
    const suffix = match[2] || "";
    if (basePrefix && (p === basePrefix || p.startsWith(basePrefix + "/"))) {
        p = p.slice(basePrefix.length) || "/";
    }
    if (p.startsWith("/static/") || p.startsWith("/docfiles/") || p.startsWith("/docs/static/") || p === "/") {
        return basePrefix + p + suffix;
    }
    if (p.startsWith("/docs/")) {
        p = p.slice(5);
    }
    p = p.replace(/\/+$/, "");
    if (!p) return url;
    if (!/\/[^\/]+\.[a-z0-9]+$/i.test(p)) {
        p += ".html";
    }
    return basePrefix + "/docs" + p + suffix;
}

function rewriteCodecardJson(body, onlyLinkCards) {
    if (!onlyLinkCards) {
        return body.replace(
            /("url"\s*:\s*")([^"]*)(")/g,
            (m, pre, url, post) => pre + normalizeCardUrl(url) + post
        );
    }
    try {
        const parsed = JSON.parse(body);
        const cards = Array.isArray(parsed) ? parsed : [parsed];
        let changed = false;
        for (const card of cards) {
            if (card && typeof card.url === "string" && (!card.cardType || card.cardType === "link")) {
                const nextUrl = normalizeCardUrl(card.url);
                if (nextUrl !== card.url) {
                    card.url = nextUrl;
                    changed = true;
                }
            }
        }
        return changed ? JSON.stringify(Array.isArray(parsed) ? cards : cards[0], null, 4) + "\n" : body;
    } catch (e) {
        return body;
    }
}

const galleryIndexMd = new Set(["projects.md", "tutorials.md", "SUMMARY.md"]);

function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(fullPath);
        } else if (entry.name.endsWith(".html")) {
            const content = fs.readFileSync(fullPath, "utf8");
            const updated = content.replace(
                /(<code\s+class="lang-codecard">)([\s\S]*?)(<\/code>)/g,
                (full, open, body, close) => open + rewriteCodecardJson(body, false) + close
            );
            if (updated !== content) {
                fs.writeFileSync(fullPath, updated, "utf8");
            }
        } else if (entry.name.endsWith(".md") && !galleryIndexMd.has(entry.name)) {
            const content = fs.readFileSync(fullPath, "utf8");
            const updated = content.replace(
                /(```codecard\r?\n)([\s\S]*?)(```)/g,
                (full, open, body, close) => open + rewriteCodecardJson(body, true) + close
            );
            if (updated !== content) {
                fs.writeFileSync(fullPath, updated, "utf8");
            }
        }
    }
}

walk(docsDir);
' "$URL" "$OUTDIR"

# Fix relative paths in download screen
sed -i "s#\"/static/#\"$URL/docs/static/#g" "$OUTDIR/editor.js" || true

# Fix extension card package icons in target.json, target.js, editor.js and main.js
sed -i -E "s#\"(\\./|/)?static/packages/#\"$URL/docs/static/packages/#g" "$OUTDIR/target.json" "$OUTDIR/target.js" "$OUTDIR/editor.js" "$OUTDIR/main.js" 2>/dev/null || true

# Revert docMenu items in target.json and target.js from /docs/... to /... so side docs and popouts do not double /docs
sed -i -E 's#"path":\s*"('$URL')?/docs/(reference|troubleshoot)"#"path": "/\2"#g' "$OUTDIR/target.json" "$OUTDIR/target.js" 2>/dev/null || true

# Fix side docs popout in all packaged JS files so it includes targetUrl and does not produce /docs/docs/
node -e '
const fs = require("fs");
const path = require("path");
const targetUrl = (process.argv[1] || "").replace(/\/+$/, "");
const outdir = process.argv[2];
if (fs.existsSync(outdir)) {
    for (const file of fs.readdirSync(outdir)) {
        if (!file.endsWith(".js")) continue;
        const filePath = path.join(outdir, file);
        let content = fs.readFileSync(filePath, "utf8");
        const replaced = content.replace(
            /`\/docs\$\{([a-zA-Z0-9_$]+)\[4\]\}\.html`/g,
            "`" + targetUrl + "/docs/${$1[4].replace(/^(\\/?docs)?\\//, \"\")}.html`"
        );
        if (replaced !== content) {
            console.log("Patched popout docs URL in " + file);
            fs.writeFileSync(filePath, replaced, "utf8");
        }
    }
}
' "$URL" "$OUTDIR" 2>/dev/null || true

# Fix any accidental /docs/docs/ in rendered html, js and json files
find "$OUTDIR" -type f \( -name '*.html' -o -name '*.js' -o -name '*.json' \) -print0 | while IFS= read -r -d '' f
do
    sed -i "s#/docs/docs/#/docs/#g" "$f" || true
done

# Add custom .js and .css overrides
cp -R static-files/* $OUTDIR
for file in $OUTDIR/*.html
do sed -i '/<\/head>/e cat static-files/static-patches.html' $file
done



