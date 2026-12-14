import { commands, window } from 'vscode';
import { registerConfigureAI } from '../../src/features/ai/configure';
import { createAIProfiles } from '../../src/preferences/aiProfiles';

jest.mock(
    'vscode',
    () => ({
        l10n: { t: (message: string) => message },
        commands: { registerCommand: jest.fn() },
        window: {
            showQuickPick: jest.fn(),
            showInputBox: jest.fn(),
            showInformationMessage: jest.fn(),
        },
    }),
    { virtual: true },
);

test('changing the endpoint never prefills the old key and cancellation keeps the previous profile', async () => {
    const previous = {
        baseUrl: 'https://old.example/v1',
        model: 'old-model',
        apiKey: 'old-fixture-key',
    };
    const secrets = {
        get: jest.fn().mockResolvedValue(JSON.stringify(previous)),
        store: jest.fn(),
    };
    registerConfigureAI(createAIProfiles(secrets));
    const [, run] = jest.mocked(commands.registerCommand).mock.calls[0];
    const pick = jest.mocked(window.showQuickPick) as jest.Mock;
    pick.mockResolvedValue({
        id: 'openaiResponses',
        label: 'OpenAI Responses',
    });
    const input = jest.mocked(window.showInputBox);
    input
        .mockResolvedValueOnce('https://new.example/v1/')
        .mockResolvedValueOnce('new-model')
        .mockResolvedValueOnce(undefined);
    await run();
    expect(input.mock.calls[2][0]).toMatchObject({ password: true, value: '' });
    expect(secrets.store).not.toHaveBeenCalled();
    input
        .mockResolvedValueOnce('https://new.example/v1/')
        .mockResolvedValueOnce('new-model')
        .mockResolvedValueOnce('new-fixture-key');
    await run();
    expect(secrets.store).toHaveBeenCalledWith(
        'sideread.ai.openaiResponses',
        JSON.stringify({
            baseUrl: 'https://new.example/v1',
            model: 'new-model',
            apiKey: 'new-fixture-key',
        }),
    );
});

test('opening the picker shows stored models and URLs without exposing keys or changing a profile', async () => {
    jest.clearAllMocks();
    const profile = {
        baseUrl: 'https://gateway.example/v1',
        model: 'my-model',
        apiKey: 'private-fixture',
    };
    const secrets = {
        get: async (key: string) =>
            key === 'sideread.ai.openaiResponses'
                ? JSON.stringify(profile)
                : undefined,
        store: jest.fn(),
    };
    registerConfigureAI(createAIProfiles(secrets));
    const [, run] = jest.mocked(commands.registerCommand).mock.calls[0];
    const pick = jest.mocked(window.showQuickPick) as jest.Mock;
    pick.mockResolvedValue(undefined);
    await run();
    const [items] = pick.mock.calls[0];
    expect(items).toContainEqual({
        id: 'openaiResponses',
        label: 'OpenAI Responses',
        description: profile.model,
        detail: profile.baseUrl,
    });
    expect(items).toContainEqual(
        expect.objectContaining({
            id: 'openaiChat',
            description: 'Not configured',
        }),
    );
    expect(JSON.stringify(items)).not.toContain(profile.apiKey);
    expect(window.showInputBox).not.toHaveBeenCalled();
    expect(secrets.store).not.toHaveBeenCalled();
});
