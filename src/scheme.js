// The label scheme: defaults, config overrides, the sync plan, and which labels block a merge.

export const configPath = '.github/labelgate.yaml';

/** The built-in scheme. Labels starting `needs-` block merges; the rest only describe a PR's state. */
export const defaultLabels = {
	'idea': { color: 'c5def5', description: 'Just an idea; not planned to merge as is' },
	'on-hold': { color: 'fbca04', description: 'Paused until the owner decides how to proceed' },
	'waiting-upstream': { color: 'bfd4f2', description: 'Waiting on a change in another project' },
	'stale': { color: 'cfd3d7', description: 'No recent activity; revisit or close' },
	'needs-alpha': { color: 'd93f0b', description: 'Needs testing on an alpha deployment before merging' },
	'needs-hardware': { color: 'b60205', description: 'Needs testing on real hardware before merging' },
	'needs-requester-verification': { color: 'e99695', description: 'Needs the requester to confirm it works before merging' }
};

export const defaultBlock = ['needs-*'];

const NAME_MAX = 50;
const DESCRIPTION_MAX = 100;
const COLOR = /^#?([0-9a-fA-F]{6})$/;
const fold = (name) => name.toLowerCase();
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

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
 * Validates a parsed `.github/labelgate.yaml` and resolves it against the defaults.
 * Returns { labels: [{name, color, description}], remove: [names], block: [patterns] }.
 */
export function resolveConfig(raw) {
	const config = raw ?? {};
	if (!isObject(config)) throw new Error('config must be a mapping');
	const unknown = Object.keys(config).filter((k) => !['defaults', 'labels', 'remove', 'block'].includes(k));
	if (unknown.length) throw new Error(`unknown config key: ${unknown.join(', ')}`);
	if (config.defaults !== undefined && typeof config.defaults !== 'boolean') throw new Error('defaults must be true or false');
	if (config.labels !== undefined && config.labels !== null && !isObject(config.labels)) throw new Error('labels must be a mapping of label names');

	// Keyed case-insensitively, as GitHub treats label names
	const labels = new Map();
	if (config.defaults !== false) {
		for (const [name, spec] of Object.entries(defaultLabels)) labels.set(fold(name), { name, ...spec });
	}
	for (const [name, spec] of Object.entries(config.labels ?? {})) {
		checkName(name, 'labels');
		if (spec === false || spec === null) {
			if (!labels.delete(fold(name))) throw new Error(`labels: "${name}" is not a default label, so it cannot be turned off`);
			continue;
		}
		if (!isObject(spec)) throw new Error(`labels: "${name}" must be a mapping, or false to leave a default out`);
		const extra = Object.keys(spec).filter((k) => !['color', 'description'].includes(k));
		if (extra.length) throw new Error(`labels: "${name}" has unknown key ${extra.join(', ')}`);
		const base = labels.get(fold(name));
		let color = spec.color ?? base?.color;
		if (typeof color === 'number') color = String(color).padStart(6, '0'); // YAML reads 123456 as a number
		const match = COLOR.exec(color ?? '');
		if (!match) throw new Error(`labels: "${name}" needs a six-digit hex color such as "d93f0b"`);
		const description = spec.description ?? base?.description ?? '';
		if (typeof description !== 'string') throw new Error(`labels: "${name}" description must be text`);
		if ([...description].length > DESCRIPTION_MAX) throw new Error(`labels: "${name}" description is longer than ${DESCRIPTION_MAX} characters`);
		labels.set(fold(name), { name, color: match[1].toLowerCase(), description });
	}

	const remove = stringList(config.remove, 'remove') ?? [];
	for (const name of remove) {
		checkName(name, 'remove');
		if (labels.has(fold(name))) throw new Error(`remove: "${name}" is also in the label scheme`);
	}
	const block = stringList(config.block, 'block') ?? defaultBlock;
	return { labels: [...labels.values()], remove, block };
}

/** Case-insensitive match where `*` stands for any run of characters. */
export function matches(name, pattern) {
	const source = pattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
	return new RegExp(`^${source}$`, 'i').test(name);
}

/** The label names on a PR that block merging, in the order they appear. */
export function blockingLabels(names, block) {
	return names.filter((name) => block.some((pattern) => matches(name, pattern)));
}

/**
 * What to change so the repository has the scheme. Only labels named in the scheme or in
 * `remove` are touched; every other existing label is left alone.
 */
export function plan(existing, scheme) {
	const byName = new Map(existing.map((label) => [fold(label.name), label]));
	const create = [], update = [], remove = [];
	for (const label of scheme.labels) {
		const current = byName.get(fold(label.name));
		if (!current) create.push(label);
		else if (current.name !== label.name || fold(current.color ?? '') !== label.color || (current.description ?? '') !== label.description) {
			update.push({ from: current.name, ...label });
		}
	}
	for (const name of scheme.remove) {
		const current = byName.get(fold(name));
		if (current) remove.push(current.name);
	}
	return { create, update, remove };
}

/** Commit status text for a PR's blocking labels, within GitHub's 140-character limit. */
export function statusDescription(blocking) {
	if (!blocking.length) return 'No blocking labels';
	const text = blocking.length === 1 ? `Blocked by ${blocking[0]}` : `Blocked by ${blocking.length} labels: ${blocking.join(', ')}`;
	return text.length > 140 ? text.slice(0, 139) + '…' : text;
}
