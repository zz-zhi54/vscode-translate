import { commands, ConfigurationTarget, window, workspace } from 'vscode';
import { registerTargetLanguage } from '../../src/features/targetLanguage';

jest.mock(
    'vscode',
    () => ({
        env: { language: 'ja' },
        l10n: { t: (message: string) => message },
        commands: { registerCommand: jest.fn() },
        ConfigurationTarget: { Global: 1, Workspace: 2 },
        window: { showQuickPick: jest.fn() },
        workspace: { getConfiguration: jest.fn() },
    }),
    { virtual: true },
);

test.each([
    [undefined, ConfigurationTarget.Global],
    ['vi', ConfigurationTarget.Workspace],
] as const)(
    'selecting a language respects the workspace override %s',
    async (workspaceValue, scope) => {
        jest.clearAllMocks();
        const update = jest.fn();
        jest.mocked(workspace.getConfiguration).mockReturnValue({
            get: () => workspaceValue ?? 'zh-CN',
            inspect: () => ({ workspaceValue }),
            update,
        } as unknown as import('vscode').WorkspaceConfiguration);
        registerTargetLanguage();
        const [, run] = jest.mocked(commands.registerCommand).mock.calls[0];
        const pick = jest.mocked(window.showQuickPick) as jest.Mock;
        pick.mockResolvedValueOnce(undefined);
        await run();
        expect(update).not.toHaveBeenCalled();

        const [items] = pick.mock.calls[0];
        const traditional = items.find(
            (item: { code: string }) => item.code === 'zh-TW',
        );
        expect(traditional.label).toBe('繁体中国語');
        pick.mockResolvedValueOnce(traditional);
        await run();
        expect(update).toHaveBeenCalledWith('targetLanguage', 'zh-TW', scope);
    },
);
