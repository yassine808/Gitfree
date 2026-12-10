import * as l10n from '@vscode/l10n';
import { html, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { cspStyleMap } from '@gitlens/components/cspStyleMap.directive.js';
import { formatPlural } from '@gitlens/utils/plural.js';
import type { GraphCheckState, GraphCommitCheck, GraphCommitCheckState } from '../../../../plus/graph/protocol.js';
import { graphChecksPopoverStyles } from './gl-graph-checks-popover.css.js';
import '@gitlens/components/components/codeIcon.js';

declare global {
	interface HTMLElementTagNameMap {
		'gl-graph-checks-popover': GlGraphChecksPopover;
	}

	interface GlobalEventHandlersEventMap {
		/** The popover was dismissed by its close button, Escape, or a click outside it. */
		'gl-checks-popover-dismiss': CustomEvent<void>;
		/** A check (or the commit page footer) was clicked — the host opens the URL externally. */
		'gl-checks-open-url': CustomEvent<{ url: string }>;
	}
}

const checkIcons: Record<GraphCommitCheckState, string> = {
	passed: 'pass-filled',
	failed: 'error',
	pending: 'circle-filled',
	skipped: 'pass-filled',
};

const checkLabels: Record<GraphCommitCheckState, string> = {
	passed: l10n.t('Passed'),
	failed: l10n.t('Failed'),
	pending: l10n.t('Pending'),
	skipped: l10n.t('Skipped'),
};

/** GitHub-style checks panel anchored to a commit row's Checks glyph. Host-agnostic: the caller supplies
 *  the normalized checks and this only renders and reports interactions. */
@customElement('gl-graph-checks-popover')
export class GlGraphChecksPopover extends LitElement {
	static override styles = [graphChecksPopoverStyles];

	/** The anchor row's sha, used only for the dialog's accessible label. */
	@property()
	sha = '';

	/** Anchor coordinates (the Checks glyph's center), in viewport pixels. */
	@property({ attribute: false })
	x = 0;

	@property({ attribute: false })
	y = 0;

	@property({ attribute: false })
	checks: readonly GraphCommitCheck[] | undefined;

	/** The row's rollup state, so a details read that comes back empty still says something truthful. */
	@property({ attribute: false })
	state: GraphCheckState | undefined;

	@property({ type: Boolean })
	loading = false;

	@property({ attribute: false })
	url: string | undefined;

	override connectedCallback(): void {
		super.connectedCallback?.();
		document.addEventListener('pointerdown', this.onDocumentPointerDown, true);
		document.addEventListener('keydown', this.onDocumentKeyDown, true);
		window.addEventListener('scroll', this.onWindowScroll, true);
		window.addEventListener('resize', this.onWindowScroll);
	}

	override disconnectedCallback(): void {
		document.removeEventListener('pointerdown', this.onDocumentPointerDown, true);
		document.removeEventListener('keydown', this.onDocumentKeyDown, true);
		window.removeEventListener('scroll', this.onWindowScroll, true);
		window.removeEventListener('resize', this.onWindowScroll);
		super.disconnectedCallback?.();
	}

	override render() {
		const checks = this.checks ?? [];
		const summary = this.getSummary(checks);
		const position = this.getPosition();
		const url = this.url;

		return html`<div
			class="popover"
			role="dialog"
			aria-label=${l10n.t('Checks for commit {0}', this.sha.substring(0, 8))}
			style=${cspStyleMap(position)}
		>
			<header>
				<span class="summary summary--${summary.state}">
					${
						this.loading
							? html`<code-icon class="summary__icon" icon="loading" modifier="spin"></code-icon>`
							: html`<code-icon
									class="summary__icon"
									icon=${summary.icon}
									aria-hidden="true"
								></code-icon>`
					}
					<span class="summary__label" role="status">${summary.label}</span>
				</span>
				<button class="close" type="button" @click=${this.onDismiss} aria-label=${l10n.t('Close checks')}>
					<code-icon icon="close" aria-hidden="true"></code-icon>
				</button>
			</header>
			<div class="list">
				${
					this.loading
						? html`<div class="message">${l10n.t('Loading checks…')}</div>`
						: checks.length === 0
							? html`<div class="message">${l10n.t('No checks reported for this commit')}</div>`
							: checks.map(check => this.renderCheck(check))
				}
			</div>
			${
				url != null
					? html`<footer>
							<button class="footer-link" type="button" @click=${() => this.onOpenUrl(url)}>
								${l10n.t('View on GitHub')}<code-icon
									icon="link-external"
									aria-hidden="true"
								></code-icon>
							</button>
						</footer>`
					: nothing
			}
		</div>`;
	}

	private renderCheck(check: GraphCommitCheck) {
		const icon = checkIcons[check.state];
		const meta = check.app ?? check.description;
		const url = check.url;
		const clickable = url != null;

		return html`<button
			class="check check--${check.state} ${clickable ? 'check--link' : ''}"
			type="button"
			?disabled=${!clickable}
			title=${clickable ? l10n.t('Open {0}', check.name) : check.name}
			@click=${() => {
				if (url != null) {
					this.onOpenUrl(url);
				}
			}}
		>
			<code-icon class="check__icon" icon=${icon} aria-label=${checkLabels[check.state]}></code-icon>
			<span class="check__text">
				<span class="check__name">${check.name}</span>
				${meta != null && meta.length > 0 ? html`<span class="check__meta">${meta}</span>` : nothing}
			</span>
		</button>`;
	}

	private getSummary(checks: readonly GraphCommitCheck[]) {
		if (this.loading) {
			return { state: 'pending', icon: 'loading', label: l10n.t('Loading checks…') };
		}

		let failed = 0;
		let pending = 0;
		for (const check of checks) {
			if (check.state === 'failed') {
				failed++;
			} else if (check.state === 'pending') {
				pending++;
			}
		}

		if (failed > 0) {
			return {
				state: 'failed',
				icon: 'error',
				label: formatPlural(
					l10n.t('{count, plural, one{{count} failing check} other{{count} failing checks}}'),
					{ count: failed },
				),
			};
		}
		if (pending > 0) {
			return {
				state: 'pending',
				icon: 'circle-filled',
				label: formatPlural(
					l10n.t('{count, plural, one{{count} check pending} other{{count} checks pending}}'),
					{ count: pending },
				),
			};
		}
		if (checks.length > 0) {
			return { state: 'passed', icon: 'pass-filled', label: l10n.t('All checks passed') };
		}

		// The rollup knows the outcome even when the details read failed or returned nothing new.
		switch (this.state) {
			case 'failed':
				return { state: 'failed', icon: 'error', label: l10n.t('Checks failed') };
			case 'pending':
				return { state: 'pending', icon: 'circle-filled', label: l10n.t('Checks pending') };
			case 'success':
				return { state: 'passed', icon: 'pass-filled', label: l10n.t('All checks passed') };
			default:
				return { state: 'none', icon: 'circle-slash', label: l10n.t('No checks reported') };
		}
	}

	/** Fixed-position clamp: open below the glyph unless the viewport is short there, otherwise above. */
	private getPosition(): Record<string, string> {
		const width = 360;
		const viewportWidth = window.innerWidth;
		const viewportHeight = window.innerHeight;
		const left = Math.max(8, Math.min(this.x - width + 20, viewportWidth - width - 8));

		const below = viewportHeight - this.y - 22;
		const above = this.y - 22;
		const maxHeight = Math.min(420, viewportHeight - 16);
		if (below < 180 && above > below) {
			return {
				left: `${left}px`,
				bottom: `${viewportHeight - this.y + 14}px`,
				maxHeight: `${Math.min(maxHeight, Math.max(120, above))}px`,
			};
		}

		return {
			left: `${left}px`,
			top: `${this.y + 14}px`,
			maxHeight: `${Math.min(maxHeight, Math.max(120, below))}px`,
		};
	}

	private onDocumentPointerDown = (event: PointerEvent): void => {
		const path = event.composedPath();
		if (path.includes(this)) return;

		// The glyph itself toggles the panel from the graph's own click handler. Dismissing here first
		// would make a second click on the same glyph reopen it instead of close it.
		for (const el of path) {
			if (el instanceof Element && el.classList.contains('gl-graph__checks')) return;
		}

		this.onDismiss();
	};

	private onDocumentKeyDown = (event: KeyboardEvent): void => {
		if (event.key !== 'Escape') return;

		event.preventDefault();
		event.stopPropagation();
		this.onDismiss();
	};

	private onWindowScroll = (event: Event): void => {
		// Scrolling the checks list itself must not dismiss the panel; anything behind it must.
		if (event.target instanceof Node && this.contains(event.target)) return;

		this.onDismiss();
	};

	private onDismiss = (): void => {
		this.dispatchEvent(new CustomEvent('gl-checks-popover-dismiss'));
	};

	private onOpenUrl(url: string): void {
		this.dispatchEvent(new CustomEvent('gl-checks-open-url', { detail: { url: url } }));
	}
}
