// Rebuilds the engine bundle in memory and prints whether the committed file
// matches it byte for byte. Run by tests/build-engine.test.ts ([M1-02]).
import { readFileSync } from 'node:fs';
import { BUNDLE_PATH, buildEngineBundle } from '../../scripts/build-engine.mjs';

const result = await buildEngineBundle({ write: false });
const built = result.outputFiles?.[0]?.text ?? '';
const committed = readFileSync(BUNDLE_PATH, 'utf8');
process.stdout.write(JSON.stringify({ fresh: built.length > 0 && built === committed, builtBytes: built.length }));
