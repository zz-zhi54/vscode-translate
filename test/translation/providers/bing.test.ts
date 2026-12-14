import { translateMarkdown } from '../../../src/features/hover/markdown';
import { bing } from '../../../src/translation/providers/bing';

afterEach(() => {
    jest.restoreAllMocks();
});

function response(...texts: string[]) {
    return Response.json(texts.map((text) => ({ translations: [{ text }] })));
}

test.each([
    ['zh-CN', 'zh-Hans'],
    ['zh-TW', 'zh-Hant'],
    ['zh-HK', 'zh-Hant'],
    ['zh-Hans-TW', 'zh-Hans'],
    ['en-GB', 'en-GB'],
    ['pt-PT', 'pt-PT'],
    ['ja-JP', 'ja'],
    ['sr-Latn-RS', 'sr-Latn'],
    ['lug', 'lug'],
])(
    'Bing maps %s to %s and preserves whitespace around inline Markdown',
    async (locale, expected) => {
        const request = jest
            .spyOn(global, 'fetch')
            .mockResolvedValue(response('译文'));
        expect(await bing(' Hello ', locale)).toBe(' 译文 ');
        const [url, options] = request.mock.calls[0];
        expect(String(url)).toBe(
            `https://edge.microsoft.com/translate/translatetext?from=&to=${expected}&isEnterpriseClient=false`,
        );
        expect(options).toMatchObject({
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(['Hello']),
        });
    },
);

test('Bing sends a hover together and preserves its Markdown and code', async () => {
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(response('阅读\n手册'));
    expect(
        await translateMarkdown(['Read **the manual** `fn()`'], (text) =>
            bing(text, 'zh-CN'),
        ),
    ).toEqual([{ index: 0, markdown: '阅读 **手册** `fn()`' }]);
    expect(request.mock.calls[0][1]?.body).toBe(
        JSON.stringify(['Read\nthe manual']),
    );
});

test('Bing batches long selections in order without losing Unicode or whitespace', async () => {
    const request = jest
        .spyOn(global, 'fetch')
        .mockImplementation(async (_, options) => {
            const parts: string[] = JSON.parse(String(options?.body));
            expect(parts.length).toBeLessThanOrEqual(5);
            for (const part of parts) {
                expect(part.trim()).not.toBe('');
                expect(part.length).toBeLessThanOrEqual(1000);
                expect(part).not.toMatch(/[\uD800-\uDFFF]/u);
            }
            return response(
                ...parts.map((part) => part.replaceAll('文', '字')),
            );
        });
    const source = '文🌍'.repeat(1800) + ' '.repeat(1200) + ' extra text';
    expect(await bing(source, 'en')).toBe(source.replaceAll('文', '字'));
    expect(request).toHaveBeenCalledTimes(2);
});

test('Bing rejects a missing or empty translation instead of losing a segment', async () => {
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(response('第一段'))
        .mockResolvedValueOnce(response('第一段', ''));
    const source = 'a'.repeat(1000) + ' last';
    await expect(bing(source, 'zh-CN')).rejects.toThrow('incomplete');
    await expect(bing(source, 'zh-CN')).rejects.toThrow('empty');
    expect(request).toHaveBeenCalledTimes(2);
});

test('Bing reports the HTTP status when Edge rejects a request', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
        new Response(null, { status: 403 }),
    );
    await expect(bing('Hello', 'zh-CN')).rejects.toThrow('HTTP 403');
});
