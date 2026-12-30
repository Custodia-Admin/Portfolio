// Drawing and input only. Every decision comes from the Blood module in ../engine.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PURPOSES = ['Analytics', 'Personalization', 'Advertising', 'AI training'];
const KEYS = ['analytics', 'personalization', 'advertising', 'ai_training'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { policy: 0b0111, use: 1, person: 1 };
// The sports app's people. choices: news, betting, ads, training. 0 unanswered, 1 yes, 2 no.
const PEOPLE = [
  ['Ana', 34, 0, 0, ['Football', 'Tennis'], 'email', [1, 1, 1, 2]], ['Ben', 41, 0, 1, ['Football'], 'email', [1, 1, 1, 1]],
  ['Chloe', 29, 1, 0, ['Tennis'], 'email', [1, 1, 0, 0]], ['Dev', 16, 1, 0, ['Football', 'Cycling'], 'push', [1, 1, 1, 1]],
  ['Emma', 52, 0, 0, ['Football'], 'push', [1, 2, 0, 1]], ['Luis', 38, 1, 0, ['Football'], 'email', [2, 1, 2, 0]],
].map(([name, age, us, excluded, topics, channel, choices]) => ({ name, age, us, excluded, topics, channel, choices }));

const bytes = await (await fetch(new URL('portfolio.wasm', import.meta.url))).arrayBuffer();
const blood = (await WebAssembly.instantiate(bytes, {})).instance.exports;
blood.__wasm_call_ctors?.();
const judge = (p, use) => blood.judge(use, p.choices[use], p.age, p.us, p.excluded, p.topics.includes('Football') ? 1 : 0);

/* The flow */
const listeners = [];
function setRule(k, on) {
  state.policy = on ? state.policy | (1 << k) : state.policy & ~(1 << k);
  listeners.forEach(f => f(k));
}
{
  const STRIDE = 8, stage = $('#stage'), cv = $('#flow'), g = cv.getContext('2d', { alpha: false }), tip = $('#tip');
  const shares = $$('.share'), switches = $$('.switch'), css = getComputedStyle(document.documentElement);
  const field = css.getPropertyValue('--field').trim(), hold = css.getPropertyValue('--hold').trim();
  const counts = blood.blood_alloc(32, 16) >>> 0;
  let n = 0, data = 0, w = 0, h = 0, gate = 0, dpr = 1, sprites = [], time = 0, tick = 0, px = -999, py = -999, paused = still, seen = true, raf = 0, last = 0;
  const tally = () => new Uint32Array(blood.memory.buffer, counts, 8);
  const dot = (colour, r) => {
    const c = document.createElement('canvas'); c.width = c.height = Math.ceil(r * 2 * dpr) + 2;
    const x = c.getContext('2d'); x.fillStyle = colour; x.beginPath(); x.arc(c.width / 2, c.width / 2, r * dpr, 0, 7); x.fill(); return c;
  };
  const step = dt => { time += dt; blood.flow_step(data, n * STRIDE, counts, 8, w, h, gate, dt, time, state.policy, px, py, tick++); };
  function size() {
    const W = stage.clientWidth, H = stage.clientHeight; if (W === w && H === h) return;
    if (data) blood.blood_free(data, n * STRIDE * 4);
    w = W; h = H; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = w * dpr; cv.height = h * dpr;
    gate = $('.gate').offsetLeft - switches[0].offsetWidth / 2 - 5; n = Math.round(Math.min(3800, Math.max(1100, w * h / 175)));
    data = blood.blood_alloc(n * STRIDE * 4, 16) >>> 0;
    sprites = [['#aebcff', 1.5], ['#aebcff', 2.1], ['#ffffff', 1.7], ['#ffffff', 2.5], [hold, 1.7], [hold, 2.5]].map(a => dot(...a));
    g.fillStyle = field; g.fillRect(0, 0, cv.width, cv.height);
    blood.flow_init(data, n * STRIDE, w, h); tally().fill(0);
    for (let i = 0; i < 420; i++) step(1 / 60);
    draw(1); label();
  }
  function draw(wipe) {
    const d = new Float32Array(blood.memory.buffer, data, n * STRIDE);
    g.globalAlpha = wipe; g.fillStyle = field; g.fillRect(0, 0, cv.width, cv.height); g.globalAlpha = 1;
    for (let i = 0, a = 0; i < n; i++, a += STRIDE) {
      const s = sprites[d[a + 4] * 2 + (i % 3 === 0 ? 1 : 0)];
      if (d[a + 4] === 2) g.globalAlpha = Math.max(0, 1 - (d[a + 7] / 3.2) ** 2); else if (g.globalAlpha !== 1) g.globalAlpha = 1;
      g.drawImage(s, d[a] * dpr - s.width / 2, d[a + 1] * dpr - s.width / 2);
    }
    g.globalAlpha = 1;
  }
  function label() {
    const c = tally();
    shares.forEach((el, k) => { const all = c[k] + c[k + 4]; const on = state.policy >> k & 1; el.innerHTML = `<b>${on ? (all ? Math.round(100 * c[k] / all) + '%' : '') : '0%'}</b> <span>${on ? 'said yes' : 'switched off'}</span>`; });
  }
  function frame(t) {
    raf = 0; const dt = Math.min(.033, (t - last) / 1000 || .016); last = t; step(dt); draw(.42);
    if (tick % 20 === 0) label(); if (tip.classList.contains('on')) inspect(); play();
  }
  function play() { if (!paused && seen && !document.hidden && !raf) raf = requestAnimationFrame(frame); }
  function inspect() {
    const i = blood.flow_nearest(data, n * STRIDE, px, py, 26) >>> 0;
    if (i >= n) return tip.classList.remove('on');
    const d = new Float32Array(blood.memory.buffer, data + i * STRIDE * 4, STRIDE), k = d[5], agreed = d[6] >> k & 1, on = state.policy >> k & 1;
    tip.textContent = !on ? `${PURPOSES[k]} is switched off, so this ${d[4] === 2 ? 'was turned away' : 'will be turned away'}.` : `This person said ${agreed ? 'yes' : 'no'} to ${k === 3 ? PURPOSES[k] : PURPOSES[k].toLowerCase()}.`;
    tip.style.left = Math.min(w - 240, Math.max(8, d[0] + 14)) + 'px'; tip.style.top = Math.min(h - 60, d[1] + 14) + 'px'; tip.classList.add('on');
  }
  stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; if (e.pointerType === 'mouse' && !e.target.closest('button')) inspect(); else tip.classList.remove('on'); });
  stage.addEventListener('pointerleave', () => { px = py = -999; tip.classList.remove('on'); });
  switches.forEach((b, k) => b.addEventListener('click', () => setRule(k, !(state.policy >> k & 1))));
  listeners.push(k => {
    switches[k].setAttribute('aria-checked', String(!!(state.policy >> k & 1)));
    const c = tally(); c[k] = c[k + 4] = 0;
    if (paused) { for (let i = 0; i < 420; i++) step(1 / 60); draw(1); } label();
  });
  const pause = $('#pause'); const name = () => pause.textContent = paused ? 'Play' : 'Pause'; name();
  pause.addEventListener('click', () => { paused = !paused; name(); play(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; play(); }).observe(stage);
  document.addEventListener('visibilitychange', play);
  new ResizeObserver(size).observe(stage); size(); play();
}

/* The policy engine */
const USES = [
  { key: 'football_news', tab: 'Football news', what: 'football news', ask: 'Wants news', fields: ['topics', 'channel'], code: p => [
    'default channel := "none"', '', 'channel := input.channel if {', ['    input.choice == "yes"', p.choices[0] === 1], ['    "Football" in input.topics', p.topics.includes('Football')], '}'],
    groups: [['Email', p => p.channel === 'email'], ['Push notification', p => p.channel === 'push']], out: 'No football news' },
  { key: 'betting_offers', tab: 'Betting offers', what: 'betting offers', ask: 'Wants betting offers', fields: ['age', 'excluded'], code: p => [
    'default offer := false', '', 'offer if {', ['    input.choice == "yes"', p.choices[1] === 1], ['    input.age >= 18', p.age >= 18], ['    not input.self_excluded', !p.excluded], '}'],
    groups: [['Betting offers', () => true]], out: 'No betting offers' },
  { key: 'personalized_ads', tab: 'Ads', what: 'personalized ads', ask: 'Agrees to personalized ads', fields: ['age', 'region'], code: p => [
    'default ads := "general"', '', 'ads := "personalized" if {', ['    input.age >= 18', p.age >= 18], ['    agreed', p.choices[2] === 1 || (!p.choices[2] && !!p.us)], '}', '', ['agreed if input.choice == "yes"', p.choices[2] === 1 || null], '', 'agreed if {', ['    input.choice == "unanswered"', (!p.choices[2] && !!p.us) || null], ['    input.region == "US"', (!p.choices[2] && !!p.us) || null], '}'],
    groups: [['Personalized ads', () => true]], out: 'General ads instead' },
  { key: 'ai_training', tab: 'AI training', what: 'AI training', ask: 'Agrees to AI training', fields: ['age'], code: p => [
    'default train := false', '', 'train if {', ['    input.choice == "yes"', p.choices[3] === 1], ['    input.age >= 18', p.age >= 18], '}'],
    groups: [['Used for training', () => true]], out: 'Left out of training' },
];
const ANSWERS = ['unanswered', 'yes', 'no'];
function explain(p, use) {
  const reason = judge(p, use), yes = p.choices[use] === 1, u = USES[use];
  const [short, long] = {
    1: ['said yes', `${p.name} said yes to ${u.what}, and nothing overrules it.`],
    2: ['US, not answered', `${p.name} hasn't answered. In the US, this app's policy allows it until they say no.`],
    3: ['said no', `${p.name} said no to ${u.what}.`],
    4: [use === 2 ? 'Europe, not answered' : 'not answered', `${p.name} hasn't answered, so the policy treats it as a no.`],
    5: ['under 18', yes ? `${p.name} said yes, but is ${p.age}. The policy overrules it.` : `${p.name} is ${p.age}, so the answer is no whatever they choose.`],
    6: ['self-excluded', yes ? `${p.name} said yes, but is self-excluded from gambling. The policy overrules it.` : `${p.name} is self-excluded from gambling, so the answer is no whatever they choose.`],
    7: ['other topics', `${p.name} wants news, but doesn't follow football.`],
  }[reason];
  return { ok: reason < 3, overruled: yes && (reason === 5 || reason === 6), short, long };
}
{
  const tabs = $('.tabs'), names = $('#names'), fields = $('#fields');
  const button = (text, on, act, label) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', String(on)); if (label) b.setAttribute('aria-label', label); b.addEventListener('click', act); return b; };
  const pick = d => { state.use = d; build(); show(); };
  USES.forEach((u, k) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: u.tab }); b.setAttribute('role', 'tab');
    b.addEventListener('click', () => pick(k));
    b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: 3 }[e.key]; if (d) { pick((k + d) % 4); tabs.children[state.use].focus(); } });
    tabs.append(b);
  });
  PEOPLE.forEach((p, i) => names.append(button(p.name, false, () => { state.person = i; build(); show(); })));
  // One row per thing the current policy reads. options: [text, isOn, apply]
  function row(title, options) {
    const el = document.createElement('div'); el.className = 'field'; el.innerHTML = `<span>${title}</span><div class="seg" role="group" aria-label="${title}"></div>`;
    const seg = $('.seg', el), sync = () => options.forEach(([, on], i) => seg.children[i].setAttribute('aria-pressed', String(!!on())));
    options.forEach(([text, on, apply]) => seg.append(button(text, on(), () => { apply(); sync(); show(); }, `${title}: ${text}`))); fields.append(el);
  }
  function build() {
    const p = PEOPLE[state.person], u = USES[state.use], k = state.use; fields.textContent = '';
    row(u.ask, [['Yes', 1], ['No', 2], ['Not answered', 0]].map(([t, v]) => [t, () => p.choices[k] === v, () => p.choices[k] = v]));
    for (const f of u.fields) {
      if (f === 'topics') row('Follows', ['Football', 'Tennis', 'Cycling'].map(t => [t, () => p.topics.includes(t), () => p.topics = p.topics.includes(t) ? p.topics.filter(x => x !== t) : [...p.topics, t]]));
      if (f === 'channel') row('Prefers', [['Email', 'email'], ['Push', 'push']].map(([t, v]) => [t, () => p.channel === v, () => p.channel = v]));
      if (f === 'region') row('Lives in', [['Europe', 0], ['US', 1]].map(([t, v]) => [t, () => p.us === v, () => p.us = v]));
      if (f === 'excluded') row('Self-excluded from gambling', [['Yes', 1], ['No', 0]].map(([t, v]) => [t, () => p.excluded === v, () => p.excluded = v]));
      if (f === 'age') {
        const el = document.createElement('label'); el.className = 'field'; el.innerHTML = `<span>Age <b class="num">${p.age}</b></span><input type="range" min="13" max="80" value="${p.age}" aria-label="Age">`;
        $('input', el).addEventListener('input', e => { p.age = +e.target.value; $('b', el).textContent = p.age; show(); }); fields.append(el);
      }
    }
  }
  function show() {
    const k = state.use, u = USES[k], who = PEOPLE[state.person], why = explain(who, k);
    [...tabs.children].forEach((b, i) => { b.setAttribute('aria-selected', String(i === k)); b.tabIndex = i === k ? 0 : -1; });
    [...names.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === state.person)));
    $('#verdict').textContent = why.long;
    $('#rego').innerHTML = u.code(who).map(l => typeof l === 'string' || l[1] === null ? `<span>  ${typeof l === 'string' ? l : l[0]}</span>` : `<span class="${l[1] ? 'yes' : 'no'}">${l[1] ? '✓' : '✕'} ${l[0]}</span>`).join('');
    const made = PEOPLE.map(p => ({ p, why: explain(p, k) }));
    const list = [...u.groups.map(([title, test]) => [title, made.filter(m => m.why.ok && test(m.p)), true]), [u.out, made.filter(m => !m.why.ok), false]];
    $('#audiences').innerHTML = list.map(([title, people, ok]) => `<section class="aud${ok ? '' : ' out'}"><h3>${title} <span class="num">${people.length}</span></h3><ul>${people.map(({ p, why }) => `<li class="${p === who ? 'sel' : ''}"><b>${p.name}</b> ${why.short}${why.overruled ? ', yes overruled' : ''}</li>`).join('') || '<li>Nobody</li>'}</ul></section>`).join('');
  }
  build(); show();
}

/* 71 into 1 */
{
  const fig = $('#tangle'), svg = $('svg', fig), input = $('input', fig), N = 71, ns = 'http://www.w3.org/2000/svg';
  const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const lines = Array.from({ length: N }, (_, i) => { const p = document.createElementNS(ns, 'path'); svg.append(p); return { p, y: 6 + i * 348 / (N - 1), a: rnd(i) * 348 + 6, b: rnd(i + 99) * 348 + 6, c: rnd(i + 210) * 348 + 6, e: rnd(i + 333) * 348 + 6 }; });
  const bus = document.createElementNS(ns, 'path'); bus.setAttribute('class', 'bus'); bus.setAttribute('d', 'M340 180H860'); svg.append(bus);
  const mix = (a, b, t) => (a + (b - a) * t).toFixed(1);
  function put(v) {
    lines.forEach((l, i) => {
      const t = Math.min(1, Math.max(0, v * 1.5 - i / N * .5)), s = t * t * (3 - 2 * t), m = 180;
      const a = mix(l.a, m, s), b = mix(l.b, m, s), c = mix(l.c, m, s), e = mix(l.e, l.y, s);
      l.p.setAttribute('d', `M0 ${l.y.toFixed(1)}C150 ${l.y.toFixed(1)} 200 ${a} 340 ${a}S520 ${b} 600 ${b}S760 ${c} 860 ${c}S1050 ${e} 1200 ${e}`);
    }); fig.style.setProperty('--v', Math.max(0, (v - .7) / .3).toFixed(3));
  }
  let touched = false;
  input.addEventListener('input', () => { touched = true; put(input.value / 100); }); put(0);
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return; o.disconnect(); if (touched) return;
    if (still) { input.value = 100; return put(1); }
    const t0 = performance.now() + 1100;
    (function go(t) { if (touched) return; const v = Math.min(1, Math.max(0, (t - t0) / 2600)); input.value = v * 100; put(v); if (v < 1) requestAnimationFrame(go); })(performance.now());
  }, { threshold: .6 }).observe(svg);
}

/* The pipeline */
{
  const STAGES = [
    ['Brief', 'States the goal, what to reuse and what done looks like. Another pass attacks the plan before anyone builds it.'],
    ['Design', 'Interface work starts as a mockup. A separate agent reviews it against written design rules, on desktop and phone sizes.'],
    ['Build', 'One agent, one bounded task, its own copy of the code. It writes a test that fails first, then the change that makes it pass. Before asking for review it checks its own work, including a search for colours and sizes outside the design system.'],
    ['Test', 'The full test suite runs on throwaway machines, never on a laptop. A failure on the main branch comes before all other work.'],
    ['Review', 'A fresh agent that did not build the change tries to break it. If an earlier step could have caught what it finds, that step gets a new check. <strong>For consent and health data, three failed reviews stop the work until the design itself changes.</strong>'],
    ['Buyer panel', 'Five AI agents play the people who have to approve a purchase: security, marketing, data engineering, procurement and a competitor evaluation. They install the release and vote. All five have to say they would pay for a pilot. <strong>They are simulated, so they find problems. They don\'t prove demand.</strong>'],
    ['Staging', 'The exact release runs overnight on made-up data, through every nightly job. Agents walk the changed pages the next morning.'],
    ['Release', 'Ships with plain-language notes and a way back. Customers choose when to update.'],
  ];
  // [button, caught at, what happened, moved to, the new check]
  const PROBLEMS = [
    ['An export that ignores an opt-out', 4, 'The code looked right and its tests passed. The reviewer tried an opt-out in an order nobody had tested.', 3, 'generated sequences of opt-ins and opt-outs, in every order'],
    ['A button that breaks the design rules', 4, 'It worked, but it used a colour outside the design system. That fails review here.', 1, 'mockups may only use components and colours from the design system'],
    ['A speed claim nobody can check', 5, 'The data engineer on the panel could not reproduce the number, so the vote was no.', 0, 'every published number has to name the setup it was measured on'],
    ['A nightly backup that fails', 6, 'Everything passed during the day. The backup failed at night, before any customer had the release.', 3, 'a backup and restore test that runs on every change'],
  ];
  const pipe = $('#pipe'), list = $('.stages', pipe), token = $('.token', pipe), say = $('#pipesay'), detail = $('#stage-detail'), box = $('.problems', pipe);
  const learned = new Set(), replay = $('#replay'); let turn = 0, at = 0, now = 0;
  replay.addEventListener('click', () => { send(now); box.children[now].focus({ preventScroll: true }); });
  const show = k => { [...list.children].forEach((li, i) => li.firstChild.setAttribute('aria-pressed', String(i === k))); detail.innerHTML = `<h3>${STAGES[k][0]}</h3><p>${STAGES[k][1]}</p>`; };
  const move = k => { at = k; const li = list.children[k]; token.style.transform = `translate(${li.offsetLeft}px,${li.offsetTop}px)`; };
  STAGES.forEach(([name], k) => { const li = document.createElement('li'); li.innerHTML = `<button type="button"><span>${name}</span><small></small></button>`; li.firstChild.addEventListener('click', () => show(k)); list.append(li); });
  const wait = ms => new Promise(r => setTimeout(r, still ? 0 : ms));
  async function send(n) {
    now = n; const me = ++turn, [, first, story, earlier, check] = PROBLEMS[n], again = learned.has(n), stop = again ? earlier : first, lis = [...list.children];
    [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
    lis.forEach((li, i) => { const has = [...learned].some(p => PROBLEMS[p][3] === i); li.className = has ? 'learned' : ''; $('small', li).textContent = has ? 'Check added' : ''; }); replay.hidden = true;
    token.classList.remove('bad'); say.textContent = again ? 'The same problem, sent through again.' : 'On its way.';
    for (let k = 0; k <= stop; k++) { move(k); await wait(k ? 420 : 200); if (me !== turn) return; if (k < stop) lis[k].classList.add('done'); }
    lis[stop].classList.add('caught'); token.classList.add('bad'); show(stop);
    if (again) { say.textContent = `Caught at ${STAGES[stop][0]} this time, by the check added after the first run: ${check}.`; return; }
    say.textContent = `Caught at ${STAGES[stop][0]}. ${story}`; await wait(3200); if (me !== turn) return;
    learned.add(n); lis[earlier].classList.add('learned', 'fresh'); $('small', lis[earlier]).textContent = 'New check'; token.classList.remove('bad'); move(earlier); replay.hidden = false;
    say.textContent = `Caught at ${STAGES[stop][0]}. ${story} So ${STAGES[earlier][0]} gets a new check: ${check}.`;
  }
  PROBLEMS.forEach(([name], n) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => send(n)); box.append(b); });
  say.textContent = 'Eight steps from idea to release. Select any step to see what happens there.'; show(4); move(0);
  new ResizeObserver(() => move(at)).observe(pipe);
  if (!still) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (!turn) send(0); } }, { threshold: .6 }).observe(pipe);
}

/* Build system */
{
  const pools = $$('.pool'), size = [0, 28, 16, 16], CAP = 60, say = $('#say'), out = $('#outage');
  pools.forEach((p, k) => $('.slots', p).append(...Array.from({ length: size[k] }, () => document.createElement('i'))));
  let queue = [], run = [], spent = 0, done = 0, down = false, raf = 0, last = 0;
  const free = k => size[k] - run.filter(j => j.pool === k).length;
  function place() {
    while (queue.length) {
      const to = blood.place(free(1), down ? 0 : free(2), free(3), spent, CAP); if (!to) break;
      const used = new Set(run.filter(j => j.pool === to).map(j => j.slot)); let slot = 0; while (used.has(slot)) slot++;
      if (to > 1) spent++; run.push({ ...queue.shift(), pool: to, slot, boot: to > 1 ? .9 : .15, t: 0 });
    }
  }
  function paint() {
    $('.slots', pools[0]).innerHTML = '<i class="wait"></i>'.repeat(queue.length); $('.busy', pools[0]).textContent = queue.length ? `${queue.length} now.` : 'None now.';
    [1, 2, 3].forEach(k => { const c = $('.slots', pools[k]).children; for (const el of c) { el.className = ''; el.style.setProperty('--p', 0); } $('.busy', pools[k]).textContent = k === 2 && down ? 'Offline.' : `${size[k] - free(k)} of ${size[k]} busy.`; run.filter(j => j.pool === k).forEach(j => { c[j.slot].className = j.t < j.boot ? 'boot' : ''; c[j.slot].style.setProperty('--p', (j.t < j.boot ? 0 : Math.max(.12, (j.t - j.boot) / j.len)).toFixed(3)); }); });
    pools[2].classList.toggle('off', down);
    const rented = run.filter(j => j.pool > 1).length;
    say.textContent = !run.length && !queue.length ? (done ? `${done} jobs finished. ${spent} needed a rented machine, and all of those are gone now.` : 'Nothing is running, so nothing is rented.')
      : queue.length && spent >= CAP ? `Spending limit reached. ${queue.length} jobs wait for my own servers.`
      : `${run.length} jobs running, ${rented} of them on rented machines.${queue.length ? ` Every slot is busy, so ${queue.length} wait.` : ''}`;
  }
  function frame(t) {
    raf = 0; const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; run.forEach(j => j.t += dt);
    const before = run.length; run = run.filter(j => j.t < j.boot + j.len); done += before - run.length; place(); paint(); if (run.length || queue.length) go(); else spent = Math.min(spent, CAP);
  }
  const go = () => { raf ||= requestAnimationFrame(t => { if (t - last > 200) last = t; frame(t); }); };
  const push = () => {
    if (!run.length && !queue.length) { spent = done = 0; }
    for (let i = 0; i < 40 && queue.length < 48; i++) queue.push({ len: 1.6 + Math.random() * 3.4 }); place(); paint(); go();
  };
  $('#push').addEventListener('click', push);
  if (!still) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); if (!done && !run.length) push(); } }, { threshold: .5 }).observe($('#ci'));
  out.addEventListener('click', () => {
    down = !down; out.setAttribute('aria-pressed', String(down)); out.textContent = down ? 'Bring Alibaba back' : 'Take Alibaba offline';
    if (down) { const lost = run.filter(j => j.pool === 2); run = run.filter(j => j.pool !== 2); queue.unshift(...lost.map(j => ({ len: j.len }))); }
    place(); paint(); if (run.length || queue.length) go();
  });
  paint();
}

/* Agent view */
{
  const marks = $('#marks'), panel = $('#seen'), list = $('ol', panel), buttons = $$('[data-agent]'); let on = false, back = null;
  const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  function read() {
    return $$('a[href],button,input').filter(e => !panel.contains(e) && !e.closest('.skip') && e.getClientRects().length).map(el => {
      const r = el.getBoundingClientRect(), tag = el.getAttribute('role') || (el.type === 'range' ? 'slider' : el.tagName === 'A' ? 'link' : el.tagName.toLowerCase()), extra = ['aria-checked', 'aria-pressed', 'aria-selected'].filter(a => el.hasAttribute(a)).map(a => ` ${a.slice(5)}=${el.getAttribute(a)}`).join('') + (el.type === 'range' ? ` value=${el.value}` : '');
      const name = el.getAttribute('aria-label') || el.textContent.trim();
      return { el, tag, name, extra, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
    });
  }
  function draw() {
    if (!on) return; const items = read();
    marks.innerHTML = items.map((m, i) => `<div class="mark" style="left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px"><b>${i + 1}</b></div>`).join('');
    list.innerHTML = items.map((m, i) => `<li><button type="button" data-i="${i}">[${i + 1}] ${m.tag} <b>${esc(m.name)}</b>${m.extra}</button></li>`).join('');
    $('header p', panel).textContent = `What an agent needs from this page: ${items.length} controls, each with a role and a name it can act on.`;
    list.onmouseover = e => { $$('.hot', marks).forEach(m => m.classList.remove('hot')); const b = e.target.closest('button'); if (b) marks.children[b.dataset.i].classList.add('hot'); };
    list.onclick = e => { const b = e.target.closest('button'); if (b) items[b.dataset.i].el.scrollIntoView({ block: 'center' }); };
  }
  function toggle(v, from) {
    on = v; document.body.classList.toggle('agent', on); panel.hidden = !on; marks.innerHTML = ''; buttons.forEach(b => b.setAttribute('aria-pressed', String(on)));
    if (on) { back = from; draw(); $('#unsee').focus({ preventScroll: true }); } else back?.focus({ preventScroll: true });
  }
  buttons.forEach(b => b.addEventListener('click', () => toggle(!on, b)));
  $('#unsee').addEventListener('click', () => toggle(false)); addEventListener('keydown', e => { if (e.key === 'Escape' && on) toggle(false); });
  new ResizeObserver(draw).observe(document.body); document.addEventListener('click', e => { if (on && !panel.contains(e.target) && !e.target.closest('[data-agent]')) setTimeout(draw, 320); });
}

/* The same rules, offered to browser agents through WebMCP where the browser supports it */
{
  const tools = [
    { name: 'check_data_use', description: 'Check whether the invented sports app can use one of its people\'s data for something, and why.',
      inputSchema: { type: 'object', properties: { person: { type: 'string', enum: PEOPLE.map(p => p.name) }, use: { type: 'string', enum: USES.map(u => u.key) } }, required: ['person', 'use'] },
      execute: ({ person, use }) => { const p = PEOPLE.find(x => x.name === person), k = USES.findIndex(u => u.key === use); if (!p || k < 0) return 'Unknown person or use.'; const { ok, long } = explain(p, k); return JSON.stringify({ person, use, answer: ANSWERS[p.choices[k]], allowed: ok, reason: long }); } },
    { name: 'set_rule', description: 'Turn the switch for one purpose on or off and watch the flow at the top of the page change.',
      inputSchema: { type: 'object', properties: { purpose: { type: 'string', enum: KEYS }, on: { type: 'boolean' } }, required: ['purpose', 'on'] },
      execute: ({ purpose, on }) => { const k = KEYS.indexOf(purpose); if (k < 0) return 'Unknown purpose.'; setRule(k, !!on); return `${purpose} is now ${on ? 'on' : 'off'}.`; } },
    { name: 'get_experience', description: "Get Federico Brooks's roles, dates and results as text.", inputSchema: { type: 'object', properties: {} }, execute: () => $('.jobs').innerText },
  ];
  const context = document.modelContext || navigator.modelContext;
  if (context?.registerTool) for (const t of tools) try { await context.registerTool(t); } catch (e) { console.warn('WebMCP', t.name, e); }
}
