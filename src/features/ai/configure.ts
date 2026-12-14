import { commands, l10n, window } from 'vscode';
import type { AIProfiles } from '../../preferences/aiProfiles';
import {
    aiProtocols,
    type AiProtocol,
} from '../../translation/providers/ai/protocols';

function validateBaseUrl(input: string) {
    try {
        const url = new URL(input);
        if (
            ['https:', 'http:'].includes(url.protocol) &&
            !url.username &&
            !url.password &&
            !url.search &&
            !url.hash
        )
            return;
    } catch {
        // VS Code displays the validation message while the URL is being typed.
    }
    return l10n.t(
        'Enter an HTTP(S) API base URL, including the version prefix (for example /v1).',
    );
}

export function registerConfigureAI(profiles: AIProfiles) {
    return commands.registerCommand('sideread.configureAI', () =>
        configureAI(profiles),
    );
}

async function configureAI(profiles: AIProfiles) {
    const choices = await Promise.all(
        (Object.keys(aiProtocols) as AiProtocol[]).map(async (id) => {
            const profile = await profiles.get(id);
            return {
                id,
                label: aiProtocols[id].label,
                description: profile?.model ?? l10n.t('Not configured'),
                detail: profile?.baseUrl,
            };
        }),
    );
    const choice = await window.showQuickPick(choices, {
        title: l10n.t('SideRead · Configure AI Translation'),
        placeHolder: l10n.t('Select a connection to configure or edit it'),
        matchOnDescription: true,
        matchOnDetail: true,
    });
    if (!choice) return;
    const previous = await profiles.get(choice.id);
    const title = 'SideRead · ' + choice.label;
    const address = await window.showInputBox({
        title,
        prompt: l10n.t(
            'API base URL, including the version prefix (for example /v1)',
        ),
        value: previous?.baseUrl ?? aiProtocols[choice.id].baseUrl,
        validateInput: validateBaseUrl,
        ignoreFocusOut: true,
    });
    if (address === undefined) return;
    const baseUrl = new URL(address.trim()).href.replace(/\/+$/, '');
    const model = await window.showInputBox({
        title,
        prompt: l10n.t('Model ID served by this endpoint'),
        value: previous?.model,
        ignoreFocusOut: true,
        validateInput: (value) =>
            value.trim() ? undefined : l10n.t('Enter a model ID.'),
    });
    if (model === undefined) return;
    const apiKey = await window.showInputBox({
        title,
        password: true,
        ignoreFocusOut: true,
        prompt: l10n.t(
            'API key for {0} (optional for local services)',
            baseUrl,
        ),
        value: previous?.baseUrl === baseUrl ? previous.apiKey : '',
    });
    if (apiKey === undefined) return;
    await profiles.save(choice.id, {
        baseUrl,
        model: model.trim(),
        apiKey: apiKey.trim(),
    });
    void window.showInformationMessage(
        l10n.t(
            '{0} saved. Select it in the SideRead provider setting to use it.',
            choice.label,
        ),
    );
}
