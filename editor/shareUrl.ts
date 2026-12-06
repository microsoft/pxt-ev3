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
 * Builds the static share preview page URL (`<editorBase>share/#<pubId>`).
 */
function buildSharePageUrl(pubId: string): string {
    return `${getEditorBaseUrl()}share/#${pubId}`;
}

/**
 * Rewrites a standard makecode.com share URL into `<editorBase>share/#<id>`.
 */
function rewriteShareUrl(url: string): string {
    if (typeof url !== "string") return url;
    const match = url.match(/^https?:\/\/(?:www\.)?makecode\.com\/([a-zA-Z0-9_-]+)\/?$/);
    if (!match) return url;
    return buildSharePageUrl(match[1]);
}

/**
 * Overrides projectView.getShareUrl (with fallback to publishAsync) and
 * pxt.Cloud.parseScriptId so shareable links point to the static share preview
 * page (`share/#<id>`) and can also be imported back via URL.
 */
export function initShareUrlOverride(projectView: pxt.editor.IProjectView): void {
    const view = projectView as any;
    if (!view || view.__shareUrlPatched) return;
    view.__shareUrlPatched = true;

    const cloud = pxt.Cloud as any;
    if (cloud && typeof cloud.parseScriptId === "function" && !cloud.__shareUrlPatched) {
        cloud.__shareUrlPatched = true;
        const origParseScriptId = cloud.parseScriptId.bind(cloud);
        cloud.parseScriptId = (uri: string): string => {
            const parsed = origParseScriptId(uri);
            if (parsed) return parsed;
            if (typeof uri === "string") {
                const match = uri.trim().match(
                    /^https?:\/\/[^/]+(?:\/[^#?]*)?\/(?:share\/)?(?:#(?:pub:|sandbox:)?|\?(?:id|pub)=)(_[a-zA-Z0-9_-]{6,}|S?\d{5}-\d{5}-\d{5}-\d{5})$/i
                );
                if (match) return match[1];
            }
            return undefined;
        };
    }

    if (typeof view.getShareUrl === "function") {
        const origGetShareUrl = view.getShareUrl.bind(view);
        view.getShareUrl = async (pubId: string, persistent?: boolean) => {
            const shareData: pxt.editor.ShareData = await origGetShareUrl(pubId, persistent);
            if (shareData && pubId) {
                shareData.url = buildSharePageUrl(pubId);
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
