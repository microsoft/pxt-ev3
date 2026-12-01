/* Redirect external GitHub tutorial requests on static sites to MakeCode CDN. */
(function() {
    var tutorialApi = "https://cdn.makecode.com/api/ghtutorial/";
    var originalOpen = XMLHttpRequest.prototype.open;

    XMLHttpRequest.prototype.open = function(method, url, ...rest) {
        if (String(method).toUpperCase() === "GET") {
            var requestUrl;

            try {
                requestUrl = new URL(String(url), window.location.href);
            } catch (e) {
                // Let normal XHR handling deal with invalid URLs.
            }

            if (requestUrl && requestUrl.origin === window.location.origin) {
                var relprefix = (window.pxtConfig && window.pxtConfig.relprefix)
                    ? window.pxtConfig.relprefix
                    : new URL("./", window.location.href).pathname;
                var normalizedPrefix = relprefix.endsWith("/") ? relprefix : relprefix + "/";
                var localPrefixes = normalizedPrefix === "/"
                    ? ["/ghtutorial/"]
                    : [normalizedPrefix + "ghtutorial/", "/ghtutorial/"];
                var matchedPrefix = localPrefixes.find(function(p) {
                    return requestUrl.pathname.startsWith(p);
                });

                if (matchedPrefix) {
                    var tutorialPath = requestUrl.pathname.slice(matchedPrefix.length);

                    if (tutorialPath) {
                        var newUrl = tutorialApi + tutorialPath + requestUrl.search;
                        return originalOpen.call(this, method, newUrl, ...rest);
                    }
                }
            }
        }

        return originalOpen.call(this, method, url, ...rest);
    };
})();
