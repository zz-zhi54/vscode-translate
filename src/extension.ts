import { ExtensionContext, window } from 'vscode';
import { registerConfigureAI } from './features/ai/configure';
import { registerHover } from './features/hover/register';
import { registerSelectionTranslation } from './features/selection/register';
import { createAIProfiles } from './preferences/aiProfiles';
import { getSettings } from './preferences/settings';
import { createTranslator } from './translation/translator';

export function activate(context: ExtensionContext) {
    const output = window.createOutputChannel('SideRead', { log: true });
    const profiles = createAIProfiles(context.secrets);
    const translate = createTranslator({
        getSettings,
        getAIProfile: profiles.require,
    });
    context.subscriptions.push(
        output,
        registerConfigureAI(profiles),
        registerHover(translate, output),
        registerSelectionTranslation(translate),
    );
}
