import { l10n, MarkdownString } from 'vscode';

export function unchangedTranslation() {
    return new MarkdownString().appendText(
        l10n.t(
            'The translation matches the original. You can change the target language in SideRead settings.',
        ),
    );
}

export function translationFailure(error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    return new MarkdownString().appendText(
        l10n.t('Translation failed: {0}', detail),
    );
}
