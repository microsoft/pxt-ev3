/* Rewrite MakeCode share URLs (https://makecode.com/_xxxx) to the current
 * BrickCode editor URL with #pub:_xxxx so shared projects open in BrickCode. */
(function() {
    function getEditorBaseUrl() {
        try {
            return new URL("./", window.location.href).href;
        } catch (e) {
            return window.location.origin + "/";
        }
    }

    function rewriteShareUrl(url) {
        if (typeof url !== "string") return url;
        var match = url.match(/^https?:\/\/(?:www\.)?makecode\.com\/([a-zA-Z0-9_-]+)\/?$/);
        if (!match) return url;
        return getEditorBaseUrl() + "#pub:" + match[1];
    }

    function fixShareDialog(root) {
        var container = root || document;
        if (!container.querySelectorAll) return;

        var inputs = container.querySelectorAll(".project-share-data input");
        for (var i = 0; i < inputs.length; i++) {
            var rewritten = rewriteShareUrl(inputs[i].value);
            if (rewritten !== inputs[i].value) {
                inputs[i].value = rewritten;
            }
        }

        var socialLinks = container.querySelectorAll(".project-share-social a[href]");
        for (var j = 0; j < socialLinks.length; j++) {
            var href = socialLinks[j].getAttribute("href");
            if (href && href.includes("makecode.com%2F")) {
                var fixedHref = href.replace(
                    /https?%3A%2F%2F(?:www\.)?makecode\.com%2F([a-zA-Z0-9_-]+)/g,
                    function(_, id) {
                        return encodeURIComponent(getEditorBaseUrl() + "#pub:" + id);
                    }
                );
                if (fixedHref !== href) {
                    socialLinks[j].setAttribute("href", fixedHref);
                }
            }
        }
    }

    function bindShareUrlHook() {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            var originalWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
            navigator.clipboard.writeText = function(text) {
                return originalWriteText(rewriteShareUrl(text));
            };
        }

        if (typeof navigator.share === "function") {
            var originalShare = navigator.share.bind(navigator);
            navigator.share = function(data) {
                if (data && typeof data.url === "string") {
                    data = Object.assign({}, data, { url: rewriteShareUrl(data.url) });
                }
                return originalShare(data);
            };
        }

        var observer = new MutationObserver(function(mutations) {
            for (var i = 0; i < mutations.length; i++) {
                var m = mutations[i];
                if (m.target && m.target.closest && m.target.closest(".project-share-data")) {
                    fixShareDialog(document);
                    return;
                }
                if (m.type === "childList") {
                    for (var j = 0; j < m.addedNodes.length; j++) {
                        var node = m.addedNodes[j];
                        if (node.nodeType === 1 && (
                            (node.classList && node.classList.contains("project-share-data")) ||
                            (node.querySelector && node.querySelector(".project-share-data"))
                        )) {
                            fixShareDialog(node);
                            return;
                        }
                    }
                }
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["class", "value"]
        });
    }

    window.addEventListener("DOMContentLoaded", bindShareUrlHook);
})();
