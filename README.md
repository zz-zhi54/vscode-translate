# SideRead

SideRead translates the documentation already shown when you hover over a VS Code setting, class, method, or other documented symbol. The translation appears alongside the original. Code signatures and fenced examples keep their original text.

To translate a word or passage directly, select it in the editor, right-click and choose **Translate Selected Text**. SideRead displays the translation in the editor hover using the same provider and target language.

SideRead shows its commands and prompts in the VS Code display language (English, Simplified Chinese, or Traditional Chinese). Hover and selection translations default to Simplified Chinese (`zh-CN`) in every display language. To choose another target, set `sideread.targetLanguage` to a language tag such as `en`, `zh-TW`, or `ja`. Clear the setting to restore the default.

Choose the service in `sideread.provider`. Google, Bing and MyMemory work without an API key. The selected service receives the hover prose or the text you explicitly select for translation. SideRead sends the prose from each hover together. Providers with input limits split long text into chunks.

Hover and selection translations share an in-memory cache for the current window session. Each provider keeps the 512 most recently used translations. Repeating the same text and target language reuses the translation, even if the leading or trailing whitespace differs.

When VS Code has a proxy configured, SideRead uses the extension host’s proxy support. For a local desktop window, a system TUN handles connections according to its routing rules. You can also set `http.proxy` in VS Code to use an explicit proxy.

- **Google Translate** (default) sends text to `translate.googleapis.com` (`gtx`). On HTTP 429, SideRead tries Google's other translation methods at `translate.google.com` in order — batch, `webapp`, then `at`. Each rate-limited method pauses for the time Google specifies or five minutes if none is specified. If all four are paused, cached translations remain available. You can check the SideRead output channel for hover errors.
- **Bing Translator** uses the Bing website through [bing-translate-api](https://github.com/plainheart/bing-translate-api).
- **MyMemory** allows 5,000 characters per day anonymously and states that it stores submitted segments long term. [Usage limits](https://mymemory.translated.net/doc/usagelimits.php) · [Privacy terms](https://mymemory.translated.net/terms-and-conditions)

## AI translation

1. Run **SideRead: Configure AI Translation** from the Command Palette to see the saved model and API base URL for each connection. Select a row to edit it. The available protocols are **OpenAI Chat Completions**, **OpenAI Responses**, or **Claude (Anthropic Messages)**.
2. Enter the API base URL (including its version prefix, usually `/v1`), model ID and API key. A local service that accepts anonymous requests can use an empty key. Each protocol has its own connection in VS Code SecretStorage.
3. Select the configured protocol in `sideread.provider`. The existing target language setting applies to AI translations too. The selected service receives hover prose and may charge for API usage.

SideRead appends `/chat/completions`, `/responses`, or `/messages` to the base URL. For example, a compatible gateway at `https://gateway.example/api/v1` can serve all three routes. Run the same command to edit a connection. Changing its address requires entering the key for that destination again. [OpenAI APIs](https://developers.openai.com/api/docs/guides/migrate-to-responses) · [Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create)

## Development

Run `npm ci`, then press F5 to start the Extension Development Host. Use `npm test` for tests and `npm run package` for the production build.

The hover feature in `src/hover` collects VS Code documentation and preserves its Markdown. Entry points call a plain-text translation function with text and a target language. Providers in `src/translation/providers` implement that function independently of VS Code. The extension wires the provider, translation cache, and hover feature together in `src/extension.ts`.
