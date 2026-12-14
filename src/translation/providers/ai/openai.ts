import { type AiRequest, postJson } from './translate';

function authorization(key: string): Record<string, string> {
    return key ? { Authorization: `Bearer ${key}` } : {};
}

export const openaiChat: AiRequest = async (
    { baseUrl, apiKey, model },
    instructions,
    text,
) => {
    const data = await postJson<{
        choices: {
            finish_reason: string;
            message: { content?: string | null; refusal?: string | null };
        }[];
    }>(baseUrl + '/chat/completions', authorization(apiKey), {
        model,
        messages: [
            { role: 'system', content: instructions },
            { role: 'user', content: text },
        ],
    });
    const choice = data.choices?.[0];
    if (!choice || choice.finish_reason !== 'stop' || choice.message.refusal) {
        throw new Error(
            'Chat Completions did not return a complete translation',
        );
    }
    return choice.message.content ?? '';
};

interface ResponseMessage {
    type: string;
    content?: { type: string; text?: string }[];
}

export const openaiResponses: AiRequest = async (
    { baseUrl, apiKey, model },
    instructions,
    text,
) => {
    const data = await postJson<{ status: string; output: ResponseMessage[] }>(
        baseUrl + '/responses',
        authorization(apiKey),
        { model, instructions, input: text, store: false },
    );
    if (data.status !== 'completed')
        throw new Error('Responses did not complete the translation');
    return data.output
        .filter((item) => item.type === 'message')
        .flatMap((item) => item.content ?? [])
        .filter((part) => part.type === 'output_text')
        .map((part) => part.text)
        .join('');
};
