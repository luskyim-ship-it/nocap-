(() => {
  const link = document.querySelector(".concern-next");
  const source = link.closest(".perspective");
  const target = document.getElementById(link.hash.slice(1));
  const frame = target.querySelector(".survey-frame");
  const analysis = frame.querySelector(".survey-analysis");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let running = false;

  const px = value => value + "px";
  const mix = (start, end, amount) => start + (end - start) * amount;

  function progress(elapsed, start, end) {
    const x = Math.max(0, Math.min(1, (elapsed - start) / (end - start)));
    if (x === 0 || x === 1) return x;
    // Invert the time axis of cubic-bezier(.22, 1, .36, 1).
    let low = 0;
    let high = 1;
    for (let i = 0; i < 12; i++) {
      const t = (low + high) / 2;
      const u = 1 - t;
      if (3 * u * u * t * .22 + 3 * u * t * t * .36 + t ** 3 < x) low = t;
      else high = t;
    }
    return 1 - (1 - (low + high) / 2) ** 3;
  }

  function destinationScroll() {
    const top = window.scrollY + target.getBoundingClientRect().top;
    const max = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    return Math.max(0, Math.min(top, max));
  }

  function arrive() {
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    window.scrollTo({ top: destinationScroll(), behavior: "instant" });
    (frame.querySelector(".survey-question") ?? target).focus({ preventScroll: true });
  }

  function makeShell() {
    const shell = document.createElement("div");
    shell.className = "survey-morph";
    shell.setAttribute("aria-hidden", "true");
    const [form, panel, edge, label] = ["form", "analysis", "edge", "label"].map(name => {
      const element = document.createElement("div");
      element.className = "survey-morph-" + name;
      shell.append(element);
      return element;
    });
    label.textContent = link.textContent.trim();
    return { shell, form, panel, edge, label };
  }

  link.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (running) return;
    if (motion.matches || !CSS.supports("clip-path", "inset(0)")) {
      arrive();
      return;
    }

    running = true;
    const lock = new AbortController();
    const startScroll = window.scrollY;
    const initial = link.getBoundingClientRect();
    const buttonStyle = getComputedStyle(link);
    const initialFill = buttonStyle.backgroundColor;
    const startingCorner = buttonStyle.backgroundSize.split(",")[0].trim().replace(/\s+1px$/, "");
    const wasInert = target.inert;
    const { shell, form, panel, edge, label } = makeShell();
    let raf;
    const started = performance.now();

    function finish(shouldArrive = true) {
      cancelAnimationFrame(raf);
      lock.abort();
      shell.remove();
      source.classList.remove("is-opening-survey");
      target.classList.remove("is-opening-survey", "is-survey-arrived");
      for (const name of ["--survey-source-opacity", "--survey-source-shift"]) source.style.removeProperty(name);
      for (const name of ["--survey-background", "--survey-reveal", "--survey-mask"]) target.style.removeProperty(name);
      target.inert = wasInert;
      running = false;
      if (shouldArrive) arrive();
    }

    function paint(elapsed) {
      const movement = progress(elapsed, 0, 800);
      const destination = destinationScroll();
      window.scrollTo({ top: mix(startScroll, destination, movement), behavior: "instant" });
      const actualScroll = window.scrollY;
      const end = frame.getBoundingClientRect();
      const analysisRect = analysis.getBoundingClientRect();
      const stacked = analysisRect.top > end.top + 2;
      const size = stacked ? analysisRect.height / end.height : analysisRect.width / end.width;
      const edgeFill = progress(elapsed, 0, 200);
      const formation = progress(elapsed, 450, 950);
      const departure = progress(elapsed, 40, 620);
      const reveal = progress(elapsed, 800, 1200);

      shell.classList.toggle("is-stacked", stacked);
      shell.style.left = px(mix(initial.left, end.left, movement));
      shell.style.top = px(mix(initial.top, end.top + actualScroll - destination, movement));
      shell.style.width = px(mix(initial.width, end.width, movement));
      shell.style.height = px(mix(initial.height, end.height, movement));
      shell.style.setProperty("--survey-morph-fill", initialFill);
      shell.style.setProperty("--survey-analysis-size", size * 100 + "%");
      shell.style.setProperty("--survey-corners", `calc(${startingCorner} * ${1 - edgeFill} + ${50.25 * edgeFill}%)`);
      form.style.opacity = progress(elapsed, 450, 800);
      panel.style.opacity = progress(elapsed, 540, 880);
      panel.style.transform = (stacked ? "scaleY(" : "scaleX(") + formation + ")";
      edge.style.opacity = 1 - progress(elapsed, 720, 950) * .55;
      label.style.opacity = 1 - edgeFill;
      shell.style.opacity = 1 - progress(elapsed, 800, 960);
      source.style.setProperty("--survey-source-opacity", 1 - departure);
      source.style.setProperty("--survey-source-shift", px(-14 * departure));
      target.style.setProperty("--survey-background", progress(elapsed, 150, 900) * 100 + "%");
      target.style.setProperty("--survey-reveal", reveal);
      target.style.setProperty("--survey-mask", (1 - reveal) * 9 + "%");
      target.classList.toggle("is-survey-arrived", elapsed >= 800);
    }

    function advance(time) {
      try {
        const elapsed = time - started;
        paint(elapsed);
        if (elapsed < 1200) raf = requestAnimationFrame(advance);
        else finish();
      } catch {
        finish();
      }
    }

    try {
      document.body.append(shell);
      source.classList.add("is-opening-survey");
      target.classList.add("is-opening-survey");
      target.inert = true;
      const capture = { capture: true, passive: false, signal: lock.signal };
      const block = event => event.preventDefault();
      for (const type of ["click", "wheel", "touchmove"]) window.addEventListener(type, block, capture);
      window.addEventListener("keydown", event => {
        if (["Tab", " ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) block(event);
      }, capture);
      window.addEventListener("popstate", () => finish(false), { signal: lock.signal });
      motion.addEventListener("change", () => finish(), { signal: lock.signal });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) finish();
      }, { signal: lock.signal });
      paint(0);
      raf = requestAnimationFrame(advance);
    } catch {
      finish();
    }
  });
})();
