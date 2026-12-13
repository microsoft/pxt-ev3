/* Normalize doc and static asset URLs so relative paths, repository
 * subpaths, and /docs/ prefixes work when hosted as a static site. */
(function() {
    function getPrefix() {
        var relprefix = (window.pxtConfig && window.pxtConfig.relprefix)
            ? window.pxtConfig.relprefix
            : (window.location.pathname.replace(/\/[^\/]*$/, "/") || "/");
        return (relprefix && relprefix !== "/") ? relprefix.replace(/\/+$/, "") : "";
    }

    function normalizeDocUrl(url) {
        if (typeof url !== "string") return url;
        url = url.replace(/\/docs\/docs\//g, "/docs/");

        // Strip accidental .html appended to non-HTML file links (e.g. .pdf.html -> .pdf)
        url = url.replace(/\.(pdf|zip|uf2|hex|png|jpg|jpeg|gif|svg|mp4|mp3|wav|json|txt)\.html(\?|#|$)/i, ".$1$2");

        // Rewrite root-relative doc page links (e.g. /fll or /fll.html) to /docs/fll.html
        if (/^\/fll(?:\.html)?(\?|#|$)/i.test(url)) {
            url = url.replace(/^\/fll(?:\.html)?/i, "/docs/fll.html");
        }

        var prefix = getPrefix();

        // Prefix root-relative doc file downloads (e.g. /file-manager.pdf) with /docs/
        if (/^\/[^\/].*\.(pdf|zip|uf2|hex)(\?|#|$)/i.test(url)
            && !url.startsWith("/docs/")
            && !(prefix && url.startsWith(prefix + "/docs/"))
            && !url.startsWith("/static/")
            && !url.startsWith("/docfiles/")) {
            url = "/docs" + url;
        }

        if (prefix && url.startsWith("/docs/")) {
            if (!url.startsWith(prefix + "/")) {
                url = prefix + url;
            }
        }
        return url;
    }

    function normalizeAssetSrc(src) {
        if (typeof src !== "string") return src;
        var prefix = getPrefix();
        if (!prefix) return src;

        if (src.startsWith("/static/") || src.startsWith("/docs/static/") || src.startsWith("/docfiles/")) {
            if (!src.startsWith(prefix + "/")) {
                return prefix + src;
            }
        }
        return src;
    }

    function fixAssets(root) {
        var container = root || document;
        if (!container.querySelectorAll) return;
        var imgs = container.querySelectorAll("img");
        for (var i = 0; i < imgs.length; i++) {
            var src = imgs[i].getAttribute("src");
            if (src) {
                var fixed = normalizeAssetSrc(src);
                if (fixed !== src) imgs[i].setAttribute("src", fixed);
            }
        }
        var links = container.querySelectorAll("a");
        for (var j = 0; j < links.length; j++) {
            var href = links[j].getAttribute("href");
            if (href) {
                var fixedHref = normalizeDocUrl(href);
                if (fixedHref !== href) links[j].setAttribute("href", fixedHref);
            }
        }
        var icons = container.querySelectorAll("link[rel*='icon']");
        for (var k = 0; k < icons.length; k++) {
            var iconHref = icons[k].getAttribute("href");
            if (iconHref && iconHref.startsWith("docs/static/")) {
                icons[k].setAttribute("href", getPrefix() + "/" + iconHref);
            }
        }
    }

    // Observe dynamic DOM changes (e.g. rendered markdown docs or dialogs)
    var assetObserver = new MutationObserver(function(mutations) {
        for (var i = 0; i < mutations.length; i++) {
            var m = mutations[i];
            if (m.type === "childList") {
                for (var j = 0; j < m.addedNodes.length; j++) {
                    var node = m.addedNodes[j];
                    if (node.nodeType === 1) {
                        fixAssets(node);
                    }
                }
            } else if (m.type === "attributes") {
                if (m.attributeName === "src" && m.target.tagName === "IMG") {
                    var src = m.target.getAttribute("src");
                    var fixed = normalizeAssetSrc(src);
                    if (fixed !== src) m.target.setAttribute("src", fixed);
                } else if (m.attributeName === "href" && m.target.tagName === "A") {
                    var href = m.target.getAttribute("href");
                    var fixedHref = normalizeDocUrl(href);
                    if (fixedHref !== href) m.target.setAttribute("href", fixedHref);
                }
            }
        }
    });

    try {
        assetObserver.observe(document.documentElement, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["src", "href"]
        });
    } catch (e) {}

    window.addEventListener("DOMContentLoaded", function() {
        fixAssets(document);
    });

    window.addEventListener("message", function(e) {
        if (e.data && e.data.type === "opendoc" && typeof e.data.url === "string") {
            e.data.url = normalizeDocUrl(e.data.url);
        }
    }, true);

    var originalWindowOpen = window.open;
    window.open = function(url, ...rest) {
        if (typeof url === "string") {
            url = normalizeDocUrl(url);
        }
        return originalWindowOpen.call(this, url, ...rest);
    };

    document.addEventListener("click", function(e) {
        var target = e.target;
        while (target && target.tagName !== "A") {
            target = target.parentElement;
        }
        if (target && target.tagName === "A" && target.getAttribute("href")) {
            var href = target.getAttribute("href");
            var normalized = normalizeDocUrl(href);
            if (normalized !== href) {
                target.setAttribute("href", normalized);
            }
        }
    }, true);
})();
