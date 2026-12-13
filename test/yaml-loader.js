// Match Wrangler's Text module rule when running tests in Node.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.yaml')) {
      return {
        format: 'module',
        source: 'export default ' + JSON.stringify(readFileSync(new URL(url), 'utf8')),
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});
