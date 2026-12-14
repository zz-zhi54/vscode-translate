import { aiProtocols } from '../../../src/translation/providers/ai/protocols';
import { createAIProvider } from '../../../src/translation/providers/ai/translate';
import {
    openaiChat,
    openaiResponses,
} from '../../../src/translation/providers/ai/openai';

const connection = {
    baseUrl: 'https://example.test/proxy/v1',
    model: 'fixture-model',
    apiKey: 'fixture-key',
};
const content = 'Generate method comments.';
const chatReply = {
    choices: [{ finish_reason: 'stop', message: { content: '译文' } }],
};
afterEach(() => jest.restoreAllMocks());

test.each([
    ['openaiChat', '/chat/completions', chatReply],
    [
        'openaiResponses',
        '/responses',
        {
            status: 'completed',
            output: [
                { type: 'reasoning', summary: [{ text: 'internal' }] },
                {
                    type: 'message',
                    content: [
                        { type: 'output_text', text: '译' },
                        { type: 'output_text', text: '文' },
                    ],
                },
            ],
        },
    ],
    [
        'anthropicMessages',
        '/messages',
        {
            stop_reason: 'end_turn',
            content: [
                { type: 'thinking', thinking: 'internal' },
                { type: 'text', text: '译文' },
            ],
        },
    ],
] as const)(
    '%s sends the correct request and extracts only the translation',
    async (protocol, path, response) => {
        const fetchMock = jest
            .spyOn(global, 'fetch')
            .mockResolvedValue(Response.json(response));
        const translate = createAIProvider(
            aiProtocols[protocol].request,
            async () => connection,
        );
        expect(await translate(' ' + content + ' ', 'zh-CN')).toBe(' 译文 ');
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe(connection.baseUrl + path);
        expect(options?.method).toBe('POST');
        expect(options?.redirect).toBe('error');
        const headers = new Headers(options?.headers);
        const body = JSON.parse(String(options?.body));
        expect(body.model).toBe(connection.model);
        if (protocol === 'anthropicMessages') {
            expect(headers.get('x-api-key')).toBe(connection.apiKey);
            expect(headers.has('authorization')).toBe(false);
            expect(headers.get('anthropic-version')).toBe('2023-06-01');
            expect(body.system).toContain('zh-CN');
            expect(body.max_tokens).toBeGreaterThan(0);
            expect(body.messages).toEqual([{ role: 'user', content }]);
        } else {
            expect(headers.get('authorization')).toBe(
                'Bearer ' + connection.apiKey,
            );
            if (protocol === 'openaiResponses') {
                expect(body.input).toBe(content);
                expect(body.instructions).toContain('zh-CN');
                expect(body.store).toBe(false);
            } else {
                expect(body.messages).toEqual([
                    {
                        role: 'system',
                        content: expect.stringContaining('zh-CN'),
                    },
                    { role: 'user', content },
                ]);
            }
        }
    },
);

test('refusals, incomplete output and authentication errors do not become translations', async () => {
    jest.spyOn(global, 'fetch')
        .mockResolvedValueOnce(
            Response.json({
                choices: [
                    { finish_reason: 'stop', message: { refusal: 'declined' } },
                ],
            }),
        )
        .mockResolvedValueOnce(
            Response.json({ status: 'incomplete', output: [] }),
        )
        .mockResolvedValueOnce(
            new Response('credential error', { status: 401 }),
        );
    await expect(
        createAIProvider(openaiChat, async () => connection)(content, 'en'),
    ).rejects.toThrow('complete translation');
    await expect(
        createAIProvider(openaiResponses, async () => connection)(
            content,
            'en',
        ),
    ).rejects.toThrow('complete');
    await expect(
        createAIProvider(openaiChat, async () => connection)(content, 'en'),
    ).rejects.toThrow('HTTP 401');
});

test('AI cache follows the saved connection and works with keyless local models', async () => {
    const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation(async () => Response.json(chatReply));
    let profile = { ...connection, apiKey: '' };
    const translate = createAIProvider(openaiChat, async () => ({
        ...profile,
    }));
    await translate(content, 'fr');
    await translate(content, 'fr');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
        new Headers(fetchMock.mock.calls[0][1]?.headers).has('authorization'),
    ).toBe(false);
    profile = { ...profile, model: 'other-model' };
    await translate(content, 'fr');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body)).model).toBe(
        'other-model',
    );
    profile = { ...profile, apiKey: 'new-fixture-key' };
    await translate(content, 'fr');
    expect(
        new Headers(fetchMock.mock.calls[2][1]?.headers).get('authorization'),
    ).toBe('Bearer new-fixture-key');
    profile = { ...profile, baseUrl: 'https://other.test/v1' };
    await translate(content, 'fr');
    expect(fetchMock.mock.calls[3][0]).toBe(
        'https://other.test/v1/chat/completions',
    );
});
