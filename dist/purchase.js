{
  const view = document.querySelector('.product-view');
  const stage = view.querySelector('.product-stage');
  const spacer = view.querySelector('.purchase-scroll-spacer');
  const scene = view.querySelector('.purchase-scene');
  const card = scene.querySelector('.purchase-card');
  const items = [...card.querySelectorAll('[data-purchase-reveal]')];
  const overlay = document.querySelector('.purchase-ocean');
  const video = overlay.querySelector('video');
  const canvas = overlay.querySelector('canvas');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const intro = [...stage.querySelectorAll(':scope > .product-visual, :scope > .product-copy-stack, :scope > .product-navigation')];
  const swapTime = 1.55;
  const emptyTime = 3.92;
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
  card.querySelector('.purchase-buy').addEventListener('click', () => {
    status.textContent = '현재 이 화면에서는 결제를 진행할 수 없습니다.';
  });
  card.querySelector('.purchase-cart').addEventListener('click', () => {
    cartQuantity += quantity;
    status.textContent = '장바구니에 임시로 담긴 수량 ' + cartQuantity + '개';
  });
  renderQuantity();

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
    const fragment = compile(gl.FRAGMENT_SHADER, [
      'precision mediump float;',
      'uniform sampler2D ocean;',
      'uniform vec2 crop;',
      'uniform vec2 texelSize;',
      'uniform float seal;',
      'varying vec2 texturePosition;',
      'float greenKey(vec3 rgb) {',
      '  float redGap = rgb.g - rgb.r;',
      '  float blueGap = rgb.g - rgb.b;',
      '  float green = smoothstep(0.003, 0.048, min(redGap, blueGap));',
      '  float fringe = smoothstep(-0.035, 0.006, blueGap) * smoothstep(0.014, 0.085, redGap);',
      '  return max(green, fringe);',
      '}',
      'vec3 despill(vec3 rgb) {',
      '  rgb.g = min(rgb.g, max(rgb.r, rgb.b));',
      '  return rgb;',
      '}',
      'void main() {',
      '  vec2 uv = (texturePosition - 0.5) * crop + 0.5;',
      '  vec3 rgb = texture2D(ocean, uv).rgb;',
      '  float key = greenKey(rgb);',
      '  vec2 edge = texelSize * 2.25;',
      '  float neighboringGreen = max(',
      '    max(greenKey(texture2D(ocean, uv + vec2(edge.x, 0.0)).rgb), greenKey(texture2D(ocean, uv - vec2(edge.x, 0.0)).rgb)),',
      '    max(greenKey(texture2D(ocean, uv + vec2(0.0, edge.y)).rgb), greenKey(texture2D(ocean, uv - vec2(0.0, edge.y)).rgb))',
      '  );',
      '  key = max(key, neighboringGreen * 0.96);',
      '  rgb = despill(rgb);',
      '  vec3 water = despill(texture2D(ocean, min(uv + vec2(0.17, 0.09), vec2(1.0))).rgb);',
      '  float cover = key * seal;',
      '  gl_FragColor = vec4(rgb * (1.0 - key) + water * cover, 1.0 - key + cover);',
      '}'
    ].join('\n'));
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
    const texelSize = gl.getUniformLocation(program, 'texelSize');
    const seal = gl.getUniformLocation(program, 'seal');

    return (time) => {
      const w = document.documentElement.clientWidth;
      const h = window.innerHeight;
      const density = Math.min(devicePixelRatio || 1, 1.5);
      const width = Math.round(w * density), height = Math.round(h * density);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      const ratio = (w / h) / (video.videoWidth / video.videoHeight);
      gl.uniform2f(crop, Math.min(1, ratio), Math.min(1, 1 / ratio));
      gl.uniform2f(texelSize, 1 / video.videoWidth, 1 / video.videoHeight);
      // The source retains a small keyed corner at the swap. Close it with water from the same frame.
      gl.uniform1f(seal, smooth(1.48, swapTime, time) * (1 - smooth(1.57, 1.72, time)));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  let drawOcean = null;
  let videoFailed = false;
  let waitingSince = 0;
  let loadTimer = 0;
  let requestedProgress = 0;
  let transitionFrame = 0;
  let seekPending = false;
  let seekTimer = 0;
  let lastPaintedTime = null;
  let automaticOcean = null;
  let automaticTouchY = null;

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

  function renderPurchase(time, ready = false, immediate = false) {
    const visible = time >= swapTime;
    const wasVisible = stage.classList.contains('is-purchase-visible');
    stage.classList.toggle('is-purchase-visible', visible && !motion.matches);
    stage.classList.toggle('is-purchase-ready', ready && !motion.matches);
    scene.inert = !ready;
    for (const element of intro) element.inert = visible && !motion.matches;
    if (wasVisible !== stage.classList.contains('is-purchase-visible')) {
      stage.dispatchEvent(new Event('purchase-scene-change'));
    }

    const progress = clamp((time - swapTime) / (emptyTime - swapTime));
    const entrance = immediate || ready ? 1 : progress === 0 ? 0 : easeCard(progress);
    const distance = (document.documentElement.clientWidth + card.offsetWidth) / 2 + 24;
    card.style.setProperty('--purchase-card-x', distance * (1 - entrance) + 'px');
    card.style.setProperty('--purchase-circle-scale', String(.9 + .1 * entrance));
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

  function isSweeping() { return requestedProgress > 0 && requestedProgress < 1 && !motion.matches }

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
    if (motion.matches || automaticOcean) return;
    const travel = spacer.offsetHeight;
    const traveled = -view.getBoundingClientRect().top - introDistance();
    requestedProgress = travel ? traveled >= travel - 1 ? 1 : clamp(traveled / travel) : 0;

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
    const time = video.currentTime;
    const complete = time >= emptyTime || video.ended;
    requestedProgress = complete ? 1 : time / emptyTime;
    window.scrollTo({
      top: window.scrollY + view.getBoundingClientRect().top + introDistance() + spacer.offsetHeight * requestedProgress,
      behavior: 'instant'
    });

    if (complete) {
      stopAutomaticOcean();
      overlay.hidden = true;
      renderPurchase(emptyTime, true);
      return;
    }
    if (lastPaintedTime === null || time - lastPaintedTime >= .024) paintOcean(time);
    if (automaticOcean) automaticOcean.frame = requestAnimationFrame(followAutomaticOcean);
  }

  stage.addEventListener('purchase-play-request', event => {
    if (automaticOcean) {
      event.preventDefault();
      return;
    }
    if (motion.matches || videoFailed || video.readyState < 2 ||
        -view.getBoundingClientRect().top - introDistance() > 1) return;
    setupOcean();
    if (!drawOcean) return;

    event.preventDefault();
    requestedProgress = 0;
    lastPaintedTime = null;
    overlay.hidden = false;
    video.currentTime = 0;
    const playback = { frame: 0 };
    automaticOcean = playback;
    video.play().then(() => {
      if (automaticOcean === playback) playback.frame = requestAnimationFrame(followAutomaticOcean);
    }).catch(() => {
      if (automaticOcean === playback) stopAutomaticOcean();
    });
  });

  window.addEventListener('wheel', event => {
    if (!automaticOcean || event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (event.deltaY < 0) stopAutomaticOcean();
    else if (event.cancelable) event.preventDefault();
  }, { capture: true, passive: false });
  window.addEventListener('touchstart', event => {
    automaticTouchY = automaticOcean && event.touches.length === 1 ? event.touches[0].clientY : null;
  }, { capture: true, passive: true });
  window.addEventListener('touchmove', event => {
    if (!automaticOcean || automaticTouchY === null || event.touches.length !== 1) return;
    const distance = automaticTouchY - event.touches[0].clientY;
    if (distance < -5) stopAutomaticOcean();
    else if (distance > 0 && event.cancelable) event.preventDefault();
  }, { capture: true, passive: false });
  stage.querySelector('.product-navigation').addEventListener('click', stopAutomaticOcean, { capture: true });

  function applyMotionPreference() {
    stopAutomaticOcean();
    overlay.hidden = true;
    if (motion.matches) {
      stage.after(scene);
      scene.classList.add('is-purchase-static');
      renderPurchase(emptyTime, true, true);
    } else {
      stage.append(scene);
      scene.classList.remove('is-purchase-static');
      updateTransition();
    }
  }

  video.addEventListener('loadeddata', queueTransition);
  video.addEventListener('seeked', () => {
    clearTimeout(seekTimer);
    seekPending = false;
    if (automaticOcean) return;
    if (isSweeping()) paintOcean(video.currentTime);
    queueTransition();
  });
  video.addEventListener('error', () => {
    stopAutomaticOcean();
    videoFailed = true;
    queueTransition();
  });
  canvas.addEventListener('webglcontextlost', () => {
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
