import { raw } from 'hono/html';
import { defaultLabels } from './scheme.js';

const install = 'https://github.com/apps/terastarlabs-labelgate/installations/new';
const icon = 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="9" fill="#75edbd"/><g stroke="#10292e" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M8 8h9l11 11-9 9L8 17Z"/><circle cx="13.5" cy="13.5" r="1.7" fill="#10292e" stroke="none"/></g></svg>`,
);

const star = 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="sky">
      <stop stop-color="#26efff"/>
      <stop offset=".5" stop-color="#6585a5"/>
      <stop offset="1" stop-color="#c259ff"/>
    </linearGradient>
    <linearGradient id="light" x2="0" y2="1">
      <stop stop-color="white"/>
      <stop offset=".45" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    <path id="star" fill-rule="evenodd" d="M50 2 62 36H99L69 58 81 94 50 72 19 94 31 58 1 36H38ZM50 23 43 44H24L40 56 34 75 50 63 66 75 60 56 76 44H57Z"/>
  </defs>
  <use href="#star" fill="url(#sky)"/>
  <use href="#star" fill="url(#light)"/>
</svg>`,
);

const css = `
:root{font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#142c31;background:#fafbf6;line-height:1.55;--ink:#10292e;--vigil:#d2ef8f;--labelgate:#75edbd;--ownergate:#92bdff;--linegate:#c8afff;--accent:var(--labelgate);--offset:var(--ownergate)}
*{box-sizing:border-box}
body,h1,h2,h3,p,pre{margin:0}
a{color:inherit;text-underline-offset:5px}
a:hover{opacity:.8}
.wrap{width:min(1120px,89%);margin:auto}
header{background:var(--ink);color:white}
nav,.row,footer,.actions{display:flex;align-items:center;gap:22px}
.family{display:flex;align-items:center;gap:20px;flex-wrap:wrap}
.family a{gap:6px;font-size:14px;color:#c5d8d8}
.family .publisher{color:#f6fbff;font-weight:700;white-space:nowrap}
.publisher svg{width:1em;height:1em}
.family .vigil{--dot:var(--vigil)}.family .labelgate{--dot:var(--labelgate)}
.family .ownergate{--dot:var(--ownergate)}.family .linegate{--dot:var(--linegate)}
.family a:not(.publisher):before{content:"";border-radius:50%;background:var(--dot);width:8px;height:8px}
.family a[aria-current]{color:var(--dot);text-decoration:underline}
@media(width > 1150px){
  nav{display:grid;grid-template-columns:1fr auto 1fr;justify-items:start}
  nav>:last-child{justify-self:end}
}
@media(max-width:1150px){
  nav{flex-wrap:wrap;row-gap:10px}
  .family{order:3;width:100%;justify-content:space-between;gap:4px 10px}
}
@media(max-width:650px){
  .family .publisher{width:100%}
  .family a,.row a{font-size:13px}
  nav{column-gap:10px}
  footer{flex-wrap:wrap}
}
@media(max-width:390px){
  .family a{font-size:12px;gap:4px;letter-spacing:-.02em}
  .family{column-gap:4px}
  .family a:not(.publisher):before{width:6px;height:6px}
}
nav,footer{justify-content:space-between;padding:24px 0}
nav{line-height:1.5;border-bottom:1px solid #ffffff25}
nav a{display:inline-flex;align-items:center;min-height:34px;font-size:.94rem}
nav a:hover{opacity:1;text-decoration:underline}
nav a:focus-visible{outline-color:var(--accent)}
nav a,footer a{font-weight:600;text-decoration:none}
footer a{font-size:15px}
.brand img{border-radius:25%;box-shadow:-3px 3px var(--offset)}
.brand{gap:10px;font-size:23px;letter-spacing:-.045em;line-height:1.14;font-weight:750}
.hero,.split{display:grid;grid-template-columns:1.12fr 1fr;gap:7%;align-items:center;padding:86px 0 100px}
h1,h2,h3{line-height:1.08;letter-spacing:-.045em;text-wrap:balance}
h1{font-size:clamp(48px,5.6vw,78px)}
h2{font-size:clamp(34px,4vw,52px)}
h3{font-size:22px;margin-bottom:10px}
.intro{font-size:19px;color:#c5d8d8;margin:24px 0 32px;max-width:490px}
.button{background:var(--accent);color:var(--ink);border-radius:9px;padding:14px 20px;font-weight:750;text-decoration:none;display:inline-block}
.kicker,small,pre,code,.number{font-family:ui-monospace,monospace}
.kicker{font-size:13px;letter-spacing:.11em;font-weight:bold;text-transform:uppercase;color:#34725b;margin-bottom:18px}
header .kicker{color:var(--accent)}
.stage{position:relative;isolation:isolate;padding:34px 12px;background:radial-gradient(#507074 1px,transparent 1px) center/17px 17px}
.card{color:var(--ink);position:relative;background:#fff;border-radius:17px;padding:28px;box-shadow:0 12px 35px #0003}
.card:before,.card:after{content:"";position:absolute;inset:0;border-radius:inherit;background:var(--offset);transform:rotate(-6deg);z-index:-2}
.card:after{background:var(--accent);transform:rotate(4deg);z-index:-1}
small,.number{color:#55656b;font-size:14px}
.card h3{margin:14px 0 22px;font-size:24px}
fieldset{margin:0;border:0;padding:0;min-width:0}
legend{font-size:14px;margin-bottom:10px;padding:0}
.pill{position:relative;display:inline-flex;align-items:center;gap:8px;background:#f1f4f5;border:1px dashed #9aacb0;color:#3e535a;border-radius:25px;padding:5px 11px;font-size:14px;font-weight:650;cursor:pointer;margin:0 6px 8px 0}
.pill input{position:absolute;opacity:0;width:100%;height:100%;inset:0;margin:0;cursor:pointer}
.pill:after{content:"+"}
.pill:has(:checked){background:#ffeadb;color:#903404;border:1px solid #f1b595}
.pill:has(:checked):after{content:"×"}
.pill:has(:focus-visible),a:focus-visible{outline:3px solid #579af2;outline-offset:4px}
.result{display:flex;align-items:center;gap:12px;margin-top:18px;border-top:1px solid #e0e7e8;padding-top:20px}
.result span{font-size:14px;display:block;color:#56686b}
.result:before{content:"✓";background:#168154;color:white;font-weight:bold;border-radius:50%;width:24px;text-align:center;flex:none}
fieldset:has(input:checked) + .result:before{content:"×";background:#c3322a}
.result .blocked,fieldset:has(input:checked) + .result .clear{display:none}
fieldset:has(input:checked) + .result .blocked{display:block}
section{padding:72px 0;border-bottom:1px solid #d6dfdb}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:5%;margin-top:40px}
.number{display:inline-block;color:#145541;background:#d5f5e7;border-radius:7px;padding:5px 10px;margin-bottom:18px}
main p,li{color:#435b60}
code{font-size:.92em;overflow-wrap:anywhere}
.split{padding:72px 0;align-items:start}
.split p{margin:20px 0}
pre{background:var(--ink);color:#ceefde;padding:24px;border-radius:14px;overflow:auto;font-size:15px}
ul{padding:0;list-style:none}
li{display:flex;gap:12px;align-items:baseline;margin-top:16px}
.label{display:inline-block;flex:none;width:12px;height:12px;border-radius:50%}
li b{display:block;color:var(--ink)}
aside{background:#d8f9eb;color:var(--ink);padding:32px 0}
aside h2{font-size:27px;margin-bottom:12px}
footer{flex-wrap:wrap}
@media(max-width:850px){.hero,.split,.steps{grid-template-columns:1fr;gap:36px}.hero,section,.split{padding:48px 0}.stage{max-width:520px;width:100%;margin:auto}.card{padding:20px}.row,.actions{gap:14px;flex-wrap:wrap}.actions{font-size:15px}.row a:first-child{display:none}.brand{font-size:20px}nav{padding:18px 0}pre{min-width:0;font-size:13px}.steps{margin-top:28px}.number{margin-bottom:10px}}
`;

export const exampleYaml = `# .github/labelgate.yaml
labels:
  needs-design:
    color: "d93f0b"
    description: Waiting for design review
block: ["needs-*", "on-hold"]`;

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
					<meta name="description" content="Sync labels across GitHub repositories and show which pull requests still need testing or verification. Try the Label gate demo." />
					<link rel="canonical" href="https://labelgate.terastar.net/" />
					<link rel="icon" type="image/svg+xml" href={icon} />
					<style>{raw(css)}</style>
				</head>
				<body>
					{installed && <aside><div class="wrap">
						<h2>Labelgate installed. Your labels are being set up.</h2>
						<p>Open a pull request or change a label to publish the first status. Then <a href="#setup">set up merge protection</a>.</p>
					</div></aside>}
					<header><div class="wrap">
						<nav>
							<a class="brand" href="/">
								<img src={icon} width="34" height="34" alt="" />Labelgate
							</a>
							<div class="family">
							  <a class="publisher" href="https://terastar.net/">
							    <img src={star} width="24" height="24" alt="" />Terastar Labs
							    <svg aria-hidden="true" viewBox="0 0 14 14" fill="none" stroke="currentColor">
							      <path d="M1 13 13 1M9 1.25 13 1l-.25 4" />
							    </svg>
							  </a>
							  <a class="vigil" href="https://focusvigil.com/">Vigil</a>
							  <a class="labelgate" href="https://labelgate.terastar.net/" aria-current="page">Labelgate</a>
							  <a class="ownergate" href="https://ownergate.terastar.net/">Ownergate</a>
							  <a class="linegate" href="https://linegate.terastar.net/">Linegate</a>
							</div>
							<div class="row"><a href="#labels">Labels</a><a href="#config">Configuration</a></div>
						</nav>
						<div class="hero">
							<div>
								<div class="kicker">GitHub app · PR labels</div>
								<h1>Labels that say why a PR waits.</h1>
								<p class="intro">Give every repository the same labels. Add a <code>needs-*</code> label to flag unfinished work. Require the Label gate status to keep the PR from merging until it’s cleared.</p>
								<div class="actions"><a class="button" href={install}>Install on GitHub ↗</a><a href="#setup">How it works</a></div>
							</div>
							<div class="stage">
								<div class="card">
									<small>Example pull request · #42</small>
									<h3>Fix Bluetooth reconnect</h3>
									<fieldset>
										<legend>Try adding or removing labels</legend>
										{['needs-upstream', 'needs-alpha'].map((name, i) =>
											<label class="pill"><input type="checkbox" checked={i === 0} aria-label={name}/>{name}</label>)}
									</fieldset>
									<div class="result" role="status"><div><strong>Label gate</strong>
										<span class="blocked">Failed · Remove all blocking labels to pass</span>
										<span class="clear">Passed · No blocking labels</span>
									</div></div>
								</div>
							</div>
						</div>
					</div></header>
					<main class="wrap">
						<section id="setup">
							<div class="kicker">Setup</div><h2>From a label to a merge rule</h2>
							<div class="steps">
								<div><span class="number">01</span><h3>Choose repositories</h3><p><a href={install}>Install the app</a> on GitHub. Labelgate creates missing labels and updates the ones it manages. No workflow files or repository secrets needed.</p></div>
								<div><span class="number">02</span><h3>Flag what’s missing</h3><p>Add <code>needs-upstream</code> to a PR. Labelgate reports a failed status on the latest commit. When the upstream change lands, remove the label. The status passes when the last blocker is gone.</p></div>
								<div><span class="number">03</span><h3>Require the status</h3><p>In the target branch’s ruleset or branch protection, require <b>Label gate</b> from <b>TerastarLabs Labelgate</b>. Without an enforced rule, the status is advisory. Availability depends on your GitHub plan.</p></div>
							</div>
						</section>
						<section class="split" id="labels">
							<div><div class="kicker">Default labels</div><h2>What’s holding up the merge?</h2>
								<p>By default, <code>idea</code>, <code>on-hold</code>, and any label starting with <code>needs-</code> fail the gate, including labels you create yourself.</p>
								<p>Your team or automation decides when to apply and clear labels. Labelgate reads them whenever the PR opens, gets new commits, or changes labels.</p>
							</div>
							<ul>{Object.entries(defaultLabels).map(([name, {color,description}])=>
								<li><span class="label" style={`background:#${color}`}></span><div><b>{name}</b>{description}</div></li>)}</ul>
						</section>
						<section class="split" id="config">
							<div><div class="kicker">Configuration</div><h2>Use your team’s vocabulary</h2>
								<p>Add <code>.github/labelgate.yaml</code> on the default branch. The file defines your complete scheme. This example creates a design label and makes <code>on-hold</code> block alongside <code>needs-*</code>.</p>
								<p>Defaults apply only when there is no config file. Existing labels omitted from your file are left alone. The gate reads rules from the PR’s target branch, so a PR can’t relax its own checks.</p>
							</div>
							<pre tabindex="0" role="region" aria-label="Example Labelgate configuration"><code>{exampleYaml}</code></pre>
						</section>
						<section><h3>What access does Labelgate need?</h3>
							<p>It reads repository contents for configuration and pull requests for context. It uses Issues write access to manage repository labels and commit status write access to publish results. Labelgate has no database. Labels and statuses live in GitHub.</p>
						</section>
					</main>
					<div class="wrap"><footer><strong>Labelgate by Terastar Labs</strong><a class="button" href={install}>Install on GitHub ↗</a></footer></div>
				</body>
			</html>
		</>
	);
}
