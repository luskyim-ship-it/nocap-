{
  const targets = [...document.querySelectorAll(
    '#hero .label, #hero h1, main section:not(#hero) h2, .product-cap-copy h3, .product-shape-copy h3, .product-valve-copy h3, #type .statement'
  )];
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const segmenter = new Intl.Segmenter(document.documentElement.lang, { granularity: 'grapheme' });
  const control = document.createElement('button');
  control.className = 'text-motion-toggle';
  control.type = 'button';
  control.textContent = '텍스트 움직임 일시 정지';
  control.hidden = preference.matches;
  document.body.append(control);

  let paused = false;
  const states = new Map(targets.map(element => [element, { visible: false }]));
  const floatFrames = Array.from({ length: 61 }, (_, index) => ({
    transform: `translateY(${4 * Math.sin(index * Math.PI * 2 / 60)}px)`
  }));

  function syncFloat(state) {
    if (!state.float) return;
    if (state.visible && !paused && !preference.matches && !document.hidden) state.float.play();
    else state.float.pause();
  }

  function start(element) {
    const state = states.get(element);
    if (state.started || preference.matches) return;
    state.started = true;

    const wrapper = document.createElement('span');
    wrapper.className = 'text-float';
    wrapper.append(...element.childNodes);
    element.append(wrapper);

    const walker = document.createTreeWalker(wrapper, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    const letters = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    for (const node of textNodes) {
      const parts = document.createDocumentFragment();
      for (const word of node.data.split(/(\s+)/u)) {
        if (!word.trim()) {
          parts.append(word);
          continue;
        }
        const group = document.createElement('span');
        group.className = 'text-assembly-word';
        for (const { segment } of segmenter.segment(word)) {
          const letter = document.createElement('span');
          letter.className = 'text-assembly-letter';
          letter.textContent = segment;
          group.append(letter);
          letters.push(letter);
        }
        parts.append(group);
      }
      node.replaceWith(parts);
    }
    if (!letters.length) return;

    if (!element.closest('#product')) {
      state.float = wrapper.animate(floatFrames, { duration: 4500, iterations: Infinity });
      syncFloat(state);
    }
    state.assembly = letters.map((letter, index) => {
      const x = (Math.random() * 2 - 1) * 90;
      const y = (Math.random() * 2 - 1) * 5;
      const z = -Math.random() * 170;
      const bend = (Math.random() * 2 - 1) * 30;
      const frames = Array.from({ length: 13 }, (_, step) => {
        const progress = step / 12;
        const remaining = 1 - progress;
        const curve = 4 * progress * remaining * bend;
        return {
          opacity: progress,
          transform: `translate3d(${x * remaining}px, ${y * remaining + curve}px, ${z * remaining}px)
            rotateY(${10 * remaining}deg) rotateZ(0deg) scale(${0.6 + 0.4 * progress})`
        };
      });
      return letter.animate(frames, {
        duration: 1050, delay: index * 80, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'both'
      });
    });

    const complete = () => {
      state.assembly.forEach(animation => animation.cancel());
      state.assembly = [];
      element.dataset.assemblyComplete = 'true';
      element.dispatchEvent(new Event('textassemblycomplete', { bubbles: true }));
    };
    Promise.all(state.assembly.map(animation => animation.finished)).then(complete);
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const state = states.get(target);
      state.visible = isIntersecting;
      if (isIntersecting) start(target);
      syncFloat(state);
    }
  });
  targets.forEach(element => {
    observer.observe(element);
    if (element.closest('#hero')) {
      const rect = element.getBoundingClientRect();
      states.get(element).visible = rect.bottom > 0 && rect.top < innerHeight;
      start(element);
    }
  });

  control.addEventListener('click', () => {
    paused = !paused;
    control.textContent = paused ? '텍스트 움직임 재생' : '텍스트 움직임 일시 정지';
    states.forEach(syncFloat);
  });
  document.addEventListener('visibilitychange', () => states.forEach(syncFloat));
  window.addEventListener('resize', () => {
    states.forEach(state => state.assembly?.forEach(animation => animation.finish()));
  });
  preference.addEventListener('change', () => {
    control.hidden = preference.matches;
    for (const [element, state] of states) {
      if (preference.matches) state.assembly?.forEach(animation => animation.finish());
      else if (state.visible) start(element);
      syncFloat(state);
    }
  });
}
