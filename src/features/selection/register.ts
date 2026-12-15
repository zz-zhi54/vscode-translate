import {
    commands,
    Disposable,
    languages,
    Selection,
    SignatureHelp,
    SignatureHelpTriggerKind,
    SignatureInformation,
    TextEditor,
    window,
    workspace,
} from 'vscode';
import type { Translator } from '../../translation/translator';
import { translationFailure, unchangedTranslation } from '../messages';

// A context-menu click can leave the editor hover in drag-selection mode.
// The parameter hints widget stays at the cursor while the mouse moves.
function registerResult(
    editor: TextEditor,
    selection: Selection,
    text: string,
) {
    const { document } = editor;
    let shown = false;
    return languages.registerSignatureHelpProvider(
        { language: document.languageId, scheme: document.uri.scheme },
        {
            provideSignatureHelp(doc, position, _token, context) {
                if (
                    shown ||
                    context.triggerKind !== SignatureHelpTriggerKind.Invoke ||
                    doc !== document ||
                    !position.isEqual(selection.active)
                )
                    return;

                // Disposing the provider here would also close its widget.
                // Only answer once so normal parameter hints still work.
                shown = true;
                const help = new SignatureHelp();
                help.signatures = [new SignatureInformation('SideRead', text)];
                return help;
            },
        },
    );
}

export function registerSelectionTranslation(translate: Translator) {
    let active:
        | {
              editor: TextEditor;
              selection: Selection;
              provider?: Disposable;
          }
        | undefined;

    function clear() {
        active?.provider?.dispose();
        active = undefined;
    }

    return Disposable.from(
        new Disposable(clear),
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
            let result: string;
            try {
                const translated = await translate(text);
                result =
                    translated === text ? unchangedTranslation() : translated;
            } catch (error) {
                result = translationFailure(error);
            }
            if (active !== request || editor.document.version !== version)
                return;
            active.provider = registerResult(editor, selection, result);
            await commands.executeCommand(
                'editor.action.triggerParameterHints',
            );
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
