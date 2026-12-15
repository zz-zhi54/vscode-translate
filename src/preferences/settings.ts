import { ConfigurationTarget, workspace } from 'vscode';
import type { TranslationSettings } from '../translation/translator';

export function getSettings(): TranslationSettings {
    const settings = workspace.getConfiguration('sideread');
    return {
        provider: settings.get<TranslationSettings['provider']>(
            'provider',
            'google',
        ),
        targetLanguage:
            settings.get<string>('targetLanguage')?.trim() || 'zh-CN',
    };
}

export function setTargetLanguage(language: string) {
    const settings = workspace.getConfiguration('sideread');
    // Respect a workspace override without creating one for a personal preference.
    const target =
        settings.inspect('targetLanguage')?.workspaceValue !== undefined
            ? ConfigurationTarget.Workspace
            : ConfigurationTarget.Global;
    return settings.update('targetLanguage', language, target);
}
