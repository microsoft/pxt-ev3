/* Automatically select "API key" for GitHub login dialog, as OAuth
 * cannot work with static GitHub Pages hosting. */
(function() {
    function bindGitHubLoginHook() {
        function callback(mutationList) {
            for (var i = 0; i < mutationList.length; i++) {
                var mutation = mutationList[i];
                if (mutation.type === "childList") {
                    mutation.addedNodes.forEach(function(node) {
                        if (!node.querySelectorAll) return;
                        node.querySelectorAll("h3").forEach(function(hdr) {
                            if (hdr.textContent.includes("GitHub")) {
                                var link = node.querySelector("a.ui.link");
                                if (link) {
                                    console.log("Selecting GitHub API token mode");
                                    link.click();
                                }
                            }
                        });
                    });
                }
            }
        }

        var observer = new MutationObserver(callback);
        observer.observe(document.body, { childList: true, subtree: false });
    }

    window.addEventListener("DOMContentLoaded", bindGitHubLoginHook);
})();
