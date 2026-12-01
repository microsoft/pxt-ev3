/**
 * Returns true when the editor is served from a local/private origin where
 * shared links pointing back to the current host would not work for others.
 */
function isLocalOrigin(): boolean {
    const { hostname, protocol } = window.location;
    return protocol === "file:"
        || hostname === "localhost"
        || hostname === "127.0.0.1"
        || hostname === "::1"
        || hostname === "[::1]"
        || hostname === "0.0.0.0"
        || /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)
        || hostname.endsWith(".local");
}

/**
 * Resolves the base directory URL of the currently running editor page.
 */
function getCurrentOriginUrl(): string {
    try {
        return new URL("./", window.location.href).href;
    } catch (e) {
        return window.location.origin + "/";
    }
}

/**
 * Returns the public base URL to use in shared project links.
 * On local origins, falls back to the target's configured public homeUrl or
 * embedUrl (filtering out relative routes such as "/" set by `pxt staticpkg`).
 */
function getEditorBaseUrl(): string {
    if (isLocalOrigin()) {
        const candidates = [
            pxt.appTarget?.appTheme?.homeUrl,
            pxt.appTarget?.appTheme?.embedUrl
        ];
        for (const url of candidates) {
            if (typeof url === "string" && /^https?:\/\//i.test(url)) {
                return url.endsWith("/") ? url : `${url}/`;
            }
        }
    }
    return getCurrentOriginUrl();
}

/**
 * Rewrites a standard makecode.com share URL into `<editorBase>#pub:<id>`.
 */
function rewriteShareUrl(url: string): string {
    if (typeof url !== "string") return url;
    const match = url.match(/^https?:\/\/(?:www\.)?makecode\.com\/([a-zA-Z0-9_-]+)\/?$/);
    if (!match) return url;
    return `${getEditorBaseUrl()}#pub:${match[1]}`;
}

/**
 * Overrides projectView.getShareUrl (with fallback to publishAsync) so
 * shareable links point to the current BrickCode editor (#pub:<id>) across
 * static, local, and cloud builds.
 */
export function initShareUrlOverride(projectView: pxt.editor.IProjectView): void {
    const view = projectView as any;
    if (!view || view.__shareUrlPatched) return;
    view.__shareUrlPatched = true;

    if (typeof view.getShareUrl === "function") {
        const origGetShareUrl = view.getShareUrl.bind(view);
        view.getShareUrl = async (pubId: string, persistent?: boolean) => {
            const shareData: pxt.editor.ShareData = await origGetShareUrl(pubId, persistent);
            if (shareData && pubId) {
                shareData.url = `${getEditorBaseUrl()}#pub:${pubId}`;
            }
            return shareData;
        };
        return;
    }

    if (typeof view.publishAsync === "function") {
        const origPublishAsync = view.publishAsync.bind(view);
        view.publishAsync = async (...args: any[]) => {
            const shareData: pxt.editor.ShareData = await origPublishAsync(...args);
            if (shareData && typeof shareData.url === "string") {
                shareData.url = rewriteShareUrl(shareData.url);
            }
            return shareData;
        };
    }
}
