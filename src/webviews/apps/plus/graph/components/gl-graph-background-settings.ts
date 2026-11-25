import * as l10n from '@vscode/l10n';
import { css, html, LitElement } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { when } from 'lit/directives/when.js';
import type { GlSwitch } from '../../../shared/components/switch/switch.js';
import { actionButton } from '../styles/graph.css.js';
import type { GraphBackgroundPreferences } from '../utils/background.utils.js';
import {
	getGraphBackgroundPreferences,
	normalizeGraphBackgroundColor,
	setGraphBackgroundPreferences,
} from '../utils/background.utils.js';
import '../../../shared/components/switch/switch.js';
import '@gitlens/components/components/codeIcon.js';
import '@gitlens/components/components/overlays/popover.js';
import '@gitlens/components/components/overlays/tooltip.js';

declare global {
	interface HTMLElementTagNameMap {
		'gl-graph-background-settings': GlGraphBackgroundSettings;
	}
}

/**
 * Background Settings — the gear beside the Launchpad in the graph header. Opens a popover with a
 * switch for the animated ASCII backdrop and, while that's off, a color picker plus the solid
 * backdrop's hex value.
 *
 * The preference is webview-local (see `background.utils.ts`) and this element both persists it and
 * announces changes on `gl-graph-background-change`; `gl-graph-app` re-renders the backdrop from the
 * same event.
 */
@customElement('gl-graph-background-settings')
export class GlGraphBackgroundSettings extends LitElement {
	static override styles = [
		actionButton,
		css`
			:host {
				display: inline-flex;
			}

			.settings {
				display: flex;
				flex-direction: column;
				gap: var(--gl-space-6);
				min-width: 26rem;
				padding: var(--gl-space-8);
			}

			.settings__row {
				display: flex;
				gap: var(--gl-space-6);
				align-items: center;
			}

			.settings__label {
				flex: 1 1 auto;
				font-size: var(--gl-font-md);
				color: var(--vscode-foreground);
			}

			.settings__swatch {
				flex: none;
				width: 3.2rem;
				height: 2.4rem;
				padding: 0;
				cursor: pointer;
				background: none;
				border: 0.1rem solid var(--vscode-dropdown-border, transparent);
				border-radius: var(--gl-radius-sm);
			}

			.settings__hex {
				flex: 0 0 9rem;
				min-width: 0;
				padding: 0.3rem 0.6rem;
				font-family: var(--vscode-editor-font-family);
				font-size: var(--gl-font-md);
				color: var(--vscode-input-foreground);
				background: var(--vscode-input-background);
				border: 0.1rem solid var(--vscode-input-border, transparent);
				border-radius: var(--gl-radius-sm);
			}

			.settings__swatch:focus-visible,
			.settings__hex:focus-visible {
				outline: 0.1rem solid var(--vscode-focusBorder);
				outline-offset: -0.1rem;
			}

			.settings__footer {
				padding-top: var(--gl-space-4);
				font-size: var(--gl-font-sm);
				color: var(--vscode-descriptionForeground);
				border-top: 0.1rem solid var(--vscode-widget-border, transparent);
			}
		`,
	];

	@state()
	private _preferences = getGraphBackgroundPreferences();

	/** The installed extension version, supplied by the graph header. */
	@property({ attribute: false })
	version?: string;

	override render(): unknown {
		const { gradient, color } = this._preferences;

		return html`<gl-popover placement="bottom-end" trigger="click focus" ?arrow=${false} .distance=${0}>
			<gl-tooltip slot="anchor" placement="bottom">
				<button
					type="button"
					class="action-button"
					aria-haspopup="dialog"
					aria-label=${l10n.t('Background Settings')}
				>
					<code-icon icon="gear"></code-icon>
				</button>
				<span slot="content">${l10n.t('Background Settings')}</span>
			</gl-tooltip>
			<div slot="content" class="settings" role="group" aria-label=${l10n.t('Background Settings')}>
				<div class="settings__row">
					<span class="settings__label">${l10n.t('Gradient ASCII background')}</span>
					<gl-switch
						.checked=${gradient}
						label=${l10n.t('Gradient ASCII background')}
						@change=${this.handleGradientChange}
					></gl-switch>
				</div>
				${when(
					!gradient,
					() => html`<div class="settings__row">
						<span class="settings__label">${l10n.t('Color')}</span>
						<input
							class="settings__swatch"
							type="color"
							.value=${color}
							aria-label=${l10n.t('Background color')}
							@input=${this.handleColorInput}
						/>
						<input
							class="settings__hex"
							.value=${color}
							aria-label=${l10n.t('Background color hex')}
							spellcheck="false"
							@change=${this.handleHexChange}
						/>
					</div>`,
				)}
				${when(
					this.version != null,
					() => html`<div class="settings__footer">${l10n.t('Git Free v{0}', this.version!)}</div>`,
				)}
			</div>
		</gl-popover>`;
	}

	private handleGradientChange(e: Event): void {
		this.applyPreferences({ gradient: (e.currentTarget as GlSwitch).checked, color: this._preferences.color });
	}

	private handleColorInput(e: Event): void {
		const color = normalizeGraphBackgroundColor((e.currentTarget as HTMLInputElement).value);
		if (color == null) return;

		this.applyPreferences({ gradient: false, color: color });
	}

	private handleHexChange(e: Event): void {
		const input = e.currentTarget as HTMLInputElement;
		const color = normalizeGraphBackgroundColor(input.value);
		if (color == null) {
			// Reject the malformed value instead of silently painting an invalid color.
			input.value = this._preferences.color;
			return;
		}

		input.value = color;
		this.applyPreferences({ gradient: false, color: color });
	}

	private applyPreferences(preferences: GraphBackgroundPreferences): void {
		this._preferences = preferences;
		setGraphBackgroundPreferences(preferences);

		this.dispatchEvent(
			new CustomEvent<GraphBackgroundPreferences>('gl-graph-background-change', {
				detail: preferences,
				bubbles: true,
				composed: true,
			}),
		);
	}
}
