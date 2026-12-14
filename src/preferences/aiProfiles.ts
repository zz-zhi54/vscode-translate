import { l10n, type SecretStorage } from 'vscode';
import type { AiProtocol } from '../translation/providers/ai/protocols';
import type { AiConnection } from '../translation/providers/ai/translate';

const profileKey = (protocol: AiProtocol) => 'sideread.ai.' + protocol;

export function createAIProfiles(
    secrets: Pick<SecretStorage, 'get' | 'store'>,
) {
    async function get(
        protocol: AiProtocol,
    ): Promise<AiConnection | undefined> {
        const stored = await secrets.get(profileKey(protocol));
        return stored ? JSON.parse(stored) : undefined;
    }

    return {
        get,
        async require(protocol: AiProtocol) {
            const profile = await get(protocol);
            if (!profile)
                throw new Error(
                    l10n.t(
                        'Set up this provider with the SideRead: Configure AI Translation command.',
                    ),
                );
            return profile;
        },
        save(protocol: AiProtocol, profile: AiConnection) {
            return secrets.store(profileKey(protocol), JSON.stringify(profile));
        },
    };
}

export type AIProfiles = ReturnType<typeof createAIProfiles>;
