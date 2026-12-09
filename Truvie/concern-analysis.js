const concernAnalysis = (() => {
  const graph = document.querySelector(".concern-process");
  const svg = graph.querySelector("svg");
  const mask = svg.querySelector("mask");
  const height = 130.9;
  const namespace = "http://www.w3.org/2000/svg";
  const input = "input";
  const analysis = "analysis";
  const output = "output";
  const clamp = value => Math.min(1, Math.max(0, value));

  // Each row is a stage. Branches and merges share a single connector.
  const frameworks = [
    {
      summary: "개인별 피부의 특성과 관리 목표, 화장품의 성분 구성과 제품 특성을 함께 검토해 맞춤 제품과 선택 근거를 제시하는 방식",
      rows: [
        [["skin", "개인별 피부", input, 44, "피부 특성 · 관리 목표"], ["product", "화장품", input, 44, "성분 구성 · 제품 특성"]],
        [["review", "개인별 적합성 검토", analysis, 72]],
        [["result", "맞춤 제품 선별 및 선택 근거", output, 88]],
      ],
    },
    {
      summary: "피부 특성 및 경험과 성분 구성을 비교해 개인별 적합성을 검토하는 방식",
      rows: [
        [["skin", "피부 특성 및 경험", input, 65], ["product", "성분 구성", input, 64]],
        [["review", "비교 및 검토", analysis, 62]],
        [["result", "개인별 적합성 검토", output, 80]],
      ],
    },
    {
      summary: "피부 특성과 관리 목표에서 출발해 성분 특성과 성분별 역할을 검토하고 성분 선택 근거를 제시하는 방식",
      rows: [
        [["skin", "피부 특성 및 관리 목표", input, 84]],
        [["review", "성분 특성", analysis, 43], ["role", "성분별 역할", analysis, 43]],
        [["result", "성분 선택 근거", output, 73]],
      ],
    },
    {
      summary: "피부 경험을 부위, 빈도, 상황으로 나누어 세부 특성을 분석하고 개인별 관리 방향을 제시하는 방식",
      rows: [
        [["skin", "피부 경험", input, 63]],
        [["area", "부위", analysis, 26], ["frequency", "빈도", analysis, 26], ["situation", "상황", analysis, 26]],
        [["review", "세부 특성 분석", analysis, 67]],
        [["result", "개인별 관리 방향", output, 76]],
      ],
    },
    {
      summary: "피부 분석 결과와 관리 목표, 사용감, 제외 조건을 바탕으로 제품 특성을 비교해 제품 선별 및 추천 근거를 제시하는 방식",
      rows: [
        [["skin", "피부 분석 결과", input, 98]],
        [["criteria", "관리 목표 · 사용감 · 제외 조건", analysis, 92]],
        [["review", "제품 특성 비교", analysis, 77]],
        [["result", "제품 선별 및 추천 근거", output, 70]],
      ],
    },
  ];

  const layouts = frameworks.map(({ rows }, frameworkIndex) => {
    const nodes = new Map();
    const edges = new Map();
    const rowHeights = rows.map((row, index) => {
      if (row.some(([, , , , detail]) => detail)) return 40;
      if (index === rows.length - 1) return 24;
      return rows.length === 4 ? 21 : 24;
    });
    const gap = (height - 4 - rowHeights.reduce((total, value) => total + value, 0)) / (rows.length - 1);
    let y = 0;
    rows.forEach((row, index) => {
      const spacing = row.length === 3 ? 9 : 8;
      const width = row.reduce((total, [, , , w]) => total + w, 0) + (row.length - 1) * spacing;
      let x = (100 - width) / 2;
      for (const [id, label, tone, w, detail] of row) {
        nodes.set(id, { x, y, w, h: rowHeights[index], opacity: 1, label, tone, detail, stage: index });
        x += w + spacing;
      }
      if (index > 0 && !(frameworkIndex === 1 && index === 1)) {
        const from = rows[index - 1].map(([id]) => id);
        const to = row.map(([id]) => id);
        edges.set(`${from.join(",")}:${to.join(",")}`, { from, to, stage: index, progress: 1 });
      }
      y += rowHeights[index] + gap;
    });
    return { nodes, edges };
  });

  function sizeFit() {
    const width = graph.clientWidth;
    if (!width) return;
    const nodes = layouts[1].nodes;
    const plateWidth = Math.min(116, width * .57);
    const plateHeight = plateWidth / 1.78;
    const w = plateWidth / width * 100;
    const shift = w * .61;
    const left = (100 - w - shift) / 2;
    const right = left + shift;
    const y = plateHeight * .30;
    Object.assign(nodes.get("skin"), { x: left, y: 0, w, h: plateHeight, alignment: "left" });
    Object.assign(nodes.get("product"), { x: right, y, w, h: plateHeight, alignment: "right" });
    Object.assign(nodes.get("review"), { x: right, y, w: w - shift, h: plateHeight - y, alignment: "overlap" });
    Object.assign(nodes.get("result"), { y: 100, h: 23, alignment: "fit-result" });
  }

  const boxes = new Map();
  const lines = new Map();
  let current = layouts[0];
  let motion;
  let resultEffect;

  function trace(runs, progress, scale) {
    // Clip the drawn geometry itself so settled paths are ordinary solid strokes.
    const lengths = runs.map(run => run.slice(1).map(([x, y], i) =>
      Math.hypot((x - run[i][0]) * scale, y - run[i][1])));
    let ink = lengths.flat().reduce((total, length) => total + length, 0) * progress;
    return runs.map(([start, ...points], runIndex) => {
      if (ink <= 0) return "";
      let route = "M" + start.join(" ");
      let previous = start;
      for (const [i, point] of points.entries()) {
        const length = lengths[runIndex][i];
        const part = length ? Math.min(1, ink / length) : 1;
        if (part <= 0) break;
        route += "L" + point.map((value, axis) => previous[axis] + (value - previous[axis]) * part).join(" ");
        ink -= length;
        previous = point;
      }
      return route;
    }).join("");
  }

  function connectorRuns(edge, nodes) {
    const center = node => node.x + node.w / 2;
    const from = edge.from.map(id => nodes.get(id));
    const to = edge.to.map(id => nodes.get(id));
    const starts = from.map(node => [center(node), node.y + node.h - .45]);
    const ends = to.map(node => [center(node), node.y + .45]);
    if (from[0].alignment === "overlap" && to[0].alignment === "fit-result") {
      return [[starts[0], ends[0]]];
    }
    const junction = (Math.max(...starts.map(([, y]) => y)) + Math.min(...ends.map(([, y]) => y))) / 2;
    const hub = from.length > 1 ? ends[0][0] : starts[0][0];
    if (from.length === 1 && to.length === 1) {
      return [[starts[0], [hub, junction], [ends[0][0], junction], ends[0]]];
    }
    const branch = from.length === 1;
    const tips = branch ? ends : starts;
    const left = Math.min(hub, ...tips.map(([x]) => x));
    const right = Math.max(hub, ...tips.map(([x]) => x));
    const runs = tips.map(point => branch ? [[point[0], junction], point] : [point, [point[0], junction]]);
    const bus = [[[hub, junction], [left, junction]], [[hub, junction], [right, junction]]];
    return branch
      ? [[starts[0], [hub, junction]], ...bus, ...runs]
      : [...runs, ...bus, [[hub, junction], ends[0]]];
  }

  function draw({ nodes, edges }) {
    const scale = graph.clientWidth / 100;
    for (const [id, node] of nodes) {
      let box = boxes.get(id);
      if (!box) {
        const element = document.createElement("span");
        element.className = "analysis-box";
        const face = document.createElement("span");
        face.className = "analysis-face";
        const label = document.createElement("span");
        const detail = document.createElement("small");
        const cutout = document.createElementNS(namespace, "path");
        cutout.setAttribute("fill", "black");
        face.append(label, detail);
        element.append(face);
        graph.append(element);
        mask.append(cutout);
        box = { element, label, detail, cutout };
        boxes.set(id, box);
      }
      const { element, label, detail, cutout } = box;
      element.style.left = node.x + "%";
      element.style.top = node.y + "px";
      element.style.width = node.w + "%";
      element.style.height = node.h + "px";
      element.style.opacity = node.opacity;
      element.dataset.tone = node.tone;
      element.dataset.alignment = node.alignment ?? "";
      const text = node.alignment === "left" ? node.label.replace(" 및 ", "\n및 ")
        : node.alignment === "overlap" ? node.label.replace(" 및 ", " 및\n") : node.label;
      if (label.textContent !== text) label.textContent = text;
      label.style.opacity = node.textOpacity ?? 1;
      const detailText = node.detail ?? "";
      if (detail.textContent !== detailText) detail.textContent = detailText;
      detail.style.opacity = node.textOpacity ?? 1;
      const top = node.y + .55;
      const bottom = Math.max(top, node.y + node.h - .55);
      const right = node.x + node.w;
      const rectangle = (left, end) => `M${left} ${top} H${end} V${bottom} H${left} Z`;
      // The center stroke passes through the lower plate, clear of its label.
      const overlap = nodes.get("review");
      const exit = overlap?.alignment === "overlap" ? overlap.x + overlap.w / 2 : null;
      const clearance = scale ? .75 / scale : 0;
      const cut = exit === null ? null : Math.max(node.x, Math.min(right, exit));
      cutout.setAttribute("d", node.alignment === "overlap" ? "" :
        node.alignment === "right" && cut !== null
          ? rectangle(node.x, Math.max(node.x, cut - clearance)) + rectangle(Math.min(right, cut + clearance), right)
          : rectangle(node.x, right));
    }
    for (const [id, box] of boxes) {
      if (nodes.has(id)) continue;
      box.element.remove();
      box.cutout.remove();
      boxes.delete(id);
    }
    for (const [id, edge] of edges) {
      let path = lines.get(id);
      if (!path) {
        path = document.createElementNS(namespace, "path");
        svg.querySelector("g").append(path);
        lines.set(id, path);
      }
      path.setAttribute("d", trace(connectorRuns(edge, nodes), edge.progress, scale));
      path.style.opacity = Math.min(1, edge.progress * 5);
    }
    for (const [id, path] of lines) {
      if (edges.has(id)) continue;
      path.remove();
      lines.delete(id);
    }
  }

  function collapsed(node, layout) {
    const anchor = [...layout.nodes.values()].reduce((nearest, candidate) =>
      Math.hypot(candidate.x - node.x, (candidate.y - node.y) / 2) <
      Math.hypot(nearest.x - node.x, (nearest.y - node.y) / 2) ? candidate : nearest);
    return { ...node, x: anchor.x + anchor.w / 2, y: anchor.y + anchor.h / 2, w: 0, h: 0, opacity: 0 };
  }

  function describe(index) {
    graph.setAttribute("aria-label", "분석 방식. " + frameworks[index].summary);
    return frameworks[index].summary;
  }

  function morph(index, reduced) {
    const previous = current;
    motion?.cancel();
    resultEffect?.cancel();
    const destination = layouts[index];
    if (reduced) {
      draw(current = destination);
      return Promise.resolve();
    }

    const nodeIds = new Set([...previous.nodes.keys(), ...destination.nodes.keys()]);
    const edgeIds = new Set([...previous.edges.keys(), ...destination.edges.keys()]);
    // A single animation clock keeps connector endpoints attached to the moving boxes.
    const clock = new Animation(new KeyframeEffect(null, [], { duration: 740 }), document.timeline);
    motion = clock;
    clock.play();
    if (index !== 0) {
      resultEffect = graph.animate([
        { "--analysis-result-energy": 0 },
        { "--analysis-result-energy": 1, offset: .38 },
        { "--analysis-result-energy": 0 },
      ], { delay: 480, duration: 260, easing: "ease-in-out" });
    }
    let frame;
    const paint = () => {
      const time = clock.effect.getComputedTiming().progress ?? 0;
      const position = Math.min(1, time * 740 / 520);
      const eased = 1 - (1 - position) ** 4;
      const nodes = new Map();
      const edges = new Map();
      for (const id of nodeIds) {
        const before = previous.nodes.get(id);
        const after = destination.nodes.get(id);
        const from = before ?? collapsed(after, previous);
        const to = after ?? collapsed(before, destination);
        const sameText = from.label === to.label && from.detail === to.detail;
        const node = { ...(position < .32 ? from : to) };
        for (const property of ["x", "y", "w", "h"]) {
          node[property] = from[property] + (to[property] - from[property]) * eased;
        }
        const onset = to.tone === output ? 380 : to.stage * 95;
        const reveal = clamp((time * 740 - onset) / (to.tone === output ? 300 : 260));
        node.opacity = after ? (before ? Math.max(reveal, from.opacity * (1 - clamp(time * 740 / 145))) : reveal)
          : from.opacity * (1 - clamp(time * 740 / 150));
        const textProgress = sameText ? 1 : position < .32 ? 1 - position / .32 : Math.min(1, (position - .32) / .35);
        const room = Math.max(0, Math.min(1, (node.w / (after ?? before).w - .72) / .28));
        node.textOpacity = textProgress * room;
        nodes.set(id, node);
      }
      for (const id of edgeIds) {
        const before = previous.edges.get(id);
        const after = destination.edges.get(id);
        const from = before?.progress ?? 0;
        const start = after ? 25 + after.stage * 85 : 0;
        const progress = clamp((time * 740 - start) / (after ? 300 : 150));
        edges.set(id, { ...(after ?? before), progress: after ? progress : from * (1 - progress) });
      }
      draw(current = { nodes, edges });
      frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return clock.finished.then(() => {
      draw(current = destination);
    }, () => {}).finally(() => {
      cancelAnimationFrame(frame);
      if (motion === clock) motion = undefined;
    });
  }

  describe(0);
  sizeFit();
  draw(current);
  new ResizeObserver(() => {
    sizeFit();
    if (!motion && current === layouts[1]) draw(current);
  }).observe(graph);
  return {
    describe,
    morph,
    finish() {
      motion?.finish();
      resultEffect?.cancel();
    },
  };
})();
