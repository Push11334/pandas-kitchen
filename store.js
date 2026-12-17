// Reads and writes the private recipes repo through GitHub's API.
import { OWNER, DATA_REPO, PUBLIC } from './config.js';
const API = `https://api.github.com/repos/${OWNER}/${DATA_REPO}`;
const RAW = `https://raw.githubusercontent.com/${OWNER}/${DATA_REPO}/HEAD/`;
const KEY = 'pk-access', CACHE = 'pk-media';
let token = null;
try { token = localStorage.getItem(KEY); } catch {}

export class StoreError extends Error { constructor(code, message) { super(message); this.code = code; } }
const wait = ms => new Promise(r => setTimeout(r, ms));
const enc = new TextEncoder(), dec = new TextDecoder();
const toB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
const blobB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(new StoreError('file', 'That file could not be read. Try choosing it again.')); r.readAsDataURL(blob); });

function problem(status, limited) {
  if (status === 401) return new StoreError('auth', 'This phone’s access has ended. Open a new invite link to get back in.');
  if (status === 429 || (status === 403 && limited)) return new StoreError('busy', 'GitHub is asking us to slow down. Wait a few minutes, then try again.');
  if (status === 403) return new StoreError('denied', 'This access key is not allowed to do that. It needs “Contents: Read and write” on the recipes repo.');
  if (status === 404) return new StoreError('missing', 'The recipes could not be found.');
  if (status === 409 || status === 422) return new StoreError('conflict', 'Someone else saved at the same moment. Try again.');
  return new StoreError('server', 'GitHub had a problem. Try again in a minute.');
}
async function call(path, { accept = 'application/vnd.github+json', method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(API + path, { method, cache: 'no-store', headers: { Accept: accept, Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  } catch { throw new StoreError('offline', 'No internet connection. Check your Wi-Fi or data, then try again.'); }
  if (!res.ok) throw problem(res.status, res.headers.get('x-ratelimit-remaining') === '0' || res.headers.get('retry-after'));
  return res;
}

export const canEdit = () => !!token;
export const isPublic = PUBLIC;
export const currentToken = () => token;

export async function signIn(t) {
  const old = token; token = t.trim();
  try { const book = await load(); try { localStorage.setItem(KEY, token); } catch {} return book; }
  catch (e) { token = old; throw e; }
}
export async function signOut() {
  token = null;
  try { localStorage.removeItem(KEY); } catch {}
  try { await caches.delete(CACHE); } catch {}
}

async function read() {
  if (!token) {
    const r = await fetch(RAW + 'recipes.json').catch(() => null);
    if (!r?.ok) throw new StoreError('missing', 'The recipes could not be loaded.');
    return { data: await r.json(), sha: null };
  }
  let meta;
  try { meta = await (await call('/contents/recipes.json')).json(); }
  catch (e) {
    if (e.code !== 'missing') throw e;
    await call(''); // tells a wrong key (repo invisible) apart from an empty book
    return { data: null, sha: undefined };
  }
  const text = meta.content ? dec.decode(fromB64(meta.content)) : await (await call('/git/blobs/' + meta.sha, { accept: 'application/vnd.github.raw+json' })).text();
  return { data: JSON.parse(text), sha: meta.sha };
}
export async function load() {
  const { data } = await read();
  if (data) return data.recipes;
  const { samples } = await import('./samples.js');
  return change(list => { if (!list.length) list.push(...samples()); }, 'Start the recipe book');
}

// Re-reads the book, applies one change and saves. Retries if another phone saved first.
let queue = Promise.resolve();
const inLine = fn => (queue = queue.then(fn, fn));
export const change = (fn, message) => inLine(async () => {
  for (let i = 0; ; i++) {
    const { data, sha } = await read();
    const book = data || { version: 1, recipes: [] };
    fn(book.recipes);
    try {
      await call('/contents/recipes.json', { method: 'PUT', body: { message, sha, content: toB64(enc.encode(JSON.stringify(book, null, 1))) } });
      return book.recipes;
    } catch (e) { if (e.code !== 'conflict' || i > 4) throw e; await wait(300 + 500 * i * Math.random() + 300 * i); }
  }
});

const TYPES = { jpg: 'image/jpeg', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
export const upload = (path, blob, onProgress) => inLine(async () => {
  const body = JSON.stringify({ message: 'Add ' + path, content: await blobB64(blob) });
  for (let i = 0; ; i++) {
    try {
      const sha = await new Promise((ok, no) => {
        const x = new XMLHttpRequest();
        x.open('PUT', API + '/contents/' + path);
        x.setRequestHeader('Accept', 'application/vnd.github+json');
        x.setRequestHeader('Authorization', 'Bearer ' + token);
        x.setRequestHeader('Content-Type', 'application/json');
        x.upload.onprogress = e => e.lengthComputable && onProgress?.(e.loaded / e.total);
        x.onload = () => x.status < 300 ? ok(JSON.parse(x.responseText).content.sha)
          : no(x.status === 413 || x.status === 422 ? new StoreError('big', 'GitHub would not take that file because it is too big.') : problem(x.status, x.getResponseHeader('x-ratelimit-remaining') === '0' || x.getResponseHeader('retry-after')));
        x.onerror = () => no(new StoreError('offline', 'The connection dropped while uploading. Nothing you typed is lost. Try saving again.'));
        x.send(body);
      });
      urls.set(path, Promise.resolve(URL.createObjectURL(blob)));
      return sha;
    } catch (e) { if (e.code !== 'conflict' || i > 4) throw e; await wait(400 * (i + 1)); }
  }
});
export const remove = (path, sha) => inLine(async () => {
  urls.delete(path);
  try { (await caches.open(CACHE)).delete('/' + path); } catch {}
  for (let i = 0; i < 4; i++) {
    try { return await call('/contents/' + path, { method: 'DELETE', body: { message: 'Remove ' + path, sha } }); }
    catch (e) { if (e.code === 'missing') return; if (e.code !== 'conflict' || i === 3) throw e; await wait(400 * (i + 1)); }
  }
});

// Photos and clips are private too, so they are fetched with the key and kept on the phone.
const urls = new Map();
export function mediaUrl(path) {
  if (!token) return Promise.resolve(RAW + path);
  if (!urls.has(path)) urls.set(path, (async () => {
    let cache = null, hit = null;
    try { cache = await caches.open(CACHE); hit = await cache.match('/' + path); } catch {}
    let blob = hit && await hit.blob();
    if (!blob) {
      blob = await (await call('/contents/' + path, { accept: 'application/vnd.github.raw+json' })).blob();
      blob = new Blob([blob], { type: TYPES[path.split('.').pop()] });
      try { await cache?.put('/' + path, new Response(blob, { headers: { 'Content-Type': blob.type } })); } catch {}
    }
    return URL.createObjectURL(blob);
  })().catch(e => { urls.delete(path); throw e; }));
  return urls.get(path);
}
export const usedMB = async () => (await (await call('')).json()).size / 1024;

// Invite links: the access key, locked with a password that only the family knows.
const url64 = b => toB64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => fromB64(s.replace(/-/g, '+').replace(/_/g, '/'));
async function keyFrom(password, salt) {
  const k = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function makeInvite(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), enc.encode(token)));
  const all = new Uint8Array(28 + ct.length); all.set(salt); all.set(iv, 16); all.set(ct, 28);
  return url64(all);
}
export async function openInvite(code, password) {
  let all; try { all = un64(code); } catch { throw new StoreError('link', 'This invite link is incomplete. Ask for it to be sent again.'); }
  if (all.length < 50) throw new StoreError('link', 'This invite link is incomplete. Ask for it to be sent again.');
  const key = await keyFrom(password, all.slice(0, 16));
  try { return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(16, 28) }, key, all.slice(28))); }
  catch { throw new StoreError('password', 'That password did not match. Check it and try again.'); }
}
