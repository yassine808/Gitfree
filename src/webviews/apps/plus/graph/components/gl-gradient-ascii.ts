import { css, html, LitElement } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import type { GradientAsciiClickEffect, GradientAsciiSettings, GradientAsciiShape } from './gradientAsciiRenderer.js';
import { GradientAsciiRenderer } from './gradientAsciiRenderer.js';

declare global {
	interface HTMLElementTagNameMap {
		'gl-gradient-ascii': GlGradientAscii;
	}
}

/**
 * The Commit Graph's ambient background: React Bits' `GradientASCII` effect, ported to a plain
 * WebGL2 renderer (see `gradientAsciiRenderer.ts`). Draws behind the graph content and scrambles
 * under the pointer; it never receives input itself (`pointer-events: none`), the renderer listens
 * on the window.
 */
@customElement('gl-gradient-ascii')
export class GlGradientAscii extends LitElement {
	static override styles = css`
		:host {
			position: absolute;
			inset: 0;
			z-index: 0;
			display: block;
			overflow: hidden;
			pointer-events: none;
		}

		canvas {
			display: block;
			width: 100%;
			height: 100%;
		}
	`;

	@property({ attribute: false })
	colors: string[] = ['#7c3aed', '#000000', '#000000', '#000000'];

	@property({ attribute: false })
	shape: GradientAsciiShape = 'horizon';

	@property({ attribute: false })
	characters = ' =+xX0S8#@';

	@property({ attribute: false })
	cellSize = 18;

	@property({ attribute: false })
	density = 0.8;

	@property({ attribute: false })
	glyphOpacity = 0.85;

	@property({ attribute: false })
	glow = 0.2;

	@property({ attribute: false })
	depthOfField = 0;

	@property({ attribute: false })
	flicker = 0.2;

	@property({ attribute: false })
	softness = 0.5;

	@property({ attribute: false })
	scale = 1;

	@property({ attribute: false })
	flow = 0.5;

	@property({ attribute: false })
	speed = 1;

	@property({ attribute: false })
	gradientOpacity = 0.9;

	@property({ attribute: false })
	grain = 0.08;

	@property({ attribute: false })
	variation = 0;

	@property({ attribute: false })
	mouseInteraction = true;

	@property({ attribute: false })
	scrambleRadius = 0.1;

	@property({ attribute: false })
	clickEffect: GradientAsciiClickEffect = 'wave';

	@property({ attribute: false })
	intro = true;

	@property({ attribute: false })
	lightMode = false;

	@property({ attribute: false })
	fontFamily?: string;

	@property({ attribute: false })
	dpr?: number;

	@query('canvas')
	private _canvas!: HTMLCanvasElement;

	private _renderer?: GradientAsciiRenderer;

	override firstUpdated(): void {
		const gl = this._canvas.getContext('webgl2', {
			alpha: true,
			premultipliedAlpha: true,
			antialias: false,
			depth: false,
			stencil: false,
		});
		if (!gl) return;

		this._renderer = new GradientAsciiRenderer(this, this._canvas, gl, this._settings());
	}

	override updated(changedProperties: Map<PropertyKey, unknown>): void {
		super.updated(changedProperties);

		if (changedProperties.size === 0) return;

		this._renderer?.setSettings(this._settings());
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback?.();

		this._renderer?.dispose();
		this._renderer = undefined;
	}

	override render(): unknown {
		return html`<canvas aria-hidden="true"></canvas>`;
	}

	private _settings(): GradientAsciiSettings {
		const colors = this.colors.length ? this.colors.slice(0, 8) : ['#000000'];
		return {
			colors: colors.length > 1 ? colors : [colors[0], colors[0]],
			shape: this.shape,
			characters: this.characters || ' =+xX0S8#@',
			cellSize: this.cellSize,
			density: this.density,
			glyphOpacity: this.glyphOpacity,
			glow: this.glow,
			depthOfField: this.depthOfField,
			flicker: this.flicker,
			softness: this.softness,
			scale: this.scale,
			flow: this.flow,
			speed: this.speed,
			gradientOpacity: this.gradientOpacity,
			grain: this.grain,
			variation: this.variation,
			mouseInteraction: this.mouseInteraction,
			scrambleRadius: this.scrambleRadius,
			clickEffect: this.clickEffect,
			intro: this.intro,
			lightMode: this.lightMode,
			fontFamily: this.fontFamily,
			dpr: this.dpr,
		};
	}
}
