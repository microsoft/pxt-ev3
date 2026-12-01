/* Entry point for custom scripts that fix BrickCode EV3 editor issues
 * when running as a static site on GitHub Pages. */
(function() {
    var base = "";
    if (document.currentScript && document.currentScript.src) {
        base = document.currentScript.src.replace(/[^\/]*$/, "");
    }

    var scripts = [
        "assets-and-docs.js",
        "github-tutorials.js",
        "docs-translations.js",
        "beta-theme.js",
        "github-login.js",
        "share-url.js"
    ];

    for (var i = 0; i < scripts.length; i++) {
        document.write('<script src="' + base + scripts[i] + '" type="text/javascript"><\/script>');
    }
})();
