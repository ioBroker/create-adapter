// Turns the question definitions of @iobroker/create-adapter into what the web UI needs:
// visible questions, default answers, client-side validation and the payload for the generator.
// Only erasable TypeScript syntax is used here, so the end-to-end script can import this file with Node.js.

import { getDefaultAnswer, questionGroups } from '@iobroker/create-adapter/build/core.js';

export type Answers = Record<string, any>;

export interface Choice {
    name?: string;
    message?: string;
    value?: string;
    hint?: string;
    disabled?: boolean | string;
}

export type CheckResult = true | string;

export interface Condition {
    name: string;
    value?: unknown;
    contains?: unknown;
    doesNotContain?: unknown;
}

/** The subset of a create-adapter question that the web UI uses */
export interface Question {
    name: string;
    type: string;
    label: string;
    message: string;
    hint?: string;
    choices?: (string | Choice)[];
    initial?: unknown;
    optional?: boolean;
    expert?: true;
    condition?: Condition | Condition[];
    min?: number;
    max?: number;
    action?: (value: any, options?: unknown) => CheckResult | Promise<CheckResult>;
    resultTransform?: (value: any) => unknown;
}

export interface QuestionGroup {
    title: string;
    headline: string;
    questions: Question[];
}

export interface AdapterSetting {
    key: string;
    label?: string;
    inputType: 'text' | 'number' | 'checkbox' | 'select';
    defaultValue?: string | number | boolean;
    options?: { text: string; value: string }[];
}

export interface UploadedIcon {
    data: string;
    extension: string;
}

export interface LicenseInformation {
    type: 'free' | 'paid' | 'commercial' | 'limited';
    link?: string;
}

export const groups = questionGroups as unknown as QuestionGroup[];

/**
 * These questions are only asked on the command line (condition `cli: true`),
 * but they are useful in the web UI as well, so the `cli` part of their condition is ignored.
 */
const WEB_ENABLED_CLI_QUESTIONS = new Set(['devServer', 'defaultBranch']);

/** Answers that are not questions of create-adapter, but are understood by its templates */
export const EXTRA_ANSWERS = ['licenseInformation'];

const ANSI_PATTERN = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

/** Removes the terminal colors and alignment spaces of the CLI texts */
export function cleanText(text: unknown): string {
    return typeof text === 'string' ? text.replace(ANSI_PATTERN, '').replace(/\s{2,}/g, ' ').trim() : '';
}

export function getMessage(question: Question): string {
    return cleanText(question.message).replace(/:$/, '');
}

export function getHint(question: Question): string {
    // The hint of multi-selects explains the keyboard usage on the CLI
    return question.type === 'multiselect' ? '' : cleanText(question.hint).replace(/^\((.*)\)$/, '$1');
}

export function choiceValue(choice: string | Choice): string {
    return typeof choice === 'string' ? choice : (choice.value ?? choice.message ?? choice.name ?? '');
}

/** Splits "Alarm / security         (Home, car, boat, ...)" into a label and a description */
export function choiceLabel(choice: string | Choice): { label: string; description: string } {
    if (typeof choice === 'string') {
        return { label: choice, description: '' };
    }
    const raw = typeof choice.message === 'string' ? choice.message.replace(ANSI_PATTERN, '') : (choice.name ?? '');
    const match = raw.match(/^(.*?)\s{2,}(\(.*\))\s*$/);
    const label = cleanText(match ? match[1] : raw);
    const description = [match?.[2], choice.hint]
        .map(cleanText)
        .filter(Boolean)
        .map(text => text.replace(/^\((.*)\)$/, '$1'))
        .join(' – ');
    return { label, description };
}

function testSingleCondition(condition: Condition, answers: Answers): boolean {
    const answer = answers[condition.name];
    if ('value' in condition) {
        // create-adapter 4.0 compares arrays with ===, so `value: [a, b]` never matches; treat it as "one of"
        return Array.isArray(condition.value) ? condition.value.includes(answer) : answer === condition.value;
    }
    if ('contains' in condition) {
        return Array.isArray(answer) && answer.includes(condition.contains);
    }
    if ('doesNotContain' in condition) {
        return !Array.isArray(answer) || !answer.includes(condition.doesNotContain);
    }
    return false;
}

export function isConditionFulfilled(question: Question, answers: Answers): boolean {
    if (!question.condition) {
        return true;
    }
    const context = WEB_ENABLED_CLI_QUESTIONS.has(question.name) ? { ...answers, cli: true } : answers;
    const conditions = Array.isArray(question.condition) ? question.condition : [question.condition];
    return conditions.every(c => testSingleCondition(c, context));
}

/** The initial value of a question as answer value (enquirer uses indices for select and multiselect) */
export function getInitialValue(question: Question, answers: Answers): unknown {
    const initial = typeof question.initial === 'function' ? question.initial(answers) : question.initial;
    if (initial === undefined || !question.choices) {
        return initial;
    }
    if (question.type === 'select' && typeof initial === 'number') {
        const choice = question.choices[initial];
        return choice === undefined ? undefined : choiceValue(choice);
    }
    if (question.type === 'multiselect' && Array.isArray(initial)) {
        return initial
            .map(i => (typeof i === 'number' ? question.choices![i] : i))
            .filter(c => c !== undefined)
            .map(c => (typeof c === 'string' ? c : choiceValue(c)));
    }
    return initial;
}

function getDefaultValue(question: Question, answers: Answers): unknown {
    switch (question.name) {
        case 'expert':
            return 'no';
        case 'adapterSettings':
            return structuredClone(getDefaultAnswer('adapterSettings'));
        case 'authorGithub':
            // initial is a function of the author name, but an empty GitHub name is better than a wrong one
            return undefined;
    }
    return getInitialValue(question, answers);
}

/** Drops answers that are not valid for the current branch of a question (e.g. TypeScript tools after switching to JavaScript) */
function sanitizeValue(question: Question, value: unknown): unknown {
    if (value === undefined || value === null) {
        return undefined;
    }
    if (question.type === 'select' && question.choices) {
        return question.choices.some(c => choiceValue(c) === value) ? value : undefined;
    }
    if (question.type === 'multiselect' && question.choices) {
        if (!Array.isArray(value)) {
            return undefined;
        }
        const allowed = question.choices.map(choiceValue);
        return value.filter(v => allowed.includes(v));
    }
    return value;
}

export interface ResolvedAnswers {
    /** The answers including defaults, without answers to questions that are not asked */
    effective: Answers;
    /** The questions to show, per group title */
    visible: Record<string, Question[]>;
}

/**
 * Applies the question conditions, the expert mode and the default values to the answers of the user.
 * Questions are evaluated in the order of create-adapter, so conditions see the answers before them.
 */
export function resolveAnswers(answers: Answers): ResolvedAnswers {
    const effective: Answers = {};
    const visible: Record<string, Question[]> = {};
    const handled = new Set<string>();

    for (const group of groups) {
        visible[group.title] = [];
        for (const question of group.questions) {
            const name = question.name;
            // Some questions exist twice (e.g. "type" for adapters and for VIS); the first matching one wins like on the CLI
            if (handled.has(name) || !isConditionFulfilled(question, { ...effective, cli: false })) {
                continue;
            }
            handled.add(name);
            const isHiddenExpertQuestion = question.expert && effective.expert !== 'yes';
            const userValue = sanitizeValue(question, answers[name]);
            const value =
                isHiddenExpertQuestion || userValue === undefined ? getDefaultValue(question, effective) : userValue;
            if (value !== undefined) {
                effective[name] = value;
            }
            if (!isHiddenExpertQuestion) {
                visible[group.title].push(question);
            }
        }
    }
    for (const name of EXTRA_ANSWERS) {
        if (answers[name] !== undefined) {
            effective[name] = answers[name];
        }
    }
    return { effective, visible };
}

function isEmpty(value: unknown): boolean {
    return value === undefined || value === null || (typeof value === 'string' && !value.trim());
}

export function validateAdapterSettings(settings: AdapterSetting[]): string | undefined {
    const keys = new Set<string>();
    for (const setting of settings) {
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(setting.key || '')) {
            return `"${setting.key}" is not a valid name. Use letters, digits and "_", starting with a letter.`;
        }
        if (keys.has(setting.key)) {
            return `The setting "${setting.key}" exists twice.`;
        }
        keys.add(setting.key);
        if (setting.inputType === 'select') {
            if (!setting.options?.length) {
                return `The setting "${setting.key}" needs at least one option.`;
            }
            if (setting.options.some(o => !o.value)) {
                return `Every option of "${setting.key}" needs a value.`;
            }
        }
    }
    return undefined;
}

export function validateLicenseInformation(info: LicenseInformation | undefined): string | undefined {
    if (info && info.type !== 'free' && !/^https?:\/\/\S+\.\S+/.test(info.link || '')) {
        return 'Enter the address (https://...) of the page that describes the license conditions.';
    }
    return undefined;
}

/** Validates one answer with the checks of create-adapter. Returns an error message or undefined. */
export async function validateAnswer(question: Question, value: unknown): Promise<string | undefined> {
    if (question.name === 'adapterSettings') {
        return Array.isArray(value) ? validateAdapterSettings(value as AdapterSetting[]) : undefined;
    }
    if (isEmpty(value)) {
        return question.optional ? undefined : 'Please answer this question.';
    }
    if (question.type === 'numeral') {
        const min = question.min ?? -Infinity;
        const max = question.max ?? Infinity;
        if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
            return `Enter a whole number between ${min} and ${max}.`;
        }
    }
    try {
        let transformed = value;
        if (question.resultTransform) {
            transformed = await question.resultTransform(value);
        }
        if (question.action) {
            const result = await question.action(transformed);
            if (typeof result === 'string') {
                return cleanText(result);
            }
        }
    } catch (e) {
        return e instanceof Error ? e.message : String(e);
    }
    return undefined;
}

/** Validates all visible answers; returns the error messages per question name */
export async function validateAnswers(resolved: ResolvedAnswers): Promise<Record<string, string>> {
    const errors: Record<string, string> = {};
    for (const questions of Object.values(resolved.visible)) {
        for (const question of questions) {
            const error = await validateAnswer(question, resolved.effective[question.name]);
            if (error) {
                errors[question.name] = error;
            }
        }
    }
    const licenseError = validateLicenseInformation(resolved.effective.licenseInformation);
    if (licenseError) {
        errors.licenseInformation = licenseError;
    }
    return errors;
}

/** The answers that are sent to the generator */
export function buildPayload(answers: Answers): Answers {
    const { effective } = resolveAnswers(answers);
    const payload: Answers = { cli: false, target: 'zip' };
    for (const [name, value] of Object.entries(effective)) {
        if (typeof value === 'string') {
            if (value.trim()) {
                payload[name] = value.trim();
            }
        } else if (value !== undefined) {
            payload[name] = value;
        }
    }
    if (payload.licenseInformation?.type === 'free') {
        delete payload.licenseInformation;
    }
    return payload;
}

/** The adapter name as create-adapter will use it (e.g. without "ioBroker." prefix) */
export function getAdapterName(answers: Answers): string {
    const name = typeof answers.adapterName === 'string' ? answers.adapterName.trim() : '';
    return name.replace(/^iobroker\./i, '');
}
