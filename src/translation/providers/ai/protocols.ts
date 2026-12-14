import { anthropicMessages } from './anthropic';
import { openaiChat, openaiResponses } from './openai';

export const aiProtocols = {
    anthropicMessages: {
        label: 'Claude (Anthropic Messages)',
        baseUrl: 'https://api.anthropic.com/v1',
        request: anthropicMessages,
    },
    openaiChat: {
        label: 'OpenAI Chat Completions',
        baseUrl: 'https://api.openai.com/v1',
        request: openaiChat,
    },
    openaiResponses: {
        label: 'OpenAI Responses',
        baseUrl: 'https://api.openai.com/v1',
        request: openaiResponses,
    },
};
export type AiProtocol = keyof typeof aiProtocols;
