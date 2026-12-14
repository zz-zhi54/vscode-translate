import {
    commands,
    Disposable,
    MarkdownString,
    Selection,
    TextEditor,
    window,
    workspace,
} from 'vscode';
import type { Translator } from '../../translation/translator';
import { translationFailure, unchangedTranslation } from '../messages';

export function registerSelectionTranslation(translate: Translator) {
    const decoration = window.createTextEditorDecorationType({});
    let active: { editor: TextEditor; selection: Selection } | undefined;

    function clear() {
        active?.editor.setDecorations(decoration, []);
        active = undefined;
    }

    return Disposable.from(
        decoration,
        commands.registerCommand('sideread.translateSelection', async () => {
            const editor = window.activeTextEditor;
            if (!editor || editor.selection.isEmpty) return;
            const selection = editor.selection;
            const text = editor.document.getText(selection);
            if (!text.trim()) return;
            clear();
            const request = { editor, selection };
            active = request;
            const version = editor.document.version;
            let hoverMessage: MarkdownString;
            try {
                const translated = await translate(text);
                hoverMessage =
                    translated === text
                        ? unchangedTranslation()
                        : new MarkdownString().appendText(translated);
            } catch (error) {
                hoverMessage = translationFailure(error);
            }
            // The user may have edited, switched editors or requested another translation.
            if (
                active !== request ||
                window.activeTextEditor !== editor ||
                editor.document.version !== version ||
                !selection.isEqual(editor.selection)
            )
                return;
            editor.setDecorations(decoration, [
                {
                    range: selection,
                    hoverMessage,
                },
            ]);
            await commands.executeCommand('editor.action.showHover');
        }),
        window.onDidChangeActiveTextEditor(clear),
        window.onDidChangeTextEditorSelection((event) => {
            if (
                active?.editor === event.textEditor &&
                !active.selection.isEqual(event.selections[0])
            )
                clear();
        }),
        workspace.onDidChangeTextDocument((event) => {
            if (
                active?.editor.document === event.document &&
                event.contentChanges.length
            )
                clear();
        }),
    );
}
