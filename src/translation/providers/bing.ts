import { lang, translate } from 'bing-translate-api';
import type { Translate } from '../service';
import { splitSegments } from '../segments';

function bingLanguage(target: string) {
    const supported = lang.getLangCode(target);
    if (supported) return supported;
    const locale = new Intl.Locale(target);
    if (locale.language === 'zh') {
        return 'zh-' + locale.maximize().script;
    }
    return lang.getLangCode(locale.language) ?? target;
}

export const bing: Translate = async (text, targetLanguage) => {
    const target = bingLanguage(targetLanguage);
    const pieces: string[] = [];
    // The web translator supports 1,000 characters per request across regions.
    for (const segment of splitSegments(text, 1000, (value) => value.length)) {
        const source = segment.trim();
        if (!source) {
            pieces.push(segment);
            continue;
        }
        const result = await translate(source, undefined, target);
        if (!result?.translation)
            throw new Error('Bing returned an empty translation');
        pieces.push(segment.replace(source, () => result.translation));
    }
    return pieces.join('');
};
