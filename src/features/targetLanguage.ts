import { commands, env, l10n, window } from 'vscode';
import { getSettings, setTargetLanguage } from '../preferences/settings';

// Keep the setting open to other language tags supported by the provider.
const languages = [
    'zh-CN',
    'zh-TW',
    'en',
    'ja',
    'es',
    'pt-BR',
    'ru',
    'ko',
    'fr',
    'de',
    'it',
    'pl',
    'cs',
    'hu',
    'tr',
];

export function registerTargetLanguage() {
    return commands.registerCommand(
        'sideread.selectTargetLanguage',
        async () => {
            const { targetLanguage } = getSettings();
            const names = new Intl.DisplayNames(env.language, {
                type: 'language',
            });
            const items = languages.map((code) => {
                const tag =
                    code === 'zh-CN'
                        ? 'zh-Hans'
                        : code === 'zh-TW'
                          ? 'zh-Hant'
                          : code;
                return { label: names.of(tag)!, description: code, code };
            });
            const choice = await window.showQuickPick(items, {
                title: l10n.t('Target language (current: {0})', targetLanguage),
                matchOnDescription: true,
            });
            if (choice && choice.code !== targetLanguage)
                await setTargetLanguage(choice.code);
        },
    );
}
