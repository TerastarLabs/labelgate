// Two routes: the product page, and the GitHub App webhook.

import { Hono } from 'hono';
import { Homepage, justInstalled } from './homepage.tsx';
import { appJwt, client, verifySignature } from './github.js';
import { checkPull, publishStatus, syncLabels } from './labels.js';
import { configPath } from './scheme.js';

const PULL_ACTIONS = ['opened', 'reopened', 'synchronize', 'ready_for_review', 'labeled', 'unlabeled', 'edited'];

/** Repositories whose labels this delivery should sync. */
export function reposToSync(event, payload) {
	if (event === 'installation' && payload.action === 'created') return (payload.repositories ?? []).map((r) => r.full_name);
	if (event === 'installation_repositories' && payload.action === 'added') return (payload.repositories_added ?? []).map((r) => r.full_name);
	if (event === 'push' && payload.ref === `refs/heads/${payload.repository?.default_branch}`) {
		const touched = (payload.commits ?? []).some((c) => [...(c.added ?? []), ...(c.modified ?? []), ...(c.removed ?? [])].includes(configPath));
		if (touched) return [payload.repository.full_name];
	}
	return [];
}

/** Whether this delivery can change a PR's merge status. */
export function checksPull(event, payload) {
	if (event !== 'pull_request' || !PULL_ACTIONS.includes(payload.action)) return false;
	// Of the edits to a PR, only retargeting matters
	if (payload.action === 'edited') return Boolean(payload.changes?.base);
	return true;
}

const app = new Hono();

app.get('/', (c) => c.html(<Homepage installed={justInstalled(new URL(c.req.url))} />, 200, {
	'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
	'x-content-type-options': 'nosniff'
}));

app.post('/webhook', async (c) => {
	const body = await c.req.text();
	if (!(await verifySignature(c.env.WEBHOOK_SECRET, body, c.req.header('x-hub-signature-256')))) {
		return c.text('Bad signature', 401);
	}
	const payload = JSON.parse(body);
	const event = c.req.header('x-github-event');
	const repos = reposToSync(event, payload);
	const pull = checksPull(event, payload);
	if (!repos.length && !pull) return c.text('Ignored', 202);

	// Handled before responding, so a failure shows up as a failed delivery that can be redelivered
	const github = client(await appJwt(c.env.APP_ID, c.env.PRIVATE_KEY));
	const { token } = await github('POST', `/app/installations/${payload.installation.id}/access_tokens`);
	const request = client(token);

	if (pull) {
		const repo = payload.repository.full_name, pr = payload.pull_request;
		const context = c.env.STATUS_CONTEXT || 'Label gate';
		try {
			const { state, description } = await checkPull(request, repo, pr, context);
			return c.text(`${state}: ${description}`);
		} catch (error) {
			console.error('Labelgate check failed', error);
			const description = `Unable to check labels: ${error.message}`;
			try {
				await publishStatus(request, repo, pr.head.sha, context, 'error', description.length > 140 ? description.slice(0, 139) + '…' : description);
			} catch (statusError) {
				console.error('Labelgate could not publish the error status', statusError);
			}
			return c.text(`${description}. Fix the cause and redeliver this webhook.`, 502);
		}
	}

	const report = [];
	let failed = false;
	for (const repo of repos) {
		try {
			const { create, update, remove } = await syncLabels(request, repo);
			report.push(`${repo}: created ${create.length}, updated ${update.length}, removed ${remove.length}`);
		} catch (error) {
			console.error(`Labelgate sync failed for ${repo}`, error);
			failed = true;
			report.push(`${repo}: failed: ${error.message}`);
		}
	}
	return c.text(report.join('\n'), failed ? 502 : 200);
});

app.notFound((c) => c.text('Not found', 404));

export default app;
