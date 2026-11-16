'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const html = read('planes.html');
const home = read('index.html');
const text = value => value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// Owner-approved prices must agree across cards, landing and comparison.
const rates = [
  ['personal-complete', '199,99 €', '/ mes'],
  ['personal-training', '119,90 €', '/ mes'],
  ['personal-nutrition', '119,90 €', '/ mes'],
  ['base-complete', '39,99 €', '/ mes'],
  ['base-training', '24,90 €', '/ mes'],
  ['base-nutrition', '24,90 €', '/ mes']
];
const cards = [...html.matchAll(/<article[^>]*data-plan="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
assert.deepEqual(cards.map(card => card[1]), rates.map(rate => rate[0]), 'The combined option leads the reading order in each family');
for (const family of ['personalizado', 'base']) {
  const panel = html.match(new RegExp('<section[^>]*id="' + family + '"[^>]*>([\\s\\S]*?)</section>'))[1];
  const options = panel.match(/<div class="plans-options">([\s\S]*?)<\/article>\s*<\/div>/)[1];
  assert.equal((options.match(/<article\b/g) || []).length, 3, 'Each family shares one three-card grid');
  assert.equal((options.match(/plans-option-featured/g) || []).length, 1, 'Only the combined option is highlighted');
  const featured = options.match(/<article class="plans-option plans-option-featured"[^>]*data-plan="([^"]+)"[^>]*>([\s\S]*?)<\/article>/);
  assert.ok(featured[1].endsWith('-complete') && featured[2].includes('<a class="button"'), 'The combined option owns the primary action');
}
for (const [id, price, period] of rates) {
  const card = cards.find(card => card[1] === id)[2];
  assert.equal(text(card.match(/<p class="plans-price">([\s\S]*?)<\/p>/)[1]), price + ' ' + period);
  assert.ok(card.includes('href="index.html#solicitud"'), 'Options lead to the existing application');
}
assert.ok(home.includes('<strong>24,90 €</strong><span>/ mes</span>'), 'Base entry price agrees with its training modality');
assert.ok(html.includes('desde 24,90 €/mes.'), 'The Base alternative agrees with its entry price');
const cents = new Map(rates.map(([id, price]) => [id, Math.round(Number(price.replace(' €', '').replace(',', '.')) * 100)]));
for (const family of ['personal', 'base']) {
  const separate = cents.get(family + '-training') + cents.get(family + '-nutrition');
  const bundle = cents.get(family + '-complete');
  const percentage = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format((separate - bundle) / separate * 100);
  const reference = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(separate / 100);
  const card = cards.find(card => card[1] === family + '-complete')[2];
  assert.ok(card.includes('Ahorras un ' + percentage + ' %'), 'Savings use current individual prices over the same period');
  assert.ok(card.includes('Por separado: <s>' + reference + ' €</s> / mes'));
}
const flagship = home.match(/<article class="plans-summary plans-summary-primary">([\s\S]*?)<\/article>/)[1];
assert.equal(text(flagship.match(/<div class="plans-price">([\s\S]*?)<\/div>/)[1]), '199,99 € / mes', 'The flagship price belongs to complete coaching, not nutrition alone');
assert.ok(!home.includes('99,90') && !home.includes('119,90'), 'Individual prices belong in the secondary catalogue section');
assert.ok(html.indexOf('data-plan="personal-complete"') < html.indexOf('id="individuales"'));
assert.ok(flagship.includes('planes.html#individuales') && flagship.includes('acompañamiento completo'));
const comparison = html.match(/<table[\s\S]*?<\/table>/)[0];
assert.ok(comparison.indexOf('PERSONALIZADO') < comparison.indexOf('BASE'));
assert.deepEqual([...comparison.matchAll(/<td class="plan-compare-price">([\s\S]*?)<\/td>/g)].map(match => text(match[1])), ['199,99 € al mes. También 6 meses y 1 año.', '39,99 € al mes', '119,90 € al mes', '24,90 € al mes', '119,90 € al mes', '24,90 € al mes']);
const individualRows = [...comparison.matchAll(/<tr class="plan-individual">([\s\S]*?)<\/tr>/g)];
assert.equal(individualRows.length, 3);
for (const [, row] of individualRows) {
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1]);
  assert.ok(cells[0].includes('plan-included') && cells[1].includes('plan-not-included'), 'Only Personalized offers individual coaching');
}
assert.ok(comparison.includes('Guías educativas y ejemplos') && comparison.includes('Programa estructurado en PDF'));
assert.ok(html.includes('sin dieta individualizada') && html.includes('no implica respuesta inmediata'));
assert.ok(html.includes('<dt>Mensual</dt><dd><strong>199,99 € al mes.</strong>'), 'Complete coaching can be purchased monthly');
assert.ok(!/\/ 3 meses|por 3 meses|<dt>3 meses<\/dt>/.test(home + html), 'The monthly offer replaces the quarterly package');
for (const payment of ['1.150 € en un pago', '1.200 € en total', '600 € (primer y tercer mes)', 'tres cuotas mensuales de 400 €', '2.000 € en un pago', '2.100 € en total', '1.050 € (primer y tercer mes)', 'cuatro cuotas mensuales de 525 €']) assert.ok(html.includes(payment), payment);

const support = read('support.html');
const header = value => value.match(/<header class="header">[\s\S]*?<\/header>/)[0].replace(/ aria-current="page"/g, '').replace(/<button[^>]*id="plans-motion"[^>]*>[^<]*<\/button>/, '');
const footer = value => value.match(/<footer>[\s\S]*?<\/footer>/)[0].replace(/ aria-current="page"/g, '');
assert.equal(header(html), header(support), 'Reuse the real shared header, with the same optional motion control as the other animated pages');
assert.equal(footer(html), footer(support), 'Reuse the real shared footer');
assert.ok(!/<(?:form|input|iframe)\b/.test(html), 'No new submission flow');
assert.ok(html.includes('id="base" data-plan-family aria-labelledby="base-title" hidden'));
assert.ok(!html.match(/<section[^>]+id="personalizado"[^>]*>/)[0].includes('hidden'));
assert.ok(html.includes('<noscript><style>#base[hidden]{display:block!important;'), 'Both services readable without JavaScript');
assert.ok(html.includes('data-plan-choices hidden'), 'Hide inactive controls before JavaScript');
const faq = home.match(/<details><summary>¿Cuánto cuesta EXOM[\s\S]*?<\/details>/)[0];
assert.ok(faq.includes('199,99 € al mes'), 'The price FAQ agrees with the monthly offer');
assert.ok(faq.includes('href="planes.html"') && text(faq).length < 430, 'Short FAQ links to full catalogue');
const faqSection = home.slice(home.indexOf('<div class="faq-list">'), home.indexOf('<section class="section application"'));
const questions = [...faqSection.matchAll(/<details[^>]*>[\s\S]*?<\/details>/g)].map(match => match[0]);
assert.equal(questions.length, 5);
assert.ok(questions[0].startsWith('<details open><summary>¿Cómo funciona el seguimiento'));
assert.equal(questions.filter(question => question.includes('<details open>')).length, 1, 'Only the follow-up FAQ is open by default');
assert.equal(questions.at(-1), faq, 'Price FAQ follows practical questions instead of repeating the offer immediately');
for (const anchor of ['base', 'personalizado', 'comparativa']) assert.ok(home.includes('href="planes.html#' + anchor + '"'));

function start(hash = '') {
  const events = {};
  const buttons = ['personalizado', 'base'].map(family => ({
    dataset: { planChoice: family }, attrs: {},
    setAttribute(key, value) { this.attrs[key] = value; },
    addEventListener(type, handler) { this[type] = handler; }
  }));
  const panels = ['personalizado', 'base'].map(id => ({ id, hidden: id === 'base' }));
  const choices = { hidden: true, querySelectorAll: () => buttons };
  const status = { textContent: '' };
  const links = ['base', 'personalizado'].map(family => ({
    getAttribute: () => '#' + family,
    addEventListener(type, handler) { this[type] = handler; }
  }));
  const location = { hash };
  vm.runInNewContext(read('plans.js'), {
    document: {
      querySelector: selector => selector === '[data-plan-choices]' ? choices : status,
      querySelectorAll: selector => selector === '[data-plan-family]' ? panels : links
    },
    window: { addEventListener: (type, handler) => { events[type] = handler; } },
    location, history: { replaceState: (_state, _title, url) => { location.hash = url; } }
  });
  const selected = expected => {
    assert.equal(panels.filter(panel => !panel.hidden).length, 1, 'Exactly one family visible');
    assert.equal(panels.find(panel => !panel.hidden).id, expected);
    for (const button of buttons) assert.equal(button.attrs['aria-pressed'], String(button.dataset.planChoice === expected));
    assert.equal(choices.hidden, false);
    assert.ok(status.textContent.length > 0);
  };
  return { buttons, links, location, events, selected };
}
for (const hash of ['', '#personalizado', '#individuales', '#comparativa', '#unknown']) start(hash).selected('personalizado');
start('#base').selected('base');
const page = start();
page.buttons[1].click(); page.selected('base'); assert.equal(page.location.hash, '#base');
page.buttons[0].click(); page.selected('personalizado'); assert.equal(page.location.hash, '#personalizado');
page.links[0].click(); page.selected('base');
page.links[1].click(); page.selected('personalizado');
page.location.hash = '#base'; page.events.hashchange(); page.selected('base');
page.location.hash = '#comparativa'; page.events.hashchange(); page.selected('base');
page.location.hash = '#individuales'; page.events.hashchange(); page.selected('personalizado');
page.location.hash = '#personalizado'; page.events.hashchange(); page.selected('personalizado');
for (const file of ['planes.html', 'plans.css', 'plans.js', 'plans-checks.cjs']) assert.ok(!read(file).includes('\r'), file + ' uses LF');
const homePlans = home.slice(home.indexOf('<section class="section plans-home"'), home.indexOf('<section class="section faq"'));
assert.ok(!homePlans.includes('↗') && homePlans.includes('>Comparar planes</a>'), 'Plan links use plain labels without decorative arrows');
assert.ok(homePlans.includes('<p>Todos los precios incluyen IVA.</p>'), 'VAT is a separate note');

// Exercise the controller with an explicit animation-lifecycle spy; visual motion is checked in-browser.
function motionPage(reducedMotion = false, hash = '') {
  const events = {}, live = new Set(), contexts = [], calls = [];
  let owner;
  const node = () => ({ attrs: {}, setAttribute(key, value) { this.attrs[key] = value; }, addEventListener(type, handler) { this[type] = handler; } });
  const buttons = ['personalizado', 'base'].map((name, index) => Object.assign(node(), { dataset: { planChoice: name }, offsetLeft: index * 140, offsetWidth: 110 }));
  const panels = ['personalizado', 'base'].map(id => {
    const heading = {}, cards = Array.from({ length: 3 }, () => {
      const curtain = {}, copy = {}, price = {};
      return { children: [curtain, copy, price], querySelector: () => curtain };
    });
    return { id, hidden: id === 'base', querySelector: () => heading, querySelectorAll: () => cards };
  });
  const classes = new Set();
  const choices = { hidden: true, querySelectorAll: () => buttons, classList: { toggle(name, enabled) { enabled ? classes.add(name) : classes.delete(name); } } };
  const families = { offsetHeight: 900, scrollHeight: 800 };
  const control = node(), status = {}, indicator = {}, body = { dataset: {} };
  const preference = Object.assign(node(), { matches: reducedMotion });
  const links = ['base', 'personalizado'].map(id => Object.assign(node(), { getAttribute: () => '#' + id }));
  const headings = [{}, {}], groups = [{ children: [{}, {}] }, { children: [{}, {}] }, { children: [{}, {}] }];
  function animate(target, vars, from) {
    const tween = { target, vars, from, kill() { live.delete(this); }, revert() { live.delete(this); } };
    live.add(tween); owner?.animations.push(tween); calls.push(tween);
    return tween;
  }
  const gsap = {
    registerPlugin() {},
    from: (target, vars) => animate(target, vars),
    to: (target, vars) => animate(target, vars),
    fromTo: (target, from, vars) => animate(target, vars, from),
    timeline() { return { from(target, vars) { animate(target, vars); return this; }, fromTo(target, from, vars) { animate(target, vars, from); return this; } }; },
    context(callback) {
      const context = { animations: [], reverted: false, add(fn) { const previous = owner; owner = this; fn(); owner = previous; }, revert() { this.reverted = true; this.animations.forEach(tween => tween.revert()); } };
      contexts.push(context); context.add(callback); return context;
    }
  };
  const selectors = { '[data-plan-choices]': choices, '[data-plan-status]': status, '.plans-families': families, '#plans-motion': control, '.plans-choice-indicator': indicator };
  const location = { hash };
  const window = { gsap, ScrollTrigger: { refresh() {} }, innerWidth: 1440, scrollY: 0, matchMedia: () => preference, addEventListener: (name, handler) => { events[name] = handler; } };
  vm.runInNewContext(read('plans.js'), {
    window, location, history: { replaceState(_state, _title, value) { location.hash = value; } },
    document: {
      body, fonts: { ready: { then(callback) { events.fonts = callback; } } },
      querySelector: selector => selectors[selector],
      querySelectorAll: selector => ({ '[data-plan-family]': panels, '[data-plan-link]': links, '.plans-section-title,.plan-comparison-heading': headings, '[data-plan-compare-group]': groups })[selector]
    }
  });
  return { events, live, contexts, calls, panels, buttons, families, control, preference, body, classes, links };
}
const moving = motionPage();
assert.equal(moving.body.dataset.plansMotion, 'on');
assert.equal(moving.control.attrs['aria-pressed'], 'false');
assert.ok(moving.classes.has('has-indicator'));
assert.equal(moving.calls.filter(tween => tween.target === '.plans-title-line>*').length, 1);
for (const index of [1, 0, 1, 0, 1]) {
  moving.buttons[index].click();
  assert.equal(moving.panels.filter(panel => !panel.hidden).length, 1);
  assert.equal(moving.panels.find(panel => !panel.hidden).id, index ? 'base' : 'personalizado');
  assert.equal([...moving.live].filter(tween => tween.target === moving.families).length, 1, 'Rapid changes cancel the previous height transition');
  assert.equal(moving.contexts.filter(context => !context.reverted).length, 2, 'Only the global context and current family remain active');
}
moving.events.resize();
assert.equal([...moving.live].filter(tween => tween.target === moving.families).length, 0, 'Resize releases the fixed panel height');
moving.control.click();
assert.equal(moving.live.size, 0, 'Pausing reverts every pending animation, including rapid selection transitions');
assert.equal(moving.body.dataset.plansMotion, 'off');
assert.equal(moving.control.attrs['aria-pressed'], 'true');
moving.buttons[0].click(); assert.equal(moving.panels[0].hidden, false);
assert.equal(moving.live.size, 0, 'Selection remains instant while effects are paused');
moving.control.click();
assert.equal(moving.calls.filter(tween => tween.target === '.plans-title-line>*').length, 1, 'Resuming never replays the opening');
moving.preference.matches = true; moving.preference.change();
assert.equal(moving.live.size, 0, 'Changing OS preference cancels all active effects');
assert.equal(moving.control.disabled, true);
moving.buttons[1].click(); assert.equal(moving.panels[1].hidden, false);
moving.preference.matches = false; moving.preference.change();
assert.equal(moving.body.dataset.plansMotion, 'on');
moving.control.click();
assert.equal(moving.live.size, 0);
const reducedPage = motionPage(true, '#base');
assert.equal(reducedPage.live.size, 0, 'Reduced motion starts without any animation');
assert.equal(reducedPage.panels[1].hidden, false);
const anchored = motionPage(false, '#comparativa');
assert.ok(!anchored.calls.some(tween => tween.target === '.plans-title-line>*'), 'Deep links skip the opening');
anchored.control.click();
console.log('PASS: motion lifecycle spy covers rapid switching, pause/resume, reduced motion, deep links and resize without disabling selection.');
const app = read('app.js');
const homeMotionFactory = app.slice(app.indexOf('function setupPlansMotion()'), app.indexOf('\nfunction setupFormationMotion()'));
assert.ok(homeMotionFactory, 'Landing owns an explicit plans animation');
const motionSetup = app.slice(app.indexOf('function configureMotion()'), app.indexOf("motionButton.addEventListener('click'"));
assert.ok(motionSetup.indexOf('if (paused)') < motionSetup.indexOf('setupPlansMotion();'));
assert.ok(motionSetup.slice(motionSetup.indexOf('motionContext = gsap.context')).includes('setupPlansMotion();'), 'Plans participate in the landing pause/reduced-motion cleanup');
for (const width of [1440, 412]) {
  const copy = { getBoundingClientRect: () => ({ bottom: 200 }) };
  const summaries = [800, 1000].map(bottom => {
    const curtain = {}, content = {};
    return { children: [curtain, content], querySelector: () => curtain, getBoundingClientRect: () => ({ bottom }) };
  });
  const rule = {}, calls = [], timelines = [], revealedPlans = new WeakSet();
  const section = { querySelector: selector => selector.includes('> p') ? copy : rule, querySelectorAll: () => summaries };
  const fixture = vm.createContext({
    innerWidth: width, revealedPlans, document: { querySelector: () => section },
    gsap: {
      from(target, vars) { calls.push({ target, vars }); },
      timeline(options) {
        const timeline = { options, steps: [], fromTo(target, from, vars, at) { this.steps.push({ target, from, vars, at }); return this; }, from(target, vars, at) { this.steps.push({ target, vars, at }); return this; } };
        timelines.push(timeline); return timeline;
      }
    }
  });
  vm.runInContext(homeMotionFactory, fixture);
  fixture.setupPlansMotion();
  assert.deepEqual(calls.map(call => call.target), [rule, copy]);
  assert.equal(timelines.length, 2, 'Each offer reveals when it enters, including on mobile');
  timelines.forEach((timeline, index) => {
    assert.equal(timeline.options.scrollTrigger.trigger, summaries[index]);
    assert.equal(timeline.options.scrollTrigger.once, true);
    assert.equal(timeline.steps[0].from.scaleY, 1);
    assert.equal(timeline.steps[0].vars.scaleY, 0, 'Cover retracts completely');
    assert.ok(!timeline.steps.some(step => 'opacity' in step.vars), 'Prices do not fade or morph');
    timeline.options.onComplete();
  });
  calls[1].vars.onComplete();
  calls.length = 0;
  timelines.length = 0;
  fixture.setupPlansMotion();
  assert.equal(timelines.length, 0, 'Resuming effects does not cover already-read pricing cards');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].target, rule);
}
console.log('PASS: complete coaching is the flagship; landing animations cover both cards and share the existing pause/reduced-motion lifecycle.');
console.log('PASS: six approved prices, comparison/payments, real shell, short FAQ, Personalized default, Base deep link and accessible selector state.');
