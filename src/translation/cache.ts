import type { TranslationProvider } from './translator';

export function cacheTranslations(
    provider: TranslationProvider,
): TranslationProvider {
    const recent = new Map<string, Promise<string>>();
    return async (text, targetLanguage) => {
        const source = text.trim();
        if (!source) return text;

        const key = JSON.stringify([targetLanguage, source]);
        const translation = recent.get(key) ?? provider(source, targetLanguage);
        // Reinsert hits so the first entry is always the least recently used.
        recent.delete(key);
        recent.set(key, translation);
        if (recent.size > 512) recent.delete(recent.keys().next().value!);
        try {
            const translated = await translation;
            return text.replace(source, () => translated);
        } catch (error) {
            if (recent.get(key) === translation) recent.delete(key);
            throw error;
        }
    };
}
