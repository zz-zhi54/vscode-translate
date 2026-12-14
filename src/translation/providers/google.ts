import type { Translate } from '../service';

export const google: Translate = async (text, targetLanguage) => {
    const source = text.trim();
    if (!source) return text;

    const response = await fetch(
        'https://translate.google.com/translate_a/single?client=at&dt=t&dj=1',
        {
            method: 'POST',
            body: new URLSearchParams({
                sl: 'auto',
                tl: targetLanguage,
                q: source,
            }),
            signal: AbortSignal.timeout(10000),
        },
    );
    if (!response.ok)
        throw new Error(`Google Translate HTTP ${response.status}`);

    const { sentences } = await response.json();
    if (
        !Array.isArray(sentences) ||
        !sentences.length ||
        !sentences.every((sentence) => typeof sentence?.trans === 'string')
    ) {
        throw new Error('Google Translate returned an incomplete translation');
    }
    const translated = sentences.map((sentence) => sentence.trans).join('');
    if (!translated)
        throw new Error('Google Translate returned an empty translation');
    return text.replace(source, () => translated);
};
