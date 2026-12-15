import {
    commands,
    Hover,
    languages,
    MarkdownString,
    LogOutputChannel,
    Uri,
} from 'vscode';
import { translateMarkdown } from './markdown';
import type { Translator } from '../../translation/translator';
import { translationFailure, unchangedTranslation } from '../messages';

export function registerHover(translate: Translator, log: LogOutputChannel) {
    const querying = new Set<string>();
    return languages.registerHoverProvider('*', {
        async provideHover(document, position, cancellation) {
            const key = JSON.stringify([
                document.uri.toString(),
                document.version,
                position.line,
                position.character,
            ]);
            // VS Code also invokes our provider while collecting the original hovers.
            if (querying.has(key)) return;
            querying.add(key);
            let hovers: Hover[];
            try {
                hovers = await commands.executeCommand<Hover[]>(
                    'vscode.executeHoverProvider',
                    document.uri,
                    position,
                );
            } finally {
                querying.delete(key);
            }
            if (cancellation.isCancellationRequested) return;
            const documents: { value: string; baseUri?: Uri }[] = [];
            let range;
            for (const hover of hovers ?? []) {
                for (const content of hover.contents) {
                    if (typeof content !== 'string' && 'language' in content)
                        continue;
                    documents.push(
                        typeof content === 'string'
                            ? { value: content }
                            : content,
                    );
                    range ??= hover.range;
                }
            }
            try {
                const results = await translateMarkdown(
                    documents.map((doc) => doc.value),
                    translate,
                );
                if (!results || cancellation.isCancellationRequested) return;
                const translations = results.map(({ index, markdown }) => {
                    const result = new MarkdownString(markdown);
                    result.baseUri = documents[index].baseUri;
                    return result;
                });
                return new Hover(
                    translations.length
                        ? translations
                        : new MarkdownString().appendText(
                              unchangedTranslation(),
                          ),
                    range,
                );
            } catch (error) {
                log.warn(
                    error instanceof Error ? error.message : String(error),
                );
                if (!cancellation.isCancellationRequested)
                    return new Hover(
                        new MarkdownString().appendText(
                            translationFailure(error),
                        ),
                        range,
                    );
            }
        },
    });
}
