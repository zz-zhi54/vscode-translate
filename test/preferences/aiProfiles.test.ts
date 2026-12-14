import { createAIProfiles } from '../../src/preferences/aiProfiles';
import { createTranslator } from '../../src/translation/translator';

jest.mock('vscode', () => ({ l10n: { t: (message: string) => message } }), {
    virtual: true,
});

afterEach(() => jest.restoreAllMocks());

test('AI translation uses the selected protocol’s saved connection and requires it even on a cache hit', async () => {
    const stored = new Map<string, string>();
    const profiles = createAIProfiles({
        get: async (key) => stored.get(key),
        store: async (key, value) => {
            stored.set(key, value);
        },
    });
    const translate = createTranslator({
        getSettings: () => ({
            provider: 'openaiResponses',
            targetLanguage: 'fr',
        }),
        getAIProfile: profiles.require,
    });
    const request = jest.spyOn(global, 'fetch').mockResolvedValue(
        Response.json({
            status: 'completed',
            output: [
                {
                    type: 'message',
                    content: [{ type: 'output_text', text: 'Bonjour' }],
                },
            ],
        }),
    );
    const profile = {
        baseUrl: 'https://example.test/v1',
        model: 'local',
        apiKey: '',
    };
    await profiles.save('openaiChat', profile);
    await expect(translate('Hello')).rejects.toThrow(
        'Configure AI Translation',
    );
    expect(request).not.toHaveBeenCalled();
    await profiles.save('openaiResponses', profile);
    expect(await translate('Hello')).toBe('Bonjour');
    expect(request.mock.calls[0][0]).toBe('https://example.test/v1/responses');
    stored.delete('sideread.ai.openaiResponses');
    await expect(translate('Hello')).rejects.toThrow(
        'Configure AI Translation',
    );
    expect(request).toHaveBeenCalledTimes(1);
});
