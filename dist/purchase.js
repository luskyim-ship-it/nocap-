{
  const view = document.querySelector('.product-view');
  const stage = view.querySelector('.product-stage');
  const spacer = view.querySelector('.purchase-scroll-spacer');
  const scene = view.querySelector('.purchase-scene');
  const card = scene.querySelector('.purchase-card');
  const display = card.querySelector('.purchase-display');
  const purchaseModel = display.querySelector('.purchase-model');
  const dragHand = display.querySelector('.purchase-drag-hand');
  const surface = card.querySelector('.purchase-card-surface');
  const cutoutResize = new ResizeObserver(() => {
    if (!display.offsetWidth) return;
    const cardBounds = card.getBoundingClientRect();
    const bounds = display.getBoundingClientRect();
    surface.style.setProperty('--purchase-display-left', (bounds.left - cardBounds.left + card.scrollLeft) + 'px');
    surface.style.setProperty('--purchase-display-top', (bounds.top - cardBounds.top + card.scrollTop) + 'px');
    surface.style.setProperty('--purchase-display-width', bounds.width + 'px');
    surface.style.setProperty('--purchase-display-height', bounds.height + 'px');
  });
  cutoutResize.observe(card);
  cutoutResize.observe(display);
  const items = [...card.querySelectorAll('[data-purchase-reveal]')];
  const overlay = document.querySelector('.purchase-ocean');
  const video = overlay.querySelector('video');
  const canvas = overlay.querySelector('canvas');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobilePurchase = matchMedia('(max-width: 43rem)');
  let dragHandFade;
  let dragHandTouch;
  const dragHandVisibility = new IntersectionObserver(([entry]) => {
    dragHand.classList.toggle('is-in-view', entry.isIntersecting);
    if (!entry.isIntersecting) resetDragHand();
  });
  dragHandVisibility.observe(display);

  function resetDragHand() {
    dragHandFade?.cancel();
    dragHandFade = null;
    dragHandTouch = null;
    dragHand.classList.remove('is-dismissed');
  }

  function dismissDragHand() {
    if (dragHand.classList.contains('is-dismissed')) return;
    const style = getComputedStyle(dragHand);
    const { opacity, transform } = style;
    dragHand.classList.add('is-dismissed');
    if (Number(opacity) > 0) {
      dragHandFade = dragHand.animate([{ opacity, transform }, { opacity: 0, transform }],
        { duration: 300, easing: 'ease-in-out' });
    }
  }

  purchaseModel.addEventListener('touchstart', event => {
    const touch = event.changedTouches[0];
    dragHandTouch = !scene.inert && event.touches.length === 1
      ? { id: touch.identifier, x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  purchaseModel.addEventListener('touchmove', event => {
    if (mobilePurchase.matches && !scene.inert) {
      event.stopPropagation();
      return;
    }
    if (!dragHandTouch || scene.inert || event.touches.length !== 1) return;
    const touch = event.changedTouches[0];
    if (touch.identifier === dragHandTouch.id &&
        Math.hypot(touch.clientX - dragHandTouch.x, touch.clientY - dragHandTouch.y) >= 4) {
      dismissDragHand();
      dragHandTouch = null;
    }
  }, { passive: true });
  const intro = [...stage.querySelectorAll(':scope > .product-visual, :scope > .product-copy-stack, :scope > .product-navigation, :scope > .product-description-toggle')];
  const swapTime = 1.74;
  const emptyTime = 4;
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
  const smooth = (from, to, t) => {
    const x = clamp((t - from) / (to - from));
    return x * x * (3 - 2 * x);
  };

  const product = { volumeMl: null, unitPrice: null };
  const quantityDisplay = card.querySelector('[data-purchase-quantity]');
  const decrease = card.querySelector('[data-purchase-change="-1"]');
  const increase = card.querySelector('[data-purchase-change="1"]');
  const favorite = card.querySelector('.purchase-favorite');
  const status = card.querySelector('.purchase-status');
  const priceLabel = card.querySelector('[data-purchase-price]');
  const volumeLabel = card.querySelector('[data-purchase-volume]');
  const totalLabel = card.querySelector('[data-purchase-total]');
  const won = new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' });
  let quantity = 1;
  let cartQuantity = 0;
  let statusTimer;
  let statusFade;

  function showPurchaseStatus(message) {
    clearTimeout(statusTimer);
    statusFade?.cancel();
    statusFade = null;
    status.textContent = message;

    statusTimer = setTimeout(() => {
      if (motion.matches) {
        status.textContent = '';
        return;
      }

      const fade = status.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 350, easing: 'ease-out', fill: 'forwards'
      });
      statusFade = fade;
      fade.onfinish = () => {
        if (statusFade !== fade) return;
        status.textContent = '';
        statusFade = null;
        fade.cancel();
      };
    }, 3000);
  }

  if (product.volumeMl !== null) volumeLabel.textContent = product.volumeMl + ' mL';
  if (product.unitPrice !== null) priceLabel.textContent = won.format(product.unitPrice);

  function renderQuantity() {
    quantityDisplay.value = String(quantity);
    decrease.disabled = quantity === 1;
    if (product.unitPrice !== null) totalLabel.value = won.format(product.unitPrice * quantity);
  }

  decrease.addEventListener('click', () => {
    quantity = Math.max(1, quantity - 1);
    renderQuantity();
  });
  increase.addEventListener('click', () => {
    quantity++;
    renderQuantity();
  });
  favorite.addEventListener('click', () => {
    favorite.setAttribute('aria-pressed', String(favorite.getAttribute('aria-pressed') !== 'true'));
  });
  const buy = card.querySelector('.purchase-buy');
  buy.addEventListener('click', async () => {
    if (buy.classList.contains('is-confirming')) return;
    const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const scale = parseFloat(getComputedStyle(buy).scale) || 1;
    const animate = !motion.matches;
    buy.classList.add('is-confirming');

    let press;
    if (animate) {
      press = buy.animate([{ scale }, { scale: .96 }], {
        duration: 200 * Math.max(0, Math.min(1, (scale - .96) / .04)),
        easing,
        fill: 'forwards'
      });
      await press.finished;
    }

    buy.classList.add('is-confirmed');
    playBuyRipple('confirmation');
    showPurchaseStatus('구매 완료 미리보기입니다. 실제 결제는 진행되지 않았습니다.');
    if (press) {
      buy.animate([{ scale: .96 }, { scale: 1 }], { duration: 450, easing });
      press.cancel();
    }

    await new Promise(resolve => setTimeout(resolve, animate ? 2400 : 2000));
    buy.classList.replace('is-confirmed', 'is-resetting');
    if (!motion.matches) await new Promise(resolve => setTimeout(resolve, 250));
    buy.classList.remove('is-resetting', 'is-confirming');
  });
  card.querySelector('.purchase-cart').addEventListener('click', () => {
    cartQuantity += quantity;
    showPurchaseStatus('장바구니에 임시로 담긴 수량 ' + cartQuantity + '개');
  });
  renderQuantity();

  const details = card.querySelector('.purchase-details');
  const koreanName = details.querySelector('.purchase-korean-name');
  const volumeText = details.querySelector('.purchase-volume span');
  const priceText = details.querySelector('.purchase-pricing span');
  const quantityControl = details.querySelector('.purchase-quantity');
  const textMetrics = document.createElement('canvas').getContext('2d');
  const textRange = document.createRange();

  function textEdge(element, bottom) {
    const text = element.firstChild;
    const style = getComputedStyle(element);
    textMetrics.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    textRange.selectNodeContents(element);
    const lines = textRange.getClientRects();
    const line = lines[bottom ? lines.length - 1 : 0];
    if (!line) return null;

    let content = text.textContent;
    if (lines.length > 1) {
      content = '';
      for (let i = 0; i < text.length; i++) {
        textRange.setStart(text, i);
        textRange.setEnd(text, i + 1);
        if (textRange.getBoundingClientRect().top === line.top) content += text.data[i];
      }
    }
    const metrics = textMetrics.measureText(content);
    const baseline = line.top + metrics.fontBoundingBoxAscent;
    return bottom ? baseline + metrics.actualBoundingBoxDescent : baseline - metrics.actualBoundingBoxAscent;
  }

  function alignPurchaseInfo() {
    if (!textMetrics || !card.offsetWidth) return;
    const nameBottom = textEdge(koreanName, true);
    const volumeTop = textEdge(volumeText, false);
    const priceBottom = textEdge(priceText, true);
    if (![nameBottom, volumeTop, priceBottom].every(Number.isFinite)) return;

    const quantityTop = quantityControl.getBoundingClientRect().top;
    const offset = parseFloat(details.style.getPropertyValue('--purchase-info-offset')) || 0;
    // Translate both rows together while retaining their grid tracks and spacing.
    const correction = ((quantityTop - priceBottom) - (volumeTop - nameBottom)) / 2;
    if (Math.abs(correction) > 0.01) {
      details.style.setProperty('--purchase-info-offset', (offset + correction) + 'px');
    }
  }

  const infoObserver = new ResizeObserver(alignPurchaseInfo);
  for (const element of [details, koreanName, volumeText.parentElement, priceText.parentElement, quantityControl]) {
    infoObserver.observe(element);
  }
  document.fonts.ready.then(alignPurchaseInfo);

  const ripple = buy.querySelector('canvas');
  const prepareRipple = () => {
    const gl = ripple.getContext('webgl', { alpha: true });
    if (!gl) return null;

    const program = gl.createProgram();
    const sources = [
      [gl.VERTEX_SHADER, 'attribute vec2 vertex; void main() { gl_Position = vec4(vertex, 0.0, 1.0); }'],
      [gl.FRAGMENT_SHADER, `
        precision mediump float;
        uniform vec2 size;
        uniform float progress;
        uniform float strength;
        ${document.getElementById('water-ripple-shader').textContent}
        void main() {
          vec2 point = (gl_FragCoord.xy - size * 0.5) * (5.3 / length(size));
          float light = waterRipple(point, progress) * strength;
          gl_FragColor = vec4(vec3(light), light);
        }
      `]
    ];
    for (const [type, source] of sources) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }

    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vertex = gl.getAttribLocation(program, 'vertex');
    gl.vertexAttribPointer(vertex, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vertex);

    const size = gl.getUniformLocation(program, 'size');
    const progress = gl.getUniformLocation(program, 'progress');
    const strength = gl.getUniformLocation(program, 'strength');
    return (sweep, onset = 0) => {
      gl.viewport(0, 0, ripple.width, ripple.height);
      gl.uniform2f(size, ripple.width, ripple.height);
      gl.uniform1f(progress, sweep);
      gl.uniform1f(strength, .18 * Math.max(onset, Math.sin(Math.PI * sweep) ** 2));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  };

  let drawRipple;
  let rippleFrame = 0;
  let rippleFade;
  let confirmationRipple = false;
  let buyHovered = false;

  function playBuyRipple(trigger = 'hover') {
    if (motion.matches) return;
    const confirmed = trigger === 'confirmation';
    if (!confirmed && (rippleFrame || rippleFade || buy.classList.contains('is-confirming'))) return;
    const width = Math.round(ripple.clientWidth * devicePixelRatio);
    const height = Math.round(ripple.clientHeight * devicePixelRatio);
    if (!width || !height) return;
    if (confirmed) {
      cancelAnimationFrame(rippleFrame);
      rippleFrame = 0;
      rippleFade?.cancel();
      rippleFade = null;
    }
    if (ripple.width !== width) ripple.width = width;
    if (ripple.height !== height) ripple.height = height;
    drawRipple = drawRipple === undefined ? prepareRipple() : drawRipple;
    if (!drawRipple) return;
    confirmationRipple = confirmed;
    const started = performance.now();
    function expand(now) {
      const elapsed = now - started;
      const sweep = .19 * clamp(elapsed / 230) + .81 * clamp((elapsed - 230) / 4970);
      // Bring the first crest into view promptly, then let the existing sweep take over.
      const onset = .6 * smooth(0, 85, elapsed) * (1 - smooth(230, 1000, elapsed));
      drawRipple(sweep, onset);
      rippleFrame = sweep < 1 ? requestAnimationFrame(expand) : 0;
      if (!rippleFrame) confirmationRipple = false;
    }
    rippleFrame = requestAnimationFrame(expand);
  }

  buy.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    buyHovered = true;
    playBuyRipple();
  });

  buy.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    buyHovered = false;
    if (!rippleFrame || rippleFade || confirmationRipple) return;
    rippleFade = ripple.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 350, easing: 'ease-out', fill: 'forwards'
    });
    rippleFade.onfinish = () => {
      cancelAnimationFrame(rippleFrame);
      rippleFrame = 0;
      drawRipple(0);
      rippleFade.cancel();
      rippleFade = null;
      if (buyHovered) playBuyRipple();
    };
  });

  function createOceanRenderer() {
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }

    const vertex = compile(gl.VERTEX_SHADER, [
      'attribute vec2 position;',
      'varying vec2 texturePosition;',
      'void main() {',
      '  texturePosition = vec2(0.5 + 0.5 * position.x, 0.5 - 0.5 * position.y);',
      '  gl_Position = vec4(position, 0.0, 1.0);',
      '}'
    ].join('\n'));
    const fragment = compile(gl.FRAGMENT_SHADER, `
precision mediump float;

uniform sampler2D ocean;
uniform vec2 crop;
uniform float seal;
varying vec2 texturePosition;

vec4 coverSample(vec2 uv) {
  vec4 water = texture2D(ocean, uv);
  float weight = smoothstep(0.5, 0.98, water.a);
  return vec4(water.rgb * weight, weight);
}

void main() {
  vec2 uv = (texturePosition - 0.5) * crop + 0.5;
  vec4 water = texture2D(ocean, uv);
  float cover = (1.0 - water.a) * seal;
  vec3 fill = vec3(0.0);
  if (cover > 0.0) {
    vec4 samples = coverSample(uv + vec2(0.18, 0.12)) * 2.0
                 + coverSample(uv + vec2(0.31, 0.17))
                 + coverSample(uv + vec2(0.43, 0.24));
    fill = mix(vec3(0.23, 0.42, 0.57), samples.rgb / max(samples.a, 0.001),
               smoothstep(0.0, 0.65, samples.a));
  }
  gl_FragColor = vec4(water.rgb * water.a + fill * cover, water.a + cover);
}
    `);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const crop = gl.getUniformLocation(program, 'crop');
    const seal = gl.getUniformLocation(program, 'seal');

    let textureWidth = 0;
    let textureHeight = 0;
    return (time) => {
      const w = document.documentElement.clientWidth;
      const h = window.innerHeight;
      const pixelBudget = Math.max(1, Math.sqrt(2400000 / (w * h)));
      const density = Math.min(devicePixelRatio || 1, 2, pixelBudget);
      const width = Math.round(w * density), height = Math.round(h * density);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      const ratio = (w / h) / (video.videoWidth / video.videoHeight);
      gl.uniform2f(crop, Math.min(1, ratio), Math.min(1, 1 / ratio));
      // Briefly extend the wave over the last transparent corner while the section changes.
      gl.uniform1f(seal, smooth(1.61, swapTime, time) * (1 - smooth(1.77, 1.94, time)));
      if (textureWidth !== video.videoWidth || textureHeight !== video.videoHeight) {
        textureWidth = video.videoWidth;
        textureHeight = video.videoHeight;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, video);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  let drawOcean = null;
  let videoFailed = false;
  let waitingSince = 0;
  let loadTimer = 0;
  let requestedProgress = 0;
  let leavingPurchase = false;
  let transitionFrame = 0;
  let seekPending = false;
  let seekTimer = 0;
  let lastPaintedTime = null;
  let automaticOcean = null;
  let automaticTouchY = null;
  let headerOcean = null;

  function setupOcean() {
    if (drawOcean || videoFailed || motion.matches) return;
    try {
      drawOcean = createOceanRenderer();
      if (!drawOcean) videoFailed = true;
    } catch (error) {
      videoFailed = true;
      console.warn('Ocean transition unavailable:', error);
    }
  }

  function easeCard(value) {
    let low = 0, high = 1;
    for (let i = 0; i < 13; i++) {
      const t = (low + high) / 2, r = 1 - t;
      const x = 3 * r * r * t * .16 + 3 * r * t * t * .3 + t * t * t;
      if (x < value) low = t;
      else high = t;
    }
    return 1 - (1 - (low + high) / 2) ** 3;
  }

  let modelDrag = null;
  let modelReturnFrame = 0;
  let modelYaw = 0;
  const frontPolarAngle = 83;
  let modelPolarAngle = frontPolarAngle;

  function setPurchaseModelOrbit(yaw, polarAngle = frontPolarAngle) {
    modelYaw = yaw;
    modelPolarAngle = Math.max(1, Math.min(179, polarAngle));
    const orbit = `${yaw}deg ${modelPolarAngle}deg auto`;
    if (purchaseModel.getAttribute('camera-orbit') !== orbit) {
      purchaseModel.setAttribute('camera-orbit', orbit);
      purchaseModel.jumpCameraToGoal?.();
    }
  }

  function stopPurchaseModelDrag() {
    cancelAnimationFrame(modelReturnFrame);
    modelReturnFrame = 0;
    const pointer = modelDrag?.pointer;
    modelDrag = null;
    if (pointer !== undefined && purchaseModel.hasPointerCapture(pointer)) {
      purchaseModel.releasePointerCapture(pointer);
    }
  }

  purchaseModel.addEventListener('pointerdown', event => {
    const touchDrag = mobilePurchase.matches && event.pointerType === 'touch' && event.isPrimary;
    if (scene.inert || modelDrag || (event.pointerType !== 'mouse' && !touchDrag) || event.button !== 0) return;
    stopPurchaseModelDrag();
    modelDrag = {
      pointer: event.pointerId, x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY,
      time: event.timeStamp, yawSpeed: 0, polarSpeed: 0
    };
    if (event.isTrusted) purchaseModel.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  purchaseModel.addEventListener('pointermove', event => {
    if (event.pointerId !== modelDrag?.pointer) return;
    if (Math.hypot(event.clientX - modelDrag.startX, event.clientY - modelDrag.startY) >= 4) {
      dismissDragHand();
    }
    const deltaX = modelDrag.x - event.clientX;
    const deltaY = modelDrag.y - event.clientY;
    // Undo the mobile viewer's effective -90° rotation before orbiting.
    const yawDelta = (mobilePurchase.matches ? -deltaY : deltaX) * 0.26;
    const polarDelta = (mobilePurchase.matches ? deltaX : deltaY) * 0.26;
    const elapsed = Math.max(8, event.timeStamp - modelDrag.time);
    const previousPolarAngle = modelPolarAngle;
    setPurchaseModelOrbit(modelYaw + yawDelta, modelPolarAngle + polarDelta);
    modelDrag.yawSpeed = Math.max(-0.24, Math.min(0.24, yawDelta / elapsed));
    modelDrag.polarSpeed = Math.max(-0.24, Math.min(0.24, (modelPolarAngle - previousPolarAngle) / elapsed));
    modelDrag.x = event.clientX;
    modelDrag.y = event.clientY;
    modelDrag.time = event.timeStamp;
  });

  function releasePurchaseModel(event) {
    if (event.pointerId !== modelDrag?.pointer) return;
    const idle = event.timeStamp - modelDrag.time;
    const momentum = event.type === 'pointerup' ? 1 - clamp(idle / 100) : 0;
    const yawSpeed = modelDrag.yawSpeed * momentum;
    const polarSpeed = modelDrag.polarSpeed * momentum;
    stopPurchaseModelDrag();
    if (motion.matches) {
      setPurchaseModelOrbit(0);
      return;
    }

    const startYaw = modelYaw;
    const coastTime = 280;
    const startPolar = modelPolarAngle;
    const coastYaw = startYaw + yawSpeed * coastTime / 2;
    const coastPolar = Math.max(1, Math.min(179, startPolar + polarSpeed * coastTime / 2));
    const frontYaw = 360 * Math.round(coastYaw / 360);
    const start = performance.now();
    function settle(now) {
      const elapsed = now - start;
      if (elapsed < coastTime) {
        const progress = elapsed / coastTime;
        const distance = coastTime * (progress - progress ** 2 / 2);
        setPurchaseModelOrbit(startYaw + yawSpeed * distance, startPolar + polarSpeed * distance);
      } else {
        const progress = smooth(coastTime, coastTime + 720, elapsed);
        setPurchaseModelOrbit(progress === 1 ? 0 : coastYaw + (frontYaw - coastYaw) * progress,
          coastPolar + (frontPolarAngle - coastPolar) * progress);
        if (progress === 1) {
          modelReturnFrame = 0;
          return;
        }
      }
      modelReturnFrame = requestAnimationFrame(settle);
    }
    modelReturnFrame = requestAnimationFrame(settle);
  }

  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    purchaseModel.addEventListener(event, releasePurchaseModel);
  }

  function renderPurchase(time, ready = false, immediate = false) {
    const visible = time >= swapTime;
    const wasVisible = stage.classList.contains('is-purchase-visible');
    stage.classList.toggle('is-purchase-visible', visible && !motion.matches);
    stage.classList.toggle('is-purchase-ready', ready && !motion.matches);
    const wasReady = !scene.inert;
    scene.inert = !ready;
    if (wasReady && !ready) resetDragHand();
    for (const element of intro) element.inert = visible && !motion.matches;
    if (wasVisible !== stage.classList.contains('is-purchase-visible')) {
      stage.dispatchEvent(new Event('purchase-scene-change'));
    }

    const progress = clamp((time - swapTime) / (emptyTime - swapTime));
    const entrance = immediate || ready ? 1 : progress === 0 ? 0 : easeCard(progress);
    const distance = (document.documentElement.clientWidth + card.offsetWidth) / 2 + 24;
    card.style.setProperty('--purchase-card-x', distance * (1 - entrance) + 'px');
    const modelProgress = motion.matches || ready || immediate ? 1 : progress;
    if (!ready || !wasReady) {
      stopPurchaseModelDrag();
      setPurchaseModelOrbit(leavingPurchase ? 0 : -330 * (1 - entrance));
    }
    purchaseModel.style.setProperty('--purchase-model-opacity', smooth(0, 0.48, modelProgress));
    items.forEach((item, index) => {
      const t = ready || immediate ? 1 : clamp((time - 2.36 - .06 * index) / .4);
      const show = 1 - (1 - t) ** 2;
      item.style.setProperty('--purchase-item-opacity', show);
      item.style.setProperty('--purchase-item-x', 12 * (1 - show) + 'px');
      if (index === 0) card.style.setProperty('--purchase-favorite-opacity', show);
    });
  }

  function fallbackPurchase() {
    overlay.hidden = true;
    const visible = requestedProgress >= .4;
    renderPurchase(visible ? emptyTime : 0, visible, visible);
  }

  function isSweeping() {
    return requestedProgress > 0 && requestedProgress < 1 && !motion.matches;
  }

  function paintOcean(time) {
    if (!isSweeping() || videoFailed) return;
    try {
      drawOcean(time);
      lastPaintedTime = time;
      overlay.hidden = false;
      renderPurchase(time);
    } catch (error) {
      videoFailed = true;
      stopAutomaticOcean();
      fallbackPurchase();
      console.warn('Ocean frame unavailable:', error);
    }
  }

  function introDistance() {
    return view.offsetHeight - stage.offsetHeight - spacer.offsetHeight;
  }

  function updateTransition() {
    transitionFrame = 0;
    if (motion.matches) {
      const bounds = scene.getBoundingClientRect();
      const center = window.innerHeight / 2;
      scene.classList.toggle('is-current-section', bounds.top <= center && bounds.bottom > center);
      return;
    }
    if (automaticOcean || headerOcean) return;
    const travel = spacer.offsetHeight;
    const traveled = -view.getBoundingClientRect().top - introDistance();
    const nextProgress = travel ? traveled >= travel - 1 ? 1 : clamp(traveled / travel) : 0;
    if (nextProgress !== requestedProgress) leavingPurchase = nextProgress < requestedProgress;
    requestedProgress = nextProgress;

    if (!isSweeping()) {
      overlay.hidden = true;
      lastPaintedTime = null;
      if (loadTimer) clearTimeout(loadTimer);
      loadTimer = waitingSince = 0;
      const complete = requestedProgress >= 1;
      renderPurchase(complete ? emptyTime : 0, complete);
      return;
    }

    setupOcean();
    if (videoFailed) { fallbackPurchase(); return; }
    if (video.readyState < 2 && !seekPending) {
      if (!waitingSince) {
        waitingSince = performance.now();
        loadTimer = setTimeout(() => {
          if (isSweeping() && video.readyState < 2 && !seekPending) {
            videoFailed = true;
            fallbackPurchase();
          }
        }, 2600);
      }
      return;
    }
    if (seekPending) return;
    const time = requestedProgress * Math.min(emptyTime, video.duration - .035);
    if (Math.abs(video.currentTime - time) >= .016) {
      seekPending = true;
      video.currentTime = time;
      seekTimer = setTimeout(() => {
        if (seekPending) {
          seekPending = false;
          videoFailed = true;
          queueTransition();
        }
      }, 1800);
    } else if (lastPaintedTime !== video.currentTime) {
      paintOcean(video.currentTime);
    }
  }

  function queueTransition() {
    if (!transitionFrame) transitionFrame = requestAnimationFrame(updateTransition);
  }

  function stopAutomaticOcean() {
    if (!automaticOcean) return;
    cancelAnimationFrame(automaticOcean.frame);
    automaticOcean = null;
    video.pause();
    queueTransition();
  }

  function followAutomaticOcean() {
    if (!automaticOcean) return;
    const { direction, started, startTime } = automaticOcean;
    const reversing = direction < 0;
    leavingPurchase = reversing;
    const time = reversing
      ? Math.max(0, startTime - (performance.now() - started) / 1000)
      : video.currentTime;
    const complete = reversing ? time === 0 : time >= emptyTime || video.ended;
    requestedProgress = complete ? (reversing ? 0 : 1) : time / emptyTime;
    window.scrollTo({
      top: window.scrollY + view.getBoundingClientRect().top + introDistance() + spacer.offsetHeight * requestedProgress,
      behavior: 'instant'
    });

    if (complete) {
      stopAutomaticOcean();
      overlay.hidden = true;
      renderPurchase(reversing ? 0 : emptyTime, !reversing);
      return;
    }

    if (reversing) {
      if (!video.seeking && Math.abs(video.currentTime - time) >= .024) video.currentTime = time;
    } else if (lastPaintedTime === null || time - lastPaintedTime >= .024) {
      paintOcean(time);
    }
    if (automaticOcean) automaticOcean.frame = requestAnimationFrame(followAutomaticOcean);
  }

  function goToPurchase(time) {
    const top = motion.matches ? scene.getBoundingClientRect().top :
      view.getBoundingClientRect().top + introDistance() + spacer.offsetHeight;
    window.scrollBy({ top, behavior: 'instant' });
    renderPurchase(time, time >= emptyTime, motion.matches);
  }

  function swapHeaderDestination(playback, time) {
    playback.swapped = true;
    if (playback.destination === 'shop') {
      goToPurchase(time);
    } else {
      renderPurchase(motion.matches ? emptyTime : 0, motion.matches, motion.matches);
      playback.navigate();
    }
  }

  function finishHeaderOcean(playback) {
    if (headerOcean !== playback) return;
    if (!playback.swapped) swapHeaderDestination(playback, emptyTime);
    else if (playback.destination === 'shop') renderPurchase(emptyTime, true, motion.matches);
    cancelAnimationFrame(playback.frame);
    clearTimeout(playback.timeout);
    headerOcean = null;
    video.pause();
    overlay.hidden = true;
    lastPaintedTime = null;
    document.documentElement.classList.remove('is-header-ocean-playing');
    queueTransition();
  }

  function followHeaderOcean() {
    const playback = headerOcean;
    const time = video.currentTime;
    const swapping = time >= swapTime && !playback.swapped;
    try {
      if (swapping) {
        drawOcean(swapTime);
        overlay.hidden = false;
        swapHeaderDestination(playback, swapTime);
      } else if (time < emptyTime && !video.ended) {
        drawOcean(time);
        overlay.hidden = false;
        if (playback.swapped && playback.destination === 'shop') renderPurchase(time);
      }
    } catch (error) {
      videoFailed = true;
      console.warn('Ocean frame unavailable:', error);
      finishHeaderOcean(playback);
      return;
    }
    if (!swapping && (time >= emptyTime || video.ended)) {
      finishHeaderOcean(playback);
    } else {
      playback.frame = requestAnimationFrame(followHeaderOcean);
    }
  }

  document.addEventListener('nocap-header-navigation', event => {
    if (headerOcean || automaticOcean) return;
    const { destination, prepare, navigate } = event.detail;
    const showingPurchase = motion.matches
      ? scene.getBoundingClientRect().top <= 1 && scene.getBoundingClientRect().bottom > 1
      : stage.classList.contains('is-purchase-visible') &&
        stage.getBoundingClientRect().bottom > 1;
    if (destination === 'shop' && showingPurchase) return;
    prepare();
    if (destination !== 'shop' && !showingPurchase) {
      renderPurchase(motion.matches ? emptyTime : 0, motion.matches, motion.matches);
      navigate();
      queueTransition();
      return;
    }

    leavingPurchase = destination !== 'shop';
    const playback = { destination, navigate, frame: 0, swapped: false };
    headerOcean = playback;
    setupOcean();
    if (motion.matches || videoFailed || !drawOcean) {
      finishHeaderOcean(playback);
      return;
    }
    document.documentElement.classList.add('is-header-ocean-playing');
    // Keep the outgoing screen in place until the existing chroma-key seal is opaque.
    overlay.hidden = true;
    video.currentTime = 0;
    playback.timeout = setTimeout(() => finishHeaderOcean(playback), 8000);
    video.play().then(() => {
      if (headerOcean === playback) playback.frame = requestAnimationFrame(followHeaderOcean);
    }).catch(() => finishHeaderOcean(playback));
  });

  function blockHeaderScroll(event) {
    if (headerOcean && event.cancelable) event.preventDefault();
  }
  window.addEventListener('wheel', blockHeaderScroll, { capture: true, passive: false });
  window.addEventListener('touchmove', blockHeaderScroll, { capture: true, passive: false });
  window.addEventListener('keydown', event => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
      blockHeaderScroll(event);
    }
  }, { capture: true });

  stage.addEventListener('purchase-play-request', event => {
    if (automaticOcean || headerOcean) {
      event.preventDefault();
      return;
    }
    const direction = event.detail?.direction ?? 1;
    const traveled = -view.getBoundingClientRect().top - introDistance();
    if (motion.matches || videoFailed || video.readyState < 2 ||
        (direction > 0 && traveled > 1)) return;
    setupOcean();
    if (!drawOcean) return;

    event.preventDefault();
    lastPaintedTime = null;
    const playback = {
      direction,
      frame: 0,
      started: performance.now(),
      startTime: clamp(traveled / spacer.offsetHeight) * Math.min(emptyTime, video.duration - .035)
    };
    automaticOcean = playback;

    if (direction < 0) {
      playback.frame = requestAnimationFrame(followAutomaticOcean);
      return;
    }

    requestedProgress = 0;
    leavingPurchase = false;
    overlay.hidden = false;
    video.currentTime = 0;
    video.play().then(() => {
      if (automaticOcean === playback) playback.frame = requestAnimationFrame(followAutomaticOcean);
    }).catch(() => {
      if (automaticOcean === playback) stopAutomaticOcean();
    });
  });

  window.addEventListener('wheel', event => {
    if (!automaticOcean || event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (Math.sign(event.deltaY) !== automaticOcean.direction) stopAutomaticOcean();
    else if (event.cancelable) event.preventDefault();
  }, { capture: true, passive: false });
  window.addEventListener('touchstart', event => {
    automaticTouchY = automaticOcean && event.touches.length === 1 ? event.touches[0].clientY : null;
  }, { capture: true, passive: true });
  window.addEventListener('touchmove', event => {
    if (!automaticOcean || automaticTouchY === null || event.touches.length !== 1) return;
    const distance = automaticTouchY - event.touches[0].clientY;
    const progress = distance * automaticOcean.direction;
    if (progress < -5) stopAutomaticOcean();
    else if (progress > 0 && event.cancelable) event.preventDefault();
  }, { capture: true, passive: false });
  stage.querySelector('.product-navigation').addEventListener('click', stopAutomaticOcean, { capture: true });

  function applyMotionPreference() {
    stopAutomaticOcean();
    overlay.hidden = true;
    if (motion.matches) {
      stage.after(scene);
      scene.classList.add('is-purchase-static');
      renderPurchase(emptyTime, true, true);
      queueTransition();
    } else {
      stage.append(scene);
      scene.classList.remove('is-purchase-static');
      updateTransition();
    }
    if (headerOcean) finishHeaderOcean(headerOcean);
  }

  video.addEventListener('loadeddata', queueTransition);
  video.addEventListener('seeked', () => {
    clearTimeout(seekTimer);
    seekPending = false;
    if (headerOcean || automaticOcean?.direction > 0) return;
    if (isSweeping()) paintOcean(video.currentTime);
    if (!automaticOcean) queueTransition();
  });
  video.addEventListener('error', () => {
    if (headerOcean) finishHeaderOcean(headerOcean);
    stopAutomaticOcean();
    videoFailed = true;
    queueTransition();
  });
  canvas.addEventListener('webglcontextlost', () => {
    if (headerOcean) finishHeaderOcean(headerOcean);
    stopAutomaticOcean();
    videoFailed = true;
    queueTransition();
  });
  if ('IntersectionObserver' in window) {
    const warmup = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setupOcean();
        warmup.disconnect();
      }
    }, { rootMargin: '100% 0px' });
    warmup.observe(spacer);
  }
  window.addEventListener('scroll', queueTransition, { passive: true });
  window.addEventListener('resize', () => {
    lastPaintedTime = null;
    queueTransition();
  });
  motion.addEventListener('change', applyMotionPreference);
  applyMotionPreference();
}
