/* Normalize dynamically rendered card and inline block links on static doc pages
 * so root-relative doc URLs (e.g. /getting-started, /reference/...) point to
 * <basePrefix>/docs/...html instead of 404ing at the site root. */
(function () {
    var basePrefix = "";
    if (document.currentScript && document.currentScript.src) {
        try {
            var scriptPath = new URL(document.currentScript.src, window.location.href).pathname;
            basePrefix = scriptPath.replace(/\/docfiles\/target\.js$/, "");
        } catch (e) {}
    } else if (/\/docs\//.test(window.location.pathname)) {
        basePrefix = window.location.pathname.replace(/\/docs\/.*$/, "");
    }
    basePrefix = basePrefix.replace(/\/+$/, "");

    function isStaticContext() {
        if (typeof window !== "undefined" && window.pxt && window.pxt.webConfig && window.pxt.webConfig.isStatic) {
            return true;
        }
        return /\/docs\/.+/.test(window.location.pathname);
    }

    function isStaticAssetOrSpecial(path) {
        return path.indexOf("/static/") === 0
            || path.indexOf("/docfiles/") === 0
            || path.indexOf("/docs/static/") === 0
            || path.indexOf("/pkg/") === 0
            || path === "/"
            || path === "/index.html";
    }

    function normalizeStaticDocHref(href) {
        if (typeof href !== "string" || !href || href.charAt(0) !== "/" || href.indexOf("//") === 0) {
            return href;
        }
        if (href.indexOf("/#") === 0 || (basePrefix && href.indexOf(basePrefix + "/#") === 0)) {
            return href;
        }

        var match = /^([^?#]+)([?#].*)?$/.exec(href);
        if (!match) return href;

        var path = match[1];
        var suffix = match[2] || "";

        if (basePrefix && (path === basePrefix || path.indexOf(basePrefix + "/") === 0)) {
            path = path.slice(basePrefix.length) || "/";
        }

        if (isStaticAssetOrSpecial(path)) {
            return (basePrefix || "") + path + suffix;
        }

        if (path.indexOf("/docs/") === 0) {
            path = path.slice(5);
        }

        path = path.replace(/\/+$/, "");
        if (!path) return href;

        if (!/\/[^\/]+\.[a-z0-9]+$/i.test(path)) {
            path += ".html";
        }

        return basePrefix + "/docs" + path + suffix;
    }

    function fixLinks(root) {
        if (!root || !root.querySelectorAll) return;
        var links = root.tagName === "A" ? [root] : root.querySelectorAll("a[href]");
        for (var i = 0; i < links.length; i++) {
            var href = links[i].getAttribute("href");
            if (!href) continue;
            var fixed = normalizeStaticDocHref(href);
            if (fixed !== href) {
                links[i].setAttribute("href", fixed);
            }
        }
    }

    var initialized = false;
    function init() {
        if (!isStaticContext()) return;
        var container = document.querySelector(".mainbody") || document.body;
        if (!container) return;
        fixLinks(container);
        if (initialized) return;
        initialized = true;

        if (typeof MutationObserver !== "undefined") {
            var observer = new MutationObserver(function (mutations) {
                for (var i = 0; i < mutations.length; i++) {
                    var m = mutations[i];
                    if (m.type === "childList") {
                        for (var j = 0; j < m.addedNodes.length; j++) {
                            var node = m.addedNodes[j];
                            if (node.nodeType === 1) {
                                fixLinks(node);
                            }
                        }
                    } else if (m.type === "attributes" && m.attributeName === "href") {
                        fixLinks(m.target);
                    }
                }
            });
            observer.observe(container, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ["href"]
            });
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
    if (typeof window.ksRunnerReady === "function") {
        window.ksRunnerReady(init);
    }

    document.addEventListener("click", function (e) {
        if (!isStaticContext()) return;
        var target = e.target;
        while (target && target.tagName !== "A") {
            target = target.parentElement;
        }
        if (!target) return;
        var container = document.querySelector(".mainbody");
        if (container && !container.contains(target)) return;
        var href = target.getAttribute("href");
        if (!href) return;
        var fixed = normalizeStaticDocHref(href);
        if (fixed !== href) {
            target.setAttribute("href", fixed);
        }
    }, true);
})();
