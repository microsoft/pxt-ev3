/* Fix URL prefix in docs and download translated docs from MakeCode API
 * with fallback to local documentation when running on docs.html. */
(function() {
    function checkDocsBetaUrl() {
        var docurl = window.location.hash;
        if (docurl.startsWith("#doc:/pxt-ev3/beta/")) {
            var newurl = docurl.replace("pxt-ev3/beta/", "");
            window.location.replace(window.location.origin + window.location.pathname + window.location.search + newurl);
        } else if (docurl.includes("/docs/docs/")) {
            var newurl2 = docurl.replace(/\/docs\/docs\//g, "/docs/");
            window.location.replace(window.location.origin + window.location.pathname + window.location.search + newurl2);
        }
    }

    function bindDocsXHROpen() {
        var originalOpen = XMLHttpRequest.prototype.open;
        var originalSend = XMLHttpRequest.prototype.send;

        XMLHttpRequest.prototype.open = function(method, url, ...rest) {
            if (typeof url === "string" && url.includes("/docs/docs/")) {
                url = url.replace(/\/docs\/docs\//g, "/docs/");
            }

            var match = typeof url === "string" ? url.match(/(?:^|\/)docs\/(.+?)\.md\?lang=([\w-]+)$/) : null;
            if (match && !url.includes("cdn.makecode.com") && match[2] !== "en") {
                var docPath = match[1];
                var lang = match[2];
                var cdnUrl = "https://cdn.makecode.com/api/md/ev3/" + docPath + "?targetVersion=1.4.41&lang=" + lang;
                var originalUrl = url;

                this._isDocTranslation = true;
                this._originalDocUrl = originalUrl;
                this._cdnDocUrl = cdnUrl;
                this._openArgs = [method, ...rest];

                return originalOpen.apply(this, [method, cdnUrl, ...rest]);
            }

            return originalOpen.apply(this, [method, url, ...rest]);
        };

        XMLHttpRequest.prototype.send = function(...args) {
            if (this._isDocTranslation) {
                var xhr = this;
                var originalUrl = this._originalDocUrl;
                var openArgs = this._openArgs;

                var fallbackAttempted = false;
                var tryFallback = function() {
                    if (fallbackAttempted) return;
                    fallbackAttempted = true;
                    console.log("Translation not found on CDN, falling back to local doc: " + originalUrl);
                    var fallbackXhr = new XMLHttpRequest();
                    fallbackXhr.open(openArgs[0], originalUrl, openArgs[1] !== undefined ? openArgs[1] : true);
                    fallbackXhr.onload = function() {
                        Object.defineProperty(xhr, "status", { value: fallbackXhr.status, writable: true, configurable: true });
                        Object.defineProperty(xhr, "responseText", { value: fallbackXhr.responseText, writable: true, configurable: true });
                        Object.defineProperty(xhr, "response", { value: fallbackXhr.response, writable: true, configurable: true });
                        Object.defineProperty(xhr, "readyState", { value: fallbackXhr.readyState, writable: true, configurable: true });
                        if (xhr.onload) xhr.onload();
                        if (xhr.onreadystatechange) xhr.onreadystatechange();
                    };
                    fallbackXhr.onerror = function() {
                        if (xhr.onerror) xhr.onerror();
                    };
                    fallbackXhr.send(...args);
                };

                xhr.addEventListener("load", function() {
                    if (xhr.status === 404) {
                        tryFallback();
                    }
                });
                xhr.addEventListener("error", function() {
                    tryFallback();
                });
            }
            return originalSend.apply(this, args);
        };
    }

    if (window.location.pathname.split("/").pop() == "docs.html") {
        checkDocsBetaUrl();
        bindDocsXHROpen();
    }
})();
