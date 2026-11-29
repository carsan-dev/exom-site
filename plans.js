(function () {
  'use strict';
  const choices = document.querySelector('[data-plan-choices]');
  const buttons = choices.querySelectorAll('[data-plan-choice]');
  const panels = [...document.querySelectorAll('[data-plan-family]')];
  const status = document.querySelector('[data-plan-status]');
  const families = document.querySelector('.plans-families');
  let current, onSelection;
  function selectPlan(family, transition = false) {
    const selected = family === 'base' ? 'base' : 'personalizado';
    const changed = current !== selected;
    const previousHeight = onSelection ? families.offsetHeight : 0;
    panels.forEach(panel => { panel.hidden = panel.id !== selected; });
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.planChoice === selected)));
    status.textContent = selected === 'base' ? 'Mostrando modalidades de EXOM Base.' : 'Mostrando modalidades del acompañamiento personalizado.';
    current = selected;
    if (changed && onSelection) onSelection(previousHeight, transition);
  }
  function selectFromHash() {
    if (location.hash === '#base' || location.hash === '#personalizado') selectPlan(location.hash.slice(1));
    if (location.hash === '#individuales') selectPlan('personalizado');
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    const family = button.dataset.planChoice;
    selectPlan(family, true);
    history.replaceState(null, '', '#' + family);
  }));
  document.querySelectorAll('[data-plan-link]').forEach(link => link.addEventListener('click', () => {
    selectPlan(link.getAttribute('href').slice(1));
  }));
  window.addEventListener('hashchange', selectFromHash);
  selectPlan(location.hash === '#base' ? 'base' : 'personalizado');
  choices.hidden = false;

  // Selection and all content stay usable if the optional motion assets fail.
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionButton = document.querySelector('#plans-motion');
  const indicator = document.querySelector('.plans-choice-indicator');
  const seen = new WeakSet();
  let paused = false, introduced = false, context, familyContext, heightTween, indicatorTween;

  function reveal(element, delay = 0) {
    if (seen.has(element)) return;
    gsap.from(element, {
      y: 24, opacity: 0, duration: .65, delay, ease: 'power3.out', clearProps: 'transform,opacity',
      scrollTrigger: { trigger: element, start: 'top 94%', once: true, onEnter: () => seen.add(element) }
    });
  }
  function revealCard(card, delay = 0, immediate = false) {
    if (!immediate && seen.has(card)) return;
    const curtain = card.querySelector('.plans-option-curtain');
    const content = [...card.children].filter(child => child !== curtain);
    gsap.timeline({
      delay,
      ...(immediate ? {} : { scrollTrigger: { trigger: card, start: 'top 94%', once: true } }),
      onComplete: () => seen.add(card)
    })
      .fromTo(curtain, { scaleY: 1 }, { scaleY: 0, duration: .75, ease: 'power4.inOut' }, 0)
      .from(content, { y: 22, duration: .8, stagger: .035, ease: 'power3.out', clearProps: 'transform' }, .08);
  }
  function revealFamily(transition = false) {
    familyContext?.revert();
    const panel = panels.find(item => item.id === current);
    familyContext = gsap.context(() => {
      const heading = panel.querySelector('.plans-family-heading');
      const cards = [...panel.querySelectorAll('.plans-option')];
      if (transition) {
        seen.add(heading);
        gsap.from(heading, { y: 16, opacity: 0, duration: .5, ease: 'power3.out', clearProps: 'transform,opacity' });
        cards.forEach((card, index) => revealCard(card, window.innerWidth > 850 ? index * .06 : 0, true));
      } else {
        reveal(heading);
        cards.forEach((card, index) => revealCard(card, window.innerWidth > 850 ? index * .06 : 0));
      }
    });
  }
  function moveIndicator(animate) {
    if (!context) return;
    const button = [...buttons].find(item => item.dataset.planChoice === current);
    indicatorTween?.kill();
    context.add(() => {
      indicatorTween = gsap.to(indicator, { x: button.offsetLeft, width: button.offsetWidth, duration: animate ? .35 : 0, ease: 'power3.out' });
    });
  }
  onSelection = (previousHeight, transition) => {
    if (!context) return;
    heightTween?.revert();
    revealFamily(transition);
    context.add(() => {
      if (transition) {
        heightTween = gsap.fromTo(families, { height: previousHeight, overflow: 'clip' }, {
          height: families.scrollHeight, duration: .4, ease: 'power3.inOut', clearProps: 'height,overflow',
          onComplete: () => ScrollTrigger.refresh()
        });
      }
    });
    moveIndicator(transition);
    ScrollTrigger.refresh();
  };
  function configure() {
    context?.revert();
    familyContext?.revert();
    context = familyContext = heightTween = indicatorTween = null;
    const active = !paused && !reduced.matches;
    document.body.dataset.plansMotion = active ? 'on' : 'off';
    motionButton.disabled = reduced.matches;
    motionButton.textContent = active ? 'Pausar efectos' : 'Sin efectos';
    motionButton.setAttribute('aria-pressed', String(!active));
    choices.classList.toggle('has-indicator', active);
    if (active) {
      context = gsap.context(() => {
        if (!introduced && window.scrollY < 40 && !location.hash) {
          gsap.timeline({ defaults: { ease: 'power3.out' } })
            .from('.plans-title-line>*', { yPercent: 110, duration: .85, stagger: .12 })
            .from('.plans-intro>p,.plans-intro>.text-link', { y: 16, opacity: 0, duration: .6, stagger: .08 }, .25);
        }
        gsap.to('.plans-mark', { y: 70, rotation: 8, ease: 'none', scrollTrigger: { trigger: '.plans-intro', start: 'top top', end: 'bottom top', scrub: .6 } });
        document.querySelectorAll('.plans-section-title,.plan-comparison-heading').forEach(element => reveal(element));
        document.querySelectorAll('[data-plan-compare-group]').forEach(group => {
          if (seen.has(group)) return;
          gsap.from(group.children, { opacity: .35, duration: .6, stagger: .045, clearProps: 'opacity', scrollTrigger: { trigger: group, start: 'top 94%', once: true, onEnter: () => seen.add(group) } });
        });
      });
      revealFamily();
      moveIndicator(false);
    }
    introduced = true;
    ScrollTrigger.refresh();
  }
  motionButton.addEventListener('click', () => { paused = !paused; configure(); });
  reduced.addEventListener('change', configure);
  window.addEventListener('resize', () => { heightTween?.revert(); heightTween = null; moveIndicator(false); });
  document.fonts.ready.then(() => { moveIndicator(false); ScrollTrigger.refresh(); });
  configure();
})();
