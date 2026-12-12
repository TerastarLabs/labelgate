// GitHub-facing work: read the config, sync a repository's labels, and publish the merge status.

import { parse } from 'yaml';
import { configPath, resolveConfig, plan, blockingLabels, statusDescription } from './scheme.js';

const decode = (b64) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const label = (name) => encodeURIComponent(name);

/** The resolved scheme from the config file at `ref` (the default branch if omitted), or the defaults. */
export async function readScheme(request, repo, ref) {
	const query = ref ? `?ref=${encodeURIComponent(ref)}` : '';
	let file;
	try {
		file = await request('GET', `/repos/${repo}/contents/${configPath}${query}`);
	} catch (error) {
		if (error.status === 404) return resolveConfig(undefined);
		throw error;
	}
	if (Array.isArray(file) || file.type !== 'file') throw new Error(`${configPath} must be a file`);
	try {
		return resolveConfig(parse(decode(file.content), { maxAliasCount: 0 }));
	} catch (error) {
		throw new Error(`${configPath}: ${error.message}`);
	}
}

async function allLabels(request, repo) {
	const labels = [];
	for (let page = 1; ; page++) {
		const batch = await request('GET', `/repos/${repo}/labels?per_page=100&page=${page}`);
		labels.push(...batch);
		if (batch.length < 100) return labels;
	}
}

/** Bring a repository's labels in line with its scheme. Returns the changes made. */
export async function syncLabels(request, repo) {
	const scheme = await readScheme(request, repo);
	const changes = plan(await allLabels(request, repo), scheme);
	for (const { name, color, description } of changes.create) {
		await request('POST', `/repos/${repo}/labels`, { name, color, description });
	}
	for (const { from, name, color, description } of changes.update) {
		await request('PATCH', `/repos/${repo}/labels/${label(from)}`, { new_name: name, color, description });
	}
	for (const name of changes.remove) {
		await request('DELETE', `/repos/${repo}/labels/${label(name)}`);
	}
	return changes;
}

export async function publishStatus(request, repo, sha, context, state, description) {
	await request('POST', `/repos/${repo}/statuses/${sha}`, { state, context, description });
}

/**
 * Publish the merge status for a PR. Block patterns come from the base branch, so a PR cannot
 * loosen the rule it is checked against. Labels are read fresh, not from the webhook payload.
 */
export async function checkPull(request, repo, pr, context) {
	const scheme = await readScheme(request, repo, pr.base.ref);
	const labels = await request('GET', `/repos/${repo}/issues/${pr.number}/labels?per_page=100`);
	const blocking = blockingLabels(labels.map((l) => l.name), scheme.block);
	const state = blocking.length ? 'failure' : 'success';
	const description = statusDescription(blocking);
	await publishStatus(request, repo, pr.head.sha, context, state, description);
	return { state, description };
}
