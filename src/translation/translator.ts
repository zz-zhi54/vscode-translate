import { cacheTranslations } from './cache';
import { aiProtocols, type AiProtocol } from './providers/ai/protocols';
import { createAIProvider, type AiConnection } from './providers/ai/translate';
import { bing } from './providers/bing';
import { google } from './providers/google';
import { myMemory } from './providers/myMemory';

export type Translator = (text: string) => Promise<string>;
export type TranslationProvider = (
    text: string,
    targetLanguage: string,
) => Promise<string>;

type GetAIProfile = (protocol: AiProtocol) => Promise<AiConnection>;

export function createProviders(getAIProfile: GetAIProfile) {
    function ai(protocol: AiProtocol) {
        return createAIProvider(aiProtocols[protocol].request, () =>
            getAIProfile(protocol),
        );
    }

    return {
        google: cacheTranslations(google),
        bing: cacheTranslations(bing),
        myMemory: cacheTranslations(myMemory),
        openaiChat: ai('openaiChat'),
        openaiResponses: ai('openaiResponses'),
        anthropicMessages: ai('anthropicMessages'),
    };
}

export interface TranslationSettings {
    provider: keyof ReturnType<typeof createProviders>;
    targetLanguage: string;
}

export function createTranslator({
    getSettings,
    getAIProfile,
}: {
    getSettings: () => TranslationSettings;
    getAIProfile: GetAIProfile;
}): Translator {
    // Keep caches for the window lifetime, but read current settings for every request.
    const providers = createProviders(getAIProfile);
    return (text) => {
        const { provider, targetLanguage } = getSettings();
        return providers[provider](text, targetLanguage);
    };
}
