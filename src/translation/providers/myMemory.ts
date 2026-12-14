import type { TranslationProvider } from '../translator';
import { splitSegments } from './segments';

export const myMemory: TranslationProvider = async (text, targetLanguage) => {
    const pieces: string[] = [];
    for (const segment of splitSegments(text, 500, Buffer.byteLength)) {
        const source = segment.trim();
        if (!/\p{L}/u.test(source)) {
            pieces.push(segment);
            continue;
        }
        const url = new URL('https://api.mymemory.translated.net/get');
        url.searchParams.set('q', source);
        url.searchParams.set('langpair', `autodetect|${targetLanguage}`);
        const response = await fetch(url, {
            signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error(`MyMemory HTTP ${response.status}`);
        const data = await response.json();
        if (data.responseDetails === 'PLEASE SELECT TWO DISTINCT LANGUAGES') {
            pieces.push(segment);
            continue;
        }
        if (
            Number(data.responseStatus) !== 200 ||
            typeof data.responseData?.translatedText !== 'string' ||
            !data.responseData.translatedText
        ) {
            throw new Error(
                `MyMemory translation unavailable (${data.responseStatus})`,
            );
        }
        pieces.push(
            segment.replace(source, () => data.responseData.translatedText),
        );
    }
    return pieces.join('');
};
