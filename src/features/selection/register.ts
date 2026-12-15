import { randomUUID } from 'node:crypto';
import {
    commands,
    Disposable,
    Selection,
    TextEditor,
    ViewColumn,
    WebviewPanel,
    window,
} from 'vscode';
import type { Translator } from '../../translation/translator';
import { translationFailure, unchangedTranslation } from '../messages';

function resultHtml(text: string) {
    // Provider responses and error messages are plain text, never trusted markup.
    const content = text
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;');
    const nonce = randomUUID();
    return `<!doctype html>
<html>
<head>
    <meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'">
    <style nonce="${nonce}">
        main {
            max-width: 70ch;
            margin: 1.25em auto;
            font-size: var(--vscode-editor-font-size);
            line-height: 1.65;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
        }
    </style>
</head>
<body><main dir="auto">${content}</main></body>
</html>`;
}

export function registerSelectionTranslation(translate: Translator) {
    let panel: WebviewPanel | undefined;
    let pending: { editor: TextEditor; selection: Selection } | undefined;

    function cancelPending() {
        pending = undefined;
    }

    function showResult(text: string) {
        if (!panel) {
            panel = window.createWebviewPanel(
                'sideread.selection',
                'SideRead',
                { viewColumn: ViewColumn.Beside, preserveFocus: true },
                { localResourceRoots: [] },
            );
            panel.onDidDispose(() => {
                panel = undefined;
                cancelPending();
            });
        } else if (!panel.visible) {
            panel.reveal(ViewColumn.Beside, true);
        }
        panel.webview.html = resultHtml(text);
    }

    return Disposable.from(
        new Disposable(() => {
            cancelPending();
            panel?.dispose();
        }),
        commands.registerCommand('sideread.translateSelection', async () => {
            const editor = window.activeTextEditor;
            if (!editor || editor.selection.isEmpty) return;
            const selection = editor.selection;
            const text = editor.document.getText(selection);
            if (!text.trim()) return;
            const request = { editor, selection };
            pending = request;
            const version = editor.document.version;
            let result: string;
            try {
                const translated = await translate(text);
                result =
                    translated === text ? unchangedTranslation() : translated;
            } catch (error) {
                result = translationFailure(error);
            }
            if (pending !== request) return;
            pending = undefined;
            if (editor.document.version === version) showResult(result);
        }),
        window.onDidChangeActiveTextEditor(cancelPending),
        window.onDidChangeTextEditorSelection((event) => {
            if (
                pending?.editor === event.textEditor &&
                !pending.selection.isEqual(event.selections[0])
            )
                cancelPending();
        }),
    );
}
