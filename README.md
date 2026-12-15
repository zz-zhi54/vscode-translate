# SideRead

English | [简体中文](./README.zh-CN.md)

SideRead translates the documentation already shown when you hover over a VS Code setting, class, method, or other documented symbol. The translation appears alongside the original. Code signatures and fenced examples keep their original text.

To translate a word or passage, select it in the editor, right-click and choose **Translate Selected Text**. A **SideRead** popup appears next to the selection. Move the pointer into the popup to select and copy the translation. Click elsewhere in the editor or press Esc to dismiss it. Selection and hover translations use the same provider and target language.

SideRead commands and prompts follow the [VS Code display language](https://code.visualstudio.com/docs/configure/locales#_available-locales). Changing the display language leaves your translation target unchanged.

Run **SideRead: Select Target Language** to choose from 15 languages for both hover and selection translations. You can search by name or language tag. For other languages, enter a tag supported by your provider in `sideread.targetLanguage`. Clear the setting to restore Simplified Chinese (`zh-CN`). The command updates your user settings unless the workspace already overrides the target language.

Use `sideread.provider` to choose Google Translate (default), Bing Translator, MyMemory, or a configured AI service.

## AI translation

1. Run **SideRead: Configure AI Translation** from the Command Palette to see the saved model and API base URL for each connection. Select a row to edit it. The available protocols are **OpenAI Chat Completions**, **OpenAI Responses**, or **Claude (Anthropic Messages)**.
2. Enter the API base URL (including its version prefix, usually `/v1`), model ID and API key. A local service that accepts anonymous requests can use an empty key. Each protocol has its own connection in VS Code SecretStorage.
3. Select the configured protocol in `sideread.provider`. The existing target language setting applies to AI translations too. The selected service receives hover prose and may charge for API usage.

SideRead appends `/chat/completions`, `/responses`, or `/messages` to the base URL. For example, a compatible gateway at `https://gateway.example/api/v1` can serve all three routes. Run the same command to edit a connection. Changing its address requires entering the key for that destination again. [OpenAI APIs](https://developers.openai.com/api/docs/guides/migrate-to-responses) · [Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create)

## Development

Run `npm ci`, then press F5 to start the Extension Development Host. Use `npm test` for tests and `npm run package` for the production build.

The extension entry point in `src/extension.ts` connects three modules.

- `src/features` handles hover documentation, selected text and AI configuration. Only the hover feature extracts and restores Markdown.
- `src/preferences` reads VS Code settings and stores AI connections in SecretStorage.
- `src/translation` provides a shared `translate(text)` function. It reads the injected settings on each request and reuses a cache per provider. Changing an AI connection resets its cache. Providers have no VS Code dependency.
