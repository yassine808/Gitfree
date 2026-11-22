import { consume } from '@lit/context';
import { css, html, LitElement } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import type { SubscriptionState } from '../../../../../constants.subscription.js';
import type { Source } from '../../../../../constants.telemetry.js';
import type { GlButton } from '../../../shared/components/button.js';
import type { PromosContext } from '../../../shared/contexts/promos.js';
import { promosContext } from '../../../shared/contexts/promos.js';
import { linkStyles } from './vscode.css.js';
import '../../../shared/components/button.js';
import '@gitlens/components/components/codeIcon.js';
import '../../../shared/components/promo.js';

declare global {
	interface HTMLElementTagNameMap {
		'gl-feature-gate-plus-state': GlFeatureGatePlusState;
	}

	// interface GlobalEventHandlersEventMap {}
}

/**
 * @tag gl-feature-gate-plus-state
 *
 * @slot feature
 */
@customElement('gl-feature-gate-plus-state')
export class GlFeatureGatePlusState extends LitElement {
	static override styles = [
		css`
			:host {
				--link-foreground: var(--vscode-textLink-foreground);
				--link-foreground-active: var(--vscode-textLink-activeForeground);
			}

			:host([appearance='alert']) {
				--link-decoration-default: underline;
				--link-foreground: color-mix(in srgb, var(--section-foreground) 50%, var(--vscode-textLink-foreground));
				--link-foreground-active: color-mix(
					in srgb,
					var(--section-foreground) 50%,
					var(--vscode-textLink-activeForeground)
				);
			}

			:host([appearance='default']) gl-button:only-child {
				width: 100%;
				max-width: 300px;
			}

			/* Collapses the CTA to a block, centered button in narrow default-appearance gates.
  A deliberate literal — this threshold is independent of the compact threshold shared
  via featureGateCompactThreshold (and of the alert dialog's same-valued width cap). */
			@container (max-width: 60rem) {
				:host([appearance='default']) gl-button:not(.inline) {
					display: block;
					margin-right: auto;
					margin-left: auto;
				}
			}

			:host([appearance='alert']) gl-button:not(.inline) {
				display: block;
				margin-right: auto;
				margin-left: auto;
			}

			/* .trial's first paragraph is excluded: wrapping the trailing paragraphs made it a
  :first-child, which would newly zero its top margin at every size — full-size
  spacing must stay as it was before the wrapper existed. */
			:host([appearance='alert']) p:first-child:not(.trial p) {
				margin-top: 0;
			}

			:host([appearance='alert']) p:last-child {
				margin-bottom: 0;
			}

			.centered {
				text-align: center;
			}

			/* Centering lives on the wrapper (not the paragraphs) because the compact mode below
  turns the paragraphs inline — text-align only aligns content of block containers. */
			.trial {
				text-align: center;
			}

			.actions-row {
				display: flex;
				gap: 0.6em;
				align-items: baseline;
				justify-content: center;
				white-space: nowrap;
			}

			/* Like .actions-row but center-aligned, for a row that mixes a text button with an
  icon-only button: their baselines don't match (a text baseline vs the synthesized
  bottom edge of the icon button's flex box), so centering the equal-height button
  boxes is what lines them up. */
			.actions-row-center {
				display: flex;
				gap: 0.6em;
				align-items: center;
				justify-content: center;
				white-space: nowrap;
			}

			.hint {
				border-bottom: var(--gl-border-width) dashed currentcolor;
			}

			hr {
				border: none;
				border-top: var(--gl-border-width) solid
					color-mix(in srgb, var(--section-border-color) 20%, transparent);
			}
		`,
		linkStyles,
	];

	@query('gl-button')
	private readonly button?: GlButton;

	@property()
	appearance?: 'alert' | 'default';

	@property()
	featureRestriction?: 'all' | 'private-repos';

	@property()
	featureWithArticleIfNeeded?: string;

	@consume({ context: promosContext })
	private promos!: PromosContext;

	@property({ type: Object })
	source?: Source;

	@property({ attribute: false, type: Number })
	state?: SubscriptionState;

	private _ctaPrimed = false;

	protected override updated(): void {
		// Prime the CTA for Enter — once, on the first update that actually renders a button
		// (`state` can arrive after the first render, which emits nothing until then). Don't
		// scroll it into view: in constrained placements the button sits far below the fold and
		// scrolling to it hides the gate's title/context. The latch keeps later reactive updates
		// (e.g. a subscription refresh) from stealing focus the user has since moved.
		if (this._ctaPrimed || this.appearance !== 'alert') return;

		const button = this.button;
		if (button == null) return;

		this._ctaPrimed = true;
		queueMicrotask(() => button.focus({ preventScroll: true }));
	}

	override render(): unknown {
		// Gitfree: no upgrade, trial, or reactivation pane is ever shown.
		return undefined;
	}

	private renderPromo() {
		return html`<gl-promo
			.promoPromise=${this.promos.getApplicablePromo(undefined, 'gate')}
			.source=${this.source}
		></gl-promo>`;
	}
}
