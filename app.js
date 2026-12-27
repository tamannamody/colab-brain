// CoLab Brain. Posts come from data.js (made by ../build.py). Feedback is a list of small entries kept in
// this browser. To go live, point load() and save() at a shared sheet; nothing else changes.
(() => {
  const POSTS = window.POSTS, main = document.getElementById('main'), KEY = 'colab-brain-feedback', WHO = 'Akhil', mem = {};
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} } };
  const load = () => { try { return JSON.parse(store.get(KEY)) || []; } catch (e) { return []; } };
  const save = list => store.set(KEY, JSON.stringify(list));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const now = new Date(), TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const day = s => new Date(s + 'T12:00:00'), nice = s => s ? day(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '') : 'No date yet';
  const find = id => POSTS.find(p => p.id === id);

  // A post plus everything said about it. One approval covers both platforms.
  function live(p) {
    const log = load().filter(e => e.id === p.id), v = { ...p, log, ok: p.status === 'Approved' || p.status === 'Posted', com: false };
    log.forEach(e => {
      if (e.kind === 'approve') v.ok = true;
      if (e.kind === 'reopen') v.ok = false;
      if (e.kind === 'comment' || e.kind === 'change') v.com = true;
      if (e.kind === 'caption') v.caption = e.text;
      if (e.kind === 'date') v.date = e.text;
    });
    return v;
  }
  const all = () => POSTS.map(live).sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || a.no.localeCompare(b.no));
  const isLive = (v, pf) => !!(v.live && v.live[pf]), out = v => !!v.live;
  const late = (v, pf) => v.date && v.date < TODAY && !isLive(v, pf);
  const pills = (v, pf) => (isLive(v, pf) ? '<span class="pill">Posted</span>' : v.ok ? (late(v, pf) ? '' : '<span class="pill ok">Approved</span>') : v.com ? '<span class="pill com">Comments</span>' : '') + (late(v, pf) ? '<span class="pill date">Needs a date</span>' : '');

  let toastT;
  function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2800); }
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    toast(done);
  }
  // Each piece of feedback also goes to the CoLab feedback form (window.FORM). Anything that fails to send waits here and is tried again.
  const SAID = { approve: 'approved', reopen: 'took back approval', comment: 'commented', change: 'commented', caption: 'new caption', date: 'new date' };
  let busy = false;
  async function sendAll() {
    if (!window.FORM || busy || (navigator.webdriver && !window.TEST_SEND)) return; busy = true;
    try {
      for (let e; (e = load().find(x => x.wait));) {
        const p = find(e.id), f = FORM.fields, body = new URLSearchParams();
        Object.entries({ id: e.id, post: p ? p.title : '', name: e.by, what: SAID[e.kind], details: e.text }).forEach(([k, v]) => body.append(f[k], v));
        await fetch(FORM.url, { method: 'POST', mode: 'no-cors', body });
        save(load().map(x => x.wait && x.at === e.at && x.id === e.id ? { ...x, wait: undefined } : x));
      }
    } catch (err) {} finally { busy = false; }
  }
  addEventListener('online', sendAll);
  function add(id, kind, text) {
    save([...load(), { id, kind, text: text || '', by: WHO, at: new Date().toISOString(), wait: window.FORM ? 1 : undefined }]); sendAll(); return true;
  }

  const I = { heart: 'M12 20.5C5.5 15.8 3 12.6 3 9a4.6 4.6 0 0 1 9-1.4A4.6 4.6 0 0 1 21 9c0 3.6-2.5 6.8-9 11.5z', talk: 'M20.7 16.9A9.2 9.2 0 1 0 17 20.6l3.9.6z', send: 'M21.5 3 2.8 9.3l7.4 3.6zM21.5 3l-6.3 18.2-5-8.3z', save: 'M5.5 3h13v18L12 14.8 5.5 21z', copy: 'M9 9h11v11H9zM5.5 15H4V4h11v1.5', pen: 'M4 20l1-4L16 5l3 3L8 19z', tick: 'M4.5 12.5l5 5 10-11' };
  const icon = (n, c) => `<svg viewBox="0 0 24 24" aria-hidden="true"${c ? ` class="${c}"` : ''}><path d="${I[n]}"/></svg>`;
  const copyBtn = `<button class="copy" data-a="copy" aria-label="Copy caption" title="Copy caption">${icon('copy')}</button>`;
  const ui = {}; const u = id => ui[id] || (ui[id] = {});

  const capHTML = t => { const i = t.search(/\n\n#\w[^\n]*$/); return i < 0 ? esc(t) : esc(t.slice(0, i)) + `<span class="tags">${esc(t.slice(i))}</span>`; };
  const VERB = { approve: 'approved', change: 'commented', comment: 'commented', caption: 'edited the caption', date: 'moved it to', reopen: 'took back the approval' };

  function post(v, pf) {
    const on = v.live && v.live[pf]; if (on) v = { ...v, date: on.date, caption: on.caption };
    const s = u(v.id), ig = pf === 'Instagram', n = v.img.length;
    const pics = n ? `<div class="media${v.video ? ' reel' : ''}"><div class="track" tabindex="0" aria-label="${esc(v.title)}, ${n} ${n > 1 ? 'slides' : 'image'}">${v.img.map((f, i) => `<img src="${f}" alt="${i ? `Slide ${i + 1}` : esc(v.title)}">`).join('')}</div>${n > 1 ? `<span class="count">1/${n}</span><button class="arrow pv" data-a="prev" aria-label="Previous slide" disabled>&#8249;</button><button class="arrow nx" data-a="next" aria-label="Next slide">&#8250;</button>` : ''}</div>`
      : `<div class="empty"><b>${esc(v.title)}</b>${v.canva ? `<a href="${esc(v.canva)}" target="_blank" rel="noopener">Open the design in Canva</a>` : '<span>Design in Canva</span>'}</div>`;
    const cap = s.form === 'caption' ? `<form class="capform" data-form="caption"><textarea aria-label="Caption" required>${esc(v.caption)}</textarea><div class="row"><button class="btn fill">Save</button><button type="button" class="btn" data-a="close">Cancel</button></div></form>`
      : `<div class="cap${s.full ? '' : ' clip'}">${ig ? '<b>colabglobal</b> ' : ''}${capHTML(v.caption)}</div>${s.full ? '' : `<button class="more" data-a="more">${ig ? 'more' : '...see more'}</button>`}${on ? '' : `<button class="edit" data-a="caption">${icon('pen')}Edit caption</button>`}`;
    const av = '<span class="av"><img src="brand/CoLab-logo-light-background-small.png" alt=""></span>';
    const pr = pf === 'Print', card = pr ? `<div class="card pr">${pics}<div class="cap"><b>${esc(v.title)}</b> ${esc(v.caption)}</div></div>` : ig ? `<div class="card ig"><div class="hd">${av}<span><b>colabglobal</b><small>Bangalore</small></span><span class="dots" aria-hidden="true">&middot;&middot;&middot;</span></div>${pics}${n > 1 ? `<div class="pips" aria-hidden="true">${v.img.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : '<div class="pips"></div>'}<div class="bar">${icon('heart')}${icon('talk')}${icon('send')}${copyBtn}${icon('save', 'save')}</div>${cap}</div>`
      : `<div class="card li"><div class="hd">${av}<span><b>CoLab</b><small>colabglobal.org</small><small>${isLive(v, pf) ? 'Posted' : v.date ? 'Planned' : 'No date yet'}</small></span><span class="dots" aria-hidden="true">&middot;&middot;&middot;</span></div>${cap}${n > 1 ? `<div class="doc">${esc(v.title)}</div>` : ''}${pics}<div class="lbar"><span>Like</span><span>Comment</span><span>Repost</span><span>Send</span>${copyBtn}</div></div>`;
    const talk = v.log.filter(e => e.kind === 'comment' || e.kind === 'change').length, notes = [v.check, v.notes].filter(Boolean);
    const foldText = [talk ? `${talk} comment${talk > 1 ? 's' : ''}` : '', notes.length ? 'Notes' : (!talk && v.log.length ? 'History' : '')].filter(Boolean).join(', ');
    const form = s.form === 'comment' ? `<form class="box" data-form="comment"><label for="c-${v.id}">What should change?</label><textarea id="c-${v.id}" required></textarea><div class="row"><button class="btn fill">Send</button><button type="button" class="btn" data-a="close">Cancel</button></div></form>`
      : s.form === 'date' ? `<form class="box" data-form="date"><label for="d-${v.id}">New posting date</label><input type="date" id="d-${v.id}" required min="${TODAY}" value="${v.date >= TODAY ? v.date : ''}"><div class="row"><button class="btn fill">Save</button><button type="button" class="btn" data-a="close">Cancel</button></div></form>` : '';
    const thread = s.open ? `<ul class="thread">${v.log.slice().reverse().map(e => `<li><b>${esc(e.by)}</b> ${VERB[e.kind]}${e.kind === 'date' ? ' ' + nice(e.text) : ''}${e.kind === 'comment' || e.kind === 'change' ? `<p>${esc(e.text)}</p>` : ' '}<small>${new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></li>`).join('')}${notes.map(t => `<li><b>Note</b><p>${esc(t)}</p></li>`).join('')}</ul>` : '';
    return `<article class="post" id="p-${v.id}" data-id="${v.id}"><p class="eyebrow">${v.no} <b>${v.date ? '&middot; ' + nice(v.date) : ''}</b>${pills(v, pf)}</p>${card}
      <div class="act">${on ? `<a class="btn" href="${esc(on.url)}" target="_blank" rel="noopener">See it live</a>` : `<button class="btn tick" data-a="approve" aria-pressed="${v.ok}" aria-label="${v.ok ? 'Approved, tap to undo' : 'Approve'}" title="${v.ok ? 'Approved, tap to undo' : 'Approve'}">${icon('tick')}</button>`}<button class="btn" data-a="comment">Comment</button>${pr ? `<a class="btn" href="${v.file}" download>Download</a>` : isLive(v, pf) ? '' : `<button class="btn" data-a="date">${v.date ? 'Move' : 'Pick date'}</button>`}${foldText ? `<button class="fold" data-a="fold" aria-expanded="${!!s.open}">${foldText} ${s.open ? '&#9652;' : '&#9662;'}</button>` : ''}</div>${form}${thread}</article>`;
  }

  function wire(root) {
    root.querySelectorAll('.post').forEach(a => {
      const tr = a.querySelector('.track'), s = u(a.dataset.id), cap = a.querySelector('.cap.clip');
      if (cap && cap.scrollHeight <= cap.clientHeight + 2) { a.querySelector('.more').remove(); cap.classList.remove('clip'); }
      const c = a.querySelector('.count'); if (!tr || !c) return;
      const imgs = tr.children.length, sync = () => { const i = Math.round(tr.scrollLeft / tr.clientWidth); s.slide = i; c.textContent = `${i + 1}/${imgs}`; a.querySelector('.pv').disabled = i === 0; a.querySelector('.nx').disabled = i === imgs - 1; a.querySelectorAll('.pips i').forEach((d, k) => d.classList.toggle('on', k === i)); };
      if (s.slide) { tr.style.scrollBehavior = 'auto'; tr.scrollLeft = s.slide * tr.clientWidth; tr.style.scrollBehavior = ''; }
      sync(); tr.addEventListener('scroll', sync, { passive: true });
    });
  }
  let platform = 'Instagram';
  // Redraw one post where it stands, so the page never jumps.
  function redraw(id) { const old = document.getElementById('p-' + id); if (!old) return; const t = document.createElement('div'); t.innerHTML = post(live(find(id)), platform); const el = t.firstElementChild; old.replaceWith(el); wire(el.parentNode === main ? main : { querySelectorAll: () => [el] }); }

  const TYPES = { explainers: ['Explainer', 'Explainers'], research: ['Research Desk', 'Research Desk'], services: ['Service spotlight', 'Service spotlights'], reflections: ['Reflection and prompt', 'Reflections'], posted: ['Posted', 'Posted'], blog: ['Blog share', 'Blog shares'], reports: ['Report post', 'Report posts'] };
  function feed(pf, type) {
    platform = pf; const base = '#/' + pf.toLowerCase(), mine = all().filter(v => v.where.includes(pf));
    const list = type === 'posted' ? mine.filter(out) : TYPES[type] ? mine.filter(v => v.series === TYPES[type][0]) : mine, done = list.filter(out).sort((a, b) => b.live[pf].date.localeCompare(a.live[pf].date)), ready = list.filter(v => v.img.length && v.group === 'calendar' && !out(v)), rep = list.filter(v => v.group === 'report'), rest = list.filter(v => !v.img.length);
    main.innerHTML = `<div class="shell"><section class="hero"><p class="eyebrow">${pf}</p><h1>${pf === 'Instagram' ? 'The <em>feed</em>' : 'The company <em>page</em>'}</h1><p class="lede">Posts in posting order. Tick to approve, or comment under each.</p>
      <nav class="tabs" aria-label="Type of post"><a href="${base}"${TYPES[type] ? '' : ' class="on"'}>All posts</a>${Object.entries(TYPES).filter(([k, t]) => mine.some(v => k === 'posted' ? out(v) : v.series === t[0])).map(([k, t]) => `<a href="${base}/${k}"${k === type ? ' class="on"' : ''}>${t[1]}</a>`).join('')}</nav></section>
      ${ready.length ? `<section class="feed">${ready.map(v => post(v, pf)).join('')}</section>` : ''}
      ${done.length ? `<section class="${ready.length ? 'parthead' : ''}">${ready.length ? '<h2>Already posted</h2><p>Live on ' + pf + ', newest first, with the date each one went out.</p>' : ''}<div class="feed">${done.map(v => post(v, pf)).join('')}</div></section>` : ''}
      ${rep.length ? `<section class="${ready.length ? 'parthead' : ''}">${ready.length ? '<h2>From our studies</h2>' : ''}<p class="warn"><b>These need two approvals.</b> Yours for the design and caption, and the client\'s for sharing the findings. No client is named, and none has a date yet.</p><div class="feed">${rep.map(v => post(v, pf)).join('')}</div></section>` : ''}
      ${rest.length ? `<section class="${ready.length ? 'parthead' : ''}">${ready.length ? '<h2>Captions ready, designs in Canva</h2><p>These were designed by the research team. The slides will show here once we have Canva access.</p>' : ''}<div class="feed">${rest.map(v => post(v, pf)).join('')}</div></section>` : ''}</div>`;
    wire(main);
  }
  function reports() {
    if (!POSTS.some(v => v.group === 'report')) return home();
    platform = 'LinkedIn';
    main.innerHTML = `<div class="shell"><section class="hero"><p class="eyebrow">Report posts</p><h1>From our <em>studies</em></h1><p class="lede">Five single posts and two LinkedIn carousels, built from two CoLab reports.</p><p class="warn"><b>These need two approvals.</b> Yours for the design and caption, and the client's for sharing the findings. No client is named.</p></section><section class="feed">${all().filter(v => v.group === 'report').map(v => post(v, 'LinkedIn')).join('')}</section></div>`;
    wire(main);
  }

  function home() {
    const cal = all().filter(v => !out(v) && v.group !== 'print'), sent = all().filter(out).length, ok = cal.filter(v => v.ok).length, com = cal.filter(v => v.com && !v.ok).length;
    let no = 0; const reps = POSTS.some(v => v.group === 'report'), door = (h, t, p, c) => `<a class="door${c ? ' tint' : ''}" href="#/${h}"><span class="n">0${++no}</span><h3>${t}</h3><p>${p}</p><span class="go" aria-hidden="true">&rarr;</span></a>`;
    main.innerHTML = `<div class="shell"><section class="intro"><p class="eyebrow">CoLab</p><h1>The social media <em>backend</em></h1><p class="lede">Strategy, voice, brand and every post for Instagram and LinkedIn, in one place. Akhil approves or comments under each piece.</p></section>
      <a class="now" href="#/instagram"><span><p class="eyebrow">Now &middot; ${now.toLocaleDateString('en-GB', { month: 'long' })}</p><h2>Instagram and LinkedIn, in review</h2><small>${ok} of ${cal.length} approved, ${sent} already posted${com ? `, ${com} with comments` : ''}</small></span><span class="thumbs">${['2026-12-01-1', '2026-12-15-2', '2027-01-01-1'].map(f => `<img src="img/${f}.jpg" alt="">`).join('')}</span></a>
      <nav class="menu" aria-label="Sections">${door('instagram', 'Instagram', 'Carousels, single posts and Research Desk', 1)}${door('linkedin', 'LinkedIn', 'The company page, post by post')}${reps ? door('reports', 'Report posts', 'Seven posts from our own studies') : ''}${door('calendar', 'Calendar', 'What goes out, and when')}${door('strategy', 'Strategy and voice', 'The idea, the series, the rhythm, the voice')}${door('brand', 'Brand kit', 'Logo, colours, type, downloads')}${door('print', 'Print', 'Note pages, worksheets, backgrounds')}</nav>
      <p class="after"><button class="btn" data-a="copyall">Copy all feedback</button></p></div>`;
  }

  function print() {
    platform = 'Print'; const set = all().filter(v => v.group === 'print'), part = (t, p, k) => `<section class="parthead"><h2>${t}</h2><p>${p}</p><div class="feed${k === 'Background' ? ' wide' : ''}">${set.filter(v => v.series === k).map(v => post(v, 'Print')).join('')}</div></section>`;
    main.innerHTML = `<div class="shell"><section class="hero"><p class="eyebrow">Print</p><h1>Print <em>pieces</em></h1><p class="lede">Pages and backgrounds in the CoLab look, ready to download.</p></section>${part('Field notes', 'A cover, two note pages and two worksheets. A5, for field visits and workshops.', 'Page')}${part('Slide backgrounds', 'For slides, title cards and documents. 1920 x 1080, with space left for your words.', 'Background')}${part('Post backgrounds, dark', 'Square patterns for Instagram and LinkedIn, with room at the top left for your words.', 'Post dark')}${part('Post backgrounds, light', 'The same six patterns, for lighter posts and inside slides.', 'Post light')}</div>`;
    wire(main);
  }

  let month = null;
  function calendar() {
    const cal = all().filter(v => v.group !== 'report' && v.group !== 'print'), months = [...new Set(cal.map(v => v.date.slice(0, 7)))].sort();
    if (!months.includes(month)) month = months.includes(TODAY.slice(0, 7)) ? TODAY.slice(0, 7) : months[0];
    const [y, m] = month.split('-').map(Number), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), name = (k, o) => day(k + '-01').toLocaleDateString('en-GB', o);
    let c = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('') + '<div class="out"></div>'.repeat(lead);
    for (let d = 1; d <= n; d++) { const k = `${month}-${String(d).padStart(2, '0')}`, on = cal.filter(v => v.date === k);
      c += `<div class="${on.length ? 'has' : ''}${k === TODAY ? ' today' : ''}"><span class="n">${d}</span>${on.map(v => { const pf = v.where[0]; return `<a href="#/${pf.toLowerCase()}/${v.id}">${v.img[0] ? `<img src="${v.img[0]}" alt="">` : '<span class="ph">In Canva</span>'}${esc(v.title)}</a>${pills(v, pf)}`; }).join('')}</div>`; }
    c += '<div class="out"></div>'.repeat((7 - (lead + n) % 7) % 7);
    main.innerHTML = `<div class="shell"><section class="hero"><p class="eyebrow">Calendar</p><h1>${name(month, { month: 'long' })} <em>${y}</em></h1><p class="lede">Two posts a week, Tuesday and Friday.</p><div class="tabs">${months.map(k => `<button data-month="${k}"${k === month ? ' class="on" aria-pressed="true"' : ''}>${name(k, { month: 'long' })}</button>`).join('')}</div></section><div class="cal">${c}</div></div>`;
  }

  function strategy() {
    const n = s => POSTS.filter(p => p.series === s).length, cell = (k, t, p, d) => `<div class="cell${d ? ' done' : ''}">${k ? `<span class="n">${k}</span>` : ''}<h3>${t}</h3><p>${p}</p></div>`;
    main.innerHTML = `<div class="shell"><section class="hero"><p class="eyebrow">Strategy and voice</p><h1>From evidence to <em>effectiveness</em></h1><p class="lede">What CoLab's social media says, how often, and in what voice.</p></section>
      <section class="idea"><p class="eyebrow">The idea</p><h2>Research, design and innovation, backed by evidence.</h2><p>Our mission is to empower the ecosystem in designing high-impact, innovative and scalable solutions for sustainable development. Every post should make that easier to see.</p></section>
      <section class="sec"><h2>How the content works</h2><p>The five stages of CoLab's work. The service spotlights take them one at a time.</p><div class="cards">${cell('1', 'Understand the context', 'Post made', 1)}${cell('2', 'Pilot and test ideas', 'Post made', 1)}${cell('3', 'Design strong programmes', 'Post made', 1)}${cell('4', 'Scale with the ecosystem', 'To be made')}${cell('5', 'Build thought leadership', 'To be made')}</div></section>
      <section class="sec"><h2>Our series</h2><div class="cards two">${cell('', 'Research Desk', `Methods and project lessons, written by the research team. ${n('Research Desk')} in this calendar.`)}${cell('', 'Explainers', `Swipe-through guides to one idea, in plain language. ${n('Explainer')} in this calendar.`)}${cell('', 'Service spotlights', `How CoLab works, one stage at a time. ${n('Service spotlight')} in this calendar.`)}${cell('', 'Reflections and blog shares', `A thought, a question, or a reason to visit colabglobal.org. ${n('Reflection and prompt') + n('Blog share')} in this calendar.`)}</div></section>
      <section class="sec"><h2>Rhythm</h2><ul><li>Two posts a week, Tuesday and Friday.</li><li>LinkedIn carousels go up as a PDF document. Instagram gets the slides.</li><li>Research Desk authors see their caption before it goes out.</li></ul></section>
      <section class="sec"><h2>Voice</h2><div class="words"><span>Professional</span><span>Approachable</span><span>Knowledgeable</span><span>British English</span></div><p>One idea per post, short lines, active voice. No hype, and no client names or numbers until the client has said yes.</p></section>
      ${window.WAITING ? `<section class="sec"><h2>Waiting on one thing</h2><table>${WAITING.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table></section>` : ''}</div>`;
  }
  function brand() {
    const sw = (h, n) => `<button data-copy="${h}"><i style="background:${h}"></i><b>${n}</b><span>${h}</span></button>`, L = 'brand/CoLab-logo-';
    main.innerHTML = `<div class="shell"><section class="hero"><p class="eyebrow">Brand kit</p><h1>The CoLab <em>look</em></h1><p class="lede">Logo, colours and type, from the CoLab brand guidelines.</p></section>
      <section class="sec"><h2>Logo</h2><div class="cards two"><div><div class="logo"><img src="${L}light-background-small.png" alt="CoLab logo for light backgrounds"></div><p class="logorow">Light backgrounds <a href="${L}light-background.png" download>Download</a></p></div><div><div class="logo dk"><img src="${L}dark-background-small.png" alt="CoLab logo for dark backgrounds"></div><p class="logorow">Dark backgrounds <a href="${L}dark-background.png" download>Download</a></p></div></div><p>Place it at the upper left or upper right. Never recolour, stretch, box in or add a shadow.</p></section>
      <section class="sec"><h2>Colours</h2><p>Tap a colour to copy its code.</p><div class="sw">${sw('#073763', 'Dark blue')}${sw('#1ACEDF', 'Light blue')}${sw('#FFC857', 'Sun Glow')}${sw('#AD343E', 'Cardinal')}${sw('#5B8C5A', 'Asparagus')}${sw('#B4654A', 'Brown')}${sw('#C8895A', 'Persian Orange')}</div></section>
      <section class="sec"><h2>Type</h2><p style="font-size:clamp(1.8rem,5vw,2.8rem);font-weight:700;color:var(--navy);line-height:1.15;letter-spacing:-.02em">Helvetica Neue Bold</p><p style="font-size:1.3rem;color:var(--navy)">Helvetica Neue Regular for everything you read.</p></section>
      <section class="sec"><h2>Full guidelines</h2><p><a href="https://drive.google.com/file/d/115Qj1dOnt40QI4yWoPsxxnaBEFXePpr9/view" target="_blank" rel="noopener">Open the brand guidelines PDF</a></p></section></div>`;
  }

  function summary() {
    return all().filter(v => v.log.length).map(v => `${v.no} ${v.title}${v.group === 'print' ? '' : ` (${nice(v.date)})`}${v.ok ? ': approved' : ''}\n` + v.log.map(e => `  ${e.by} ${VERB[e.kind]}${e.kind === 'date' ? ' ' + nice(e.text) : ''}${e.kind === 'comment' || e.kind === 'change' ? ': ' + e.text : ''}${e.kind === 'caption' ? ':\n' + e.text : ''}`).join('\n')).join('\n\n');
  }

  function render() {
    const [page, sub] = location.hash.slice(2).split('/'), jump = find(sub);
    document.body.classList.toggle('home-on', !page);
    if (page === 'instagram') feed('Instagram', sub); else if (page === 'linkedin') feed('LinkedIn', sub);
    else ({ reports, calendar, strategy, brand, print }[page] || home)();
    const el = jump && document.getElementById('p-' + sub);
    if (el) { el.classList.add('hit'); el.scrollIntoView({ block: 'start' }); } else scrollTo(0, 0);
  }
  addEventListener('hashchange', render);
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-a],[data-month],[data-copy]'); if (!t) return;
    const d = t.dataset, a = t.closest('.post'), id = a && a.dataset.id, s = id && u(id);
    if (d.month) { month = d.month; return calendar(); }
    if (d.copy) return copy(d.copy, d.copy + ' copied');
    if (d.a === 'copyall') { const x = summary(); return x ? copy(x, 'Feedback copied. Paste it in a chat or mail.') : toast('No feedback yet.'); }
    if (d.a === 'prev' || d.a === 'next') { const tr = a.querySelector('.track'); return tr.scrollBy({ left: (d.a === 'next' ? 1 : -1) * tr.clientWidth }); }
    if (d.a === 'copy') return copy(((find(id).live || {})[platform] || live(find(id))).caption, 'Caption copied');
    if (d.a === 'more') s.full = true;
    else if (d.a === 'fold') s.open = !s.open;
    else if (d.a === 'close') s.form = null;
    else if (d.a === 'approve') { const was = live(find(id)).ok; if (!add(id, was ? 'reopen' : 'approve')) return; toast(was ? 'Approval taken back' : 'Approved'); }
    else s.form = s.form === d.a ? null : d.a;
    redraw(id);
    const f = s.form && document.querySelector(`#p-${id} form textarea, #p-${id} form input`); if (f && ['caption', 'comment', 'date'].includes(d.a)) f.focus();
  });
  document.addEventListener('submit', e => {
    const kind = e.target.dataset.form; if (!kind) return; e.preventDefault();
    const id = e.target.closest('.post').dataset.id, s = u(id), text = e.target.querySelector('textarea, input').value.trim(); if (!text) return;
    if (kind === 'caption' && text === live(find(id)).caption) { s.form = null; return redraw(id); }
    if (!add(id, kind, text)) return;
    s.form = null; if (kind === 'comment') s.open = true; if (kind === 'caption') s.full = true;
    toast(kind === 'comment' ? 'Comment saved' : 'Saved'); redraw(id);
  });
  if (window.FORM) document.getElementById('where').textContent = 'Ticks and comments go to Tamanna.';
  render(); sendAll();
})();
