import { css } from 'lit';

export const graphChecksPopoverStyles = css`
	:host {
		display: contents;
	}

	.popover {
		position: fixed;
		z-index: var(--gl-z-popover, 1000);
		display: flex;
		flex-direction: column;
		inline-size: 360px;
		max-inline-size: calc(100vw - 16px);
		overflow: hidden;
		color: var(--vscode-editorWidget-foreground);
		background: var(--vscode-editorWidget-background);
		border: 1px solid var(--vscode-editorWidget-border, var(--vscode-contrastBorder, transparent));
		border-radius: 6px;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
		font-size: 1.3rem;
	}

	header {
		display: flex;
		gap: 0.8rem;
		align-items: center;
		padding: 10px 12px;
		border-bottom: 1px solid var(--vscode-widget-border, var(--vscode-contrastBorder, transparent));
	}

	.summary {
		display: flex;
		gap: 0.8rem;
		align-items: center;
		min-inline-size: 0;
		font-weight: 600;
	}

	.summary__label {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.close {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-inline-start: auto;
		padding: 0.3rem;
		color: var(--vscode-icon-foreground);
		background: transparent;
		border: none;
		border-radius: 4px;
		cursor: pointer;
	}

	.close:hover {
		background: var(--vscode-toolbar-hoverBackground);
	}

	.list {
		display: flex;
		flex-direction: column;
		padding: 4px 0;
		overflow-y: auto;
	}

	.check {
		display: flex;
		gap: 0.8rem;
		align-items: flex-start;
		inline-size: 100%;
		padding: 6px 12px;
		color: inherit;
		font: inherit;
		text-align: start;
		background: transparent;
		border: none;
	}

	.check--link {
		cursor: pointer;
	}

	.check--link:hover {
		background: var(--vscode-list-hoverBackground);
	}

	.check:disabled {
		color: inherit;
		opacity: 1;
	}

	.check__icon {
		flex: none;
		margin-block-start: 0.1rem;
		--code-icon-size: 1.5rem;
	}

	.check--passed .check__icon {
		color: var(--vscode-gitDecoration-addedResourceForeground);
	}

	.check--failed .check__icon {
		color: var(--vscode-gitDecoration-deletedResourceForeground);
	}

	.check--pending .check__icon {
		color: var(--vscode-gitDecoration-modifiedResourceForeground);
	}

	.check--skipped .check__icon {
		color: var(--vscode-descriptionForeground);
	}

	.summary--passed .summary__icon {
		color: var(--vscode-gitDecoration-addedResourceForeground);
	}

	.summary--failed .summary__icon {
		color: var(--vscode-gitDecoration-deletedResourceForeground);
	}

	.summary--pending .summary__icon {
		color: var(--vscode-gitDecoration-modifiedResourceForeground);
	}

	.summary__icon {
		flex: none;
		--code-icon-size: 1.6rem;
	}

	.check__text {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		min-inline-size: 0;
	}

	.check__name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.check__meta {
		overflow: hidden;
		color: var(--vscode-descriptionForeground);
		font-size: 1.1rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.message {
		padding: 16px 12px;
		color: var(--vscode-descriptionForeground);
		text-align: center;
	}

	.message code-icon {
		vertical-align: middle;
	}

	footer {
		padding: 8px 12px;
		border-top: 1px solid var(--vscode-widget-border, var(--vscode-contrastBorder, transparent));
	}

	.footer-link {
		display: inline-flex;
		gap: 0.4rem;
		align-items: center;
		padding: 0;
		color: var(--vscode-textLink-foreground);
		font: inherit;
		background: transparent;
		border: none;
		cursor: pointer;
	}

	.footer-link:hover {
		color: var(--vscode-textLink-activeForeground);
		text-decoration: underline;
	}
`;
