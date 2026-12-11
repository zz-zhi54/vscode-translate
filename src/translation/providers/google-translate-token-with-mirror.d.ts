declare module 'google-translate-token-with-mirror' {
    export function get(
        text: string,
        options: { tld: string; mirror: string },
    ): Promise<{ name: 'tk'; value: string }>;
}
