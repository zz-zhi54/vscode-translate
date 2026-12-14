import {
    commands,
    languages,
    type TextDocument,
    type Position,
    type CancellationToken,
    type LogOutputChannel,
} from 'vscode';
import { registerHover } from '../../src/features/hover/register';

jest.mock(
    'vscode',
    () => ({
        commands: { executeCommand: jest.fn() },
        languages: { registerHoverProvider: jest.fn() },
        Hover: class {
            constructor(
                public contents: unknown,
                public range: unknown,
            ) {}
        },
        MarkdownString: class {
            constructor(public value: string) {}
        },
    }),
    { virtual: true },
);

function setup() {
    jest.resetAllMocks();
    const translate = jest.fn(async () => '手册');
    registerHover(translate, {
        warn: jest.fn(),
    } as unknown as LogOutputChannel);
    const [, provider] = jest.mocked(languages.registerHoverProvider).mock
        .calls[0];
    const document = {
        uri: 'file:///a.ts',
        version: 1,
    } as unknown as TextDocument;
    const position = { line: 1, character: 2 } as Position;
    const token = { isCancellationRequested: false };
    const hover = () =>
        provider.provideHover(document, position, token as CancellationToken);
    return {
        translate,
        token,
        hover,
        query: jest.mocked(commands.executeCommand),
    };
}

test('collecting the native hover skips recursive calls and preserves the original link base and range', async () => {
    const { translate, hover, query } = setup();
    const baseUri = 'file:///docs/';
    const range = { start: 1, end: 2 };
    query.mockImplementationOnce(async () => {
        expect(await hover()).toBeUndefined();
        return [
            {
                contents: [
                    { language: 'ts', value: 'class App' },
                    { value: '[Manual](./guide)', baseUri },
                ],
                range,
            },
        ];
    });
    expect(await hover()).toEqual({
        contents: [{ value: '[手册](./guide)', baseUri }],
        range,
    });
    expect(query).toHaveBeenCalledTimes(1);
    expect(translate).toHaveBeenCalledWith('Manual');
});

test('a cancelled hover neither starts a pending translation nor displays a late result', async () => {
    const { translate, hover, token, query } = setup();
    query.mockResolvedValue([{ contents: ['Manual'] }]);
    const pending = hover();
    token.isCancellationRequested = true;
    expect(await pending).toBeUndefined();
    expect(translate).not.toHaveBeenCalled();

    token.isCancellationRequested = false;
    translate.mockImplementationOnce(async () => {
        token.isCancellationRequested = true;
        return '过期译文';
    });
    expect(await hover()).toBeUndefined();
    expect(translate).toHaveBeenCalledTimes(1);
});
