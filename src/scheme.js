// The label scheme: defaults, repository config, the sync plan, and which labels block a merge.

export const configPath = '.github/labelgate.yaml';

import { parse } from 'yaml';
import defaultConfig from '../defaults/labelgate.yaml';

const NAME_MAX = 50;
const DESCRIPTION_MAX = 100;
const COLOR = /^#?([0-9a-fA-F]{6})$/;
const fold = (name) => name.toLowerCase();
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Use the same validation for the built-in scheme and repository configs.
const builtIn = validateConfig(parse(defaultConfig));
export const defaultLabels = Object.fromEntries(
	builtIn.labels.map(({ name, ...spec }) => [name, spec])
);
export const defaultBlock = builtIn.block;

function checkName(name, where) {
	if (typeof name !== 'string' || !name.trim()) throw new Error(`${where}: label names must be non-empty strings`);
	if (name !== name.trim()) throw new Error(`${where}: "${name}" has leading or trailing spaces`);
	if ([...name].length > NAME_MAX) throw new Error(`${where}: "${name}" is longer than ${NAME_MAX} characters`);
}

function stringList(value, key) {
	if (value === undefined) return undefined;
	if (!Array.isArray(value) || value.some((v) => typeof v !== 'string' || !v.trim())) {
		throw new Error(`${key} must be a list of non-empty strings`);
	}
	return value.map((v) => v.trim());
}

/**
 * Validates a complete repository scheme; only a missing file uses the defaults.
 * Returns { labels: [{name, color, description}], block: [patterns], ignore: [patterns] }.
 */
export function resolveConfig(raw) {
	return validateConfig(raw === undefined ? parse(defaultConfig) : raw);
}

function validateConfig(raw) {
	const config = raw ?? {};
	if (!isObject(config)) throw new Error('config must be a mapping');
	const unknown = Object.keys(config).filter((k) => !['labels', 'block', 'ignore'].includes(k));
	if (unknown.length) throw new Error(`unknown config key: ${unknown.join(', ')}`);
	if (config.labels !== undefined && config.labels !== null && !isObject(config.labels)) throw new Error('labels must be a mapping of label names');

	// Keyed case-insensitively, as GitHub treats label names
	const labels = new Map();
	for (const [name, spec] of Object.entries(config.labels ?? {})) {
		checkName(name, 'labels');
		if (!isObject(spec)) throw new Error(`labels: "${name}" must be a mapping`);
		const extra = Object.keys(spec).filter((k) => !['color', 'description'].includes(k));
		if (extra.length) throw new Error(`labels: "${name}" has unknown key ${extra.join(', ')}`);
		let color = spec.color;
		if (typeof color === 'number') color = String(color).padStart(6, '0'); // YAML reads 123456 as a number
		const match = COLOR.exec(color ?? '');
		if (!match) throw new Error(`labels: "${name}" needs a six-digit hex color such as "d93f0b"`);
		const description = spec.description ?? '';
		if (typeof description !== 'string') throw new Error(`labels: "${name}" description must be text`);
		if ([...description].length > DESCRIPTION_MAX) throw new Error(`labels: "${name}" description is longer than ${DESCRIPTION_MAX} characters`);
		labels.set(fold(name), { name, color: match[1].toLowerCase(), description });
	}

	const block = stringList(config.block, 'block') ?? [];
	const ignore = stringList(config.ignore, 'ignore') ?? [];
	return { labels: [...labels.values()], block, ignore };
}

/** Case-insensitive match where `*` stands for any run of characters. */
export function matches(name, pattern) {
	const source = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
	return new RegExp(`^${source}$`, 'i').test(name);
}

/** The label names on a PR that block merging, in the order they appear. */
export function blockingLabels(names, block, ignore = []) {
	return names.filter((name) => block.some((pattern) => matches(name, pattern))
		&& !ignore.some((pattern) => matches(name, pattern)));
}

/**
 * Create or update labels named in the selected scheme. Other labels are left alone.
 */
export function plan(existing, scheme) {
	const byName = new Map(existing.map((label) => [fold(label.name), label]));
	const create = [], update = [];
	for (const label of scheme.labels) {
		const current = byName.get(fold(label.name));
		if (!current) create.push(label);
		else if (current.name !== label.name || fold(current.color ?? '') !== label.color || (current.description ?? '') !== label.description) {
			update.push({ from: current.name, ...label });
		}
	}
	return { create, update };
}

/** Commit status text for a PR's blocking labels, within GitHub's 140-character limit. */
export function statusDescription(blocking) {
	if (!blocking.length) return 'No blocking labels';
	const text = blocking.length === 1 ? `Blocked by ${blocking[0]}` : `Blocked by ${blocking.length} labels: ${blocking.join(', ')}`;
	return text.length > 140 ? text.slice(0, 139) + '…' : text;
}
