import { marked } from 'marked';
import type { Translator } from '../../translation/translator';

function escapeMarkdown(translated: string) {
    return translated
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/[\\`*_{}[\]()#!|~]/g, '\\$&');
}

function renderMarkdown(
    tokens: marked.Token[],
    replace: (text: string) => string,
) {
    function render(token: marked.Token): string {
        if ('inRawBlock' in token && token.inRawBlock) return token.raw;
        if (token.type === 'text' && !('tokens' in token && token.tokens))
            return token.raw.replace(/[^\r\n]+/g, (line) =>
                /\p{L}/u.test(line) ? replace(line) : line,
            );
        if (token.type === 'blockquote') {
            const body = token.tokens.map(render).join('');
            return (
                body
                    .trimEnd()
                    .split('\n')
                    .map((line) => '> ' + line)
                    .join('\n') + token.raw.slice(token.raw.trimEnd().length)
            );
        }
        if (token.type === 'link' && token.text === token.href)
            return token.raw;
        let children = 'tokens' in token ? token.tokens : undefined;
        if (token.type === 'list') children = token.items;
        if (token.type === 'table') {
            children = [...token.header, ...token.rows.flat()].flatMap(
                (cell) => cell.tokens,
            );
        }
        if (!children?.length) return token.raw;

        let result = '';
        let offset = 0;
        for (const child of children) {
            const index = token.raw.indexOf(child.raw, offset);
            if (index < 0) continue;
            result += token.raw.slice(offset, index) + render(child);
            offset = index + child.raw.length;
        }
        return result + token.raw.slice(offset);
    }
    return tokens.map(render).join('');
}

export async function translateMarkdown(
    sources: string[],
    translate: Translator,
) {
    const documents = sources.map((source) => marked.lexer(source));
    const lines: string[] = [];
    for (const tokens of documents) {
        renderMarkdown(tokens, (text) => {
            lines.push(text.trim());
            return text;
        });
    }
    if (!lines.length) return;
    const source = lines.join('\n');
    const translated = await translate(source);
    if (translated === source) return [];
    const result = translated.split(/\r?\n/);
    // A provider can reflow paragraphs. Keep its translation readable without
    // attaching it to a link or code sample from a different line.
    if (result.length !== lines.length || result.some((line) => !line.trim()))
        return [{ index: 0, markdown: escapeMarkdown(translated) }];

    let next = 0;
    return documents.flatMap((tokens, index) => {
        let changed = false;
        const markdown = renderMarkdown(tokens, (text) => {
            const replacement = result[next++].trim();
            if (replacement === text.trim()) return text;
            changed = true;
            return text.replace(text.trim(), () => escapeMarkdown(replacement));
        });
        return changed ? [{ index, markdown }] : [];
    });
}
