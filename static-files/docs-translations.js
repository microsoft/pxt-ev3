/* Fix URL prefix in docs and load locally bundled translated docs/tutorials
 * from docs/_locales/<lang>/ with transparent fallback to English local docs. */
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

    function copyXhrResult(target, source) {
        var props = ["status", "statusText", "responseText", "response", "readyState", "responseURL"];
        for (var i = 0; i < props.length; i++) {
            try {
                Object.defineProperty(target, props[i], {
                    value: source[props[i]],
                    writable: true,
                    configurable: true
                });
            } catch (e) {}
        }
        target.getAllResponseHeaders = function() {
            return source.getAllResponseHeaders();
        };
        target.getResponseHeader = function(name) {
            return source.getResponseHeader(name);
        };
    }

    function dispatchXhrDone(xhr) {
        if (typeof xhr.onreadystatechange === "function") {
            xhr.onreadystatechange();
        }
        if (typeof xhr.onload === "function") {
            xhr.onload();
        }
        try {
            xhr.dispatchEvent(new Event("load"));
        } catch (e) {}
    }

    function bindDocsXHROpen() {
        var originalOpen = XMLHttpRequest.prototype.open;
        var originalSend = XMLHttpRequest.prototype.send;

        XMLHttpRequest.prototype.open = function(method, url) {
            var rest = Array.prototype.slice.call(arguments, 2);
            if (typeof url === "string") {
                url = url.replace(/(^|\/)docs\/docs\//g, "$1docs/");
            }

            var match = typeof url === "string"
                ? url.match(/^(.*?(?:^|\/)docs\/)(.+?)\.md\?lang=([\w-]+)$/)
                : null;
            if (match && match[3] !== "en" && !url.includes("/_locales/")) {
                var docsPrefix = match[1];
                var docPath = match[2];
                var lang = match[3];
                var localizedUrl = docsPrefix + "_locales/" + lang + "/" + docPath + ".md";
                var fallbackUrl = docsPrefix + docPath + ".md";

                this._isDocTranslation = true;
                this._localizedDocUrl = localizedUrl;
                this._fallbackDocUrl = fallbackUrl;
                this._openArgs = [method].concat(rest);

                return originalOpen.apply(this, [method, localizedUrl].concat(rest));
            }

            this._isDocTranslation = false;
            return originalOpen.apply(this, [method, url].concat(rest));
        };

        XMLHttpRequest.prototype.send = function() {
            if (!this._isDocTranslation) {
                return originalSend.apply(this, arguments);
            }

            var xhr = this;
            var sendArgs = arguments;
            var localizedUrl = this._localizedDocUrl;
            var fallbackUrl = this._fallbackDocUrl;
            var openArgs = this._openArgs;
            var asyncFlag = openArgs[1] !== undefined ? openArgs[1] : true;

            var primaryXhr = new XMLHttpRequest();
            primaryXhr.open(openArgs[0], localizedUrl, asyncFlag);
            if (xhr.responseType) {
                try { primaryXhr.responseType = xhr.responseType; } catch (e) {}
            }

            var sendFallback = function() {
                var fallbackXhr = new XMLHttpRequest();
                fallbackXhr.open(openArgs[0], fallbackUrl, asyncFlag);
                if (xhr.responseType) {
                    try { fallbackXhr.responseType = xhr.responseType; } catch (e) {}
                }
                fallbackXhr.onreadystatechange = function() {
                    if (fallbackXhr.readyState === 4) {
                        copyXhrResult(xhr, fallbackXhr);
                        dispatchXhrDone(xhr);
                    }
                };
                fallbackXhr.onerror = function() {
                    copyXhrResult(xhr, fallbackXhr);
                    if (typeof xhr.onerror === "function") xhr.onerror();
                    try { xhr.dispatchEvent(new Event("error")); } catch (e) {}
                };
                fallbackXhr.send.apply(fallbackXhr, sendArgs);
            };

            primaryXhr.onreadystatechange = function() {
                if (primaryXhr.readyState === 4) {
                    if (primaryXhr.status >= 200 && primaryXhr.status < 300 && primaryXhr.responseText) {
                        copyXhrResult(xhr, primaryXhr);
                        dispatchXhrDone(xhr);
                    } else {
                        sendFallback();
                    }
                }
            };
            primaryXhr.onerror = function() {
                sendFallback();
            };
            primaryXhr.send.apply(primaryXhr, sendArgs);
        };
    }

    if (window.location.pathname.split("/").pop() == "docs.html") {
        checkDocsBetaUrl();
    }
    bindDocsXHROpen();
})();
