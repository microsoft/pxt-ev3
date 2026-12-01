/* Add class to body to customize CSS for beta / non-production hosts. */
(function() {
    if (window.location.hostname != "brickcode.org") {
        window.addEventListener("DOMContentLoaded", function() {
            document.body.classList.add("ev3beta");
        });
    }
})();
