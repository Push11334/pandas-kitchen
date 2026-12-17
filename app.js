import * as store from './store.js';

const $ = s => document.querySelector(s);
const CATS = ['Breakfast', 'Curries', 'Breads', 'Rice', 'Snacks', 'Sweets', 'Drinks'];
const SPICE = ['None', 'Mild', 'Medium', 'Hot'];
const MAX_VIDEO = 25, MB = 1048576, WORK = 'pk-unsaved';
let book = null, form = null, search = '', cat = 'All', leaving = false;

// ---------- small helpers. Everything goes in as text, never as HTML.
function el(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const n = document.createElement(name || 'div');
  if (cls.length) n.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && !['list', 'form'].includes(k)) n[k] = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat(9).filter(k => k != null && k !== false && k !== ''));
  return n;
}
const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', grid: 'M4 4h6v7H4zM14 4h6v7h-6zM4 15h6v5H4zM14 15h6v5h-6z', plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', back: 'M15 5l-7 7 7 7', bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z',
  video: 'M3 6h12v12H3zM15 11l6-4v10l-6-4', pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', chilli: 'M19 4c-2 0-3 1-3 3M16 7c3 0 4 2 3 5-1 5-7 8-15 8 6-2 7-5 8-9 1-3 2-4 4-4z',
};
function icon(name, cls = 'i') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i ' + cls); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[name]); s.append(p); return s;
}
let toastT;
function toast(t) { $('#toast').textContent = t; clearTimeout(toastT); toastT = setTimeout(() => $('#toast').textContent = '', 4500); }
const mins = m => !m ? '' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const go = h => { location.hash = h; };
const find = id => book.find(r => r.id === id);
const link = (href, cls, ...kids) => el('a' + (cls ? '.' + cls : ''), { href }, ...kids);

function ask({ title, text, yes, no = 'Cancel', danger }) {
  return new Promise(done => {
    const d = el('dialog', { 'aria-labelledby': 'dt' }, el('div.in', {}, el('h2', { id: 'dt', textContent: title }), el('p', { textContent: text }),
      el('div.b', {}, el('button.main' + (danger ? '.danger' : ''), { type: 'button', onclick: () => d.close('yes') }, yes), el('button', { type: 'button', onclick: () => d.close() }, no))));
    d.addEventListener('close', () => { d.remove(); done(d.returnValue === 'yes'); });
    document.body.append(d); d.showModal();
  });
}

// ---------- photos
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); e.target.start(); } }), { rootMargin: '500px' });
function photo(p, alt, small) {
  const img = el('img', { alt, decoding: 'async' });
  if (p.site) { img.src = p.site; return img; }
  if (p.url) { img.src = p.url; return img; }
  img.className = 'wait';
  img.onload = () => img.className = '';
  img.start = () => store.mediaUrl(`media/${p.id}${small ? '-s' : ''}.jpg`).then(u => img.src = u, () => { img.className = ''; img.alt = 'Photo could not load'; });
  seen.observe(img);
  return img;
}
const coverOf = r => r.photos?.[r.cover] || r.photos?.[0];
const arch = (r, small) => el('span.arch', {}, el('span', {}, coverOf(r) ? photo(coverOf(r), r.title || 'Dish photo', small) : el('img.none', { src: 'assets/motif.svg', alt: '' })));
const tags = r => [r.sample && el('span.tag', {}, 'Sample'), r.status === 'draft' && el('span.tag.draft', {}, 'Not finished')];
const visible = () => book.filter(r => store.canEdit() || r.status !== 'draft').sort((a, b) => b.created - a.created);

// ---------- frame around every page
function frame(on, path = '') {
  const edit = on && store.canEdit();
  $('#top').hidden = $('#foot').hidden = !on; $('#tabs').hidden = !edit; document.body.classList.toggle('tabs', !!edit);
  if (!on) return;
  const links = [['#/', 'Home', 'home'], ['#/dishes', 'All dishes', 'grid'], edit && ['#/add', 'Add a recipe', 'plus']].filter(Boolean);
  const cur = h => (h === '#/' ? path === '' : path.startsWith(h.slice(2))) ? 'page' : null;
  $('#top').replaceChildren(el('div.wrap', {}, link('#/', 'name', 'Pandas Kitchen'), el('div.links', {}, links.map(([h, t]) => el('a', { href: h, 'aria-current': cur(h) }, t))), edit ? null : link('#/dishes', '', 'All dishes')));
  $('#tabs').replaceChildren(...links.map(([h, t, i]) => el('a', { href: h, 'aria-current': cur(h) }, icon(i), t)));
  $('#foot').replaceChildren(el('div.border'), el('div.wrap', {}, el('span', {}, 'Pandas Kitchen'), edit && link('#/settings', '', 'Settings and sharing')));
}
function show(...nodes) { $('#main').replaceChildren(...nodes.flat(9).filter(Boolean)); }

// ---------- home
function home() {
  const all = visible().filter(r => r.status !== 'draft');
  let feat = all.filter(r => r.featured).sort((a, b) => !!a.sample - !!b.sample).slice(0, 4);
  if (!feat.length) feat = all.slice(0, 3);
  const [first, ...rest] = feat;
  show(
    el('section.hero.maroon.wrap', {},
      el('div', {}, el('h1', {}, 'Pandas Kitchen'), el('p', {}, 'Dishes from our family kitchen, written down so they can be cooked again and again.'), link('#/dishes', 'btn.gold', 'See all dishes')),
      first && el('div.pic', {}, link('#/r/' + first.id, '', arch(first), el('span.cap', {}, first.title + (first.sample ? ' (sample)' : ''))))),
    el('div.border'),
    rest.length ? el('section.pad.wrap', {}, el('div.head', {}, el('h2', {}, 'Favourites')), el('div.feat', {}, rest.map(r => link('#/r/' + r.id, '', arch(r), el('div', {}, el('h3', {}, r.title), r.desc && el('p', {}, r.desc), r.sample && el('p', {}, el('span.tag', {}, 'Sample')), el('span.more', {}, 'See the recipe')))))) : null,
    store.canEdit() && el('section.pad.wrap', {}, el('div.note', {}, el('p', {}, all.some(r => !r.sample) ? 'Cooked something good today?' : 'Ready to add your first dish? Only the name is needed to start.'), link('#/add', 'btn.main', icon('plus'), 'Add a recipe'))));
}

// ---------- all dishes
function dishes() {
  const box = el('div'), chips = el('div.chips', { role: 'group', 'aria-label': 'Kind of dish' });
  const drafts = book.some(r => r.status === 'draft') && store.canEdit();
  const names = ['All', ...CATS, ...(drafts ? ['Not finished'] : [])];
  if (!names.includes(cat)) cat = 'All';
  const draw = () => {
    chips.replaceChildren(...names.map(c => el('button', { type: 'button', 'aria-pressed': String(c === cat), onclick: () => { cat = c; draw(); } }, c)));
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const list = visible().filter(r => (cat === 'All' || (cat === 'Not finished' ? r.status === 'draft' : r.category === cat)) &&
      words.every(w => [r.title, r.desc, r.category, r.notes, ...r.ingredients.map(i => i.item)].join(' ').toLowerCase().includes(w)));
    box.replaceChildren(list.length ? el('ul.grid', {}, list.map(r => el('li', {}, link('#/r/' + r.id, '', arch(r, true), el('h3', {}, r.title), el('small', {}, [r.category, mins((r.prep || 0) + (r.cook || 0))].filter(Boolean).join(', ')), tags(r)))))
      : el('div.empty', {}, el('h2', {}, search ? 'No dishes match' : 'Nothing here yet'), el('p', {}, search ? 'Try another word, or an ingredient like “potato”.' : 'Dishes you add will show up here.'),
        search || cat !== 'All' ? el('button', { type: 'button', onclick: () => { search = ''; cat = 'All'; input.value = ''; draw(); } }, 'Show all dishes') : store.canEdit() && link('#/add', 'btn.main', 'Add a recipe')));
  };
  const input = el('input', { type: 'search', id: 'q', value: search, placeholder: 'Search dishes or ingredients', 'aria-label': 'Search dishes or ingredients', oninput: e => { search = e.target.value; draw(); } });
  show(el('section.pad.wrap', {}, el('div.head', {}, el('h1', {}, 'All dishes')), el('div.search', {}, icon('search'), input), chips, box));
  draw();
}

// ---------- one recipe
function zoom(p, alt) {
  const d = el('dialog.big', { 'aria-label': 'Photo' }, photo(p, alt), el('button', { type: 'button', onclick: () => d.close() }, 'Close'));
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => e.target === d && d.close()); document.body.append(d); d.showModal();
}
function videoBox(v) {
  const box = el('section.vid', {}, el('h2', {}, 'Watch it being made'));
  if (v.type === 'youtube') box.append(el('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + v.id, title: 'Cooking video', loading: 'lazy', allow: 'fullscreen; encrypted-media; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin' }));
  else {
    const play = url => { const m = el('video', { src: url, controls: true, playsInline: true, preload: 'metadata' }); m.onerror = () => m.replaceWith(el('p.note.bad', {}, 'This device can’t play this kind of video. It may play on the phone that recorded it.')); return m; };
    if (v.url) box.append(play(v.url));
    else { const b = el('button.main', { type: 'button', onclick: async () => { b.disabled = true; b.textContent = 'Loading video…'; try { b.replaceWith(play(await store.mediaUrl(v.path))); } catch (e) { b.disabled = false; b.textContent = 'Try the video again'; toast(e.message); } } }, icon('video'), `Play video${v.mb ? ` (${v.mb} MB)` : ''}`); box.append(el('p', {}), b); }
  }
  return box;
}
function recipeView(r, preview) {
  const c = coverOf(r), more = (r.photos || []).filter(p => p !== c), sp = SPICE.indexOf(r.spice);
  const fact = (t, ...v) => el('div', {}, el('dt', {}, t), el('dd', {}, ...v));
  const facts = [r.prep && fact('Prep', mins(r.prep)), r.cook && fact('Cook', mins(r.cook)), r.serves && fact('Serves', String(r.serves)),
    sp >= 0 && fact('Spice', r.spice, sp > 0 && [1, 2, 3].map(i => icon('chilli', 'chil' + (i > sp ? ' off' : ''))))].filter(Boolean);
  return [
    el('section.rhero.tealbg.wrap', {}, !preview && link('#/dishes', 'back', icon('back'), 'All dishes'),
      el('div.rtitle', {}, el('h1', {}, r.title || 'No name yet'), r.desc && el('p', {}, r.desc), tags(r)), arch(r)),
    el('div.border'),
    el('article.wrap', {},
      facts.length ? el('dl.facts', {}, facts) : null,
      more.length ? el('div.strip', {}, more.map((p, i) => el('button', { type: 'button', 'aria-label': `Open photo ${i + 2}`, onclick: () => zoom(p, r.title) }, photo(p, '')))) : null,
      el('div.cook', {},
        el('section.ing', {}, el('div.border'), el('h2', {}, 'Ingredients'), r.ingredients.length ? el('ul', {}, r.ingredients.map(i => el('li', {}, i.amount && el('b', {}, i.amount), el('span', {}, i.item)))) : el('p', {}, 'No ingredients written down yet.')),
        el('section', {}, el('h2', {}, 'How to make it'), r.steps.length ? el('ol.steps', {}, r.steps.map(s => el('li', {}, el('span', {}, s)))) : el('p', {}, 'No steps written down yet.'))),
      r.video && videoBox(r.video),
      r.notes && el('section.pad', {}, el('h2', {}, 'Family notes'), el('p.family', {}, r.notes)),
      !preview && store.canEdit() && el('div.acts', {}, link('#/edit/' + r.id, 'btn.main', icon('pen'), 'Edit recipe'), el('button.danger', { type: 'button', onclick: () => del(r) }, icon('bin'), 'Delete recipe')))];
}
async function dropMedia(photos, video) {
  for (const p of photos) if (p.id) { await store.remove(`media/${p.id}.jpg`, p.sha); await store.remove(`media/${p.id}-s.jpg`, p.ssha); }
  if (video?.path) await store.remove(video.path, video.sha);
}
async function del(r) {
  if (!await ask({ title: `Delete ${r.title}?`, text: 'The recipe, its photos and its video will be removed from the kitchen for everyone.', yes: 'Delete recipe', no: 'Keep it', danger: true })) return;
  toast('Deleting…');
  try {
    book = await store.change(l => { const i = l.findIndex(x => x.id === r.id); if (i >= 0) l.splice(i, 1); }, 'Delete ' + r.title);
    go('#/dishes'); toast('Recipe deleted');
    dropMedia(r.photos, r.video).catch(() => {});
  } catch (e) { fail(e); }
}
function fail(e) { if (e.code === 'auth') { gate(e.message); } else toast(e.message || 'Something went wrong. Try again.'); }

// ---------- add and edit
const blank = () => ({ id: uid(), title: '', desc: '', category: '', prep: '', cook: '', serves: '', spice: '', ingredients: [{ amount: '', item: '' }, { amount: '', item: '' }, { amount: '', item: '' }], steps: ['', ''], photos: [], cover: 0, video: null, notes: '', featured: false });
const youtube = s => (s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/) || [])[1];
const keepWork = () => { try { const { photos, video, ...t } = form.r; localStorage.setItem(WORK, JSON.stringify({ for: form.old?.id || 'new', r: t, yt: form.yt })); } catch {} };
const dropWork = () => { try { localStorage.removeItem(WORK); } catch {} };
const touched = () => { form.dirty = true; keepWork(); };

async function shrink(file, max, q) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { src = new Image(); src.src = URL.createObjectURL(file); try { await src.decode(); } catch { throw new Error(`“${file.name}” is a kind of photo this device can’t open. Try a JPG or PNG.`); } }
  const w = src.width, h = src.height, k = Math.min(1, max / Math.max(w, h)), c = el('canvas', { width: Math.round(w * k), height: Math.round(h * k) });
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
  src.close?.();
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('That photo could not be prepared. Try another one.')), 'image/jpeg', q));
}

function editor(old) {
  const r = old ? structuredClone(old) : blank();
  if (old) { if (!r.ingredients.length) r.ingredients.push({ amount: '', item: '' }); if (!r.steps.length) r.steps.push(''); }
  form = { r, old, dirty: false, hash: location.hash, yt: r.video?.type === 'youtube' ? 'https://youtu.be/' + r.video.id : '' };
  let restored = false;
  try { const w = JSON.parse(localStorage.getItem(WORK)); if (w && w.for === (old?.id || 'new')) { Object.assign(r, w.r, { cover: r.cover }); form.yt = w.yt || form.yt; restored = form.dirty = true; } } catch {}

  const field = (id, label, node, hint) => [el('label', { htmlFor: id }, label), hint && el('p.hint', { id: id + '-h' }, hint), Object.assign(node, { id })];
  const text = (key, o = {}) => el(o.rows ? 'textarea' : 'input', { value: r[key] ?? '', ...o, oninput: e => { r[key] = e.target.value; touched(); } });
  const num = (key, o) => el('input', { type: 'number', inputMode: 'numeric', min: 0, max: 9999, value: r[key] ?? '', ...o, oninput: e => { r[key] = e.target.value === '' ? '' : Math.max(0, Math.min(9999, Math.round(+e.target.value))); touched(); } });
  const pickOne = (key, opts) => el('select', { onchange: e => { r[key] = e.target.value; touched(); } }, el('option', { value: '' }, 'Choose'), opts.map(o => el('option', { value: o, selected: r[key] === o }, o)));

  const title = text('title', { autocomplete: 'off', maxLength: 120, 'aria-describedby': 'title-e' }), titleErr = el('p.err', { id: 'title-e', role: 'alert' });
  title.addEventListener('input', () => { titleErr.textContent = ''; title.removeAttribute('aria-invalid'); });

  // photos
  const photos = el('div.photos'), photoErr = el('p.err', { role: 'alert' });
  const drawPhotos = () => {
    r.cover = Math.max(0, Math.min(r.cover, r.photos.length - 1));
    photos.hidden = !r.photos.length;
    photos.replaceChildren(...r.photos.map((p, i) => el('figure' + (i === r.cover ? '.cover' : ''), {}, photo(p, `Photo ${i + 1}`, true),
      i === r.cover ? el('span.is', {}, 'Cover photo') : el('button', { type: 'button', onclick: () => { r.cover = i; touched(); drawPhotos(); } }, 'Make cover'),
      el('button.danger', { type: 'button', 'aria-label': `Remove photo ${i + 1}`, onclick: () => { r.photos.splice(i, 1); if (i < r.cover) r.cover--; touched(); drawPhotos(); } }, 'Remove'))));
  };
  const addPhotos = el('input', { type: 'file', accept: 'image/*', multiple: true, id: 'photos', onchange: async e => {
    const files = [...e.target.files]; e.target.value = ''; photoErr.textContent = '';
    const btn = e.target.nextSibling, was = [...btn.childNodes]; btn.textContent = 'Getting photos ready…';
    for (const f of files) try { const big = await shrink(f, 1600, .82), small = await shrink(big, 640, .78); r.photos.push({ big, small, url: URL.createObjectURL(big) }); form.dirty = true; drawPhotos(); } catch (x) { photoErr.textContent = x.message; }
    btn.replaceChildren(...was);
  } });

  // ingredients
  const ings = el('div');
  const drawIngs = focus => {
    ings.replaceChildren(...r.ingredients.map((g, i) => el('div.row', {},
      el('input', { id: `amount-${i}`, value: g.amount, placeholder: i ? '' : '2 cups', 'aria-label': `Amount ${i + 1}`, autocomplete: 'off', enterKeyHint: 'next', oninput: e => { g.amount = e.target.value; touched(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); $(`#item-${i}`).focus(); } } }),
      el('input', { id: `item-${i}`, value: g.item, placeholder: i ? '' : 'basmati rice', 'aria-label': `Ingredient ${i + 1}`, autocomplete: 'off', enterKeyHint: 'next', oninput: e => { g.item = e.target.value; touched(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); i === r.ingredients.length - 1 ? addIng() : $(`#amount-${i + 1}`).focus(); } } }),
      el('button', { type: 'button', 'aria-label': `Remove ingredient ${i + 1}`, onclick: () => { r.ingredients.splice(i, 1); if (!r.ingredients.length) r.ingredients.push({ amount: '', item: '' }); touched(); drawIngs(); } }, icon('bin')))));
    if (focus) $(`#amount-${r.ingredients.length - 1}`).focus();
  };
  const addIng = () => { r.ingredients.push({ amount: '', item: '' }); drawIngs(true); };

  // steps
  const steps = el('div');
  const move = (i, d) => { [r.steps[i], r.steps[i + d]] = [r.steps[i + d], r.steps[i]]; touched(); drawSteps(); const b = $(`#step-${i + d}`).parentNode.querySelector(d < 0 ? '.u' : '.d'); (b.disabled ? $(`#step-${i + d}`) : b).focus({ preventScroll: true }); $(`#step-${i + d}`).parentNode.scrollIntoView({ block: 'nearest' }); };
  const drawSteps = focus => {
    steps.replaceChildren(...r.steps.map((s, i) => el('div.step', {}, el('label.n', { htmlFor: `step-${i}` }, `Step ${i + 1}`),
      el('textarea', { id: `step-${i}`, value: s, rows: 4, oninput: e => { r.steps[i] = e.target.value; touched(); } }),
      el('div.tools', {}, el('button.u', { type: 'button', disabled: i === 0, 'aria-label': `Move step ${i + 1} up`, onclick: () => move(i, -1) }, icon('up')), el('button.d', { type: 'button', disabled: i === r.steps.length - 1, 'aria-label': `Move step ${i + 1} down`, onclick: () => move(i, 1) }, icon('down')),
        el('button', { type: 'button', 'aria-label': `Delete step ${i + 1}`, onclick: () => { r.steps.splice(i, 1); if (!r.steps.length) r.steps.push(''); touched(); drawSteps(); } }, icon('bin'))))));
    if (focus) $(`#step-${r.steps.length - 1}`).focus();
  };

  // video
  const vid = el('div'), vidErr = el('p.err', { role: 'alert' });
  const drawVid = () => {
    const v = r.video;
    if (v && v.type === 'file') return vid.replaceChildren(el('div.note', {}, el('p', {}, `Video added (${v.mb} MB)`), el('button.danger', { type: 'button', onclick: () => { r.video = null; touched(); drawVid(); } }, 'Remove video')));
    vid.replaceChildren(
      el('label.pick', {}, el('input', { type: 'file', accept: 'video/mp4,video/quicktime,video/webm', 'aria-label': 'Choose a short video', onchange: e => {
        const f = e.target.files[0]; e.target.value = ''; vidErr.textContent = ''; if (!f) return;
        const ext = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' }[f.type] || (f.name.match(/\.(mp4|mov|webm)$/i) || [])[1]?.toLowerCase();
        if (!ext) return vidErr.textContent = 'Choose an MP4, MOV or WebM video.';
        if (f.size > MAX_VIDEO * MB) return vidErr.textContent = `That video is ${Math.ceil(f.size / MB)} MB and the limit is ${MAX_VIDEO} MB. Trim it shorter, or put it on YouTube as “Unlisted” and paste the link below.`;
        r.video = { type: 'file', file: f, ext, mb: Math.max(.1, Math.round(f.size / MB * 10) / 10), url: URL.createObjectURL(f) }; form.yt = ''; touched(); drawVid();
      } }), el('span.btn', {}, icon('video'), 'Choose a short video')),
      ...field('yt', 'Or paste a YouTube link', el('input', { type: 'url', inputMode: 'url', value: form.yt, placeholder: 'https://youtu.be/…', autocomplete: 'off', oninput: e => { form.yt = e.target.value.trim(); const y = youtube(form.yt); r.video = y ? { type: 'youtube', id: y } : null; vidErr.textContent = ''; touched(); }, onblur: () => { vidErr.textContent = form.yt && !youtube(form.yt) ? 'That doesn’t look like a YouTube video link. Copy it from YouTube’s Share button.' : ''; } })));
  };
  if (form.yt) r.video = youtube(form.yt) ? { type: 'youtube', id: youtube(form.yt) } : null;

  const isDraft = old?.status === 'draft' || !old;
  const bar = el('div.save', {}, el('button.main', { type: 'submit' }, old && !isDraft ? 'Save changes' : 'Save recipe'), el('button', { type: 'button', onclick: () => preview() }, 'Preview'), el('button', { type: 'button', onclick: () => save('draft') }, 'Save as draft'));
  const f = el('form', { noValidate: true, onsubmit: e => { e.preventDefault(); save('saved'); } },
    el('h1', {}, old ? 'Edit recipe' : 'Add a recipe'), el('p', {}, 'Only the name is needed. Fill in the rest now, or save a draft and come back.'),
    restored && el('div.note', {}, el('p', {}, 'We kept what you typed last time. Photos and videos need to be added again.'), el('button', { type: 'button', onclick: () => { dropWork(); form = null; editor(old); } }, 'Start over')),
    field('title', 'Name of the dish', title), titleErr,
    field('desc', 'Short description', text('desc', { rows: 2, maxLength: 400 }), 'One or two lines about the dish.'),
    el('fieldset', {}, el('legend', {}, 'Photos'), photos, el('label.pick', {}, addPhotos, el('span.btn', {}, icon('camera'), 'Add photos')), photoErr),
    el('fieldset', {}, el('legend', {}, 'About the dish'), el('div.two', {}, [['category', 'Kind of dish', pickOne('category', CATS)], ['spice', 'Spice level', pickOne('spice', SPICE)], ['prep', 'Prep minutes', num('prep')], ['cook', 'Cooking minutes', num('cook')], ['serves', 'Serves how many', num('serves')]].map(a => el('div', {}, field(...a))))),
    el('fieldset', {}, el('legend', {}, 'Ingredients'), el('p.hint', {}, 'Amount on the left, ingredient on the right.'), ings, el('button', { type: 'button', onclick: addIng }, icon('plus'), 'Add another ingredient')),
    el('fieldset', {}, el('legend', {}, 'How to make it'), steps, el('button', { type: 'button', onclick: () => { r.steps.push(''); drawSteps(true); } }, icon('plus'), 'Add another step')),
    el('fieldset', {}, el('legend', {}, 'Cooking video'), el('p.hint', {}, `Short clips up to ${MAX_VIDEO} MB. For longer ones, use YouTube.`), vid, vidErr),
    el('fieldset', {}, el('legend', {}, 'Family notes'), el('p.hint', { id: 'notes-h' }, 'Stories, tips or swaps.'), Object.assign(text('notes', { rows: 4, 'aria-label': 'Family notes' }), { id: 'notes' })),
    el('label.check', {}, el('input', { type: 'checkbox', id: 'featured', checked: r.featured, onchange: e => { r.featured = e.target.checked; touched(); } }), 'Show this dish on the home page'),
    bar);
  drawPhotos(); drawIngs(); drawSteps(); drawVid();
  show(f); frameForForm();

  const clean = () => ({ ...r, title: r.title.trim(), desc: r.desc.trim(), notes: r.notes.trim(), ingredients: r.ingredients.map(g => ({ amount: g.amount.trim(), item: g.item.trim() })).filter(g => g.amount || g.item), steps: r.steps.map(s => s.trim()).filter(Boolean) });
  function preview() {
    const y = scrollY; f.hidden = true;
    const box = el('div', {}, el('div.prev', {}, el('p', {}, 'Preview'), el('div', {}, el('button', { type: 'button', onclick: () => { box.remove(); f.hidden = false; scrollTo(0, y); } }, 'Keep editing'), el('button.main', { type: 'button', onclick: () => { box.remove(); f.hidden = false; save('saved'); } }, 'Save recipe'))), recipeView({ ...clean(), status: '' }, true));
    $('#main').append(box); scrollTo(0, 0);
  }
  async function save(status) {
    if (!r.title.trim()) { titleErr.textContent = 'Give the dish a name first.'; title.setAttribute('aria-invalid', 'true'); title.focus(); title.scrollIntoView({ block: 'center' }); return; }
    if (form.yt && !youtube(form.yt)) { vidErr.textContent = 'That doesn’t look like a YouTube video link. Fix it or clear the box.'; $('#yt').focus(); return; }
    const say = el('p', {}, 'Saving…'), pr = el('progress', { max: 1, value: 0, 'aria-label': 'Saving' });
    const d = el('dialog', { 'aria-label': 'Saving', oncancel: e => e.preventDefault() }, el('div.in', {}, el('h2', {}, 'Saving your recipe'), say, pr, el('p.hint', {}, 'Keep this page open until it finishes.')));
    document.body.append(d); d.showModal();
    try {
      const fresh = r.photos.filter(p => p.big), total = fresh.reduce((n, p) => n + p.big.size + p.small.size, 0) + (r.video?.file?.size || 0); let done = 0;
      const send = async (path, blob, label) => { say.textContent = label; const sha = await store.upload(path, blob, k => { pr.value = total ? (done + blob.size * k) / total * .95 : 0; }); done += blob.size; return sha; };
      for (const [i, p] of fresh.entries()) {
        p.id ||= uid();
        const label = `Adding photo ${i + 1} of ${fresh.length}…`;
        p.sha ||= await send(`media/${p.id}.jpg`, p.big, label); p.ssha ||= await send(`media/${p.id}-s.jpg`, p.small, label);
        delete p.big; delete p.small;
      }
      if (r.video?.file) { const v = r.video; const path = v.path || `media/${uid()}.${v.ext}`; v.sha = await send(path, v.file, 'Adding the video…'); v.path = path; delete v.file; }
      say.textContent = 'Almost done…'; pr.value = .97;
      const out = clean(); out.status = status; out.updated = Date.now(); out.created = old?.created || out.updated; if (old) out.sample = false;
      out.photos = r.photos.map(p => p.site ? { site: p.site } : { id: p.id, sha: p.sha, ssha: p.ssha });
      if (out.video?.type === 'file') { const { type, path, sha, mb } = out.video; out.video = { type, path, sha, mb }; }
      book = await store.change(l => { const i = l.findIndex(x => x.id === out.id); i >= 0 ? l[i] = out : l.unshift(out); }, `${old ? 'Update' : 'Add'} ${out.title}`);
      dropWork(); form = null; d.close(); d.remove();
      go('#/r/' + out.id); toast(status === 'draft' ? 'Draft saved' : 'Recipe saved');
      if (old) dropMedia(old.photos.filter(p => p.id && !out.photos.some(q => q.id === p.id)), old.video?.path !== out.video?.path ? old.video : null).catch(() => {});
    } catch (e) {
      d.close(); d.remove();
      if (e.code === 'auth') { keepWork(); form = null; return gate(e.message); }
      await ask({ title: 'Not saved yet', text: `${e.message || 'Something went wrong.'} Everything you entered is still here.`, yes: 'Try again', no: 'Back to the recipe' }) && save(status);
    }
  }
}
const frameForForm = () => { $('#foot').hidden = true; };

// ---------- settings
function settings() {
  const meter = el('div', {}, el('p', {}, 'Checking…'));
  store.usedMB().then(mb => meter.replaceChildren(el('p', {}, `About ${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB used of the 1,000 MB GitHub recommends.`), (() => { const i = el('i'); i.style.width = Math.min(100, mb / 10) + '%'; return el('div.bar', {}, i); })(),
    el('p.hint', {}, 'This number can lag behind. Deleted photos still count, because GitHub keeps old copies.'), mb > 800 && el('p.note.bad', {}, 'Getting full. Use YouTube links instead of uploading videos.')), e => meter.replaceChildren(el('p', {}, e.message)));
  const pw = el('input', { type: 'text', id: 'pw', autocomplete: 'off', autocapitalize: 'none', spellcheck: false }), err = el('p.err', { role: 'alert' }), out = el('div', { 'aria-live': 'polite' });
  const make = el('button.main', { type: 'button', onclick: async () => {
    err.textContent = ''; out.replaceChildren();
    if (pw.value.trim().length < 10) { err.textContent = 'Use at least 10 characters. Three or four random words work well.'; pw.focus(); return; }
    make.disabled = true;
    const url = `${location.origin}${location.pathname}#/join/${await store.makeInvite(pw.value)}`;
    make.disabled = false;
    const box = el('textarea.copy', { readOnly: true, value: url, 'aria-label': 'Invite link' });
    out.replaceChildren(el('label', {}, 'Invite link'), box, el('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { box.select(); toast('Press and hold the link to copy it'); } } }, 'Copy link'), el('p.hint', {}, 'Send the link and tell her the password separately. Anyone with both can see and change the recipes.'));
  } }, 'Make invite link');
  const samples = book.filter(r => r.sample);
  show(el('div.panel', {}, el('h1', {}, 'Settings'),
    el('section.sec', {}, el('h2', {}, 'Storage'), meter),
    el('section.sec', {}, el('h2', {}, 'Let someone in'), el('p', {}, 'Make a link that opens the kitchen on another phone or computer. They type the password once.'), el('label', { htmlFor: 'pw' }, 'Choose a password for the link'), pw, err, make, out),
    samples.length ? el('section.sec', {}, el('h2', {}, 'Sample recipes'), el('p', {}, 'Remove the samples once you have your own dishes.'), el('button.danger', { type: 'button', onclick: async () => {
      if (!await ask({ title: 'Remove the samples?', text: samples.map(s => s.title).join(' and ') + ' will be deleted. Your own recipes stay.', yes: 'Remove samples', danger: true })) return;
      try { book = await store.change(l => { for (let i = l.length; i--;) if (l[i].sample) l.splice(i, 1); }, 'Remove sample recipes'); toast('Samples removed'); settings(); } catch (e) { fail(e); }
    } }, 'Remove samples')) : null,
    el('section.sec', {}, el('h2', {}, 'This device'), el('p', {}, 'Signing out hides the recipes here until an invite link is opened again.'), el('button', { type: 'button', onclick: async () => { if (await ask({ title: 'Sign out?', text: 'You will need your invite link and password to get back in on this device.', yes: 'Sign out' })) { await store.signOut(); dropWork(); book = null; go('#/'); route(); } } }, 'Sign out'))));
}

// ---------- locked door
function card(...kids) { frame(false); show(el('div.gate.maroon', {}, el('div.arch', {}, el('span', {}, ...kids)))); scrollTo(0, 0); }
function gate(msg) {
  const key = el('input', { type: 'password', id: 'key', autocomplete: 'off' }), err = el('p.err', { role: 'alert' });
  const go1 = el('button.main.go', { type: 'button', onclick: async () => {
    err.textContent = ''; if (!key.value.trim()) { err.textContent = 'Paste the access key first.'; return; }
    go1.disabled = true; go1.textContent = 'Opening…';
    try { book = await store.signIn(key.value); key.value = ''; location.hash = '#/settings'; route(); }
    catch (e) { err.textContent = e.code === 'auth' ? 'GitHub did not accept that key. Copy the whole key and try again.' : e.code === 'missing' ? 'That key cannot see the recipes repo. Check which repo it was given.' : e.message; go1.disabled = false; go1.textContent = 'Open the kitchen'; }
  } }, 'Open the kitchen');
  card(el('h1', {}, 'Pandas Kitchen'), el('p', {}, msg || 'This kitchen is private. To come in, open the invite link you were sent.'),
    el('details', {}, el('summary', {}, 'I’m setting up the kitchen'), el('label', { htmlFor: 'key' }, 'GitHub access key'), key, err, go1));
}
function join(code) {
  const pw = el('input', { type: 'password', id: 'pw', autocomplete: 'current-password' }), err = el('p.err', { role: 'alert' }), b = el('button.main.go', { type: 'submit' }, 'Come in');
  const welcome = () => card(el('h1', {}, 'You’re in'), el('p', {}, 'Add Pandas Kitchen to your home screen so it opens like an app:'), el('p', {}, 'iPhone: tap Share, then “Add to Home Screen”.'), el('p', {}, 'Android: tap the three dots, then “Add to Home screen”.'), el('p', {}, 'The first time you open it there, it may ask for the password once more.'), el('button.main.go', { type: 'button', onclick: () => go('#/') }, 'Open the kitchen'));
  if (book) return navigator.standalone || matchMedia('(display-mode: standalone)').matches ? location.replace('#/') : welcome();
  card(el('h1', {}, 'Welcome'), el('p', {}, 'Type the password you were given to open Pandas Kitchen.'),
    el('form', { onsubmit: async e => { e.preventDefault(); err.textContent = ''; b.disabled = true; b.textContent = 'Opening…'; try { book = await store.signIn(await store.openInvite(code, pw.value)); welcome(); } catch (x) { err.textContent = x.code === 'auth' || x.code === 'missing' ? 'This invite link no longer works. Ask for a new one.' : x.message; b.disabled = false; b.textContent = 'Come in'; } } }, el('label', { htmlFor: 'pw' }, 'Password'), pw, err, b));
  
}

// ---------- routing
async function route() {
  const hash = location.hash || '#/';
  if (form) {
    if (hash === form.hash) return;
    if (form.dirty && !leaving) {
      const back = form.hash; history.pushState(null, '', back);
      if ($('dialog')) return;
      if (!await ask({ title: 'Leave this recipe?', text: 'It isn’t saved yet. Your typing will be kept on this device, but photos and videos will need to be added again.', yes: 'Leave', no: 'Keep editing' })) return;
      leaving = true; location.hash = hash; return;
    }
    form = null; leaving = false;
  }
  document.querySelectorAll('dialog').forEach(d => d.close());
  const [page, arg] = hash.slice(2).split('/');
  if (!book && (store.canEdit() || store.isPublic)) {
    try { book = await store.load(); }
    catch (e) {
      if (e.code === 'auth') { await store.signOut(); return page === 'join' ? join(arg) : gate(e.message); }
      return card(el('h1', {}, 'Can’t open the kitchen'), el('p', {}, e.message), el('button.main.go', { type: 'button', onclick: route }, 'Try again'));
    }
  }
  if (page === 'join' && arg) return join(arg);
  if (!book) return gate();
  frame(true, page === 'r' || page === 'edit' ? 'dishes' : page);
  const r = arg && find(arg), editable = store.canEdit();
  let t = '';
  if (page === 'dishes') { dishes(); t = 'All dishes'; }
  else if (page === 'r' && r && (editable || r.status !== 'draft')) { show(recipeView(r)); t = r.title; }
  else if (page === 'add' && editable) { editor(); t = 'Add a recipe'; }
  else if (page === 'edit' && r && editable) { editor(r); t = 'Edit ' + r.title; }
  else if (page === 'settings' && editable) { settings(); t = 'Settings'; }
  else if (page === '') home();
  else show(el('div.empty.wrap', {}, el('h1', {}, 'That page isn’t here'), el('p', {}, 'The recipe may have been deleted.'), link('#/dishes', 'btn.main', 'See all dishes')));
  document.title = t ? `${t} | Pandas Kitchen` : 'Pandas Kitchen';
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
addEventListener('beforeunload', e => { if (form?.dirty) e.preventDefault(); });
// Pick up what the other person added when the app comes back into view.
let last = Date.now();
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || form || !book || Date.now() - last < 60000) return; last = Date.now();
  try { const b = await store.load(); if (form || JSON.stringify(b) === JSON.stringify(book)) return; book = b; if (!$('dialog') && /^#\/(dishes|r\/.*)?$/.test(location.hash || '#/') && document.activeElement?.tagName !== 'INPUT') { const y = scrollY; await route(); scrollTo(0, y); } } catch {}
});
$('#skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
route();
