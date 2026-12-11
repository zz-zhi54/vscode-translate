import type { Translate } from '../service';

export const google: Translate = async (text, targetLanguage) => {
    const source = text.trim();
    if (!source) return text;

    const { get } = await import('google-translate-token-with-mirror');
    const token = await get(source, { tld: 'com', mirror: '' });
    const url = new URL('https://translate.google.com/translate_a/single');
    url.search = new URLSearchParams({
        client: 'gtx',
        sl: 'auto',
        tl: targetLanguage,
        dt: 't',
        dj: '1',
        [token.name]: token.value,
        q: source,
    }).toString();
    // Keep a long hover in one request without putting it in an oversized URL.
    const options: RequestInit = { signal: AbortSignal.timeout(10000) };
    if (url.href.length > 8192) {
        url.searchParams.delete('q');
        options.method = 'POST';
        options.body = new URLSearchParams({ q: source });
    }
    const response = await fetch(url, options);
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
