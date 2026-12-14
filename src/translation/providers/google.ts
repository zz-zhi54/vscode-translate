import type { TranslationProvider } from '../translator';

function post(url: string, fields: Record<string, string>) {
    return fetch(url, {
        method: 'POST',
        body: new URLSearchParams(fields),
        signal: AbortSignal.timeout(10000),
    });
}

// The webapp client signs the UTF-8 bytes of the exact text sent in q.
// See Stichoza/google-translate-php, src/Tokens/GoogleTokenGenerator.php.
function webToken(source: string) {
    const seed = 406398;
    let hash = seed;
    for (const byte of Buffer.from(source)) {
        hash += byte;
        hash += hash << 10;
        hash ^= hash >>> 6;
    }
    hash += hash << 3;
    hash ^= hash >>> 11;
    hash += hash << 15;
    const value = ((hash ^ 2087938574) >>> 0) % 1_000_000;
    return `${value}.${value ^ seed}`;
}

function retryAt(response: Response) {
    const value = response.headers.get('Retry-After');
    if (value && /^\d+$/.test(value)) return Date.now() + Number(value) * 1000;
    const date = Date.parse(value ?? '');
    return Number.isNaN(date) ? Date.now() + 5 * 60_000 : date;
}

function joinTranslation(parts: unknown) {
    if (
        !Array.isArray(parts) ||
        !parts.length ||
        parts.some((part) => typeof part !== 'string')
    ) {
        throw new Error('Google Translate returned an incomplete translation');
    }
    const translated = parts.join('');
    if (!translated)
        throw new Error('Google Translate returned an empty translation');
    return translated;
}

async function readSingle(response: Response) {
    const { sentences } = await response.json();
    return joinTranslation(
        Array.isArray(sentences) &&
            sentences.map((sentence) => sentence?.trans),
    );
}

function singleEndpoint(client: 'gtx' | 'webapp' | 'at') {
    const host =
        client === 'gtx' ? 'translate.googleapis.com' : 'translate.google.com';
    const url = `https://${host}/translate_a/single?client=${client}&dt=t&dj=1`;
    return {
        request(source: string, target: string) {
            const token = client === 'webapp' ? `&tk=${webToken(source)}` : '';
            return post(url + token, { sl: 'auto', tl: target, q: source });
        },
        read: readSingle,
        retryAt: 0,
    };
}

function requestBatch(source: string, target: string) {
    // Send the entire hover as one RPC so Google retains sentence context.
    const args = JSON.stringify([[source, 'auto', target, false], [null]]);
    return post(
        'https://translate.google.com/_/TranslateWebserverUi/data/batchexecute?rpcids=MkEWBc',
        { 'f.req': JSON.stringify([[['MkEWBc', args, null, '0']]]) },
    );
}

async function readBatch(response: Response) {
    // The response has an anti-XSSI prefix and a JSON-encoded RPC payload.
    const body = (await response.text()).replace(/^\)\]\}'\s*/, '');
    const records = JSON.parse(body);
    const result =
        Array.isArray(records) &&
        records.find(
            (record) => record?.[0] === 'wrb.fr' && record[1] === 'MkEWBc',
        );
    if (typeof result?.[2] !== 'string')
        throw new Error('Google Translate returned an incomplete translation');
    const segments = JSON.parse(result[2])?.[1]?.[0]?.[0]?.[5];
    return joinTranslation(
        Array.isArray(segments) &&
            segments.map((segment) => Array.isArray(segment) && segment[0]),
    );
}

// Hovers and selections share the cooldown for each endpoint in this window.
const endpoints = [
    singleEndpoint('gtx'),
    { request: requestBatch, read: readBatch, retryAt: 0 },
    singleEndpoint('webapp'),
    singleEndpoint('at'),
];

export const google: TranslationProvider = async (text, targetLanguage) => {
    const source = text.trim();
    if (!source) return text;

    for (const endpoint of endpoints) {
        if (Date.now() < endpoint.retryAt) continue;
        const response = await endpoint.request(source, targetLanguage);
        if (response.status === 429) {
            endpoint.retryAt = retryAt(response);
            await response.body?.cancel();
            continue;
        }
        if (!response.ok)
            throw new Error(`Google Translate HTTP ${response.status}`);
        const translated = await endpoint.read(response);
        return text.replace(source, () => translated);
    }
    throw new Error('Google Translate HTTP 429');
};
