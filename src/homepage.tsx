import { raw } from 'hono/html';
import { defaultLabels } from './scheme.js';

const css = `
    :root { color-scheme: dark; font-family: system-ui, sans-serif; color: #edf2fb; background: #101722; }
    * { box-sizing: border-box; }
    body { margin: 0; line-height: 1.65; }
    main { max-width: 900px; margin: auto; padding: 48px 24px 64px; }
    header { display: flex; justify-content: space-between; gap: 24px; align-items: center; margin-bottom: 72px; }
    a { color: #a5c7ff; text-underline-offset: 4px; }
    .brand { font-weight: 700; color: #edf2fb; text-decoration: none; }
    .eyebrow { color: #9cb0cf; font-size: 1rem; margin-bottom: 16px; }
    h1 { font-size: clamp(2.3rem, 6vw, 4rem); line-height: 1.12; letter-spacing: -.04em; max-width: 780px; margin: 0 0 24px; }
    .intro { font-size: 1.2rem; color: #bfccdf; max-width: 660px; }
    .actions { display: flex; flex-wrap: wrap; gap: 24px; align-items: center; margin: 32px 0 60px; }
    .button { background: #a5c7ff; color: #101722; border-radius: 8px; padding: 12px 20px; text-decoration: none; font-weight: 700; }
    .installed { border: 1px solid #557caf; border-radius: 12px; background: #17273b; padding: 24px; margin-bottom: 48px; }
    .installed p:last-child { margin-bottom: 0; }
    section { border-top: 1px solid #334055; padding-top: 24px; margin-top: 32px; }
    h2 { font-size: 1.4rem; margin: 0 0 16px; }
    li { margin-bottom: 10px; }
    code { background: #202d40; border-radius: 4px; padding: 2px 5px; font-size: .95em; overflow-wrap: anywhere; }
    p, li { color: #bfccdf; }
    .labels { list-style: none; padding: 0; }
    .label { display: inline-block; border-radius: 999px; padding: 1px 10px; font-size: .9rem; font-weight: 600; color: #101722; margin-right: 10px; }
    pre { margin: 0; background: #182334; border: 1px solid #334055; border-radius: 12px; padding: 20px; overflow-x: auto; line-height: 1.5; }
    pre code { background: none; padding: 0; overflow-wrap: normal; }
    footer { margin-top: 48px; color: #9cb0cf; }
    a:focus-visible { outline: 3px solid #fff; outline-offset: 5px; }
    @media (max-width: 540px) { header { margin-bottom: 48px; align-items: start; } main { padding-top: 28px; } }
`;

export const exampleYaml = `# .github/labelgate.yaml
labels:
  needs-alpha:
    color: "fbca04"
  needs-design:
    color: "d93f0b"
    description: Needs a design decision before merging
  stale: false
remove: [wontfix]`;

/** GitHub redirects here with these params after the app is installed. */
export function justInstalled(url: URL) {
	return url.searchParams.get('setup_action') === 'install'
		&& /^\d+$/.test(url.searchParams.get('installation_id') || '');
}

export function Homepage({ installed }: { installed: boolean }) {
	return (
		<>
			{raw('<!doctype html>')}
			<html lang="en">
				<head>
					<meta charset="utf-8" />
					<meta name="viewport" content="width=device-width, initial-scale=1" />
					<title>Labelgate — Labels that say why a PR waits</title>
					<meta name="description" content="Give every repository the same PR-state labels, and block merges while any needs- label is on a pull request." />
					<style>{css}</style>
				</head>
				<body>
					<main>
						<header>
							<a class="brand" href="/">TerastarLabs Labelgate</a>
							<a href="https://github.com/TerastarLabs/labelgate">Source {'&'} docs</a>
						</header>
						{installed && (
							<aside class="installed" aria-labelledby="installed-title">
								<h2 id="installed-title">Labelgate installed. Your labels are being set up.</h2>
								<p>Labelgate creates its labels in each selected repository. To make <code>needs-</code> labels block merges:</p>
								<ol>
									<li>In your ruleset or branch protection, require <code>Label gate</code> and select <strong>TerastarLabs Labelgate</strong> as its source.</li>
									<li>Open a pull request, or close and reopen an existing one, to publish the first status.</li>
								</ol>
								<p><a href="https://github.com/TerastarLabs/labelgate#add-a-repo">Read the setup guide</a> for details.</p>
							</aside>
						)}
						<div class="eyebrow">A GitHub App for PR labels</div>
						<h1>Labels that say why a PR waits.</h1>
						<p class="intro">Labelgate gives every repository the same set of PR-state labels, and holds merges while any <code>needs-</code> label is on a pull request.</p>
						<div class="actions">
							<a class="button" href="https://github.com/apps/terastarlabs-labelgate/installations/new">Install on GitHub</a>
							<a href="https://github.com/TerastarLabs/labelgate#add-a-repo">Read the setup guide</a>
						</div>
						<section>
							<h2>The default scheme</h2>
							<ul class="labels">
								{Object.entries(defaultLabels).map(([name, { color, description }]) => (
									<li><span class="label" style={`background:#${color}`}>{name}</span>{description}</li>
								))}
							</ul>
						</section>
						<section>
							<h2>Make it yours</h2>
							<p>Add <code>.github/labelgate.yaml</code> on the default branch to recolor, add or drop labels. Labels you don't name are left alone.</p>
							<pre><code>{exampleYaml}</code></pre>
						</section>
						<footer>No workflows or secrets to add. <a href="https://github.com/TerastarLabs/labelgate#configuration">Configuration</a> · <a href="https://github.com/TerastarLabs/labelgate">Open source</a></footer>
					</main>
				</body>
			</html>
		</>
	);
}
