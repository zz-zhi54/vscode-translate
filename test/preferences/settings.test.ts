import { workspace } from 'vscode';
import { getSettings } from '../../src/preferences/settings';

jest.mock('vscode', () => ({ workspace: { getConfiguration: jest.fn() } }), {
    virtual: true,
});

test.each([
    [undefined, 'zh-CN'],
    ['', 'zh-CN'],
    [' ', 'zh-CN'],
    [' zh-TW ', 'zh-TW'],
    ['en', 'en'],
] as const)('target language setting %s resolves to %s', (setting, target) => {
    const get = (key: string, fallback: string) =>
        key === 'targetLanguage' ? setting : fallback;
    jest.mocked(workspace.getConfiguration).mockReturnValue({
        get,
    } as unknown as import('vscode').WorkspaceConfiguration);
    expect(getSettings()).toEqual({
        provider: 'google',
        targetLanguage: target,
    });
});
