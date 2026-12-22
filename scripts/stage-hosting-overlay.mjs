import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { LOCKED_HEADERS, MEXTY_PROJECT, MEXTY_SITE } from './check-hosting-release.mjs';
import { withFirebasePopupLoader } from './firebase-popup-csp.mjs';

const ROOT_FILES = new Set(['/index.html','/icon.svg','/manifest.json','/robots.txt','/sitemap.xml','/sw.js']);
const ASSET = /^\/assets\/[A-Za-z0-9_-]{3,180}\.(?:js|css|svg|png|webp|jpg|jpeg|woff2)$/;
const HASH = /^[a-f0-9]{64}$/;
const VERSION = /^sites\/mexty\/versions\/[a-zA-Z\d_-]{8,128}$/;
const MAX_LOCAL_BYTES = 20 * 1024 * 1024;
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function safePath(path) {
  return typeof path === 'string' && path.length <= 512 &&
    /^\/(?:[A-Za-z0-9_@.-]+\/)*[A-Za-z0-9_@.-]+$/.test(path) &&
    !path.split('/').some(part => part.startsWith('.')) &&
    !/\.(?:map|pem|p8|key|jks|keystore)(?:$|\.)/i.test(path);
}

export function buildHostingOverlay(evidence, assets, {popupLoader = false} = {}) {
  const {requestedProject, site, channel, version, filePages} = evidence ?? {};
  if (requestedProject !== MEXTY_PROJECT || !/^projects\/(?:mexty101|[1-9]\d*)\/sites\/mexty$/.test(site?.name ?? '') ||
      site?.defaultUrl !== 'https://mexty.web.app' || channel?.name !== 'sites/mexty/channels/live' ||
      !VERSION.test(version?.name ?? '') || channel?.release?.version?.name !== version?.name || version?.status !== 'FINALIZED') {
    throw new Error('Evidence does not identify the finalized live Mexty version.');
  }
  const config = structuredClone(version.config);
  const headers = config?.headers;
  if (!Array.isArray(headers) || !Array.isArray(config?.rewrites) || !config.rewrites.length) throw new Error('Complete live serving rules are required.');
  const globalRules = headers.filter(rule => rule?.glob === '**' || rule?.glob === '/**');
  for (const header of LOCKED_HEADERS) {
    const matches = globalRules.flatMap(rule => Object.entries(rule.headers ?? {}).filter(([key]) => key.toLowerCase() === header));
    if (matches.length !== 1 || typeof matches[0][1] !== 'string' || !matches[0][1].trim()) throw new Error('Missing or ambiguous global security header: ' + header);
    if (popupLoader && header === 'content-security-policy') {
      const [key, value] = matches[0];
      globalRules.find(rule => Object.hasOwn(rule.headers ?? {}, key)).headers[key] = withFirebasePopupLoader(value);
    }
  }
  const files = Object.create(null);
  if (!Array.isArray(filePages) || !filePages.length) throw new Error('Complete live file pages are required.');
  for (const [index, page] of filePages.entries()) {
    if (!Array.isArray(page?.files) || Boolean(page.nextPageToken) !== (index < filePages.length - 1)) throw new Error('Live file pagination is incomplete.');
    for (const {path, hash, status} of page.files) {
      if (!safePath(path) || status !== 'ACTIVE' || !HASH.test(hash) || Object.hasOwn(files,path)) throw new Error('Invalid or duplicate live file record.');
      files[path] = hash;
    }
  }
  if (Number(version.fileCount) !== Object.keys(files).length || !files['/env.js'] || !files['/index.html']) throw new Error('Live file count or runtime asset could not be verified.');
  const compressed = new Map();
  let localBytes = 0;
  if (!(assets instanceof Map) || !assets.has('/index.html')) throw new Error('A local index.html is required.');
  const html = assets.get('/index.html');
  if (!Buffer.isBuffer(html)) throw new Error('Expected local index.html bytes.');
  const indexSources = [...html.toString('utf8').matchAll(/\b(?:src|href)=(['"])(\/assets\/[^'"?#]+)\1/gi)].map(match => match[2]);
  if (!indexSources.some(path => path.endsWith('.js')) || indexSources.some(path => !assets.has(path))) {
    throw new Error('Local index.html references missing versioned build assets.');
  }
  for (const [path, bytes] of assets.entries()) {
    if (!safePath(path) || !ROOT_FILES.has(path) && !ASSET.test(path) || !Buffer.isBuffer(bytes) || !bytes.length) throw new Error('Unexpected local build asset.');
    localBytes += bytes.length;
    if (localBytes > MAX_LOCAL_BYTES) throw new Error('Local assets exceed the release review size limit.');
    if (path === '/index.html' && !/<script\b[^>]*\bsrc=(['"])\/env\.js\1/i.test(bytes.toString('utf8'))) throw new Error('Local index.html does not use the retained runtime file.');
    const gzipped = gzipSync(bytes, {level: 9});
    const hash = sha(gzipped);
    if (files[path] !== hash) compressed.set(hash, gzipped);
    files[path] = hash;
  }
  return { plan: { project: MEXTY_PROJECT, site: MEXTY_SITE, rollbackVersion: version.name, config, files }, compressed };
}

async function loadAssets(root, directory = root) {
  const rootStat = await lstat(directory);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('Expected a real build directory.');
  const assets = new Map();
  for (const entry of await readdir(directory,{withFileTypes:true})) {
    const file = join(directory,entry.name);
    const name = '/' + file.slice(root.length + 1).replaceAll('\\','/');
    if (entry.isDirectory() && name === '/assets') {
      for (const item of await loadAssets(root,file)) assets.set(...item);
    } else if (entry.isFile() && (ROOT_FILES.has(name) || ASSET.test(name)) && (await lstat(file)).size <= MAX_LOCAL_BYTES) {
      assets.set(name, await readFile(file));
    } else {
      throw new Error('Unexpected local directory entry.');
    }
  }
  return assets;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [dist,evidence,output,option,...extra] = process.argv.slice(2);
    if (!dist || !evidence || !output || option && option !== '--firebase-popup-loader' || extra.length) {
      throw new Error('Usage: node scripts/stage-hosting-overlay.mjs <dist> <authenticated-live-evidence.json> <new-output-dir> [--firebase-popup-loader]');
    }
    const snapshot = JSON.parse(await readFile(evidence,'utf8'));
    const assets = await loadAssets(resolve(dist));
    const {plan,compressed} = buildHostingOverlay(snapshot,assets,{popupLoader:option === '--firebase-popup-loader'});
    await mkdir(output,{mode:0o700});
    await mkdir(join(output,'files'),{mode:0o700});
    for (const [hash, bytes] of compressed) await writeFile(join(output,'files',hash+'.gz'),bytes,{flag:'wx',mode:0o600});
    await writeFile(join(output,'plan.json'),JSON.stringify(plan,null,2)+'\n',{flag:'wx',mode:0o600});
    console.log('Staged local overlay for Mexty. No network request, preview or production deployment was made.');
  } catch (error) {
    console.error('Mexty staging stopped: ' + (error instanceof SyntaxError ? 'Invalid evidence JSON.' : error.code ? 'Failed to read inputs or create a new output directory.' : error.message));
    process.exitCode = 1;
  }
}
