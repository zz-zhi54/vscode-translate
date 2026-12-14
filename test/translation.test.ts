import { translateMarkdown } from '../src/hover/markdown';
import { myMemory } from '../src/translation/providers/myMemory';
import { google } from '../src/translation/providers/google';
import {
    cacheTranslations,
    resolveTargetLanguage,
} from '../src/translation/service';

afterEach(() => jest.restoreAllMocks());

test.each([
    [undefined, 'zh-CN'],
    ['', 'zh-CN'],
    [' ', 'zh-CN'],
    [' zh-TW ', 'zh-TW'],
    ['en', 'en'],
] as const)('target language setting %s resolves to %s', (setting, target) => {
    expect(resolveTargetLanguage(setting)).toBe(target);
});

test('Google sends plain text to the web endpoint and joins all translated sentences', async () => {
    const request = jest.spyOn(global, 'fetch').mockResolvedValue(
        Response.json({
            sentences: [{ trans: 'Hello. ' }, { trans: 'Next.' }],
        }),
    );
    expect(await google('  你好。下一句。 ', 'en')).toBe('  Hello. Next. ');
    const [input, options] = request.mock.calls[0];
    const url = new URL(input.toString());
    expect(request).toHaveBeenCalledTimes(1);
    expect(url.origin + url.pathname).toBe(
        'https://translate.googleapis.com/translate_a/single',
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
        client: 'gtx',
        dt: 't',
        dj: '1',
    });
    expect(options?.method).toBe('POST');
    expect(Object.fromEntries(options?.body as URLSearchParams)).toEqual({
        sl: 'auto',
        tl: 'en',
        q: '你好。下一句。',
    });
});

test('Google sends long text in one body', async () => {
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(Response.json({ sentences: [{ trans: 'Done.' }] }));
    const longText = '你好。'.repeat(1000);
    await google(longText, 'en');
    expect(request).toHaveBeenCalledTimes(1);
    const [input, options] = request.mock.calls[0];
    const url = new URL(input.toString());
    expect(url.searchParams.has('q')).toBe(false);
    expect(options?.method).toBe('POST');
    expect((options?.body as URLSearchParams).get('q')).toBe(longText);
});

test('Google only switches endpoints on rate limits', async () => {
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(new Response(null, { status: 503 }))
        .mockResolvedValueOnce(
            Response.json({ sentences: [{ trans: 'Hello' }, {}] }),
        );
    await expect(google('Test', 'ja')).rejects.toThrow('HTTP 503');
    await expect(google('Test', 'ja')).rejects.toThrow('incomplete');
    expect(request).toHaveBeenCalledTimes(2);
});

test('one Google request covers the entire hover and preserves each document’s Markdown', async () => {
    const docs = [
        '```java\nclass App {}\n```',
        'Read [the manual](https://example.org/docs) for `App`.',
        'More **details**.',
    ];
    const request = jest.spyOn(global, 'fetch').mockResolvedValue(
        Response.json({
            sentences: [{ trans: '阅读\n手册\n了解\n更多\n详情' }],
        }),
    );
    expect(
        await translateMarkdown(docs, (text) => google(text, 'zh-CN')),
    ).toEqual([
        {
            index: 1,
            markdown: '阅读 [手册](https://example.org/docs) 了解 `App`.',
        },
        { index: 2, markdown: '更多 **详情**.' },
    ]);
    expect(request).toHaveBeenCalledTimes(1);
    const body = request.mock.calls[0][1]?.body as URLSearchParams;
    expect(body.get('q')).toBe('Read\nthe manual\nfor\nMore\ndetails');
});

test('code-only hover skips translation and identical prose yields the unchanged status', async () => {
    const translate = jest.fn(async (text: string) => text);
    expect(
        await translateMarkdown(['```java\nclass App {}\n```'], translate),
    ).toBeUndefined();
    expect(translate).not.toHaveBeenCalled();
    expect(await translateMarkdown(['Already in English.'], translate)).toEqual(
        [],
    );
});

test('reflowed prose stays readable without applying the wrong link or retrying', async () => {
    const translate = jest.fn(async () => '请阅读[手册]。');
    expect(
        await translateMarkdown(['Read [the manual](./manual).'], translate),
    ).toEqual([{ index: 0, markdown: '请阅读\\[手册\\]。' }]);
    expect(translate).toHaveBeenCalledTimes(1);
});

test('coalesces repeated requests per target language and allows retry after failure', async () => {
    const provider = jest.fn(
        async (text: string, target: string) => target + text,
    );
    provider.mockRejectedValueOnce(new Error('offline'));
    const translate = cacheTranslations(provider);
    await expect(translate('hello', 'ja')).rejects.toThrow('offline');
    expect(
        await Promise.all([
            translate('hello', 'ja'),
            translate('hello', 'ja'),
            translate('hello', 'en'),
        ]),
    ).toEqual(['jahello', 'jahello', 'enhello']);
    expect(provider).toHaveBeenCalledTimes(3);
});

test('selections and hovers reuse the same translation while keeping their whitespace', async () => {
    const request = jest
        .spyOn(global, 'fetch')
        .mockImplementation(async () =>
            Response.json({ sentences: [{ trans: '你好' }] }),
        );
    const translate = cacheTranslations(google);
    expect(await translate('  Hello\n', 'zh-CN')).toBe('  你好\n');
    expect(
        await translateMarkdown(['**Hello**'], (text) =>
            translate(text, 'zh-CN'),
        ),
    ).toEqual([{ index: 0, markdown: '**你好**' }]);
    expect(await translate('Hello\t', 'zh-CN')).toBe('你好\t');
    expect(request).toHaveBeenCalledTimes(1);
});

test('a full cache evicts the least recently used translation', async () => {
    const provider = jest.fn(async (text: string) => text);
    const translate = cacheTranslations(provider);
    for (let i = 0; i < 512; i++) await translate(`item ${i}`, 'en');
    await translate('item 0', 'en');
    await translate('new item', 'en');
    await translate('item 0', 'en');
    expect(provider).toHaveBeenCalledTimes(513);
    await translate('item 1', 'en');
    expect(provider).toHaveBeenCalledTimes(514);
});

test('MyMemory respects the byte limit and retains every Unicode character', async () => {
    const request = jest
        .spyOn(global, 'fetch')
        .mockImplementation(async (input) => {
            const url = new URL(input.toString());
            expect(url.searchParams.get('langpair')).toBe('autodetect|en');
            const q = url.searchParams.get('q')!;
            expect(Buffer.byteLength(q)).toBeLessThanOrEqual(500);
            return Response.json({
                responseStatus: 200,
                responseData: { translatedText: q },
            });
        });
    const source = '文🌍'.repeat(140) + ' next paragraph';
    expect(await myMemory(source, 'en')).toBe(source);
    expect(request.mock.calls.length).toBeGreaterThan(1);
});

test('same-language responses keep the original and a quota error is never rendered as a translation', async () => {
    jest.spyOn(global, 'fetch')
        .mockResolvedValueOnce(
            Response.json({
                responseStatus: '403',
                responseDetails: 'PLEASE SELECT TWO DISTINCT LANGUAGES',
            }),
        )
        .mockResolvedValueOnce(
            Response.json({
                responseStatus: 429,
                responseData: { translatedText: 'QUOTA EXCEEDED' },
            }),
        );
    expect(await myMemory('Hello', 'en')).toBe('Hello');
    await expect(myMemory('Hello', 'ja')).rejects.toThrow('429');
});
