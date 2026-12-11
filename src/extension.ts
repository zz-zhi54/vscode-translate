import { commands, ExtensionContext, window, workspace } from 'vscode';
import { configureAI } from './configureAI';
import { configuredAI } from './translation/aiProfiles';
import { registerHover } from './hover/register';
import { registerSelectionTranslation } from './selection/register';
import { bing } from './translation/providers/bing';
import { google } from './translation/providers/google';
import { myMemory } from './translation/providers/myMemory';
import {
    cacheTranslations,
    resolveTargetLanguage,
} from './translation/service';

export function activate(context: ExtensionContext) {
    const output = window.createOutputChannel('SideRead', { log: true });
    const providers = {
        bing: cacheTranslations(bing),
        myMemory: cacheTranslations(myMemory),
        google: cacheTranslations(google),
        openaiChat: configuredAI('openaiChat', context.secrets),
        openaiResponses: configuredAI('openaiResponses', context.secrets),
        anthropicMessages: configuredAI('anthropicMessages', context.secrets),
    };
    function getTranslator() {
        const settings = workspace.getConfiguration('sideread');
        const provider = settings.get<keyof typeof providers>(
            'provider',
            'google',
        );
        const target = resolveTargetLanguage(
            settings.get<string>('targetLanguage'),
        );
        return (text: string) => providers[provider](text, target);
    }
    context.subscriptions.push(
        output,
        commands.registerCommand('sideread.configureAI', () =>
            configureAI(context.secrets),
        ),
        registerHover(getTranslator, output),
        registerSelectionTranslation(getTranslator),
    );
}
