export function splitSegments(
    text: string,
    limit: number,
    size: (value: string) => number,
): string[] {
    const segments: string[] = [];
    let current = '';
    for (const word of text.match(/\s+|\S+/gu) ?? []) {
        if (current && size(current + word) > limit) {
            segments.push(current);
            current = '';
        }
        for (const char of word) {
            if (size(current + char) > limit) {
                segments.push(current);
                current = '';
            }
            current += char;
        }
    }
    if (current) segments.push(current);
    return segments;
}
