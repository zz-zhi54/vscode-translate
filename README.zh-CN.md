# SideRead

[English](./README.md) | 简体中文

SideRead 在 VS Code 的悬浮提示中同时显示原文和译文。将鼠标悬停在设置项、类、方法等带有文档说明的地方，就能看到翻译。代码签名和代码块中的示例保留原样。

要翻译单词或整段文字，在编辑器中选中文本，右键选择 **翻译选中文本**。译文会显示在选区旁的 **SideRead** 浮窗中。把鼠标移入浮窗即可选中并复制译文。点击编辑器其他位置或按 Esc 关闭浮窗。选中翻译和悬浮翻译共用翻译源和目标语言。

## 翻译设置

SideRead 的命令和提示跟随 [VS Code 界面语言](https://code.visualstudio.com/docs/configure/locales#_available-locales)。更改界面语言不会改变翻译目标。

在命令面板运行 **SideRead: 选择目标语言**，可按名称或语言代码搜索 15 种常用语言。悬浮翻译和选中翻译共用这个选择。命令默认更新用户设置。如果工作区已单独指定目标语言，则只更新该工作区的设置。

在 VS Code 设置中搜索 `sideread`，可以调整以下两项。

| 设置                      | 用途                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------- |
| `sideread.targetLanguage` | 也可直接填写翻译源支持的其他语言代码。清空后恢复为简体中文 `zh-CN`。                |
| `sideread.provider`       | 选择翻译源。默认使用 Google 翻译，也可以选择必应翻译、MyMemory 或已配置的 AI 服务。 |

## AI 翻译

1. 打开命令面板，运行 **SideRead: 配置 AI 翻译**。列表会显示各连接已保存的模型和 API 基础地址。选择要配置的协议，支持 **OpenAI Chat Completions**、**OpenAI Responses** 和 **Claude (Anthropic Messages)**。
2. 依次输入 API 基础地址、模型 ID 和 API 密钥。基础地址应包含版本前缀，通常为 `/v1`。如果本地服务允许匿名访问，密钥可留空。每种协议的连接信息分别保存在 VS Code 的 SecretStorage 中。
3. 在 `sideread.provider` 中选择刚配置的协议。AI 翻译沿用 `sideread.targetLanguage` 设置。所选服务会收到待翻译的文本，并可能按 API 用量收费。

SideRead 会根据协议自动在基础地址后追加 `/chat/completions`、`/responses` 或 `/messages`。如果网关支持这三种协议，配置时都可以填写同一个基础地址，例如 `https://gateway.example/api/v1`。

再次运行 **SideRead: 配置 AI 翻译** 即可修改连接。更换基础地址后，需要重新输入新地址对应的密钥。

相关文档见 [OpenAI API](https://developers.openai.com/api/docs/guides/migrate-to-responses) 和 [Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create)。

## 本地开发

运行 `npm ci` 安装依赖，然后在 VS Code 中按 F5 启动扩展开发宿主。运行 `npm test` 执行测试，运行 `npm run package` 构建生产版本。

扩展入口 `src/extension.ts` 负责连接三个模块。

- `src/features` 负责悬浮翻译、选中翻译和 AI 配置交互。只有悬浮翻译需要提取和还原 Markdown。
- `src/preferences` 负责读取 VS Code 设置，通过 SecretStorage 读写 AI 连接。
- `src/translation` 提供两个翻译入口共用的 `translate(text)` 函数。每次翻译都通过注入的函数读取最新设置，各翻译源独立缓存，AI 连接变化后重建对应缓存。该模块不依赖 VS Code。
