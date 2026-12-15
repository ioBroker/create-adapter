// Checks and completes the answers of the web UI before create-adapter creates the files.
// Taken over from the AWS Lambda of the adapter creator, so the web version accepts the same answers.
import type { Answers } from "../../src/lib/core/questions";
import { checkAnswers, formatAnswers, questions, validateAnswers } from "../../src/lib/core/questions";

/** The biggest accepted icon (as data URL); the result must also fit into the 6 MB Lambda response limit */
const MAX_ICON_LENGTH = 1024 * 1024;
const ICON_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'];
const SETTING_TYPES = ['text', 'number', 'checkbox', 'select'];
const LICENSE_TYPES = ['free', 'paid', 'commercial', 'limited'];

export class AnswerError extends Error {}

/**
 * Converts an initial value (which may be an index or an array of indices, because enquirer uses them)
 * to the actual answer value. Same logic as in the CLI of create-adapter.
 */
export function convertInitialToValue(question: any, initial: any): any {
    if (initial === undefined || !question.choices) {
        return initial;
    }
    const choiceToValue = (choice: any): any =>
        choice && typeof choice === 'object' ? ('value' in choice ? choice.value : choice.message) : choice;
    if (question.type === 'select' && typeof initial === 'number') {
        return choiceToValue(question.choices[initial]);
    }
    if (question.type === 'multiselect' && Array.isArray(initial)) {
        return initial
            .map((i: any) => (typeof i === 'number' ? choiceToValue(question.choices[i]) : i))
            .filter((v: any) => v !== undefined);
    }
    return initial;
}

/**
 * Like testCondition() of create-adapter, but `value: [a, b]` means "one of" (create-adapter 4.0 compares
 * arrays with ===, so e.g. the condition of "devServerPort" never matches).
 */
export function isConditionFulfilled(condition: any, answers: Record<string, any>): boolean {
    if (!condition) {
        return true;
    }
    return (Array.isArray(condition) ? condition : [condition]).every((cond: any) => {
        const answer = answers[cond.name];
        if ('value' in cond) {
            return Array.isArray(cond.value) ? cond.value.includes(answer) : answer === cond.value;
        }
        if ('contains' in cond) {
            return Array.isArray(answer) && answer.includes(cond.contains);
        }
        if ('doesNotContain' in cond) {
            return !Array.isArray(answer) || !answer.includes(cond.doesNotContain);
        }
        return false;
    });
}

function validateIcon(icon: any): void {
    if (!icon || typeof icon !== 'object' || typeof icon.data !== 'string' || typeof icon.extension !== 'string') {
        throw new AnswerError('The icon must be an object { data: "data:image/...;base64,...", extension: "png" }.');
    }
    if (!ICON_EXTENSIONS.includes(icon.extension.toLowerCase())) {
        throw new AnswerError(`Unsupported icon type "${icon.extension}". Allowed: ${ICON_EXTENSIONS.join(', ')}.`);
    }
    if (!/^data:image\/[^;]+;base64,[A-Za-z0-9+/=\r\n]+$/.test(icon.data)) {
        throw new AnswerError('The icon must be a base64 encoded data URL.');
    }
    if (icon.data.length > MAX_ICON_LENGTH) {
        throw new AnswerError('The icon is too big (max. 1 MB).');
    }
}

function validateAdapterSettings(settings: any): void {
    if (!Array.isArray(settings)) {
        throw new AnswerError('"adapterSettings" must be an array.');
    }
    const keys = new Set();
    for (const setting of settings) {
        if (!setting || typeof setting !== 'object') {
            throw new AnswerError('Every adapter setting must be an object.');
        }
        if (typeof setting.key !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(setting.key)) {
            throw new AnswerError(
                `Invalid name of an adapter setting: "${setting.key}". Use letters, digits and "_", starting with a letter.`,
            );
        }
        if (keys.has(setting.key)) {
            throw new AnswerError(`The adapter setting "${setting.key}" is defined twice.`);
        }
        keys.add(setting.key);
        if (!SETTING_TYPES.includes(setting.inputType)) {
            throw new AnswerError(`The adapter setting "${setting.key}" has an unknown type "${setting.inputType}".`);
        }
        if (setting.label !== undefined && typeof setting.label !== 'string') {
            throw new AnswerError(`The label of the adapter setting "${setting.key}" must be a string.`);
        }
        if (setting.inputType === 'select') {
            if (!Array.isArray(setting.options) || !setting.options.length) {
                throw new AnswerError(`The adapter setting "${setting.key}" needs at least one option.`);
            }
            for (const option of setting.options) {
                if (!option || typeof option.value !== 'string' || typeof option.text !== 'string') {
                    throw new AnswerError(`The options of "${setting.key}" must be { text: string, value: string }.`);
                }
            }
        }
    }
}

function validateLicenseInformation(info: any): void {
    if (!info || typeof info !== 'object' || !LICENSE_TYPES.includes(info.type)) {
        throw new AnswerError(`"licenseInformation.type" must be one of ${LICENSE_TYPES.join(', ')}.`);
    }
    if (info.type !== 'free' && (typeof info.link !== 'string' || !/^https?:\/\/\S+$/.test(info.link))) {
        throw new AnswerError('A link to the license information (http(s)://...) is required for non-free licenses.');
    }
}

/**
 * Normalizes, completes and validates the answers of the web UI.
 * Throws an AnswerError with a readable message if they are invalid.
 *
 * @param {Record<string, any>} rawAnswers
 * @returns {Promise<Record<string, any>>} answers that can be passed to createFiles()
 */
export async function prepareAnswers(rawAnswers: Record<string, any>): Promise<Answers> {
    const answers: Record<string, any> = structuredClone(rawAnswers);
    // This is always the web UI, which delivers a zip file
    answers.cli = false;
    answers.target = 'zip';
    // There is no git in the Lambda
    delete answers.gitCommit;

    for (const q of questions) {
        const name = q.name as string;
        if (answers[name] === null) {
            delete answers[name];
        }
        if (!isConditionFulfilled(q.condition, answers)) {
            continue;
        }
        // Upgrade answers of older versions (e.g. adminReact -> adminUi, nodeVersion 18 -> 22)
        (q as any).replay?.(answers);

        // The text inputs with a transformation (keywords, contributors) expect a comma separated string
        if (q.type === 'input' && q.resultTransform && Array.isArray(answers[name])) {
            answers[name] = answers[name].join(',');
        }
        if (q.type === 'input' && typeof answers[name] === 'string' && q.optional && !answers[name].trim()) {
            delete answers[name];
        }

        // Fill in the defaults like the CLI does: for expert questions in non-expert mode and for required questions.
        // (formatAnswers() would use the raw indices of select/multiselect questions instead of the values)
        if (answers[name] === undefined && q.initial !== undefined) {
            const isSkippedExpertQuestion = q.expert && answers.expert !== 'yes';
            if (isSkippedExpertQuestion || !q.optional) {
                const initial = typeof q.initial === 'function' ? q.initial(answers) : q.initial;
                answers[name] = convertInitialToValue(q, initial);
            }
        }
    }

    if (answers.icon !== undefined) {
        validateIcon(answers.icon);
        answers.icon.extension = answers.icon.extension.toLowerCase();
    }
    if (answers.adapterSettings !== undefined) {
        validateAdapterSettings(answers.adapterSettings);
    }
    if (answers.licenseInformation !== undefined) {
        validateLicenseInformation(answers.licenseInformation);
    }
    if (
        answers.devServerPort !== undefined &&
        (!Number.isInteger(answers.devServerPort) || answers.devServerPort < 1024 || answers.devServerPort > 65535)
    ) {
        throw new AnswerError('"devServerPort" must be a whole number between 1024 and 65535.');
    }

    let formatted: Answers;
    try {
        formatted = (await formatAnswers(answers as Answers)) as Answers;
        checkAnswers(formatted);
        await validateAnswers(formatted, []);
    } catch (e) {
        throw new AnswerError((e as Error)?.message || String(e));
    }
    return formatted;
}
