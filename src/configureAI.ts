import { l10n, SecretStorage, window } from 'vscode';
import { AiConnection } from './translation/ai';
import { aiProtocols, AiProtocol, profileKey } from './translation/aiProfiles';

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

export async function configureAI(secrets: SecretStorage) {
    const choices = await Promise.all(
        (Object.keys(aiProtocols) as AiProtocol[]).map(async (id) => {
            const stored = await secrets.get(profileKey(id));
            const profile: AiConnection | undefined = stored
                ? JSON.parse(stored)
                : undefined;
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
    const key = profileKey(choice.id);
    const stored = await secrets.get(key);
    const previous: AiConnection | undefined = stored
        ? JSON.parse(stored)
        : undefined;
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
    await secrets.store(
        key,
        JSON.stringify({
            baseUrl,
            model: model.trim(),
            apiKey: apiKey.trim(),
        } satisfies AiConnection),
    );
    void window.showInformationMessage(
        l10n.t(
            '{0} saved. Select it in the SideRead provider setting to use it.',
            choice.label,
        ),
    );
}
