import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withFirebasePopupLoader } from './firebase-popup-csp.mjs';

export const MEXTY_PROJECT = 'mexty101';
export const MEXTY_SITE = 'mexty';
export const LOCKED_HEADERS = Object.freeze([
  'content-security-policy', 'strict-transport-security', 'x-content-type-options',
  'x-frame-options', 'referrer-policy', 'permissions-policy',
]);

export function releaseIssues({candidate, runtime, paths = [], liveHeaders, currentRelease}) {
  const issues = [];
  if (candidate?.project !== MEXTY_PROJECT || candidate?.site !== MEXTY_SITE) {
    issues.push('Target is not the verified Mexty production site.');
  }
  if (!/^[\da-f]{6,64}$/i.test(currentRelease ?? '') || candidate?.baselineRelease !== currentRelease) {
    issues.push('Candidate does not match the current Firebase release checkpoint.');
  }
  if (!runtime?.present || !runtime?.nonempty || runtime?.matchesLive !== true) {
    issues.push('Hosted runtime configuration is missing or not verified identical.');
  }
  for (const name of LOCKED_HEADERS) {
    const expected = liveHeaders?.[name];
    const next = candidate?.headers?.[name];
    let matches = typeof expected === 'string' && !!expected.trim() && next === expected;
    if (name === 'content-security-policy' && candidate?.firebasePopupLoader === true) {
      try { matches = next === withFirebasePopupLoader(expected); } catch { matches = false; }
    }
    if (!matches) {
      issues.push('Live security header is missing or changed: ' + name);
    }
  }
  if (!paths.includes('index.html')) issues.push('Release has no index.html.');
  if (!paths.includes('env.js')) issues.push('Release does not include env.js.');
  if (paths.some((p) => p.split('/').some((piece) => piece.startsWith('.')) ||
    /\.(?:map|pem|p8|key|jks|keystore)(?:$|\.)/i.test(p) || /^(?:scripts|test|functions|src)\//.test(p))) {
    issues.push('Release contains source files, key material or source maps outside its public allowlist.');
  }
  return issues;
}

async function inventory(root, directory = root) {
  const entries = await readdir(directory, {withFileTypes:true});
  const names = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Release directory cannot contain symbolic links');
    if (entry.isDirectory()) names.push(...await inventory(root, path));
    else if (entry.isFile()) names.push(path.slice(root.length + 1).replaceAll('\\','/'));
  }
  return names;
}

async function checkFromFiles(args) {
  if (args.length !== 4) {
    console.error('Usage: node scripts/check-hosting-release.mjs <dist> <candidate-json> <live-json> <verified-live-env-file>');
    return 2;
  }
  const [folder, candidatePath, livePath, runtimeReference] = args;
  const root = resolve(folder);
  const [candidate, live, paths] = await Promise.all([
    readFile(candidatePath, 'utf8').then(JSON.parse),
    readFile(livePath, 'utf8').then(JSON.parse),
    inventory(root),
  ]);
  let runtime = {present:false};
  if (paths.includes('env.js')) {
    const env = join(root, 'env.js');
    const envStats = await stat(env);
    if (envStats.size > 0 && envStats.size <= 131072) {
      const [ours, theirs] = await Promise.all([readFile(env), readFile(runtimeReference)]);
      runtime = {present:true,nonempty:true,matchesLive:ours.equals(theirs)};
    }
  }
  const issues = releaseIssues({candidate, runtime, paths, liveHeaders:live.headers, currentRelease:live.release});
  if (issues.length) { for (const issue of issues) console.error(issue); return 1; }
  console.log('Target, current release, runtime file and mandatory security headers match. This is not a deployment or a device test.');
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = await checkFromFiles(process.argv.slice(2)); }
  catch { console.error('Could not verify the release evidence; no deployment was attempted.'); process.exitCode = 1; }
}
