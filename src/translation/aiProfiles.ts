import { l10n, type SecretStorage } from 'vscode';
import { AiConnection, translateWithAI } from './ai';
import { anthropicMessages } from './providers/anthropic';
import { openaiChat, openaiResponses } from './providers/openai';
import { cacheTranslations, Translate } from './service';

export const aiProtocols = {
    anthropicMessages: {
        label: 'Claude (Anthropic Messages)',
        baseUrl: 'https://api.anthropic.com/v1',
        request: anthropicMessages,
    },
    openaiChat: {
        label: 'OpenAI Chat Completions',
        baseUrl: 'https://api.openai.com/v1',
        request: openaiChat,
    },
    openaiResponses: {
        label: 'OpenAI Responses',
        baseUrl: 'https://api.openai.com/v1',
        request: openaiResponses,
    },
};
export type AiProtocol = keyof typeof aiProtocols;

export const profileKey = (protocol: AiProtocol) => 'sideread.ai.' + protocol;

export function configuredAI(
    protocol: AiProtocol,
    secrets: Pick<SecretStorage, 'get'>,
): Translate {
    let previous: string | undefined;
    let translate: Translate;
    return async (text, targetLanguage) => {
        const stored = await secrets.get(profileKey(protocol));
        if (!stored)
            throw new Error(
                l10n.t(
                    'Set up this provider with the SideRead: Configure AI Translation command.',
                ),
            );
        if (stored !== previous) {
            const connection: AiConnection = JSON.parse(stored);
            translate = cacheTranslations(
                translateWithAI(aiProtocols[protocol].request, connection),
            );
            previous = stored;
        }
        return translate(text, targetLanguage);
    };
}
