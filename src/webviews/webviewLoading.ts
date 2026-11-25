import { getNonce } from '@gitlens/utils/crypto.js';

/**
 * A minimal, script-free first-paint page: a themed spinner shown until the webview's real HTML is
 * ready. The provider factory (a dynamic import) and the provider's `onShowing` can take seconds on a
 * cold start, and an unset webview is just a blank pane until then.
 */
export function getWebviewLoadingHtml(cspSource: string): string {
	const nonce = getNonce();
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource} 'nonce-${nonce}';" />
<style nonce="${nonce}">
html, body { height: 100%; margin: 0; }
body { display: flex; align-items: center; justify-content: center; background: var(--vscode-editor-background, #1e1e1e); }
.gl-loading { width: 2.4rem; height: 2.4rem; border: 0.2rem solid var(--vscode-progressBar-background, #0e7ad8); border-right-color: transparent; border-radius: 50%; animation: gl-spin 0.9s linear infinite; }
@keyframes gl-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .gl-loading { animation-duration: 2.4s; } }
</style>
</head>
<body><div class="gl-loading" role="presentation"></div></body>
</html>`;
}
