import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
    createProviders,
    createTranslator,
    type TranslationSettings,
} from '../../src/translation/translator';

afterEach(() => jest.restoreAllMocks());

test('the VS Code provider picker lists exactly the registered providers', () => {
    const manifest = JSON.parse(
        readFileSync(join(__dirname, '../../package.json'), 'utf8'),
    );
    const setting =
        manifest.contributes.configuration.properties['sideread.provider'];
    expect(Object.keys(createProviders(jest.fn())).sort()).toEqual(
        setting.enum.sort(),
    );
});

test('a shared translator reads the current provider and language without discarding other caches', async () => {
    const settings: TranslationSettings = {
        provider: 'google',
        targetLanguage: 'zh-CN',
    };
    const getAIProfile = jest.fn();
    const translate = createTranslator({
        getSettings: () => settings,
        getAIProfile,
    });
    const request = jest
        .spyOn(global, 'fetch')
        .mockResolvedValueOnce(
            Response.json({ sentences: [{ trans: '你好' }] }),
        )
        .mockResolvedValueOnce(
            Response.json([{ translations: [{ text: '您好' }] }]),
        )
        .mockResolvedValueOnce(
            Response.json([{ translations: [{ text: 'こんにちは' }] }]),
        );

    expect(await translate('Hello')).toBe('你好');
    settings.provider = 'bing';
    expect(await translate('Hello')).toBe('您好');
    settings.targetLanguage = 'ja';
    expect(await translate('Hello')).toBe('こんにちは');
    expect(String(request.mock.calls[2][0])).toContain('to=ja');
    settings.provider = 'google';
    settings.targetLanguage = 'zh-CN';
    expect(await translate(' Hello ')).toBe(' 你好 ');
    expect(request).toHaveBeenCalledTimes(3);
    expect(getAIProfile).not.toHaveBeenCalled();
});
