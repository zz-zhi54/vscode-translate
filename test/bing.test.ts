import { translate } from 'bing-translate-api';
import { bing } from '../src/translation/providers/bing';

jest.mock('bing-translate-api', () => ({
    ...jest.requireActual('bing-translate-api'),
    translate: jest.fn(),
}));

const request = jest.mocked(translate);
beforeEach(() => request.mockReset());

test.each([
    ['zh-CN', 'zh-Hans'],
    ['zh-TW', 'zh-Hant'],
    ['en-GB', 'en-GB'],
    ['ja-JP', 'ja'],
])(
    'Bing maps %s to %s and preserves whitespace around inline Markdown',
    async (locale, expected) => {
        request.mockResolvedValue({
            text: 'Hello',
            translation: '译文',
            userLang: 'auto-detect',
            language: { to: expected },
        });
        expect(await bing(' Hello ', locale)).toBe(' 译文 ');
        expect(request).toHaveBeenCalledWith('Hello', undefined, expected);
    },
);

test('Bing sends long text in supported segments without losing Unicode characters', async () => {
    request.mockImplementation(async (text, _from, to) => {
        expect(text.length).toBeLessThanOrEqual(1000);
        return {
            text,
            translation: text,
            userLang: 'auto-detect',
            language: { to },
        };
    });
    const source = '文🌍'.repeat(460) + ' extra text';
    expect(await bing(source, 'en')).toBe(source);
    expect(request.mock.calls.length).toBeGreaterThan(1);
});
