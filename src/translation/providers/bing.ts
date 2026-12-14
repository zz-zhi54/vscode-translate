import type { TranslationProvider } from '../translator';
import { splitSegments } from './segments';

const variants = new Set([
    'en-GB',
    'es-MX',
    'fr-CA',
    'pt-PT',
    'iu-Latn',
    'tlh-Latn',
    'tlh-Piqd',
]);

function bingLanguage(target: string) {
    // Intl.Locale shortens some three-letter codes that Edge uses verbatim.
    if (/^[a-z]{3}$/i.test(target)) return target.toLowerCase();
    const locale = new Intl.Locale(target);
    if (['zh', 'mn', 'sr'].includes(locale.language)) {
        return locale.language + '-' + locale.maximize().script;
    }
    return variants.has(locale.baseName) ? locale.baseName : locale.language;
}

async function translateBatch(url: URL, sources: string[]): Promise<string[]> {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sources),
        signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Bing Translate HTTP ${response.status}`);
    const results = await response.json();
    if (!Array.isArray(results) || results.length !== sources.length)
        throw new Error('Bing returned an incomplete translation');
    return results.map((result) => {
        const translated = result?.translations?.[0]?.text;
        if (typeof translated !== 'string' || !translated.trim())
            throw new Error('Bing returned an empty translation');
        return translated;
    });
}

export const bing: TranslationProvider = async (text, targetLanguage) => {
    const url = new URL('https://edge.microsoft.com/translate/translatetext');
    url.searchParams.set('from', '');
    url.searchParams.set('to', bingLanguage(targetLanguage));
    url.searchParams.set('isEnterpriseClient', 'false');

    // Bound each request to five 1,000-character segments, even for large selections.
    const segments = splitSegments(text, 1000, (value) => value.length);
    const sources = segments.map((part) => part.trim()).filter(Boolean);
    const translations: string[] = [];
    for (let i = 0; i < sources.length; i += 5) {
        translations.push(
            ...(await translateBatch(url, sources.slice(i, i + 5))),
        );
    }

    let next = 0;
    return segments
        .map((part) => {
            const source = part.trim();
            return source
                ? part.replace(source, () => translations[next++])
                : part;
        })
        .join('');
};
