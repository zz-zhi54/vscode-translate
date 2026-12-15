import { commands, ViewColumn, window } from 'vscode';
import { registerSelectionTranslation } from '../../src/features/selection/register';

jest.mock(
    'vscode',
    () => ({
        l10n: {
            t: (message: string, detail = '') => message.replace('{0}', detail),
        },
        commands: { registerCommand: jest.fn() },
        Disposable: class {
            static from = jest.fn();
        },
        ViewColumn: { Beside: -2 },
        window: {
            createWebviewPanel: jest.fn(),
            onDidChangeActiveTextEditor: jest.fn(),
            onDidChangeTextEditorSelection: jest.fn(),
        },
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
    const editor = { document, selection };
    Object.assign(window, { activeTextEditor: editor });
    const panel = {
        webview: { html: '' },
        visible: true,
        reveal: jest.fn(),
        onDidDispose: jest.fn(),
    };
    const createPanel = jest.mocked(window.createWebviewPanel);
    createPanel.mockReturnValue(
        panel as unknown as import('vscode').WebviewPanel,
    );
    let finish!: (value: string) => void;
    const translate = jest.fn(
        () =>
            new Promise<string>((resolve) => {
                finish = resolve;
            }),
    );
    registerSelectionTranslation(translate);
    const [, run] = jest.mocked(commands.registerCommand).mock.calls[0];
    return {
        editor,
        panel,
        createPanel,
        translate,
        run,
        finish: (value: string) => finish(value),
    };
}

test('shows the full selection as plain text beside the editor without taking focus', async () => {
    const { translate, run, finish, panel, createPanel } = setup();
    const pending = run();
    expect(translate).toHaveBeenCalledWith('First line\nSecond line');
    finish('第一行\n<script>alert(1)</script> & 第二行');
    await pending;
    expect(createPanel).toHaveBeenCalledWith(
        'sideread.selection',
        'SideRead',
        { viewColumn: ViewColumn.Beside, preserveFocus: true },
        { localResourceRoots: [] },
    );
    expect(panel.webview.html).toContain(
        '第一行\n&lt;script&gt;alert(1)&lt;/script&gt; &amp; 第二行',
    );
});

test('a late result cannot open a panel after the document changes', async () => {
    const { editor, run, finish, createPanel } = setup();
    const pending = run();
    editor.document.version++;
    finish('过期的译文');
    await pending;
    expect(createPanel).not.toHaveBeenCalled();
});

test('the newest request wins and closing the panel cancels any pending update', async () => {
    const { run, translate, finish, panel, createPanel } = setup();
    const first = run();
    translate.mockResolvedValueOnce('新译文');
    await run();
    finish('旧译文');
    await first;
    expect(panel.webview.html).toContain('新译文');
    const update = run();
    panel.onDidDispose.mock.calls[0][0]();
    finish('关闭后返回');
    await update;
    expect(createPanel).toHaveBeenCalledTimes(1);
    expect(panel.webview.html).toContain('新译文');
});

test('reuses the panel for identical text and provider errors, revealing it when hidden', async () => {
    const { editor, translate, run, panel, createPanel } = setup();
    translate.mockResolvedValueOnce(editor.document.getText());
    await run();
    expect(panel.webview.html).toContain('matches the original');
    panel.visible = false;
    translate.mockRejectedValueOnce(new Error('HTTP 429'));
    await run();
    expect(createPanel).toHaveBeenCalledTimes(1);
    expect(panel.reveal).toHaveBeenCalledWith(ViewColumn.Beside, true);
    expect(panel.webview.html).toContain('Translation failed: HTTP 429');
});
