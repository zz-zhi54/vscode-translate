import { workspace } from 'vscode';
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
