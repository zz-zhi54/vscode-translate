import { type AiRequest, postJson } from './translate';

export const anthropicMessages: AiRequest = async (
    { baseUrl, apiKey, model },
    instructions,
    text,
) => {
    const headers: Record<string, string> = {
        'anthropic-version': '2023-06-01',
    };
    if (apiKey) headers['x-api-key'] = apiKey;
    const data = await postJson<{
        stop_reason: string;
        content: { type: string; text?: string }[];
    }>(baseUrl + '/messages', headers, {
        model,
        max_tokens: 4096,
        system: instructions,
        messages: [{ role: 'user', content: text }],
    });
    if (
        data.stop_reason !== 'end_turn' &&
        data.stop_reason !== 'stop_sequence'
    ) {
        throw new Error(
            'Claude Messages did not return a complete translation',
        );
    }
    return data.content
        .filter((part) => part.type === 'text')
        .map((part) => part.text)
        .join('');
};
