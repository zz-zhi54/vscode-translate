import { translateMarkdown } from '../../src/features/hover/markdown';

test('code-only hover skips translation and identical prose yields the unchanged status', async () => {
    const translate = jest.fn(async (text: string) => text);
    expect(
        await translateMarkdown(['```java\nclass App {}\n```'], translate),
    ).toBeUndefined();
    expect(translate).not.toHaveBeenCalled();
    expect(await translateMarkdown(['Already in English.'], translate)).toEqual(
        [],
    );
});

test('reflowed prose stays readable without applying the wrong link or retrying', async () => {
    const translate = jest.fn(async () => '请阅读[手册]。');
    expect(
        await translateMarkdown(['Read [the manual](./manual).'], translate),
    ).toEqual([{ index: 0, markdown: '请阅读\\[手册\\]。' }]);
    expect(translate).toHaveBeenCalledTimes(1);
});
