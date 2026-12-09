(() => {
  const hero = document.querySelector(".hero");
  const cta = hero.querySelector(".hero-cta");
  const surface = cta.querySelector(".hero-cta-surface");
  const loader = document.querySelector(".site-loader");
  const header = document.querySelector(".site-header .header-inner");
  const objects = [...hero.querySelectorAll(".hero-water")].map((element, index) => ({
    element, x: 0, y: 0, vx: 0, vy: 0, deformation: 0,
    strength: index === 0 ? .94 : 1,
    stiffness: index === 0 ? 105 : 128,
    damping: index === 0 ? 19 : 21,
  }));
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const fullTravel = 160;
  const waterLimit = 80;
  const buttonRange = 160;
  const buttonLimit = 12;
  const gap = 8;
  const button = { x: 0, y: 0 };
  let pointer;
  let touchId;
  let frame = 0;
  let previousTime = 0;
  let light = 0;
  let gatherBlend = 0;
  let waterFit = 1;
  let gatherDistance = 0;
  let wasGathered = false;

  function measureRadii() {
    for (const object of objects) {
      object.radius = object.element.offsetWidth / 2;
    }
    schedule();
  }

  function smoothStep(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  }

  function attraction(point, center, object) {
    if (!point) return { x: 0, y: 0, deformation: 0 };
    const x = point.x - center.x;
    const y = point.y - center.y;
    const distance = Math.hypot(x, y);
    const distanceFromVisibleCenter = Math.hypot(x - object.x, y - object.y);
    const surfaceDistance = distanceFromVisibleCenter - center.radius;
    const nearby = smoothStep(1 - Math.max(0, distance - center.radius) / 210);
    const depth = smoothStep(1 - distanceFromVisibleCenter / (center.radius + 60));
    const deformation = smoothStep(1 - Math.max(0, surfaceDistance) / 42) * (.38 + .62 * depth);
    const activity = smoothStep(point.travel / fullTravel);
    const distantPull = 14 + 38 * activity;
    const nearbyPull = 57 + (waterLimit - 57) * activity;
    const pull = Math.min(distance * .85, (distantPull + (nearbyPull - distantPull) * nearby) * object.strength);
    return {
      x: distance ? x * pull / distance : 0,
      y: distance ? y * pull / distance : 0,
      deformation,
    };
  }

  function buttonGoal(point, x, y) {
    if (!point) return { x: 0, y: 0 };
    const dx = point.x - x;
    const dy = point.y - y;
    const distance = Math.hypot(dx, dy);
    if (!distance || distance >= buttonRange) return { x: 0, y: 0 };
    const pull = Math.min(buttonLimit, distance * .26) * Math.min(1, (buttonRange - distance) / 32);
    return { x: dx * pull / distance, y: dy * pull / distance };
  }

  function capsuleDistance(x, y, capsule) {
    return Math.hypot(x - Math.max(-capsule.segment, Math.min(capsule.segment, x)), y);
  }

  function gatherSlots(centers, capsule, bounds, time) {
    const [upper, lower] = objects.map(({ element }) => ({
      x: element.offsetLeft,
      y: element.offsetTop + element.offsetWidth / 2,
    }));
    const dx = Math.max(1, lower.x - upper.x);
    const dy = Math.max(1, lower.y - upper.y);
    const slope = Math.max(.64, Math.min(.88, .82 * dy / dx));
    const length = Math.hypot(1, slope);
    const x = 1 / length;
    const y = slope / length;
    const left = Math.max(0, bounds.left);
    const right = Math.min(document.documentElement.clientWidth, bounds.right);
    const bottom = Math.min(window.innerHeight, bounds.bottom);
    const top = Math.max(0, bounds.top, header.getBoundingClientRect().bottom);
    const spacing = Math.min(gap + 14, (right - left) * .12, (bottom - top) * .12);
    const inset = Math.min(18, (right - left) * .06, (bottom - top) * .06);
    const sum = centers[0].radius + centers[1].radius;
    // Fit the pair's combined outline with one scale and keep the gap in screen pixels.
    const scale = Math.min(1,
      (right - left - 2 * inset - spacing * x) / (sum * (1 + x)),
      (bottom - top - 2 * inset - spacing * y) / (sum * (1 + y)));
    const [upperRadius, lowerRadius] = centers.map(center => center.radius * scale);
    const extent = (radius, direction) => radius + (radius + spacing / 2) * direction + inset;
    const fit = (position, min, max) => Math.min(max, Math.max(min, position));
    const centerX = fit(capsule.x + capsule.segment * .28,
      left + extent(upperRadius, x), right - extent(lowerRadius, x));
    const centerY = fit(capsule.y - capsule.radius * 1.8,
      top + extent(upperRadius, y), bottom - extent(lowerRadius, y));

    const goals = centers.map((center, index) => {
      const sign = index === 0 ? -1 : 1;
      const reach = center.radius * scale + spacing / 2;
      const phase = time / (index === 0 ? 680 : 820) + index * 1.4;
      const drift = Math.sin(phase) * 4;
      const radial = Math.cos(phase) * 1.5;
      return {
        x: centerX + sign * (reach + radial) * x - drift * y - center.x,
        y: centerY + sign * (reach + radial) * y + drift * x - center.y,
      };
    });
    return { goals, scale };
  }

  function gatherStep(object, goal, elapsed, index) {
    const seconds = Math.min(elapsed, 24) / 1000;
    const force = index === 0 ? 70 : 84;
    const drag = index === 0 ? 16 : 18;
    object.vx += ((goal.x - object.x) * force - object.vx * drag) * seconds;
    object.vy += ((goal.y - object.y) * force - object.vy * drag) * seconds;
    return { x: object.x + object.vx * seconds, y: object.y + object.vy * seconds };
  }

  function preserveGap(centers, offsets) {
    const [first, second] = centers;
    const [a, b] = offsets;
    const dx = second.x - first.x;
    const dy = second.y - first.y;
    const clearance = first.radius + second.radius + gap;
    const deltaX = b.x - a.x;
    const deltaY = b.y - a.y;
    const distanceAt = ratio => Math.hypot(dx + deltaX * ratio, dy + deltaY * ratio);
    if (distanceAt(1) >= clearance) return offsets;
    if (distanceAt(0) < clearance) return [{ x: 0, y: 0 }, { x: 0, y: 0 }];

    let safe = 0;
    let blocked = 1;
    for (let pass = 0; pass < 12; pass++) {
      const middle = (safe + blocked) * .5;
      if (distanceAt(middle) >= clearance) safe = middle;
      else blocked = middle;
    }
    return offsets.map(offset => ({ x: offset.x * safe, y: offset.y * safe }));
  }

  function setOffset(object, x, y) {
    object.x = x;
    object.y = y;
    object.element.style.setProperty("--water-magnet-x", x + "px");
    object.element.style.setProperty("--water-magnet-y", y + "px");
  }

  function follow(current, goal, ease) {
    const x = current.x + (goal.x - current.x) * ease;
    const y = current.y + (goal.y - current.y) * ease;
    return Math.hypot(x - goal.x, y - goal.y) < .05 ? goal : { x, y };
  }

  function spring(object, goal, elapsed) {
    const seconds = Math.min(elapsed, 24) / 1000;
    object.vx += ((goal.x - object.x) * object.stiffness - object.vx * object.damping) * seconds;
    object.vy += ((goal.y - object.y) * object.stiffness - object.vy * object.damping) * seconds;
    const x = object.x + object.vx * seconds;
    const y = object.y + object.vy * seconds;
    if (Math.hypot(x - goal.x, y - goal.y) < .05 && Math.hypot(object.vx, object.vy) < .6) {
      object.vx = 0;
      object.vy = 0;
      return goal;
    }
    // A gathered drop can start outside the individual limit and ease back inside it.
    const cap = Math.max(waterLimit, Math.hypot(object.x, object.y));
    const distance = Math.hypot(x, y);
    const ratio = distance > cap ? cap / distance : 1;
    return { x: x * ratio, y: y * ratio };
  }

  function setAppearance(object, goal, ease) {
    const value = object.deformation + (goal - object.deformation) * ease;
    object.deformation = Math.abs(value - goal) < .001 ? goal : value;
    const amount = object.deformation;
    object.element.style.setProperty("--water-stretch-x", 1 + amount * .045);
    object.element.style.setProperty("--water-stretch-y", 1 - amount * .028);
    object.element.style.setProperty("--water-brightness", 1 + amount * .16);
  }

  function insideRect(point, rect) {
    return point && point.x >= rect.left && point.x <= rect.right &&
      point.y >= rect.top && point.y <= rect.bottom;
  }

  function tick(time) {
    frame = 0;
    if (hero.classList.contains("is-portal-active")) {
      previousTime = 0;
      return;
    }
    const elapsed = previousTime ? Math.min(time - previousTime, 40) : 16;
    const ease = 1 - Math.exp(-elapsed / 85);
    previousTime = time;
    const bounds = hero.getBoundingClientRect();
    const active = loader.hidden && hero.classList.contains("is-presented") && bounds.bottom > 0 && bounds.top < window.innerHeight;
    const inside = active && insideRect(pointer, bounds);
    const hit = cta.getBoundingClientRect();
    const centerX = (hit.left + hit.right) / 2;
    const centerY = (hit.top + hit.bottom) / 2;
    const hoverPoint = inside && pointer.mouse ? pointer : null;
    const gathered = active && hit.bottom > header.getBoundingClientRect().bottom &&
      (Boolean(inside && pointer.mouse && insideRect(pointer, hit)) ||
        (hit.top < window.innerHeight && cta.matches(":focus-visible")));
    hero.classList.toggle("is-water-gathered", gathered);
    Object.assign(button, follow(button, buttonGoal(hoverPoint, centerX, centerY), ease));
    cta.style.setProperty("--cta-magnet-x", button.x + "px");
    cta.style.setProperty("--cta-magnet-y", button.y + "px");
    const surfaceRect = surface.getBoundingClientRect();
    const capsule = {
      x: (surfaceRect.left + surfaceRect.right) / 2,
      y: (surfaceRect.top + surfaceRect.bottom) / 2,
      radius: surfaceRect.height / 2,
      segment: Math.max(0, (surfaceRect.width - surfaceRect.height) / 2),
    };
    const blendGoal = gathered ? 1 : 0;
    gatherBlend += (blendGoal - gatherBlend) * (1 - Math.exp(-elapsed / 145));
    if (Math.abs(gatherBlend - blendGoal) < .002) gatherBlend = blendGoal;
    hero.style.setProperty("--water-rise-gain", 1 - gatherBlend);
    const centers = objects.map(object => {
      const rect = object.element.getBoundingClientRect();
      return { x: (rect.left + rect.right) / 2 - object.x, y: (rect.top + rect.bottom) / 2 - object.y, radius: object.radius * 1.08 };
    });
    const layout = gathered ? gatherSlots(centers, capsule, bounds, time) : null;
    const fitGoal = layout?.scale ?? 1;
    waterFit += (fitGoal - waterFit) * (1 - Math.exp(-elapsed / 145));
    if (Math.abs(waterFit - fitGoal) < .001) waterFit = fitGoal;
    hero.style.setProperty("--water-fit-scale", waterFit);
    const goals = layout ? layout.goals :
      objects.map((object, index) => attraction(inside ? pointer : null, centers[index], object));
    const candidates = objects.map((object, index) => {
      const goal = goals[index];
      setAppearance(object, goal.deformation ?? 0, ease);
      if (!gathered) return spring(object, goal, elapsed);
      return gatherStep(object, goal, elapsed, index);
    });
    const collisionCenters = centers.map((center, index) => ({
      ...center,
      radius: center.radius * waterFit * (1 + .045 * (gathered ? objects[index].deformation : 1)),
    }));
    const offsets = preserveGap(collisionCenters, candidates);
    offsets.forEach(({ x, y }, index) => {
      const object = objects[index];
      if (x !== candidates[index].x || y !== candidates[index].y) {
        object.vx = 0;
        object.vy = 0;
      }
      setOffset(object, x, y);
    });

    const remainingGap = gathered ? Math.max(...offsets.map(({ x, y }, index) => {
      const center = centers[index];
      return Math.max(0, capsuleDistance(center.x + x - capsule.x, center.y + y - capsule.y, capsule)
        - capsule.radius - center.radius * waterFit - 24);
    })) : 0;
    if (gathered && !wasGathered) gatherDistance = Math.max(1, remainingGap);
    const near = hoverPoint ? smoothStep(1 - Math.hypot(hoverPoint.x - centerX, hoverPoint.y - centerY) / buttonRange) * .34 : 0;
    const lightGoal = gathered ? near + (1 - near) * smoothStep(1 - remainingGap / gatherDistance) : near;
    light += (lightGoal - light) * (1 - Math.exp(-elapsed / 115));
    if (Math.abs(light - lightGoal) < .002) light = lightGoal;
    cta.style.setProperty("--cta-light", light);
    wasGathered = gathered;

    if (gathered || gatherBlend || waterFit !== 1 || light !== lightGoal || button.x || button.y || objects.some((object, i) =>
      object.x || object.y || object.vx || object.vy || object.deformation ||
      goals[i].x || goals[i].y || goals[i].deformation)) schedule();
    else previousTime = 0;
  }

  function schedule() {
    if (!motion.matches && !frame && !hero.matches(".is-portal-active, .is-out-of-view")) frame = requestAnimationFrame(tick);
  }

  function point(event) {
    if (motion.matches || hero.classList.contains("is-portal-active")) return;
    const next = { x: event.clientX, y: event.clientY, mouse: event.pointerType === "mouse" };
    if (!insideRect(next, hero.getBoundingClientRect())) {
      pointer = undefined;
      schedule();
      return;
    }
    const previous = pointer?.mouse === next.mouse ? pointer : undefined;
    const step = previous ? Math.hypot(next.x - previous.x, next.y - previous.y) : 0;
    next.travel = Math.min(fullTravel, (previous?.travel ?? 0) + step);
    pointer = next;
    schedule();
  }

  function release() {
    pointer = undefined;
    touchId = undefined;
    schedule();
  }

  document.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse" || event.pointerId === touchId) point(event);
  }, { passive: true });
  document.addEventListener("pointerdown", event => {
    if (event.pointerType !== "touch" || !event.isPrimary || motion.matches) return;
    touchId = event.pointerId;
    point(event);
  }, { passive: true });
  for (const type of ["pointerup", "pointercancel"]) {
    document.addEventListener(type, event => {
      if (event.pointerId !== touchId) return;
      release();
    }, { passive: true });
  }
  cta.addEventListener("focus", schedule);
  cta.addEventListener("blur", schedule);
  document.documentElement.addEventListener("pointerleave", release);
  window.addEventListener("blur", release);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", measureRadii);
  new MutationObserver(schedule).observe(loader, { attributeFilter: ["hidden"] });
  new IntersectionObserver(([entry]) => {
    hero.classList.toggle("is-out-of-view", !entry.isIntersecting);
    if (entry.isIntersecting) schedule();
    else if (!hero.classList.contains("is-portal-active")) reset();
  }).observe(hero);
  motion.addEventListener("change", () => {
    release();
    if (!motion.matches) return;
    reset();
  });
  hero.addEventListener("truvie:portal-end", reset);

  function reset() {
    pointer = undefined;
    touchId = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    hero.classList.remove("is-water-gathered");
    hero.style.removeProperty("--water-rise-gain");
    hero.style.removeProperty("--water-fit-scale");
    cta.style.removeProperty("--cta-light");
    light = 0;
    gatherBlend = 0;
    waterFit = 1;
    wasGathered = false;
    Object.assign(button, { x: 0, y: 0 });
    cta.style.removeProperty("--cta-magnet-x");
    cta.style.removeProperty("--cta-magnet-y");
    objects.forEach(object => {
      object.vx = 0;
      object.vy = 0;
      setOffset(object, 0, 0);
      setAppearance(object, 0, 1);
    });
  }
  measureRadii();
})();
