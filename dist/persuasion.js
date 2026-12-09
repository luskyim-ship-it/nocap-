{
  const section = document.querySelector('.persuasion');
  const panel = section.querySelector('.persuasion-panel');
  const message = section.querySelector('.persuasion-message');
  const initial = section.querySelector('.persuasion-initial');
  const productView = document.querySelector('.product-view');
  const productStage = document.querySelector('.product-stage');
  const product = document.querySelector('#product');
  const groups = [...section.querySelectorAll('.persuasion-problem')];
  const milestones = [.08, .24, .40, .55];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const crossed = new Set();

  function finishResolution() {
    if (!section.classList.contains('is-resolving') || section.classList.contains('is-resolved')) return;
    const hadFocus = initial.contains(document.activeElement);
    message.removeAttribute('aria-hidden');
    if (hadFocus) message.focus({ preventScroll: true });
    initial.inert = true;
    section.classList.add('is-resolved');
  }

  function crossOut(group) {
    if (crossed.has(group)) return;
    crossed.add(group);
    group.classList.add('is-crossed');
    const answer = group.querySelector('.persuasion-answer');
    answer.removeAttribute('aria-hidden');
    group.querySelector('button').setAttribute('aria-describedby', answer.id);

    if (crossed.size === groups.length) {
      section.classList.add('is-resolving');
      if (motion.matches) finishResolution();
    }
  }

  for (const group of groups) {
    const trigger = group.querySelector('.persuasion-trigger');
    trigger.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') crossOut(group);
    });
    trigger.addEventListener('focus', () => {
      if (trigger.matches(':focus-visible')) crossOut(group);
    });
    trigger.addEventListener('click', () => crossOut(group));
  }

  message.addEventListener('transitionend', event => {
    if (event.target === message && event.propertyName === 'opacity') finishResolution();
  });
  motion.addEventListener('change', () => {
    if (motion.matches) finishResolution();
  });

  function updatePersuasion() {
    if (product.hidden) return;
    const bounds = section.getBoundingClientRect();
    const scene = panel.getBoundingClientRect();
    const incoming = bounds.top > 0 && bounds.top < window.innerHeight;
    // Keep the paper stationary in the viewport while the two scenes cross the fold.
    const handoff = incoming && productView.getBoundingClientRect().bottom >= bounds.top - 1;
    const entry = handoff ? Math.max(0, scene.top) : 0;
    const outgoing = handoff ? Math.max(0, -productStage.getBoundingClientRect().top) : 0;
    section.style.setProperty('--persuasion-paper-entry', entry + 'px');
    productStage.style.setProperty('--product-paper-handoff', outgoing + 'px');
    section.classList.toggle('is-pinned', scene.top <= 1 && scene.bottom >= window.innerHeight - 1);

    const travel = Math.max(1, bounds.height - scene.height);
    const progress = Math.max(0, -bounds.top / travel);
    for (let index = 0; index < milestones.length; index++) {
      if (progress < milestones[index]) break;
      crossOut(groups[index]);
    }
  }

  window.addEventListener('scroll', updatePersuasion, { passive: true, capture: true });
  window.addEventListener('resize', updatePersuasion);
  updatePersuasion();
}
