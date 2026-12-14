import { translateMarkdown } from '../../src/features/hover/markdown';
import { cacheTranslations } from '../../src/translation/cache';
import { google } from '../../src/translation/providers/google';

afterEach(() => jest.restoreAllMocks());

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
