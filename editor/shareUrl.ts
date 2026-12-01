function getEditorBaseUrl(): string {
    try {
        return new URL("./", window.location.href).href;
    } catch (e) {
        return window.location.origin + "/";
    }
}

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
