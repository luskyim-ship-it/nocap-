(() => {
  const hero = document.querySelector(".hero");
  const link = hero.querySelector(".hero-cta");
  const water = [...hero.querySelectorAll(".hero-water")];
  const target = document.getElementById("brand-perspective");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const svgNamespace = "http://www.w3.org/2000/svg";
  let running = false;

  const range = (time, start, end) => Math.max(0, Math.min(1, (time - start) / (end - start)));
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  function svg(name, attributes) {
    const element = document.createElementNS(svgNamespace, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }

  function capture(element) {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const matrix = new DOMMatrixReadOnly(style.transform);
    const fit = Number(style.getPropertyValue("--water-fit-scale")) || 1;
    const parentFilter = getComputedStyle(element.parentElement).filter;
    return {
      x: (rect.left + rect.right) / 2,
      y: (rect.top + rect.bottom) / 2,
      radius: element.offsetWidth / 2 * fit,
      angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI,
      scaleX: Math.hypot(matrix.a, matrix.b) / fit,
      scaleY: Math.hypot(matrix.c, matrix.d) / fit,
      opacity: Number(style.opacity),
      image: style.backgroundImage,
      size: style.backgroundSize,
      filter: [style.filter, parentFilter].filter(value => value !== "none").join(" "),
    };
  }

  function buildPortal() {
    const layer = document.createElement("div");
    layer.className = "hero-portal";
    layer.setAttribute("aria-hidden", "true");
    const textureGroup = document.createElement("div");
    textureGroup.className = "portal-textures";
    const fluid = svg("svg", { class: "portal-fluid" });
    const defs = svg("defs", {});
    const clip = svg("clipPath", { id: "truvie-portal-silhouette", clipPathUnits: "userSpaceOnUse" });
    const circles = [svg("circle", {}), svg("circle", {})];
    const join = svg("path", {});
    const expansion = svg("circle", { r: 0 });
    clip.append(...circles, join, expansion);
    const gradient = svg("linearGradient", { id: "truvie-portal-light", x1: "15%", y1: "0%", x2: "80%", y2: "100%" });
    gradient.append(svg("stop", { offset: 0, "stop-color": "#c4e5f4", "stop-opacity": .22 }),
      svg("stop", { offset: .55, "stop-color": "#416480", "stop-opacity": .07 }),
      svg("stop", { offset: 1, "stop-color": "#a5cde0", "stop-opacity": .25 }));
    defs.append(clip, gradient);
    const membrane = svg("rect", { width: "100%", height: "100%", fill: "url(#truvie-portal-light)",
      "clip-path": "url(#truvie-portal-silhouette)", opacity: 0 });
    fluid.append(defs, membrane);

    const targetView = document.createElement("div");
    targetView.className = "portal-target";
    targetView.style.clipPath = "url(#truvie-portal-silhouette)";
    targetView.inert = true;
    const snapshot = target.cloneNode(true);
    snapshot.classList.remove("is-entering");
    snapshot.classList.add("is-awaiting-entry", "is-portal-entry");
    snapshot.style.removeProperty("--entry-offset");
    snapshot.removeAttribute("id");
    snapshot.querySelectorAll("[id]").forEach(element => element.removeAttribute("id"));
    targetView.append(snapshot);

    const rim = document.createElement("div");
    rim.className = "portal-rim";
    rim.hidden = true;
    const textures = water.map(element => {
      const drop = capture(element);
      const texture = document.createElement("div");
      texture.className = "portal-texture";
      texture.style.background = drop.image + " center / " + drop.size + " no-repeat";
      if (drop.filter) texture.style.filter = drop.filter;
      const mask = document.createElement("div");
      mask.className = "portal-texture-layer";
      mask.append(texture);
      textureGroup.append(mask);
      return { drop, texture, mask };
    });
    layer.append(targetView, textureGroup, fluid, rim);
    return { layer, textureGroup, circles, join, expansion, membrane, targetView, snapshot, rim, textures };
  }

  function bridge(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    const totalRadius = a.r + b.r;
    if (d <= Math.abs(a.r - b.r) + .05 || d >= totalRadius) return "";
    const x = dx / d;
    const y = dy / d;
    const separation = d / totalRadius;
    const angle = Math.min(Math.PI / 2, Math.acos(separation) + .16 * Math.sin(Math.PI * separation));
    const neck = Math.sin(angle);
    const shoulder = Math.cos(angle);
    const point = (body, sign, side) => [
      body.x + x * body.r * shoulder * sign - y * body.r * neck * side,
      body.y + y * body.r * shoulder * sign + x * body.r * neck * side,
    ];
    const [p, q, r, s] = [point(a, 1, -1), point(b, -1, -1), point(b, -1, 1), point(a, 1, 1)];
    const handle = Math.min(d * .28, Math.min(a.r, b.r) * neck * .72);
    // Attach the neck tangentially to both circles so contact has no visible corner.
    const control = (pnt, forward, inward) => [
      pnt[0] + handle * (x * neck * forward - y * shoulder * inward),
      pnt[1] + handle * (y * neck * forward + x * shoulder * inward),
    ];
    return "M " + p.join(" ") + " C " + control(p, 1, 1).join(" ") + " " + control(q, -1, 1).join(" ") + " " + q.join(" ") +
      " A " + b.r + " " + b.r + " 0 1 1 " + r.join(" ") +
      " C " + control(r, -1, -1).join(" ") + " " + control(s, 1, -1).join(" ") + " " + s.join(" ") +
      " A " + a.r + " " + a.r + " 0 1 1 " + p.join(" ") + " Z";
  }

  function startEntry(section, elapsed) {
    section.style.setProperty("--entry-offset", -elapsed + "ms");
    section.classList.remove("is-awaiting-entry");
    section.classList.add("is-entering");
  }

  function land(entryElapsed = 0) {
    if (motion.matches) target.classList.remove("is-awaiting-entry", "is-entering", "is-portal-entry");
    else {
      target.classList.add("is-portal-entry");
      startEntry(target, entryElapsed);
    }
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
    target.focus({ preventScroll: true });
  }

  link.addEventListener("keydown", event => {
    if (event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) link.click();
  });

  link.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (running) return;
    target.classList.remove("is-entering");
    target.classList.add("is-awaiting-entry", "is-portal-entry");
    target.style.removeProperty("--entry-offset");
    target.dispatchEvent(new Event("truvie:portal-entry"));
    if (motion.matches || !CSS.supports("clip-path", "circle(50px at 50% 50%)") || water.length !== 2) {
      target.getBoundingClientRect();
      land();
      return;
    }
    const buttonScale = Number.parseFloat(getComputedStyle(link.querySelector(".hero-cta-surface")).scale) || 1;
    running = true;
    const initialScroll = window.scrollY;
    let portal;
    let raf;
    let landed = false;
    const lock = new AbortController();
    const cancel = event => event.preventDefault();
    const held = { passive: false, capture: true, signal: lock.signal };

    function finish() {
      cancelAnimationFrame(raf);
      lock.abort();
      try {
        if (!landed) land();
      } finally {
        portal?.layer.remove();
        hero.dispatchEvent(new Event("truvie:portal-end"));
        hero.classList.remove("is-portal-active");
        hero.style.removeProperty("--portal-button-scale");
        running = false;
      }
    }

    try {
      portal = buildPortal();
      const { layer, textures, textureGroup, circles, join, expansion, membrane, targetView, snapshot, rim } = portal;
      document.body.append(layer);
      hero.classList.add("is-portal-active");
      window.addEventListener("wheel", cancel, held);
      window.addEventListener("touchmove", cancel, held);
      window.addEventListener("click", cancel, held);
      window.addEventListener("keydown", key => {
        if (["Tab", " ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(key.key)) key.preventDefault();
      }, held);
      window.addEventListener("scroll", () => {
        if (!landed && Math.abs(window.scrollY - initialScroll) > 1) window.scrollTo({ top: initialScroll, behavior: "instant" });
      }, { passive: true, signal: lock.signal });
      motion.addEventListener("change", finish, { once: true, signal: lock.signal });
      window.addEventListener("popstate", finish, { once: true, signal: lock.signal });

      const [a, b] = textures.map(entry => entry.drop);
      const direction = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const axis = { x: (b.x - a.x) / direction, y: (b.y - a.y) / direction };
      const contactRatio = a.radius / (a.radius + b.radius);
      const cx = mix(a.x, b.x, contactRatio);
      const cy = mix(a.y, b.y, contactRatio);
      const tapped = event.pointerType === "touch" || window.matchMedia("(hover: none)").matches;
      const started = performance.now();
      const revealStart = 750;
      let contact;
      let contactTime;

      function paint(elapsed) {
        const { width, height } = layer.getBoundingClientRect();
        const baseRadius = Math.max(84, Math.min(176, Math.min(width, height) * .22));
        const press = range(elapsed, 0, 150);
        const scale = press < .5
          ? mix(buttonScale, .97, smooth(press * 2))
          : mix(.97, 1, smooth(press * 2 - 1));
        hero.style.setProperty("--portal-button-scale", scale);
        const approach = smooth(range(elapsed, 150, 515));
        const merge = smooth(range(elapsed, 455, revealStart));
        const hint = tapped ? .045 * smooth(press) * (1 - approach) : 0;
        const surfaceRadius = baseRadius * 1.08;
        const spread = (surfaceRadius + 5) * (1 - merge);
        layer.dataset.phase = elapsed < revealStart ? "merge" : elapsed < 1300 ? "reveal" : "complete";
        const positions = textures.map(({ drop, texture }, i) => {
          const side = i === 0 ? -1 : 1;
          const x = mix(drop.x, cx + axis.x * side * spread, approach) + (cx - drop.x) * hint;
          const y = mix(drop.y, cy + axis.y * side * spread, approach) + (cy - drop.y) * hint;
          const r = mix(drop.radius, baseRadius, approach);
          texture.style.width = texture.style.height = 2 * r + "px";
          texture.style.left = x - r + "px";
          texture.style.top = y - r + "px";
          texture.style.transform = "rotate(" + mix(drop.angle, 0, merge) + "deg) scale(" +
            mix(drop.scaleX, 1, approach) + "," + mix(drop.scaleY, 1, approach) + ")";
          const silhouette = r * 1.08;
          circles[i].setAttribute("cx", x);
          circles[i].setAttribute("cy", y);
          circles[i].setAttribute("r", silhouette);
          return { x, y, r: silhouette };
        });
        if (elapsed >= 455) {
          textureGroup.style.clipPath = "url(#truvie-portal-silhouette)";
          const silhouette = bridge(...positions);
          join.setAttribute("d", silhouette);
          if (silhouette) circles.forEach(circle => circle.setAttribute("r", 0));
          if (!contact && silhouette) {
            const [first, second] = positions;
            const distance = Math.hypot(second.x - first.x, second.y - first.y);
            // The initial opening is anchored at the join between the two outlines.
            const ratio = range(distance ** 2 + first.r ** 2 - second.r ** 2, 0, 2 * distance ** 2);
            contact = { x: mix(first.x, second.x, ratio), y: mix(first.y, second.y, ratio) };
            contactTime = elapsed;
          }
          const blend = smooth(range(merge, .06, .82));
          textures.forEach(({ mask }, index) => {
            const other = positions[1 - index];
            const opacity = index === 0 ? 1 : 1 - blend * .8;
            mask.style.maskImage = "radial-gradient(circle " + other.r + "px at " + other.x + "px " + other.y +
              "px, rgba(0,0,0," + opacity + ") 72%, #000 100%)";
          });
        }
        if (!contact && elapsed >= revealStart) {
          contact = { x: cx, y: cy };
          contactTime = elapsed;
        }
        const reveal = contact ? smooth(range(elapsed, contactTime, Math.max(contactTime + 100, revealStart + 55))) : 0;
        const reflection = contact ? 1 - smooth(range(elapsed, contactTime, Math.max(contactTime + 100, 1080))) : 1;
        textures.forEach(({ drop, texture }, index) => {
          texture.style.opacity = mix(drop.opacity, index === 0 ? .72 : .29, merge) * reflection;
        });
        membrane.setAttribute("opacity", smooth(range(elapsed, 465, 710)) * reflection);
        if (contact) {
          targetView.classList.add("is-open");
          targetView.style.opacity = elapsed >= 1300 ? 1 : reveal;
          const expansionStart = Math.min(1200, Math.max(contactTime, 700));
          const opening = smooth(range(elapsed, expansionStart, 1300));
          const cover = Math.hypot(Math.max(contact.x, width - contact.x),
            Math.max(contact.y, height - contact.y)) + 26;
          const radius = mix(surfaceRadius * .62, cover, opening);
          expansion.setAttribute("cx", contact.x);
          expansion.setAttribute("cy", contact.y);
          expansion.setAttribute("r", radius);
          const fluidEdge = Math.max(...positions.map(drop => Math.hypot(drop.x - contact.x, drop.y - contact.y) + drop.r));
          const edgeLight = smooth(range(radius - fluidEdge, 0, 90)) * (1 - smooth(range(elapsed, 960, 1270)));
          rim.hidden = !edgeLight;
          if (edgeLight) {
            rim.style.width = rim.style.height = radius * 2 + "px";
            rim.style.left = contact.x - radius + "px";
            rim.style.top = contact.y - radius + "px";
            rim.style.opacity = edgeLight;
          }
        }
        if (elapsed >= 1300 && !landed) {
          landed = true;
          startEntry(snapshot, elapsed - 1300);
          land(elapsed - 1300);
          snapshot.style.top = target.getBoundingClientRect().top + "px";
        }
      }

      function advance(time) {
        try {
          const elapsed = time - started;
          paint(elapsed);
          if (elapsed < 1500) raf = requestAnimationFrame(advance);
          else finish();
        } catch {
          finish();
        }
      }
      paint(0);
      raf = requestAnimationFrame(advance);
    } catch {
      finish();
    }
  });
})();
