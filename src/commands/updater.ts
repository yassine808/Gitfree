import type { Container } from '../container.js';
import { command } from '../system/-webview/command.js';
import { GlCommandBase } from './commandBase.js';

@command()
export class CheckForUpdatesCommand extends GlCommandBase {
	constructor(private readonly container: Container) {
		super('gitlens.checkForUpdates');
	}

	execute(): void {
		void this.container.updater.checkForUpdates({ silent: false });
	}
}
