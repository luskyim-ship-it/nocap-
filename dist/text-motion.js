{
  const targets = [...document.querySelectorAll(
    '#hero .label, #hero h1, main section:not(#hero) h2, .product-cap-copy h3, .product-shape-copy h3, .product-valve-copy h3, #type .statement'
  )];
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const segmenter = new Intl.Segmenter(document.documentElement.lang, { granularity: 'grapheme' });
  const states = new Map(targets.map(element => [element, { visible: false }]));
  const heroCue = document.querySelector('.hero-scroll-cue-copy');
  const heroSpotlight = document.querySelector('.hero-spotlight-light');
  const heroHeadings = targets.filter(element => element.closest('#hero'));

  function syncHeroEntranceLayers() {
    const lastLetters = heroHeadings.map(heading => states.get(heading).assembly?.at(-1));
    if (!heroCue || lastLetters.some(animation => !animation)) return;

    Promise.all(lastLetters.map(animation => animation.ready)).then(() => {
      if (preference.matches || lastLetters.every(animation => animation.playState === 'finished' || animation.playState === 'idle')) return;
      const duration = 1650;
      const end = Math.max(...lastLetters.map(animation =>
        animation.startTime + animation.effect.getComputedTiming().endTime));
      const start = Math.min(...lastLetters.map(animation => animation.startTime));
      const spotlightEntrance = heroSpotlight.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: end - start, easing: 'ease-in-out', fill: 'both'
      });
      spotlightEntrance.startTime = start;
      const entrance = heroCue.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration, easing: 'ease-in-out', fill: 'both'
      });
      entrance.startTime = end - duration;
      Promise.all(heroHeadings.map(heading => {
        if (heading.dataset.assemblyComplete) return;
        return new Promise(resolve => heading.addEventListener('textassemblycomplete', resolve, { once: true }));
      })).then(() => {
        spotlightEntrance.cancel();
        entrance.cancel();
      });
    });
  }

  const floatFrames = Array.from({ length: 61 }, (_, index) => ({
    transform: `translateY(${4 * Math.sin(index * Math.PI * 2 / 60)}px)`
  }));

  function syncFloat(state) {
    if (!state.float) return;
    if (state.visible && !preference.matches && !document.hidden) state.float.play();
    else state.float.pause();
  }

  function syncAssembly(element, state) {
    const progress = Number(element.dataset.assemblyProgress);
    for (const animation of state.assembly) {
      animation.currentTime = progress * state.assemblyDuration;
    }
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
    const productHeading = element.closest('.product-copy-slot');
    const rearHeading = element.closest('.product-valve-copy')
      ? document.querySelector('.product-valve-rear h3') : null;
    if (rearHeading) rearHeading.replaceChildren(wrapper.cloneNode(true));
    const rearLetters = rearHeading?.querySelectorAll('.text-assembly-letter');
    state.assembly = letters.flatMap((letter, index) => {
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
      const timing = {
        duration: 1050, delay: index * 80,
        easing: productHeading ? 'cubic-bezier(0.33,0.15,0.32,1)' : 'cubic-bezier(0.16,1,0.3,1)',
        fill: 'both'
      };
      const layers = rearLetters ? [letter, rearLetters[index]] : [letter];
      return layers.map(layer => layer.animate(frames, timing));
    });

    if (productHeading) {
      state.assemblyDuration = 1050 + (letters.length - 1) * 80;
      state.assembly.forEach(animation => animation.pause());
      element.addEventListener('productcopyprogress', () => syncAssembly(element, state));
      syncAssembly(element, state);
      return;
    }

    const complete = () => {
      state.assembly.forEach(animation => animation.cancel());
      state.assembly = [];
      element.dataset.assemblyComplete = 'true';
      element.dispatchEvent(new Event('textassemblycomplete', { bubbles: true }));
    };
    Promise.all(state.assembly.map(animation => animation.finished)).then(complete);
    if (heroHeadings.includes(element)) syncHeroEntranceLayers();
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const state = states.get(target);
      state.visible = isIntersecting;
      if (isIntersecting && !target.closest('.product-copy-slot')) start(target);
      syncFloat(state);
    }
  });
  targets.forEach(element => {
    observer.observe(element);
    if (element.closest('.product-copy-slot')) {
      element.addEventListener('productcopyprogress', () => start(element));
      if (element.dataset.assemblyProgress !== undefined) start(element);
    }
    if (element.closest('#hero')) {
      const rect = element.getBoundingClientRect();
      states.get(element).visible = rect.bottom > 0 && rect.top < innerHeight;
      start(element);
    }
  });

  document.addEventListener('visibilitychange', () => states.forEach(syncFloat));
  window.addEventListener('resize', () => {
    for (const [element, state] of states) {
      if (!element.closest('.product-copy-slot')) state.assembly?.forEach(animation => animation.finish());
    }
  });
  preference.addEventListener('change', () => {
    for (const [element, state] of states) {
      if (element.closest('.product-copy-slot')) {
        if (preference.matches) state.assembly?.forEach(animation => { animation.currentTime = state.assemblyDuration; });
        else {
          start(element);
          if (state.assembly) syncAssembly(element, state);
        }
      } else if (preference.matches) state.assembly?.forEach(animation => animation.finish());
      else if (state.visible) start(element);
      syncFloat(state);
    }
  });
}
