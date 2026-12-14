import { translateMarkdown } from '../../../src/features/hover/markdown';
import { cacheTranslations } from '../../../src/translation/cache';

beforeEach(() => {
    // Each test starts with a fresh extension window and no active cooldown.
    jest.resetModules();
    jest.useFakeTimers();
});

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

function batchResponse(...parts: unknown[]) {
    const group = [null, null, null, null, null, parts.map((part) => [part])];
    const payload = JSON.stringify([null, [[group]]]);
    return new Response(
        ")]}'\n\n" +
            JSON.stringify([
                ['di', 1],
                ['wrb.fr', 'MkEWBc', payload],
            ]),
    );
}

test('a 429 switches the whole hover to Google batch and shares cooldown and cache with selections', async () => {
    const { google } =
        await import('../../../src/translation/providers/google');
    const translate = cacheTranslations(google);
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(new Response('Rate limited', { status: 429 }))
        .mockResolvedValueOnce(batchResponse('阅读', '\n手册'))
        .mockResolvedValueOnce(batchResponse('保存'))
        .mockResolvedValueOnce(
            Response.json({ sentences: [{ trans: '关闭' }] }),
        );

    expect(
        await translateMarkdown(['Read **the manual**'], (text) =>
            translate(text, 'zh-CN'),
        ),
    ).toEqual([{ index: 0, markdown: '阅读 **手册**' }]);
    const [url, options] = request.mock.calls[1];
    expect(String(url)).toBe(
        'https://translate.google.com/_/TranslateWebserverUi/data/batchexecute?rpcids=MkEWBc',
    );
    expect(options?.method).toBe('POST');
    const [[rpc]] = JSON.parse(
        (options?.body as URLSearchParams).get('f.req')!,
    );
    expect(rpc[0]).toBe('MkEWBc');
    expect(JSON.parse(rpc[1])[0]).toEqual([
        'Read\nthe manual',
        'auto',
        'zh-CN',
        false,
    ]);
    expect(await translate('  Read\nthe manual\t', 'zh-CN')).toBe(
        '  阅读\n手册\t',
    );
    expect(request).toHaveBeenCalledTimes(2);

    jest.advanceTimersByTime(299_999);
    expect(await translate('Save', 'zh-CN')).toBe('保存');
    expect(request.mock.calls[2][0]).toBe(url);
    jest.advanceTimersByTime(1);
    expect(await translate('Close', 'zh-CN')).toBe('关闭');
    expect(request.mock.calls[3][0]).toBe(request.mock.calls[0][0]);
});

test('webapp signs the trimmed UTF-8 text and at is used only after another 429', async () => {
    const { google } =
        await import('../../../src/translation/providers/google');
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(
            Response.json({ sentences: [{ trans: '你好 🌍\n下一行' }] }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(
            Response.json({ sentences: [{ trans: '保存' }] }),
        );

    expect(await google('  Hello 🌍\n下一行\t', 'zh-CN')).toBe(
        '  你好 🌍\n下一行\t',
    );
    const [url, options] = request.mock.calls[2];
    expect(url).toBe(
        'https://translate.google.com/translate_a/single?client=webapp&dt=t&dj=1&tk=898338.755292',
    );
    expect(options?.method).toBe('POST');
    expect(Object.fromEntries(options?.body as URLSearchParams)).toEqual({
        sl: 'auto',
        tl: 'zh-CN',
        q: 'Hello 🌍\n下一行',
    });
    expect(await google('Save', 'ja')).toBe('保存');
    const [fallback, form] = request.mock.calls[4];
    expect(fallback).toBe(
        'https://translate.google.com/translate_a/single?client=at&dt=t&dj=1',
    );
    expect(Object.fromEntries(form?.body as URLSearchParams)).toEqual({
        sl: 'auto',
        tl: 'ja',
        q: 'Save',
    });
});

test('when all four methods are limited, each respects its own Retry-After', async () => {
    const { google } =
        await import('../../../src/translation/providers/google');
    jest.setSystemTime(new Date('2026-12-14T08:00:00Z'));
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(
            new Response(null, {
                status: 429,
                headers: { 'Retry-After': '60' },
            }),
        )
        .mockResolvedValueOnce(
            new Response(null, {
                status: 429,
                headers: { 'Retry-After': 'Mon, 14 Dec 2026 08:00:30 GMT' },
            }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(batchResponse('保存'))
        .mockResolvedValueOnce(
            Response.json({ sentences: [{ trans: '关闭' }] }),
        );

    await expect(google('Open', 'zh-CN')).rejects.toThrow('HTTP 429');
    await expect(google('Save', 'zh-CN')).rejects.toThrow('HTTP 429');
    expect(request).toHaveBeenCalledTimes(4);
    jest.advanceTimersByTime(30_000);
    expect(await google('Save', 'zh-CN')).toBe('保存');
    expect(request.mock.calls[4][0]).toBe(request.mock.calls[1][0]);
    jest.advanceTimersByTime(30_000);
    expect(await google('Close', 'zh-CN')).toBe('关闭');
    expect(request.mock.calls[5][0]).toBe(request.mock.calls[0][0]);
});

test('a partial batch translation is not cached and the next request stays on batch', async () => {
    const { google } =
        await import('../../../src/translation/providers/google');
    const translate = cacheTranslations(google);
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(batchResponse('第一行', null))
        .mockResolvedValueOnce(batchResponse('第一行', '\n第二行'));
    await expect(translate('First line\nSecond line', 'zh-CN')).rejects.toThrow(
        'incomplete',
    );
    expect(await translate('First line\nSecond line', 'zh-CN')).toBe(
        '第一行\n第二行',
    );
    expect(request.mock.calls[2][0]).toBe(request.mock.calls[1][0]);
});

test('Google sends plain text to the web endpoint and joins all translated sentences', async () => {
    const { google } =
        await import('../../../src/translation/providers/google');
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
    const { google } =
        await import('../../../src/translation/providers/google');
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
    const { google } =
        await import('../../../src/translation/providers/google');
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
    const { google } =
        await import('../../../src/translation/providers/google');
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
