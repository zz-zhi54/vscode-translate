import { myMemory } from '../../../src/translation/providers/myMemory';

afterEach(() => jest.restoreAllMocks());

test('MyMemory respects the byte limit and retains every Unicode character', async () => {
    const request = jest
        .spyOn(global, 'fetch')
        .mockImplementation(async (input) => {
            const url = new URL(input.toString());
            expect(url.searchParams.get('langpair')).toBe('autodetect|en');
            const q = url.searchParams.get('q')!;
            expect(Buffer.byteLength(q)).toBeLessThanOrEqual(500);
            return Response.json({
                responseStatus: 200,
                responseData: { translatedText: q },
            });
        });
    const source = '文🌍'.repeat(140) + ' next paragraph';
    expect(await myMemory(source, 'en')).toBe(source);
    expect(request.mock.calls.length).toBeGreaterThan(1);
});

test('same-language responses keep the original and a quota error is never rendered as a translation', async () => {
    jest.spyOn(global, 'fetch')
        .mockResolvedValueOnce(
            Response.json({
                responseStatus: '403',
                responseDetails: 'PLEASE SELECT TWO DISTINCT LANGUAGES',
            }),
        )
        .mockResolvedValueOnce(
            Response.json({
                responseStatus: 429,
                responseData: { translatedText: 'QUOTA EXCEEDED' },
            }),
        );
    expect(await myMemory('Hello', 'en')).toBe('Hello');
    await expect(myMemory('Hello', 'ja')).rejects.toThrow('429');
});
