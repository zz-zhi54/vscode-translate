import { commands, window, workspace } from 'vscode';
import { registerSelectionTranslation } from '../../src/features/selection/register';

jest.mock(
    'vscode',
    () => ({
        l10n: {
            t: (message: string, detail = '') => message.replace('{0}', detail),
        },
        commands: { registerCommand: jest.fn(), executeCommand: jest.fn() },
        Disposable: { from: jest.fn() },
        MarkdownString: class {
            value = '';
            appendText(text: string) {
                this.value = text;
                return this;
            }
        },
        window: {
            createTextEditorDecorationType: jest.fn(() => ({})),
            onDidChangeActiveTextEditor: jest.fn(),
            onDidChangeTextEditorSelection: jest.fn(),
        },
        workspace: { onDidChangeTextDocument: jest.fn() },
    }),
    { virtual: true },
);

function setup() {
    jest.clearAllMocks();
    const selection = {
        isEmpty: false,
        isEqual: (other: unknown) => other === selection,
    };
    const document = {
        getText: jest.fn(() => 'First line\nSecond line'),
        version: 1,
    };
    const editor = { document, selection, setDecorations: jest.fn() };
    Object.assign(window, { activeTextEditor: editor });
    let finish!: (value: string) => void;
    const translate = jest.fn(
        () =>
            new Promise<string>((resolve) => {
                finish = resolve;
            }),
    );
    registerSelectionTranslation(translate);
    const [, run] = jest.mocked(commands.registerCommand).mock.calls[0];
    return { editor, translate, run, finish: (value: string) => finish(value) };
}

test('translates the entire primary selection and opens its native hover', async () => {
    const { editor, translate, run, finish } = setup();
    const pending = run();
    expect(translate).toHaveBeenCalledWith('First line\nSecond line');
    finish('两行文本');
    await pending;
    expect(editor.setDecorations).toHaveBeenCalledWith(expect.anything(), [
        {
            range: editor.selection,
            hoverMessage: expect.objectContaining({ value: '两行文本' }),
        },
    ]);
    expect(commands.executeCommand).toHaveBeenCalledWith(
        'editor.action.showHover',
    );
});

test('a late result cannot reopen the hover after the document changes', async () => {
    const { editor, run, finish } = setup();
    const pending = run();
    editor.document.version++;
    const [onChange] = jest.mocked(workspace.onDidChangeTextDocument).mock
        .calls[0];
    onChange({
        document: editor.document,
        contentChanges: [{}],
    } as unknown as import('vscode').TextDocumentChangeEvent);
    finish('过期的译文');
    await pending;
    expect(commands.executeCommand).not.toHaveBeenCalled();
});

test('identical text has a visible status and provider errors appear in the selection hover', async () => {
    const { editor, translate, run } = setup();
    translate.mockResolvedValueOnce(editor.document.getText());
    await run();
    expect(
        editor.setDecorations.mock.lastCall?.[1][0].hoverMessage.value,
    ).toContain('matches the original');
    translate.mockRejectedValueOnce(new Error('HTTP 429'));
    await run();
    expect(editor.setDecorations.mock.lastCall?.[1][0].hoverMessage.value).toBe(
        'Translation failed: HTTP 429',
    );
});
