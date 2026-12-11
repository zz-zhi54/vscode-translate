// Both providers and feature entry points exchange plain text and BCP 47 language tags.
export type Translate = (
    text: string,
    targetLanguage: string,
) => Promise<string>;

export function resolveTargetLanguage(setting?: string) {
    return setting?.trim() || 'zh-CN';
}

export function cacheTranslations(provider: Translate): Translate {
    const recent = new Map<string, Promise<string>>();
    return async (text, targetLanguage) => {
        const key = JSON.stringify([targetLanguage, text]);
        const previous = recent.get(key);
        if (previous) return previous;

        const translation = provider(text, targetLanguage);
        recent.set(key, translation);
        if (recent.size > 512) recent.delete(recent.keys().next().value!);
        try {
            return await translation;
        } catch (error) {
            if (recent.get(key) === translation) recent.delete(key);
            throw error;
        }
    };
}
