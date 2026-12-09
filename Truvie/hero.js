const hero = document.querySelector(".hero");
const heroReveal = hero.closest(".hero-reveal");
const heroRevealStage = hero.parentElement;
const heroProductMedia = heroRevealStage.querySelector(".hero-product-media");
const heroProductVideos = [...heroProductMedia.querySelectorAll("video")];
const heroProductSwitch = heroProductMedia.querySelector(".hero-product-switch");
const heroProductLotion = heroRevealStage.querySelector(".hero-product-lotion");
const heroProductStatus = heroRevealStage.querySelector(".hero-product-status");
const heroProductLabels = heroProductMedia.querySelector(".hero-product-labels");
const heroProductSticker = heroProductLabels.querySelector(".hero-product-sticker");
const currentLabelCanvas = heroProductSticker.querySelector("canvas");
const nextLabelCanvas = heroProductLabels.querySelector(".hero-product-label-next");
const productLabelCrops = [[147, 242, 113, 303], [145, 278, 116, 195], [133, 277, 138, 223]];
let changingProduct = false;
const productNames = ["Truvie 수딩 로션 에센스", "Truvie 크림", "Truvie 로션 제형"];
let activeProduct = 0;
let playingProduct = null;
let labelDrag = null;
let ignoreLabelClick = false;
let labelWheelDistance = 0;
let lastLabelWheel = 0;

function syncHeroProductPlayback(progress) {
  const stage = heroRevealStage.getBoundingClientRect();
  const visible = progress >= .02 && stage.bottom > 0 && stage.top < window.innerHeight && !document.hidden;
  const next = visible ? heroProductVideos[activeProduct] : null;
  if (next === playingProduct) return;
  playingProduct?.pause();
  playingProduct = next;
  next?.play().catch(() => {});
}

function activateHeroProduct(index) {
  activeProduct = index;
  heroProductVideos.forEach((video, i) => video.classList.toggle("is-active", i === index));
  heroProductVideos[index].currentTime = 0;
  heroProductSwitch.setAttribute("aria-label", index === 0 ? "크림 라벨로 바꾸기" : "에센스 라벨로 돌아가기");
  heroProductSwitch.firstElementChild.textContent = index === 0 ? "→" : "←";
  heroProductStatus.textContent = productNames[index];
  heroProductLotion.textContent = index === 2 ? "로션 영상 다시 보기" : "로션으로 바꾸기";
  syncHeroProductPlayback(1);
}

function drawProductLabel(canvas, index) {
  const video = heroProductVideos[index];
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return false;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, ...productLabelCrops[index], 0, 0, canvas.width, canvas.height);
  return true;
}

async function showHeroProduct(index) {
  if (index === activeProduct || changingProduct) return;

  if (reducedMotion.matches || !drawProductLabel(currentLabelCanvas, activeProduct) || !drawProductLabel(nextLabelCanvas, index)) {
    activateHeroProduct(index);
    return;
  }

  changingProduct = true;
  heroProductLabels.dataset.label = ["essence", "cream", "lotion"][activeProduct];
  heroProductLabels.hidden = false;
  const peel = heroProductSticker.animate([
    { transform: "rotateY(0)", filter: "brightness(1)", opacity: 1 },
    { offset: .28, transform: "rotateY(-24deg) rotateZ(-2deg)", filter: "brightness(1.18)", opacity: 1 },
    { offset: .72, transform: "rotateY(-76deg) rotateZ(-8deg)", filter: "brightness(.91)", opacity: 1 },
    { transform: "rotateY(-106deg) rotateZ(-14deg)", filter: "brightness(.82)", opacity: 0 }
  ], { duration: 560, easing: "cubic-bezier(.35, 0, .2, 1)", fill: "forwards" });

  try {
    await peel.finished;
    await new Promise(resolve => setTimeout(resolve, 330));
    activateHeroProduct(index);
    const blend = heroProductLabels.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, fill: "forwards" });
    try {
      await blend.finished;
    } finally {
      blend.cancel();
    }
  } finally {
    heroProductLabels.hidden = true;
    peel.cancel();
    changingProduct = false;
  }
}

heroProductLotion.addEventListener("click", () => {
  if (changingProduct) return;
  const lotionIndex = 2;

  if (activeProduct === lotionIndex) {
    heroProductVideos[lotionIndex].currentTime = 0;
  } else {
    activateHeroProduct(lotionIndex);
  }
});

heroProductSwitch.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  labelDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  ignoreLabelClick = false;
  heroProductSwitch.setPointerCapture(event.pointerId);
});

heroProductSwitch.addEventListener("pointerup", event => {
  if (labelDrag?.id !== event.pointerId) return;
  const dx = event.clientX - labelDrag.x;
  const dy = event.clientY - labelDrag.y;
  labelDrag = null;
  if (Math.abs(dx) < 26 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
  ignoreLabelClick = true;
  showHeroProduct(dx > 0 ? 1 : 0);
});

heroProductSwitch.addEventListener("pointercancel", () => { labelDrag = null; });
heroProductSwitch.addEventListener("click", event => {
  if (ignoreLabelClick && event.detail !== 0) {
    ignoreLabelClick = false;
    return;
  }
  showHeroProduct(activeProduct === 0 ? 1 : 0);
});
heroProductSwitch.addEventListener("keydown", event => {
  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
  event.preventDefault();
  showHeroProduct(event.key === "ArrowRight" ? 1 : 0);
});
heroProductSwitch.addEventListener("wheel", event => {
  if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
  event.preventDefault();
  const now = performance.now();
  if (now - lastLabelWheel > 180 || Math.sign(labelWheelDistance) !== Math.sign(event.deltaX)) labelWheelDistance = 0;
  lastLabelWheel = now;
  labelWheelDistance += event.deltaX * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerWidth : 1);
  if (Math.abs(labelWheelDistance) < 24) return;
  showHeroProduct(labelWheelDistance > 0 ? 1 : 0);
  labelWheelDistance = 0;
}, { passive: false });
const header = document.querySelector(".site-header");
const story = document.querySelector(".brand-story");
const question = story.querySelector(".perspective");
const connection = story.querySelector(".experience");
const promise = story.querySelector(".promise");
const art = story.querySelector(".story-art");
const squares = [...art.querySelectorAll(".story-square")];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const storyViewport = window.matchMedia("(min-height: 590px) and (prefers-reduced-motion: no-preference)");
const backToTop = document.querySelector(".back-to-top");
const headerWordmark = header.querySelector(".wordmark");
const headerLinks = [...header.querySelectorAll("nav a")];
const headerSections = headerLinks.map(link => document.getElementById(link.hash.slice(1)));
let currentHeaderLink;

const clamp = value => Math.min(1, Math.max(0, value));
function ramp(value, start, end) {
  const progress = clamp((value - start) / (end - start));
  return progress * progress * (3 - 2 * progress);
}
const mix = (from, to, amount) => from + (to - from) * amount;
const px = value => `${value.toFixed(2)}px`;


const concernButtons = [...question.querySelectorAll(".concern-choice")];
const concernAnnouncement = question.querySelector(".concern-announcement");
const concernDescriptions = [...question.querySelectorAll(".concern-description")];
const concernPicker = question.querySelector(".concern-picker");
const concernFrame = question.querySelector(".concern-frame");
const concernAction = question.querySelector(".concern-action");
const concernCTA = concernAction.querySelector(".concern-next");
const ctaLight = concernAction.querySelector(".concern-connector-light > span");
let concernSelection = 0;
let ctaEffect;
let ctaApproachPulse;
let ctaWithinReach;
let ctaMouseInput = false;
const concernRows = concernButtons.map(button => button.parentElement);
const concernHover = matchMedia("(any-hover: hover) and (any-pointer: fine)");
const desktopConcernMotion = matchMedia("(min-width: 1024px) and (pointer: fine)");
const concernReach = 100;
let concernPointer;
let proximityRow = -1;
let proximityFrame = 0;
const concernLayers = [...concernFrame.querySelectorAll(".concern-frame-layer")];
let concernLayerAnimations = [];
let concernFrameGlow;
const concernConnections = question.querySelector(".concern-connections");
const stackedConcerns = window.matchMedia("(max-width: 767px)");
const concernPaths = concernButtons.map(() => {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("pathLength", "1");
  concernConnections.append(path);
  return path;
});
const concernBorderLights = concernRows.map(row => {
  const namespace = "http://www.w3.org/2000/svg";
  const light = document.createElementNS(namespace, "svg");
  light.setAttribute("class", "concern-hover-light");
  light.setAttribute("aria-hidden", "true");
  light.setAttribute("focusable", "false");
  // Each dash ends at the same point, giving the moving stroke a tapered tail.
  for (const [length, opacity] of [[.17, .08], [.14, .11], [.11, .14], [.08, .17], [.05, .22], [.024, .36]]) {
    const path = document.createElementNS(namespace, "path");
    path.setAttribute("pathLength", "1");
    path.style.setProperty("--light-length", length + "px");
    path.style.setProperty("--light-gap", 1 - length + "px");
    path.style.setProperty("--light-end", length - 1 + "px");
    path.style.opacity = opacity;
    light.append(path);
  }
  row.append(light);
  return light;
});
const concernGrid = question.querySelector(".perspective-grid");
const gridProximity = concernGrid.querySelector(".grid-proximity");
const gridConnection = concernGrid.querySelector(".grid-connection-light");
const gridFlows = [
  { vertical: true, reverse: false, lane: .51, start: .02, length: 92, speed: 43, phase: -1 },
  { vertical: false, reverse: true, lane: .36, start: .03, length: 74, speed: 34, phase: -3.2 },
  { vertical: true, reverse: true, lane: .9, start: .4, length: 106, speed: 37, phase: -5.3 },
].map((flow, index) => {
  const element = document.createElement("span");
  element.className = "grid-flow" + (flow.vertical ? " is-vertical" : "");
  element.toggleAttribute("data-desktop", index > 1);
  element.style.setProperty("--grid-trail", flow.length + "px");
  element.style.setProperty("--grid-phase", flow.phase + "s");
  concernGrid.append(element);
  return { ...flow, element };
});
const gridPulses = [
  { x: .38, y: .22, duration: 5.4, phase: -1.4 },
  { x: .66, y: .56, duration: 7.2, phase: -4 },
  { x: .86, y: .76, duration: 6.1, phase: -2.5 },
].map((pulse, index) => {
  const element = document.createElement("span");
  element.className = "grid-pulse";
  element.toggleAttribute("data-desktop", index > 1);
  element.style.setProperty("--grid-duration", pulse.duration + "s");
  element.style.setProperty("--grid-phase", pulse.phase + "s");
  concernGrid.append(element);
  return { ...pulse, element };
});
let gridVisible = false;
let gridConnectionAnimation;
let selectedConcern = -1;

function positionGridLights() {
  const { width, height } = concernGrid.getBoundingClientRect();
  // These origins and pitches match the two existing repeating gradients.
  const line = (size, fraction, origin, pitch) => origin + pitch * Math.max(0,
    Math.min(Math.floor((size - origin) / pitch), Math.round((size * fraction - origin) / pitch)));
  for (const { vertical, reverse, lane, start, speed, element } of gridFlows) {
    const size = vertical ? height : width;
    const travel = Math.min(size, vertical ? 330 : 260);
    const from = size * start + (reverse ? travel : 0);
    const across = vertical ? line(width, lane, 86.5, 129) : line(height, lane, 25.5, 37);
    element.style.left = (vertical ? across - .5 : from) + "px";
    element.style.top = (vertical ? from : across - .5) + "px";
    element.style.setProperty("--grid-travel-x", (vertical ? 0 : travel * (reverse ? -1 : 1)) + "px");
    element.style.setProperty("--grid-travel-y", (vertical ? travel * (reverse ? -1 : 1) : 0) + "px");
    element.style.setProperty("--grid-duration", Math.max(1, travel / speed) + "s");
  }
  for (const { x, y, element } of gridPulses) {
    element.style.left = line(width, x, 86.5, 129) + "px";
    element.style.top = line(height, y, 25.5, 37) + "px";
  }
}

function syncConcernGrid() {
  const running = gridVisible && !document.hidden && !reducedMotion.matches;
  concernGrid.classList.toggle("is-grid-running", running);
  if (!running) gridConnectionAnimation?.cancel();
}

function lightConcernConnection(path) {
  gridConnectionAnimation?.cancel();
  if (!path || !concernGrid.classList.contains("is-grid-running")) return;
  const grid = concernGrid.getBoundingClientRect();
  const origin = concernConnections.getBoundingClientRect();
  const length = path.getTotalLength();
  const halfPatch = gridConnection.offsetWidth / 2;
  const positions = Array.from({ length: 9 }, (_, index) => {
    const phase = index / 8;
    const point = path.getPointAtLength(length * (1 - (1 - phase) ** 3));
    const x = origin.left + point.x - grid.left;
    // The original grid only occupies the right side; light its nearest visible edge.
    const projected = Math.max(32, x);
    return {
      offset: phase * .58,
      transform: `translate(${projected - halfPatch}px, ${origin.top + point.y - grid.top - halfPatch}px)`,
      opacity: index === 0 ? 0 : x < 32 ? .55 : .82,
    };
  });
  positions.push({ ...positions.at(-1), offset: 1, opacity: 0 });
  gridConnectionAnimation = gridConnection.animate(positions, {
    delay: 100, duration: 950,
  });
}

function cancelCTAEffect() {
  ctaEffect?.cancel();
  ctaEffect = undefined;
  concernAction.classList.remove("is-activating-corners");
}

function resetCTAProximity() {
  ctaApproachPulse?.cancel();
  ctaApproachPulse = undefined;
  ctaWithinReach = undefined;
  concernCTA.style.removeProperty("--cta-pointer-glow");
  concernCTA.classList.remove("is-cta-near", "is-cta-hovered");
}

function updateCTAProximity(inView, pointerInSection) {
  if (!inView || !concernAction.classList.contains("is-proximity-ready") ||
      question.classList.contains("is-opening-survey") || document.hidden) {
    if (ctaWithinReach !== undefined) resetCTAProximity();
    return;
  }

  let distance = Infinity;
  if (ctaMouseInput && pointerInSection && concernHover.matches) {
    const rect = concernCTA.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight) {
      distance = Math.hypot(
        Math.max(0, rect.left - concernPointer.x, concernPointer.x - rect.right),
        Math.max(0, rect.top - concernPointer.y, concernPointer.y - rect.bottom),
      );
    }
  }

  const near = distance < concernReach;
  const hovering = distance === 0 && concernCTA.matches(":hover");
  const strength = hovering ? 1 : .72 * Math.pow(Math.max(0, 1 - distance / concernReach), 1.25);
  concernCTA.style.setProperty("--cta-pointer-glow", strength);
  concernCTA.classList.toggle("is-cta-near", near);
  concernCTA.classList.toggle("is-cta-hovered", hovering);

  if (near) {
    if (ctaWithinReach === false && !reducedMotion.matches) {
      ctaApproachPulse = concernCTA.animate([
        { "--cta-approach-pulse": 0 },
        { "--cta-approach-pulse": 1, offset: .3 },
        { "--cta-approach-pulse": 0 },
      ], { duration: 600, easing: "ease-in-out" });
    }
    ctaWithinReach = true;
  } else {
    ctaApproachPulse?.cancel();
    ctaApproachPulse = undefined;
    if (distance >= concernReach + 8 || ctaWithinReach === undefined) ctaWithinReach = false;
  }
}

function enableCTAProximity() {
  concernAction.classList.add("is-proximity-ready");
  scheduleConcernProximity();
}

function revealDesktopCTA() {
  if (window.innerWidth < 1024) return;
  const button = concernCTA.getBoundingClientRect();
  const selectedCard = concernButtons[selectedConcern].getBoundingClientRect();
  const viewportBottom = window.innerHeight;
  const hiddenHeight = button.bottom + 16 - viewportBottom;
  if (hiddenHeight <= 0 || button.top > viewportBottom + 160 ||
      selectedCard.bottom <= 0 || selectedCard.top >= viewportBottom) return;
  window.scrollBy({ top: hiddenHeight, behavior: reducedMotion.matches ? "instant" : "smooth" });
}

async function activateCTA(selection, quicker) {
  concernAction.classList.add("is-connector-visible");
  if (!reducedMotion.matches) {
    const tail = ctaLight.offsetHeight;
    const travel = ctaLight.parentElement.clientHeight;
    ctaEffect = ctaLight.animate([
      { transform: `translateY(${-tail}px)`, opacity: .72 },
      { transform: `translateY(${travel - tail}px)`, opacity: 1 },
    ], { duration: quicker ? 300 : 450, easing: "linear" });
    await ctaEffect.finished.catch(() => {});
    if (selection !== concernSelection) return;
  }

  concernAction.classList.add("is-illuminated");
  revealDesktopCTA();
  if (reducedMotion.matches) {
    enableCTAProximity();
    return;
  }
  concernAction.classList.add("is-activating-corners");
  ctaEffect = concernCTA.animate([
    { "--concern-corner-energy": 0 },
    { "--concern-corner-energy": 1, offset: .32 },
    { "--concern-corner-energy": 0 },
  ], { duration: 620, easing: "ease-in-out" });
  await ctaEffect.finished.catch(() => {});
  if (selection === concernSelection) {
    cancelCTAEffect();
    enableCTAProximity();
  }
}

concernCTA.addEventListener("click", event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  cancelCTAEffect();
  resetCTAProximity();
});

new ResizeObserver(positionGridLights).observe(concernGrid);
new IntersectionObserver(([entry]) => {
  gridVisible = entry.isIntersecting;
  syncConcernGrid();
}).observe(question);
document.addEventListener("visibilitychange", syncConcernGrid);
document.addEventListener("visibilitychange", () => {
  ctaMouseInput = false;
  resetCTAProximity();
});
reducedMotion.addEventListener("change", syncConcernGrid);

function updateConcernProximity() {
  proximityFrame = 0;
  const withinView = question.getBoundingClientRect();
  const inView = withinView.bottom > 0 && withinView.top < window.innerHeight &&
    !hero.classList.contains("is-portal-active");
  const focused = document.activeElement?.matches(":focus-visible")
    ? concernButtons.indexOf(document.activeElement) : -1;
  const pointerInSection = concernPointer && concernPointer.x >= withinView.left &&
    concernPointer.x <= withinView.right && concernPointer.y >= withinView.top && concernPointer.y <= withinView.bottom;
  updateCTAProximity(inView, pointerInSection);
  const distances = inView && pointerInSection ? concernButtons.map(button => {
    const rect = button.getBoundingClientRect();
    return Math.hypot(
      Math.max(0, rect.left - concernPointer.x, concernPointer.x - rect.right),
      Math.max(0, rect.top - concernPointer.y, concernPointer.y - rect.bottom),
    );
  }) : [];
  const eligible = index => index >= 0 && index !== selectedConcern &&
    !concernButtons[index].hasAttribute("data-hover-reset");
  let next = -1;
  let distance = concernReach;
  if (inView && (distances[selectedConcern] !== 0 || eligible(focused))) {
    for (const [index, value] of distances.entries()) {
      if (eligible(index) && value < distance) {
        next = index;
        distance = value;
      }
    }
    if (distance > 0 && eligible(focused)) {
      next = focused;
      distance = 0;
    } else if (distance > 0 && next !== -1 && eligible(proximityRow) &&
        distances[proximityRow] < Math.min(concernReach, distance + 8)) {
      next = proximityRow;
      distance = distances[next];
    }
  }

  if (proximityRow !== next && proximityRow >= 0) {
    const previous = concernRows[proximityRow];
    previous.classList.remove("is-proximity-target");
    previous.style.removeProperty("--concern-proximity");
  }
  proximityRow = next;
  let gridStrength = 0;
  if (next >= 0) {
    const strength = (1 - distance / concernReach) ** 1.25;
    concernRows[next].classList.add("is-proximity-target");
    concernRows[next].style.setProperty("--concern-proximity", strength);
    const card = concernButtons[next].getBoundingClientRect();
    const grid = concernGrid.getBoundingClientRect();
    const x = card.left + card.width / 2 - grid.left;
    gridStrength = strength * (x >= 0 ? 1 : .45);
    gridProximity.style.setProperty("--grid-focus-x", Math.max(32, x) + "px");
    gridProximity.style.setProperty("--grid-focus-y", card.top + card.height / 2 - grid.top + "px");
  }
  gridProximity.classList.toggle("is-lit", next >= 0);
  gridProximity.style.setProperty("--grid-proximity", gridStrength);
  const frame = concernFrame.getBoundingClientRect();
  const frameDistance = inView && pointerInSection ? Math.hypot(
    Math.max(0, frame.left - concernPointer.x, concernPointer.x - frame.right),
    Math.max(0, frame.top - concernPointer.y, concernPointer.y - frame.bottom),
  ) : Infinity;
  concernPicker.style.setProperty("--concern-frame-proximity", Math.max(0, 1 - frameDistance / 55));
  if (!inView) concernPointer = undefined;
}

function scheduleConcernProximity() {
  if (!proximityFrame) proximityFrame = requestAnimationFrame(updateConcernProximity);
}

function clearConcernPointer() {
  concernPointer = undefined;
  scheduleConcernProximity();
}

question.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || !concernHover.matches) return;
  ctaMouseInput = true;
  concernPointer = { x: event.clientX, y: event.clientY };
  scheduleConcernProximity();
}, { passive: true });
question.addEventListener("pointerdown", event => {
  if (event.pointerType === "mouse") return;
  ctaMouseInput = false;
  resetCTAProximity();
}, { passive: true });
question.addEventListener("pointerleave", clearConcernPointer);
question.addEventListener("pointercancel", clearConcernPointer);
question.addEventListener("focusin", scheduleConcernProximity);
question.addEventListener("focusout", scheduleConcernProximity);
window.addEventListener("blur", clearConcernPointer);
function refreshConcernProximity() {
  if (concernPointer || proximityRow >= 0) scheduleConcernProximity();
}
window.addEventListener("scroll", refreshConcernProximity, { passive: true });
window.addEventListener("resize", refreshConcernProximity);
concernHover.addEventListener("change", clearConcernPointer);

function positionConcernPaths() {
  const origin = concernPicker.getBoundingClientRect();
  const frame = concernFrame.getBoundingClientRect();
  const cards = concernButtons.map(button => button.getBoundingClientRect());
  const stacked = stackedConcerns.matches;
  const targetY = frame.top - origin.top;
  const gutter = stacked ? cards[0].right - origin.left + 8 :
    (cards[0].right + cards[1].left) / 2 - origin.left;

  concernPaths.forEach((path, index) => {
    const card = cards[index];
    const inset = .75;
    const outline = `M ${inset} ${inset} H ${card.width - inset} V ${card.height - inset} H ${inset} Z`;
    for (const stroke of concernBorderLights[index].children) stroke.setAttribute("d", outline);
    const onRight = !stacked && index % 2 === 1;
    const startX = (onRight ? card.left : card.right) - origin.left;
    const startY = card.bottom - origin.top - 9;
    const trackX = gutter + (stacked ? 0 : onRight ? 3 : -3);
    const radius = 4;
    const direction = Math.sign(trackX - startX);
    const approach = `M ${startX} ${startY} H ${trackX - direction * radius} Q ${trackX} ${startY} ${trackX} ${startY + radius}`;
    const entryX = frame.right - origin.left - 20;
    const turnY = targetY - 10;
    const arrival = stacked
      ? `V ${turnY - radius} Q ${trackX} ${turnY} ${trackX - radius} ${turnY} H ${entryX + radius} Q ${entryX} ${turnY} ${entryX} ${turnY + radius} V ${targetY}`
      : `V ${targetY}`;
    path.setAttribute("d", approach + arrival);
  });
}

const concernResize = new ResizeObserver(() => {
  positionConcernPaths();
  refreshConcernProximity();
});
for (const element of [concernPicker, concernFrame, ...concernButtons]) concernResize.observe(element);
stackedConcerns.addEventListener("change", positionConcernPaths);
positionConcernPaths();

function displayConcernDetail(activeDetail) {
  concernDescriptions.forEach((item, index) => {
    if (index === activeDetail) item.removeAttribute("aria-hidden");
    else item.setAttribute("aria-hidden", "true");
  });
  return concernAnalysis.describe(activeDetail);
}

question.addEventListener("truvie:portal-entry", () => {
  // Invalidate any selection still waiting for its connector or answer to finish.
  concernSelection += 1;
  selectedConcern = -1;
  cancelCTAEffect();
  resetCTAProximity();
  concernAction.classList.remove("is-connector-visible", "is-illuminated", "is-proximity-ready");
  concernFrameGlow?.cancel();
  concernLayerAnimations.forEach(animation => animation.cancel());
  gridConnectionAnimation?.cancel();
  concernButtons.forEach((choice, index) => {
    choice.setAttribute("aria-pressed", "false");
    choice.removeAttribute("data-hover-reset");
    const path = concernPaths[index];
    path.classList.remove("is-connected", "is-quick-connection");
    path.getAnimations().forEach(animation => animation.cancel());
  });
  displayConcernDetail(0);
  for (const detail of concernDescriptions) {
    detail.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  }
  concernAnalysis.morph(0, true);
  concernAnnouncement.textContent = "";
  clearConcernPointer();
});

concernButtons.forEach((button, index) => {
  button.addEventListener("pointerleave", () => {
    button.removeAttribute("data-hover-reset");
    scheduleConcernProximity();
  });
  button.addEventListener("click", async () => {
    const selection = ++concernSelection;
    const quicker = desktopConcernMotion.matches && selectedConcern !== -1 && selectedConcern !== index;
    cancelCTAEffect();
    concernFrameGlow?.cancel();
    concernAction.classList.remove("is-connector-visible", "is-illuminated", "is-proximity-ready");
    resetCTAProximity();
    selectedConcern = selectedConcern === index ? -1 : index;
    button.toggleAttribute("data-hover-reset", selectedConcern === -1);
    scheduleConcernProximity();
    for (const [item, choice] of concernButtons.entries()) {
      choice.setAttribute("aria-pressed", String(item === selectedConcern));
      concernPaths[item].classList.toggle("is-quick-connection", quicker && item === selectedConcern);
      concernPaths[item].classList.toggle("is-connected", item === selectedConcern);
    }
    const path = concernPaths[selectedConcern];
    lightConcernConnection(path);
    const gridLight = path && gridConnectionAnimation?.finished.catch(() => {});
    if (path) {
      await Promise.allSettled(path.getAnimations().map(animation => animation.finished));
      if (selection !== concernSelection) return;
    }

    const activeDetail = selectedConcern + 1;
    const diagramSummary = displayConcernDetail(activeDetail);
    concernAnnouncement.textContent = [
      concernDescriptions[activeDetail].textContent.trim(),
      diagramSummary,
    ].join(" ");
    concernLayerAnimations.forEach(animation => animation.cancel());
    if (!reducedMotion.matches) {
      if (path) {
        concernFrameGlow = concernFrame.animate([
          { "--concern-frame-energy": 0 },
          { "--concern-frame-energy": 1, offset: .25 },
          { "--concern-frame-energy": 0 },
        ], { duration: 620, easing: "ease-in-out" });
      }
      concernLayerAnimations = concernLayers.map((layer, index) => layer.animate([
        { transform: "translate(0, 0)" },
        { transform: index === 0 ? "translate(-7px, -5px)" : "translate(7px, 5px)", offset: .55 },
        { transform: "translate(0, 0)" },
      ], { delay: 200, duration: 450, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }));
    }
    const diagram = concernAnalysis.morph(activeDetail, reducedMotion.matches);
    if (!path) return;
    const answer = concernFrame.getAnimations({ subtree: true });
    await Promise.allSettled([diagram, gridLight, ...answer.map(animation => animation.finished)]);
    if (selection === concernSelection) activateCTA(selection, quicker);
  });
});

reducedMotion.addEventListener("change", () => {
  resetCTAProximity();
  scheduleConcernProximity();
  if (!reducedMotion.matches) return;
  concernLayerAnimations.forEach(animation => animation.cancel());
  concernFrameGlow?.cancel();
  concernAnalysis.finish();
  cancelCTAEffect();
});

if (!reducedMotion.matches) {
  const questionHeading = question.querySelector(".question-heading");
  question.classList.add("is-awaiting-entry");
  const questionEntry = new IntersectionObserver(([entry], observer) => {
    if (!question.classList.contains("is-awaiting-entry")) {
      observer.disconnect();
      return;
    }
    if (hero.classList.contains("is-portal-active")) return;
    const headingPassed = entry.boundingClientRect.bottom <= 0;
    if (entry.intersectionRatio < .35 && !headingPassed) return;

    question.classList.replace("is-awaiting-entry", "is-entering");
    observer.disconnect();
  }, { threshold: .35 });
  questionEntry.observe(questionHeading);
}

function navigateToSection(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey) return;

  event.preventDefault();
  if (location.hash !== event.currentTarget.hash) history.pushState(null, "", event.currentTarget.hash);
  const section = document.getElementById(event.currentTarget.hash.slice(1));
  section.focus({ preventScroll: true });
  section.scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth" });
}

headerLinks.forEach(link => link.addEventListener("click", navigateToSection));

function updateCurrentHeaderLink() {
  const readingLine = Math.min(90, window.innerHeight / 2);
  const sectionIndex = headerSections.findIndex(section => {
    const { top, bottom } = section.getBoundingClientRect();
    return top <= readingLine && bottom > readingLine;
  });
  const activeLink = headerLinks[sectionIndex];
  if (activeLink === currentHeaderLink) return;

  currentHeaderLink?.removeAttribute("aria-current");
  activeLink?.setAttribute("aria-current", "location");
  currentHeaderLink = activeLink;
}

function paintSharedArt(connectionProgress, connectionTop, width, height) {
  const tile = squares[0].offsetWidth;
  const step = tile * (window.innerWidth <= 767 ? .2 : .24);
  const separation = ramp(connectionTop / height, 1.03, 0);
  const zoom = ramp(connectionProgress, .48, 1.29);
  const highlight = ramp(connectionProgress, .19, .64);
  const stageX = width / 2;
  const stageY = height * .57;

  art.style.setProperty("--art-x", px(stageX));
  art.style.setProperty("--art-y", px(stageY));
  squares.forEach((square, index) => {
    const offset = (index - 1) * separation * step;
    square.style.setProperty("--offset-x", px(offset));
    square.style.setProperty("--offset-y", px(offset));
    square.style.setProperty("--square-opacity", index === 1 ? ramp(connectionTop / height, .72, .10) : separation);
  });

  const overlapSize = tile - step * 2;
  const scale = Math.max(width, height) / overlapSize + .06;
  art.style.setProperty("--overlap-size", px(overlapSize));
  art.style.setProperty("--overlap-x", px(mix(stageX, width / 2, zoom)));
  art.style.setProperty("--overlap-y", px(mix(stageY, height / 2, zoom)));
  art.style.setProperty("--overlap-scale", mix(1, scale, zoom));
  art.style.setProperty("--overlap-opacity", mix(.13, .92, highlight) * separation + zoom * .08);

  return zoom;
}

function paintHeroReveal() {
  if (reducedMotion.matches) return 1;

  const width = heroRevealStage.clientWidth;
  const height = heroRevealStage.clientHeight;
  const travel = heroReveal.offsetHeight - height;
  const progress = clamp(-heroReveal.getBoundingClientRect().top / Math.max(1, travel));
  const pullback = ramp(progress, .06, .91);
  const interiorReveal = ramp(progress, .22, .73);
  const exteriorReveal = ramp(progress, .73, .95);
  const mediaHeight = heroProductMedia.clientHeight;
  const frameTop = headerWordmark.parentElement.getBoundingClientRect().bottom + 12;
  const frameBottom = heroProductLotion.offsetTop - 12;
  // The longest cutout fills about 94% of the source frame.
  const enlargement = Math.min(1.5, Math.max(1, (frameBottom - frameTop) / Math.max(1, .94 * .86 * mediaHeight)));
  const mediaScale = mix(1, .86, pullback) * enlargement;
  const productCenterY = (frameTop + frameBottom) / 2 - .01 * mediaHeight * mediaScale;
  const centerShift = (productCenterY - height / 2) * pullback;
  const focalOffset = (activeProduct === 0 ? -.231 : -.15) * mediaHeight;
  const waterlineY = focalOffset * mediaScale * pullback + centerShift;
  const style = heroRevealStage.style;

  style.setProperty("--hero-media-scale", mediaScale);
  style.setProperty("--hero-media-y", px(-focalOffset * mediaScale * (1 - pullback) + centerShift));
  style.setProperty("--hero-field-x", px(mix(width * 1.3, width * .15, pullback)));
  style.setProperty("--hero-field-y", px(mix(height * 1.55, height * .12, pullback)));
  style.setProperty("--hero-field-center", px(height / 2 + waterlineY));
  style.setProperty("--hero-copy-visibility", 1 - ramp(progress, .035, .23));
  style.setProperty("--hero-interior-opacity", 1 - ramp(progress, .07, .65));
  style.setProperty("--hero-interior-scale", mix(1, .37, pullback));
  style.setProperty("--hero-zoom-visibility", progress >= .65 ? "hidden" : "visible");
  style.setProperty("--hero-scene-opacity", ramp(progress, .015, .28));
  style.setProperty("--hero-waterline-opacity", ramp(progress, .03, .19) * (1 - ramp(progress, .37, .76)));
  style.setProperty("--hero-waterline-y", px(waterlineY));
  style.setProperty("--hero-waterline-scale", mix(1.55, .25, pullback));
  style.setProperty("--hero-product-opacity", ramp(progress, .10, .73));
  style.setProperty("--hero-media-top", mix(mix(24, 22, interiorReveal), 0, exteriorReveal) + "%");
  style.setProperty("--hero-media-bottom", mix(mix(34, 73, interiorReveal), 100, exteriorReveal) + "%");
  style.setProperty("--hero-media-feather", mix(3, 0, exteriorReveal) + "%");
  heroRevealStage.toggleAttribute("data-product-ready", progress >= .91);
  return progress;
}

let renderFrame = 0;
function render() {
  renderFrame = 0;
  const scroller = document.scrollingElement;
  const scrollTop = scroller.scrollTop;
  const scrollRange = scroller.scrollHeight - scroller.clientHeight;
  const showBackToTop = scrollTop > 85 && scrollRange > 0;
  if (!showBackToTop && document.activeElement === backToTop) {
    headerWordmark.focus({ preventScroll: true });
  }
  backToTop.disabled = !showBackToTop;
  const readProgress = scrollRange > 0 ? clamp(scrollTop / scrollRange) : 0;
  backToTop.style.setProperty("--read-progress", `${readProgress * 100}%`);
  updateCurrentHeaderLink();
  syncHeroProductPlayback(paintHeroReveal());
  if (!storyViewport.matches) return;

  const width = art.clientWidth;
  const height = art.clientHeight;
  const heroBottom = hero.getBoundingClientRect().bottom;
  const connectionBox = connection.getBoundingClientRect();
  const promiseTop = promise.getBoundingClientRect().top;
  // Keep advancing the shared artwork while the promise section enters the viewport.
  const connectionProgress = -connectionBox.top / Math.max(1, connectionBox.height - height);
  const handoff = clamp(1 - heroBottom / height);

  hero.style.setProperty("--hero-art-offset", px(handoff * height * .16));
  hero.style.setProperty("--hero-copy-offset", px(-handoff * height * .11));
  const zoom = paintSharedArt(connectionProgress, connectionBox.top, width, height);

  const promiseArrival = 1 - promiseTop / height;
  story.style.setProperty("--slogan-opacity", ramp(zoom, .94, 1) * ramp(promiseArrival, .31, .65));
  story.style.setProperty("--promise-opacity", ramp(promiseArrival, .52, .83));
}

function scheduleRender() {
  if (!renderFrame) renderFrame = requestAnimationFrame(render);
}

function syncStoryMotion() {
  document.body.classList.toggle("story-motion", storyViewport.matches);
  if (!storyViewport.matches) {
    hero.style.removeProperty("--hero-art-offset");
    hero.style.removeProperty("--hero-copy-offset");
  }
  render();
}

const heroPullbackSteps = 4;
const heroWheelGap = 165;
let heroPullbackFrame = 0;
let heroStepIndex = 0;
let queuedHeroSteps = 0;
let heroTouchStart = null;
let lastHeroWheelTime = -Infinity;
let lastHeroWheelDirection = 0;
let capturedHeroWheel = false;

function playHeroPullbackStep() {
  if (reducedMotion.matches) return false;
  if (heroPullbackFrame) {
    if (heroStepIndex + queuedHeroSteps < heroPullbackSteps) queuedHeroSteps++;
    return true;
  }

  const scene = heroReveal.getBoundingClientRect();
  const travel = heroReveal.offsetHeight - heroRevealStage.offsetHeight;
  const start = -scene.top;
  const finish = travel * .96;
  if (travel <= 0 || start < -1 || start >= finish - 2) return false;

  const stepDistance = finish / heroPullbackSteps;
  heroStepIndex = Math.min(heroPullbackSteps, 1 + Math.floor((start + 2) / stepDistance));
  const distance = stepDistance * heroStepIndex - start;
  const scrollStart = window.scrollY;
  let lastFrame = performance.now();
  let elapsed = 0;

  function advance(now) {
    elapsed += Math.min(100, Math.max(0, now - lastFrame));
    lastFrame = now;
    const progress = clamp(elapsed / 600);
    const eased = progress * progress * (3 - 2 * progress);
    window.scrollTo({ top: scrollStart + distance * eased, behavior: "instant" });
    paintHeroReveal();

    if (progress < 1) {
      heroPullbackFrame = requestAnimationFrame(advance);
      return;
    }

    heroPullbackFrame = 0;
    if (queuedHeroSteps) {
      queuedHeroSteps--;
      playHeroPullbackStep();
    }
  }

  heroPullbackFrame = requestAnimationFrame(advance);
  return true;
}

window.addEventListener("wheel", event => {
  if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  const now = performance.now();
  const direction = Math.sign(event.deltaY);
  if (now - lastHeroWheelTime > heroWheelGap || direction !== lastHeroWheelDirection) {
    capturedHeroWheel = direction > 0 && playHeroPullbackStep();
  }
  lastHeroWheelTime = now;
  lastHeroWheelDirection = direction;
  if (capturedHeroWheel || heroPullbackFrame) event.preventDefault();
}, { passive: false });

window.addEventListener("touchstart", event => {
  const touch = event.touches[0];
  heroTouchStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, captured: false } : null;
}, { passive: true });

window.addEventListener("touchmove", event => {
  if (!heroTouchStart || event.touches.length !== 1 || !event.cancelable) return;
  if (heroTouchStart.captured) {
    event.preventDefault();
    return;
  }

  const touch = event.touches[0];
  const dx = touch.clientX - heroTouchStart.x;
  const dy = heroTouchStart.y - touch.clientY;
  if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
    heroTouchStart = null;
    return;
  }
  if (dy > 8 && playHeroPullbackStep()) {
    heroTouchStart.captured = true;
    event.preventDefault();
  }
}, { passive: false });

function clearHeroTouch() { heroTouchStart = null; }
window.addEventListener("touchend", clearHeroTouch, { passive: true });
window.addEventListener("touchcancel", clearHeroTouch, { passive: true });

window.addEventListener("keydown", event => {
  if (event.key === "Escape" && heroPullbackFrame) {
    cancelAnimationFrame(heroPullbackFrame);
    heroPullbackFrame = 0;
    queuedHeroSteps = 0;
    return;
  }
  if (event.defaultPrevented || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey ||
      event.target instanceof Element && event.target.closest("button, a, input, textarea, select, [contenteditable]")) return;
  if (!["ArrowDown", "PageDown", " "].includes(event.key)) return;
  if (event.repeat ? heroPullbackFrame : playHeroPullbackStep()) event.preventDefault();
});

window.addEventListener("scroll", scheduleRender, { passive: true });
window.addEventListener("resize", scheduleRender);
window.addEventListener("pageshow", scheduleRender);
document.addEventListener("visibilitychange", scheduleRender);
new ResizeObserver(scheduleRender).observe(document.body);
backToTop.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "instant" : "smooth" });
});
storyViewport.addEventListener("change", syncStoryMotion);
reducedMotion.addEventListener("change", scheduleRender);
document.fonts.ready.then(scheduleRender);
syncStoryMotion();

const loader = document.querySelector(".site-loader");
const ringPointer = window.matchMedia("(hover: hover) and (pointer: fine)");
const cursorRing = document.createElement("span");
cursorRing.className = "site-cursor-ring";
cursorRing.setAttribute("aria-hidden", "true");
cursorRing.hidden = true;
document.body.append(cursorRing);

const storyOverlap = art.querySelector(".story-overlap");
const cursorControls = "a[href], button, input, textarea, select, summary, [contenteditable]:not([contenteditable='false']), [role='button'], [role='link']";
let cursorPoint;
let cursorFrame = 0;
let cursorPress;

function hideCursorRing() {
  cursorPoint = undefined;
  cancelAnimationFrame(cursorFrame);
  cursorFrame = 0;
  cursorPress?.cancel();
  document.body.classList.remove("has-ring-cursor");
  cursorRing.hidden = true;
}

function isLightCursorSurface(target, x, y) {
  if (target.closest(".button, .skip-link")) return true;
  if (target.closest(".site-header .header-inner, .back-to-top")) return false;
  if (target.closest(".site-header")) {
    target = document.elementsFromPoint(x, y).find(element => !element.closest(".site-header")) ?? document.body;
  }
  if (target.closest(".hero, .perspective, .survey-analysis, .site-footer")) return false;
  if (!storyViewport.matches) return !target.closest(".promise");
  if (!target.closest(".promise")) return true;

  const { left, right, top, bottom } = storyOverlap.getBoundingClientRect();
  const overOverlap = x >= left && x <= right && y >= top && y <= bottom;
  return !overOverlap || Number(getComputedStyle(storyOverlap).opacity) < .6;
}

function updateCursorRing(event) {
  if (event.pointerType !== "mouse" || !ringPointer.matches || reducedMotion.matches ||
      !loader.hidden) {
    hideCursorRing();
    return false;
  }

  const { clientX, clientY } = event;
  const target = document.elementFromPoint(clientX, clientY);
  if (!target) {
    hideCursorRing();
    return false;
  }

  cursorPoint = { pointerType: "mouse", clientX, clientY };
  const control = target.closest(cursorControls);
  cursorRing.classList.toggle("is-interactive", Boolean(control && !control.matches(":disabled, [aria-disabled='true']")));
  cursorRing.classList.toggle("is-on-light", isLightCursorSurface(target, clientX, clientY));
  cursorRing.style.left = `${clientX}px`;
  cursorRing.style.top = `${clientY}px`;
  cursorRing.hidden = false;
  document.body.classList.add("has-ring-cursor");
  return true;
}

function scheduleCursorUpdate() {
  if (!cursorPoint || cursorFrame) return;
  cursorFrame = requestAnimationFrame(() => {
    cursorFrame = 0;
    updateCursorRing(cursorPoint);
  });
}

document.addEventListener("pointermove", updateCursorRing);
document.documentElement.addEventListener("pointerleave", hideCursorRing);
window.addEventListener("scroll", scheduleCursorUpdate, { passive: true });
window.addEventListener("resize", scheduleCursorUpdate);
window.addEventListener("blur", hideCursorRing);
ringPointer.addEventListener("change", hideCursorRing);
reducedMotion.addEventListener("change", hideCursorRing);

document.addEventListener("pointerdown", event => {
  const ringVisible = updateCursorRing(event);
  if (event.button !== 0 || event.pointerType === "touch" ||
      reducedMotion.matches || !loader.hidden) return;

  if (ringVisible) {
    cursorPress?.cancel();
    cursorPress = cursorRing.animate(
      [{ transform: "scale(.76)" }, { transform: "scale(1)" }],
      { duration: 180, easing: "ease-out" },
    );
  }

  const droplet = document.createElement("span");
  droplet.className = "cursor-droplet";
  droplet.setAttribute("aria-hidden", "true");
  const diameter = 10 + Math.floor(Math.random() * 51);
  droplet.style.setProperty("--droplet-size", `${diameter}px`);
  droplet.style.left = `${event.clientX}px`;
  droplet.style.top = `${event.clientY}px`;
  droplet.addEventListener("animationend", () => droplet.remove(), { once: true });
  droplet.addEventListener("animationcancel", () => droplet.remove(), { once: true });
  document.body.append(droplet);
});
const progress = loader.querySelector(".loader-progress");
let progressFrame = 0;
let closeTimer = 0;
const introSessionKey = "truvie-intro-seen";

function closeLoader() {
  cancelAnimationFrame(progressFrame);
  window.clearTimeout(closeTimer);
  if (!loader.hidden) {
    try {
      sessionStorage.setItem(introSessionKey, "1");
    } catch {
      // The intro still runs when browser storage is unavailable.
    }
  }
  loader.hidden = true;
  document.body.classList.remove("is-revealing", "is-quick-intro");
  hero.classList.toggle("is-presented", !reducedMotion.matches);
  window.removeEventListener("scroll", closeLoader);
  document.removeEventListener("focusin", closeLoader);
}

function startLoader() {
  if (reducedMotion.matches || window.location.hash || window.scrollY > 0) {
    closeLoader();
    return;
  }

  let returning = false;
  try {
    returning = sessionStorage.getItem(introSessionKey) === "1";
  } catch {
    // Use the first-visit timing when browser storage is unavailable.
  }
  const loaderStyle = getComputedStyle(loader);
  const lineDuration = parseFloat(loaderStyle.getPropertyValue("--loader-line-duration"));
  const stepDuration = parseFloat(loaderStyle.getPropertyValue("--loader-step-duration"));
  const stepSequenceDuration = stepDuration * 3;
  const analysisDelay = lineDuration * 2 + stepSequenceDuration;
  const minimumIntro = (returning ? 1350 : 1650) + stepSequenceDuration;
  const maximumIntro = (returning ? 1900 : 2200) + stepSequenceDuration;
  const revealTimeout = returning ? 1570 : 1790;
  document.body.classList.toggle("is-quick-intro", returning);
  const startedAt = performance.now();
  const preload = document.querySelector('link[rel="preload"][as="image"]');
  const image = new Image();
  let imageSettled = false;
  image.src = preload.href;
  const settleImage = () => { imageSettled = true; };
  image.decode().then(settleImage, settleImage);

  loader.hidden = false;
  window.addEventListener("scroll", closeLoader, { once: true, passive: true });
  document.addEventListener("focusin", closeLoader, { once: true });

  function paintLoaderProgress(percent) {
    progress.textContent = String(Math.floor(percent));
    loader.style.setProperty("--loader-analysis-progress", percent / 100);
  }

  function updateProgress(now) {
    const elapsed = now - startedAt;
    if ((imageSettled && elapsed >= minimumIntro) || elapsed >= maximumIntro) {
      paintLoaderProgress(100);
      hero.classList.add("is-presented");
      document.body.classList.add("is-revealing");
      closeTimer = window.setTimeout(closeLoader, revealTimeout);
      return;
    }

    const analysisElapsed = Math.max(0, elapsed - analysisDelay);
    const analysisDuration = minimumIntro - analysisDelay;
    paintLoaderProgress(Math.min(99, analysisElapsed / analysisDuration * 100));
    progressFrame = requestAnimationFrame(updateProgress);
  }

  progressFrame = requestAnimationFrame(updateProgress);
}

loader.addEventListener("transitionend", event => {
  if (event.target === loader && event.propertyName === "--loader-edge") closeLoader();
});
reducedMotion.addEventListener("change", closeLoader);
startLoader();

