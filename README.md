# TerastarLabs Labelgate

**Labels that say why a PR waits.**

Labelgate is a GitHub App hosted on Cloudflare Workers. It gives each repository the same PR-state labels, and publishes a **Label gate** commit status that fails while any `needs-` label is on a pull request. Require that status, and a PR can't merge until its `needs-` labels come off.

[Install the app](https://github.com/apps/terastarlabs-labelgate/installations/new) · [Product and setup](https://labelgate.terastar.net/) · [Source](https://github.com/TerastarLabs/labelgate)

Repositories using the hosted app need no workflow files, webhook configuration, or repository secrets. The app keeps no database; labels and commit statuses in GitHub hold all state.

## Default scheme

| Label | Color | Meaning | Blocks merge |
|---|---|---|---|
| `idea` | `#c5def5` | Just an idea; not planned to merge as is | No |
| `on-hold` | `#fbca04` | Paused until the owner decides how to proceed | No |
| `waiting-upstream` | `#bfd4f2` | Waiting on a change in another project | No |
| `stale` | `#cfd3d7` | No recent activity; revisit or close | No |
| `needs-alpha` | `#d93f0b` | Needs testing on an alpha deployment before merging | Yes |
| `needs-hardware` | `#b60205` | Needs testing on real hardware before merging | Yes |
| `needs-requester-verification` | `#e99695` | Needs the requester to confirm it works before merging | Yes |

Blocking labels use warm colors; the rest are cool or gray. Any label matching `needs-*` blocks, whether or not it is in the scheme, so `needs-design` added by hand blocks too.

Labelgate never adds labels to or removes labels from pull requests. It only defines the labels in the repository and reports whether a PR carries a blocking one. Labels outside the scheme, such as deployment labels, are left alone.

## Configuration

Edit the shared defaults in [`defaults/labelgate.yaml`](defaults/labelgate.yaml), or customize an individual repository in `.github/labelgate.yaml` on its default branch. This repository's [config](.github/labelgate.yaml) disables and deletes `needs-hardware`, since hardware testing does not apply here.

Without `.github/labelgate.yaml`, Labelgate uses the default scheme above. A config overrides it by label name:

```yaml
# .github/labelgate.yaml
labels:
  needs-alpha:
    color: "fbca04"                 # recolor a default; its description is kept
  needs-design:
    color: "d93f0b"
    description: Needs a design decision before merging
  stale: false                      # leave a default out of the scheme
remove: [wontfix]                   # delete these labels from the repository
block: ["needs-*", "do-not-merge"]  # labels that fail the status
```

| Key | Default | Meaning |
|---|---|---|
| `defaults` | `true` | Start from the default scheme. Set `false` to define every label yourself. |
| `labels` | | Label name to `{color, description}`, or `false` to drop a default. Naming a default label merges with it; a new name adds a label. |
| `remove` | `[]` | Labels to delete from the repository. Deleting a label also takes it off every issue and PR. Without this list, Labelgate deletes nothing. |
| `block` | `["needs-*"]` | Label patterns that fail the status. `*` matches any run of characters; matching ignores case. |

Colors are six hex digits, with or without `#`; quote them in YAML so `000000` stays text. Descriptions are at most 100 characters and names at most 50, as GitHub allows. Label names match the way GitHub matches them, ignoring case, so `Idea` in a repository is renamed to `idea` rather than duplicated. A label in the scheme is created if missing, and its color, description and capitalization are updated if they differ. Dropping a default with `false` only stops Labelgate managing it; it doesn't delete it.

An invalid config fails the status with the problem in its description, and fails the sync delivery with the same message.

## When it runs

- **Sync labels:** when the app is installed, when repositories are added to an installation, and when a push to the default branch changes `.github/labelgate.yaml`. The config is read from the default branch.
- **Label gate status:** when a PR is opened, reopened, pushed to, marked ready for review, retargeted, labeled or unlabeled. Labels are read fresh from the PR, and `block` patterns from the PR's base branch, so a PR can't loosen the rule it is checked against.

## Add a repo

1. **Install [TerastarLabs Labelgate](https://github.com/apps/terastarlabs-labelgate/installations/new)** on the account and select the repositories. Labelgate creates its labels in each one straight away.
2. **Optionally add `.github/labelgate.yaml`** on the default branch. The sync runs when the push lands.
3. **Require the status.** In the default branch's ruleset or branch protection, require **Label gate**, selecting **TerastarLabs Labelgate** as the source. If the status isn't available to select yet, open or reopen a PR first.
4. **Open a PR**, or close and reopen an existing one, to publish the first status. Existing PRs get a status at their next push or label change.

## Host your own instance

The hosted instance is at **https://labelgate.terastar.net/**, with its webhook at **https://labelgate.terastar.net/webhook**. To run it or a separate instance:

1. [Register a GitHub App](https://github.com/organizations/TerastarLabs/settings/apps/new):
   - Homepage and Setup URL: the Worker's root URL.
   - Webhook URL: the Worker's `/webhook` URL, with a random secret from `openssl rand -hex 32` kept outside the repository.
   - Repository permissions: **Issues** read and write (labels), **Contents** read (config file and push events), **Commit statuses** read and write, **Pull requests** read.
   - Events: **Pull request** and **Push**. Installation events are always delivered.
   - Leave OAuth, user authorization and device flow off.
2. Generate a private key and convert it to PKCS#8, which WebCrypto needs:
   ```bash
   openssl pkcs8 -topk8 -nocrypt -in downloaded.pem -out app.pkcs8.pem
   ```
3. The checked-in `wrangler.jsonc` targets the TerastarLabs account and `labelgate.terastar.net`. For a separate instance, replace the account ID and route, and the app links in `src/homepage.tsx`.
4. Deploy and set the secrets. `APP_ID` is the numeric App ID; `PRIVATE_KEY` is the PKCS#8 PEM; `WEBHOOK_SECRET` matches the app's webhook secret:
   ```bash
   npm run deploy
   npx wrangler@4 secret put APP_ID
   npx wrangler@4 secret put PRIVATE_KEY < app.pkcs8.pem
   npx wrangler@4 secret put WEBHOOK_SECRET
   ```
5. Install on a test repository and confirm a delivery returns HTTP 200 in the app's **Advanced** settings.

Set a `STATUS_CONTEXT` variable to change the status name.

## Limits

- Requiring the status from the App is what stops someone else's workflow from forging it.
- A status belongs to a commit. PRs sharing a head commit share the latest result.
- Changing `block` on the default branch doesn't re-check open PRs; they pick it up at their next push or label change.
- There is no scheduled re-check or re-sync. A label edited by hand stays as edited until the next sync. Redeliver a failed webhook from the app's **Advanced** page.
- Installing on many repositories at once makes several API calls per repository in one delivery; a very large installation may exceed the Workers subrequest limit. Redeliver, or add repositories in smaller batches.
- A PR with more than 100 labels is checked against its first 100.

## Development

Use Node.js 24 or later. Run `npm ci`, then `npm test`. `src/scheme.js` holds the default scheme, config validation, sync plan and blocking rule; `src/labels.js` talks to GitHub; `src/index.tsx` routes the product page and signed webhook deliveries; `src/homepage.tsx` is the product page. Tests fake GitHub and do not replace a check against an installed app.

```bash
npm test
npx wrangler@4 deploy --dry-run
```
