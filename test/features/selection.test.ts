import {
    commands,
    languages,
    SignatureHelpTriggerKind,
    window,
    type CancellationToken,
    type Position,
    type TextDocument,
    type TextEditorSelectionChangeEvent,
} from 'vscode';
import { registerSelectionTranslation } from '../../src/features/selection/register';

jest.mock(
    'vscode',
    () => ({
        l10n: {
            t: (message: string, detail = '') => message.replace('{0}', detail),
        },
        commands: { registerCommand: jest.fn(), executeCommand: jest.fn() },
        Disposable: class {
            static from = jest.fn();
        },
        languages: { registerSignatureHelpProvider: jest.fn() },
        SignatureHelp: class {},
        SignatureHelpTriggerKind: { Invoke: 1, TriggerCharacter: 2 },
        SignatureInformation: class {
            constructor(
                public label: string,
                public documentation: string,
            ) {}
        },
        window: {
            onDidChangeActiveTextEditor: jest.fn(),
            onDidChangeTextEditorSelection: jest.fn(),
        },
        workspace: { onDidChangeTextDocument: jest.fn() },
    }),
    { virtual: true },
);

function setup() {
    jest.clearAllMocks();
    const position = {
        isEqual: (other: unknown) => other === position,
    } as Position;
    const selection = {
        active: position,
        isEmpty: false,
        isEqual: (other: unknown) => other === selection,
    };
    const document = {
        getText: () => 'First line\nSecond line',
        languageId: 'typescript',
        uri: { scheme: 'file' },
        version: 1,
    };
    const editor = { document, selection };
    Object.assign(window, { activeTextEditor: editor });
    const register = jest.mocked(languages.registerSignatureHelpProvider);
    const dispose = jest.fn();
    register.mockReturnValue({ dispose });
    const translate = jest.fn(async () => '第一行\n第二行');
    registerSelectionTranslation(translate);
    const [, run] = jest.mocked(commands.registerCommand).mock.calls[0];

    async function hint(
        triggerKind = SignatureHelpTriggerKind.Invoke,
        doc = document,
        pos = position,
    ) {
        const [, provider] = register.mock.lastCall!;
        const result = await provider.provideSignatureHelp(
            doc as unknown as TextDocument,
            pos,
            {} as CancellationToken,
            {
                triggerKind,
                isRetrigger: false,
                triggerCharacter: undefined,
                activeSignatureHelp: undefined,
            },
        );
        return result?.signatures[0]?.documentation;
    }
    return { editor, document, register, dispose, translate, run, hint };
}

test('shows plain text next to the selection and leaves subsequent parameter hints alone', async () => {
    const { run, translate, hint, document, editor, dispose } = setup();
    await run();
    expect(translate).toHaveBeenCalledWith('First line\nSecond line');
    expect(commands.executeCommand).toHaveBeenCalledWith(
        'editor.action.triggerParameterHints',
    );
    expect(
        await hint(SignatureHelpTriggerKind.TriggerCharacter),
    ).toBeUndefined();
    expect(await hint(undefined, { ...document })).toBeUndefined();
    expect(
        await hint(undefined, document, {
            isEqual: () => false,
        } as unknown as Position),
    ).toBeUndefined();
    expect(await hint()).toBe('第一行\n第二行');
    expect(await hint()).toBeUndefined();
    expect(dispose).not.toHaveBeenCalled();
    const [onSelection] = jest.mocked(window.onDidChangeTextEditorSelection)
        .mock.calls[0];
    onSelection({
        textEditor: editor,
        selections: [{}],
    } as unknown as TextEditorSelectionChangeEvent);
    expect(dispose).toHaveBeenCalledTimes(1);
});

test('a late translation cannot open a popup after an edit or replace a newer result', async () => {
    const { run, document, translate, register, hint } = setup();
    const stale = run();
    document.version++;
    await stale;
    expect(register).not.toHaveBeenCalled();
    let resolve!: (value: string) => void;
    translate.mockImplementationOnce(
        () =>
            new Promise((r) => {
                resolve = r;
            }),
    );
    const first = run();
    await run();
    resolve('过期译文');
    await first;
    expect(register).toHaveBeenCalledTimes(1);
    expect(await hint()).toBe('第一行\n第二行');
});

test('identical text and provider errors use the same popup', async () => {
    const { document, translate, run, hint } = setup();
    translate.mockResolvedValueOnce(document.getText());
    await run();
    expect(await hint()).toContain('matches the original');
    translate.mockRejectedValueOnce(new Error('HTTP 429'));
    await run();
    expect(await hint()).toBe('Translation failed: HTTP 429');
});
