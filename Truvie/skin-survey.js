(() => {
  const section = document.querySelector(".skin-survey");
  const reportStack = section.querySelector(".survey-stack");
  const frame = section.querySelector(".survey-frame");
  const progressBar = section.querySelector(".survey-progress-bar");
  const progressPosition = section.querySelector(".survey-progress-position");
  const stageHeading = section.querySelector(".survey-analysis-stage");
  const responsePanel = section.querySelector(".survey-response");
  const responseHeading = section.querySelector("#survey-response-label");
  const responseContent = section.querySelector(".survey-response-content");
  const body = section.querySelector(".survey-body");
  const recommendation = section.querySelector(".survey-recommendation");
  const recommendationFace = recommendation.firstElementChild;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const steps = ["피부 상태 파악", "피부 상태 세부 분석", "화장품 사용 경험", "피부 관리 목표", "제품 선택 조건"];
  const detailGroups = [
    ["frequency", "발생 빈도"], ["area", "발생 부위"], ["situation", "발생 상황"],
    ["duration", "지속 시간"], ["impact", "생활 영향"],
  ];
  const detailLabels = {
    experience: "선택한 피부 상태",
    "other-experience": "기타 피부 경험",
    reaction: "사용 후 불편한 반응",
    ongoing: "불편함의 지속·반복 여부",
    goals: "관심 있는 관리 목표",
    "other-goal": "원하는 관리 방향",
    avoid: "피하고 있는 성분 여부",
    ingredients: "피하고 있는 성분",
    product: "찾고 있는 제품 종류",
    "cleanser-feel": "클렌저 사용감",
    "leave-on-feel": "바른 뒤 사용감",
  };

  // Route rules reference stable answer IDs. Later-stage questions remain drafts.
  const options = (...pairs) => pairs.map(([id, label, exclusive = false]) => ({ id, label, exclusive }));
  const none = ["none", "해당 없음", true];
  const unknown = ["unknown", "잘 모르겠어요", true];
  const experiences = options(
    ["dry", "건조한 느낌"], ["tightness", "피부 당김"], ["oil", "번들거림"],
    ["flaking", "눈에 보이는 각질"], ["redness", "붉어짐"], ["stinging", "따가움"],
    ["burning", "화끈거림"], ["itching", "가려움"], ["spots", "뾰루지"],
    ["comedones", "블랙헤드·화이트헤드"], ["other", "기타 피부 경험"],
    ["none", "해당하는 상태 없음", true], unknown,
  );
  const chosen = (id, value) => answers => answers[id]?.includes(value) ?? false;
  const extendedStates = ["dry", "tightness", "redness", "stinging", "burning", "itching"];
  const basicStates = [...extendedStates, "oil", "flaking", "spots"];
  const detailQuestions = [
    {
      detail: "frequency", states: basicStates, ui: "scale",
      title: ({ object }) => `최근 7일 중 며칠 동안 ${object} 경험했나요?`,
      options: options(["1-2-days", "1~2일"], ["3-4-days", "3~4일"], ["5-6-days", "5~6일"],
        ["7-days", "7일"], ["forgot", "기억나지 않아요"]),
    },
    {
      detail: "area", states: [...basicStates, "comedones"], ui: "cards", multiple: true,
      title: ({ subject }) => `${subject} 나타난 부위는 어디인가요?`,
      options: options(["forehead", "이마"], ["nose", "코"], ["left-cheek", "왼쪽 볼"], ["right-cheek", "오른쪽 볼"],
        ["around-eyes", "눈 주변"], ["around-mouth", "입 주변"], ["jawline", "턱·턱선"], ["other", "기타 부위"], unknown),
    },
    {
      detail: "situation", states: basicStates, ui: "cards", multiple: true,
      title: ({ object }) => `어떤 상황에서 ${object} 경험했나요?`,
      options: options(["after-wash", "세안 직후"], ["later-after-wash", "세안 후 시간이 지난 뒤"],
        ["during-application", "화장품을 바르는 중 또는 직후"], ["later-after-application", "화장품 사용 후 시간이 지난 뒤"],
        ["waking", "기상 직후"], ["daytime", "낮 시간"], ["evening", "저녁 또는 취침 전"], ["heat", "더운 환경"],
        ["cold", "추운 환경"], ["dry-air", "건조한 환경"], ["sunlight", "햇빛 노출"],
        ["exercise", "운동 또는 땀이 나는 활동"], ["friction", "피부 마찰"], ["other", "기타 상황"],
        ["no-specific-situation", "특정 상황과 관계없이"], ["unknown", "관련 상황을 모르겠어요", true]),
    },
    {
      detail: "duration", states: extendedStates, ui: "stack",
      title: ({ subject }) => `${subject} 나타났을 때 일반적으로 얼마나 지속되나요?`,
      options: options(["under-30-minutes", "30분 미만"], ["30-minutes-to-2-hours", "30분 이상~2시간 미만"],
        ["2-to-24-hours", "2시간 이상~24시간 미만"], ["24-hours-intermittent", "24시간 이상 지속되지만 간헐적으로 사라짐"],
        ["near-continuous", "거의 지속적으로 느껴짐"], ["varies", "경험할 때마다 다름"], unknown),
    },
    {
      detail: "impact", states: extendedStates, ui: "stack",
      title: ({ subject }) => `${subject} 일상생활에 어느 정도 영향을 주나요?`,
      options: options(["none", "특별한 영향 없음"], ["noticeable", "신경 쓰이지만 생활에 지장 없음"],
        ["some", "일상생활에 일부 지장"], ["substantial", "일상생활에 상당한 지장"], ["varies", "상황에 따라 다름"], unknown),
    },
  ];
  const branches = detailQuestions.flatMap(({ states, title, ...question }) =>
    experiences.filter(({ id }) => states.includes(id)).map(({ id, label }) => {
      const hasFinalConsonant = (label.charCodeAt(label.length - 1) - 0xAC00) % 28 !== 0;
      return {
        ...question,
        stage: 2,
        id: `${id}-${question.detail}`,
        experience: id,
        title: title({
          subject: label + (hasFinalConsonant ? "이" : "가"),
          object: label + (hasFinalConsonant ? "을" : "를"),
        }),
        when: chosen("experience", id),
      };
    }),
  );
  const questions = [
    { stage: 1, id: "experience", title: "최근 7일 동안 얼굴 피부에서 느끼거나 관찰한 상태가 있나요?", ui: "grid", multiple: true, options: experiences },
    { stage: 1, id: "other-experience", title: "어떤 경험이 있었나요?", ui: "text", optional: true, when: chosen("experience", "other") },
    ...branches,
    { stage: 3, id: "reaction", title: "화장품을 사용한 뒤 불편한 반응이 있었나요?", ui: "stack", options: options(["yes", "있어요"], ["no", "없어요"], unknown) },
    { stage: 3, id: "ongoing", title: "지금도 불편함이 지속되거나 반복되나요?", ui: "stack", when: chosen("reaction", "yes"), options: options(["yes", "지속되거나 반복돼요"], ["no", "현재는 없어요"], unknown) },
    { stage: 4, id: "goals", title: "어떤 관리에 관심이 있나요?", ui: "keywords", multiple: true, options: options(["moisture", "보습"], ["oil", "번들거림 관리"], ["comfort", "편안한 사용감"], ["basic", "기본 관리"], ["other", "기타"], none, unknown) },
    { stage: 4, id: "other-goal", title: "원하는 관리 방향을 적어주세요.", ui: "text", optional: true, when: chosen("goals", "other") },
    { stage: 4, id: "avoid", title: "피하고 있는 화장품 성분이 있나요?", ui: "cards", options: options(["yes", "있어요"], ["no", "없어요"], unknown) },
    { stage: 4, id: "ingredients", title: "피하고 있는 성분을 적어주세요.", ui: "text", optional: true, when: chosen("avoid", "yes") },
    { stage: 5, id: "product", title: "어떤 제품을 찾고 있나요?", ui: "icons", options: options(["cleanser", "클렌저"], ["toner", "토너"], ["serum", "세럼"], ["cream", "크림"], ["sunscreen", "선크림"], unknown) },
    { stage: 5, id: "cleanser-feel", title: "클렌저에서 어떤 사용감을 선호하나요?", ui: "cards", when: chosen("product", "cleanser"), options: options(["soft", "부드러운 세안감"], ["fresh", "산뜻한 마무리"], ["any", "상관없어요"], unknown) },
    { stage: 5, id: "leave-on-feel", title: "바른 뒤 어떤 사용감을 선호하나요?", ui: "cards", when: answers => ["toner", "serum", "cream", "sunscreen"].some(id => chosen("product", id)(answers)), options: options(["light", "가벼운 사용감"], ["moist", "촉촉한 마무리"], ["any", "상관없어요"], unknown) },
  ];
  const icons = {
    cleanser: "M7 21V8h10v13ZM9 8V5h6v3m-3-3V3h5",
    toner: "M8 21V7h8v14ZM9 7V3h6v4m-7 5h8",
    serum: "M9 8V5a3 3 0 0 1 6 0v3m-7 0h8v13H8Zm2 7h4",
    cream: "M5 10h14v10H5Zm-1-3h16v3H4Zm4 8h8",
    sunscreen: "M10 11h4l2 9H8ZM12 2v2m5 0-1 2m-8 0L7 4m13 4-2 1M6 9 4 8",
    unknown: "M9 8a3 3 0 1 1 4 3l-1 2m0 4v1",
  };

  const answers = {};
  const completedQuestions = new Set();
  let current = questions[0].id;
  let busy = false;
  const route = () => questions.filter(item => !item.when || item.when(answers));
  const activeQuestion = () => questions.find(item => item.id === current);
  const statusValue = item => answers[item.id];
  const valid = item => item.optional || Boolean(statusValue(item)?.length);

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function updateProgress() {
    const item = activeQuestion();
    updateResponse(item);
    const stage = String(item?.stage ?? "report");
    if (progressBar.dataset.stage === stage) return;
    progressBar.dataset.stage = stage;
    const sequence = route();
    const stepNumber = number => String(number).padStart(2, "0");
    progressPosition.textContent = `${stepNumber(item?.stage ?? steps.length)} / ${stepNumber(steps.length)}`;
    stageHeading.textContent = item ? steps[item.stage - 1] : "분석 단계 종료";
    progressBar.replaceChildren(...steps.map((label, index) => {
      const number = index + 1;
      const scoped = sequence.filter(question => question.stage === number);
      const step = node("li");
      let status = "미진행";
      if (item?.stage === number) {
        step.setAttribute("aria-current", "step");
        status = "진행 중";
      } else if (scoped.length && scoped.every(question => completedQuestions.has(question.id) && valid(question))) {
        step.dataset.complete = "";
        status = "완료";
      } else if (!scoped.length && valid(questions[0])) {
        step.dataset.skipped = "";
        status = "해당 없음";
      }
      step.append(node("span", "survey-segment-label", `${stepNumber(number)}단계 ${label}, ${status}`));
      return step;
    }));
  }

  function updateResponse(item) {
    responsePanel.hidden = !item;
    if (!item) {
      responseHeading.textContent = "";
      responseContent.replaceChildren();
      return;
    }
    const detail = detailGroups.find(([key]) => key === item.detail)?.[1];
    const experience = experiences.find(option => option.id === item.experience)?.label;
    responseHeading.textContent = detail ? `${experience} · ${detail}` : detailLabels[item.id];
    const value = statusValue(item);
    if (!value?.length) {
      const message = item.id === "experience" ? "피부 상태를 선택해 주세요." : "기록된 응답이 없어요.";
      responseContent.replaceChildren(node("p", "survey-response-empty", message));
      return;
    }
    const labels = item.options ? item.options.filter(option => value.includes(option.id)).map(option => option.label) : [value];
    const list = node("ul", "survey-response-list");
    list.append(...labels.map(label => node("li", "", label)));
    responseContent.replaceChildren(list);
  }

  function pruneAnswers() {
    const available = new Set(route().map(item => item.id));
    for (const key of Object.keys(answers)) {
      if (!available.has(key)) delete answers[key];
    }
    for (const key of completedQuestions) {
      if (!available.has(key)) completedQuestions.delete(key);
    }
  }

  function updateChoice(item, option, on) {
    const previous = answers[item.id] ?? [];
    if (!item.multiple || option.exclusive) {
      answers[item.id] = on ? [option.id] : [];
    } else {
      const compatible = previous.filter(id => id !== option.id && !item.options.find(value => value.id === id)?.exclusive);
      answers[item.id] = on ? [...compatible, option.id] : previous.filter(id => id !== option.id);
    }
    pruneAnswers();
    updateResponse(item);
  }

  function makeSvg(markup, viewBox) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    // Both graphics use fixed internal strings, never survey input.
    svg.innerHTML = markup;
    return svg;
  }

  function makeChoices(item, fieldset, next) {
    const choices = node("div", "survey-options survey-options--" + item.ui);
    const inputs = new Map();
    function sync() {
      const values = answers[item.id] ?? [];
      inputs.forEach((input, id) => { input.checked = values.includes(id); });
      fieldset.querySelectorAll("[data-face-region]").forEach(target => {
        target.setAttribute("aria-pressed", String(values.includes(target.dataset.faceRegion)));
      });
      next.disabled = !valid(item);
      next.textContent = route().at(-1) === item ? "나의 피부 분석 결과 확인하기" : "다음";
    }

    if (item.ui === "face") {
      const map = node("div", "survey-face");
      map.append(makeSvg('<path d="M28 77C23 39 43 15 80 15s57 24 52 62l-5 33c-4 27-24 43-47 51-23-8-43-24-47-51Z"/><path d="M44 68q10-6 20 0m32 0q10-6 20 0M80 74l-5 22h9m-18 22q14 10 28 0"/>', "0 0 160 170"));
      const targets = [["forehead", "48", "24"], ["cheeks", "24", "53"], ["nose", "50", "51"], ["chin", "50", "81"]];
      for (const [id, x, y] of targets) {
        const option = item.options.find(entry => entry.id === id);
        const target = node("button", "survey-face-target", option.label);
        target.type = "button";
        target.dataset.faceRegion = id;
        target.style.setProperty("--x", x + "%");
        target.style.setProperty("--y", y + "%");
        target.addEventListener("click", () => { updateChoice(item, option, !inputs.get(id).checked); sync(); });
        map.append(target);
      }
      fieldset.append(map);
    }
    for (const option of item.options) {
      const label = node("label", "survey-option");
      const input = node("input");
      input.type = item.multiple ? "checkbox" : "radio";
      input.name = item.id;
      input.value = option.id;
      inputs.set(option.id, input);
      const text = node("span", "survey-option-text");
      if (item.ui === "icons") text.append(makeSvg('<path d="' + icons[option.id] + '"/>', "0 0 24 24"));
      text.append(node("span", "", option.label));
      label.append(input, text);
      choices.append(label);
      input.addEventListener("change", () => { updateChoice(item, option, input.checked); sync(); });
    }
    fieldset.append(choices);
    sync();
  }

  function action(label, primary = false) {
    const button = node("button", primary ? "survey-button survey-primary" : "survey-button", label);
    button.type = "button";
    return button;
  }

  function renderQuestion() {
    const item = activeQuestion();
    frame.dataset.view = "question";
    recommendation.hidden = true;
    const sequence = route();
    const index = sequence.indexOf(item);
    const last = index === sequence.length - 1;
    updateProgress();
    const card = node("div", "survey-screen");
    const heading = node("h3", "survey-question", item.title);
    heading.tabIndex = -1;
    heading.id = "survey-current-question";
    const fieldset = node("fieldset", "survey-fields");
    fieldset.setAttribute("aria-labelledby", heading.id);
    const next = action(last ? "나의 피부 분석 결과 확인하기" : "다음", true);
    next.disabled = !valid(item);
    const previous = action("이전");
    previous.disabled = index === 0;
    previous.addEventListener("click", () => {
      if (index > 0) navigate(sequence[index - 1].id);
    });
    next.addEventListener("click", () => {
      if (!valid(item)) return;
      const updated = route();
      navigate(updated[updated.indexOf(item) + 1]?.id ?? "report");
    });
    const instruction = item.ui === "text" ? "선택 입력" : item.multiple ? "여러 개 선택 가능" : "하나 선택";
    const caption = node("p", "survey-instruction", instruction);
    card.append(heading, caption, fieldset);
    if (item.ui === "text") {
      const label = node("label", "survey-text-label", "직접 입력");
      const input = node("textarea", "survey-text");
      input.rows = 3;
      input.maxLength = 500;
      input.value = answers[item.id] ?? "";
      label.append(input);
      fieldset.append(label);
      input.addEventListener("input", () => {
        answers[item.id] = input.value.trim();
        updateResponse(item);
      });
    } else {
      makeChoices(item, fieldset, next);
    }
    const nav = node("div", "survey-nav");
    nav.append(previous);
    if (item.optional) {
      const skip = action("건너뛰기");
      skip.addEventListener("click", () => {
        if (busy) return;
        delete answers[item.id];
        navigate(last ? "report" : sequence[index + 1].id);
      });
      nav.append(skip);
    }
    nav.append(next);
    body.replaceChildren(card, nav);
    return heading;
  }

  function answerLabel(id) {
    const item = questions.find(entry => entry.id === id);
    const value = answers[id];
    if (!value?.length) return null;
    return item.options ? item.options.filter(option => value.includes(option.id)).map(option => option.label).join(", ") : value;
  }

  function facts(ids) {
    return ids.flatMap(id => {
      const value = answerLabel(id);
      return value ? [{ question: questions.find(item => item.id === id).title, value }] : [];
    });
  }

  function renderReport() {
    frame.dataset.view = "report";
    recommendation.hidden = false;
    updateProgress();
    const screen = node("div", "survey-screen survey-report");
    const heading = node("h3", "survey-question", "응답으로 정리한 피부 리포트");
    heading.tabIndex = -1;
    screen.append(heading, node("p", "survey-instruction", "설문 응답 요약입니다. 피부 타입 판정이나 개인 맞춤 추천 결과는 준비 중이에요."));
    const criteria = facts(["product", "cleanser-feel", "leave-on-feel", "avoid", "ingredients"]);
    const details = facts(route().filter(item => item.stage === 2).map(item => item.id));
    const areas = [
      ["피부 특성", facts(["experience", "other-experience", "ongoing"])],
      ["관리 방향", facts(["goals", "other-goal"])],
      ["화장품 선택 기준", criteria],
      ["선택 기준의 근거", [...facts(["reaction"]), ...details]],
    ];
    const ongoing = answers.ongoing?.includes("yes") ?? false;
    if (ongoing) screen.append(node("p", "survey-notice", "불편함이 지속되거나 반복된다면 새 제품을 선택하기 전에 현재 피부 상태부터 확인해 보세요."));
    for (const [title, entries] of areas) {
      const area = node("section", "survey-report-area");
      area.append(node("h4", "", title));
      if (title === "선택 기준의 근거") {
        area.append(node("p", "", "원하는 제품과 사용감, 피하고 있는 성분에 대한 답변을 선택 기준에 반영했어요. 아래 피부 경험은 기준을 검토할 때 참고할 응답이에요."));
      }
      if (entries.length) {
        const list = node("dl");
        for (const entry of entries) list.append(node("dt", "", entry.question), node("dd", "", entry.value));
        area.append(list);
      } else {
        area.append(node("p", "", "기록된 응답이 없어요."));
      }
      screen.append(area);
    }
    window.truvieSkinAnalysis = {
      version: 1,
      status: "response-summary",
      answers: Object.fromEntries(Object.entries(answers).map(([id, value]) => [id, Array.isArray(value) ? [...value] : value])),
      selectionCriteria: criteria,
      prioritizeSkinReview: ongoing,
    };
    const actions = node("div", "survey-nav");
    const restart = action("설문 다시 진행하기");
    restart.addEventListener("click", () => {
      if (busy) return;
      for (const id of Object.keys(answers)) delete answers[id];
      completedQuestions.clear();
      delete window.truvieSkinAnalysis;
      start();
    });
    actions.append(restart);
    body.replaceChildren(screen, actions);
    return heading;
  }

  recommendation.addEventListener("click", async event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (busy) return;
    const target = document.getElementById(recommendation.hash.slice(1));
    if (location.hash !== recommendation.hash) history.pushState(null, "", recommendation.hash);
    const arrive = () => {
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: "instant" });
    };
    if (motion.matches || typeof frame.animate !== "function") {
      arrive();
      return;
    }

    busy = true;
    frame.inert = true;
    const duration = 720;
    const timing = { duration, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "forwards" };
    const initialTransform = getComputedStyle(recommendationFace).transform;
    const effects = [
      reportStack.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-140px)", opacity: 0 }], timing),
      recommendationFace.animate([{ transform: initialTransform }, { transform: "translateY(80px)" }], timing),
    ];
    const start = performance.now();
    const startScroll = window.scrollY;
    const lifecycle = new AbortController();
    let raf;
    let interrupted = false;
    const stop = () => {
      interrupted = true;
      for (const effect of effects) effect.cancel();
    };
    for (const type of ["popstate", "hashchange"]) {
      window.addEventListener(type, stop, { signal: lifecycle.signal });
    }
    const scroll = time => {
      const progress = Math.max(0, Math.min(1, (time - start - 120) / (duration - 120)));
      const end = window.scrollY + target.getBoundingClientRect().top;
      window.scrollTo({ top: startScroll + (end - startScroll) * (1 - (1 - progress) ** 3), behavior: "instant" });
      if (progress < 1) raf = requestAnimationFrame(scroll);
    };
    raf = requestAnimationFrame(scroll);
    try {
      await Promise.allSettled(effects.map(effect => effect.finished));
      if (!interrupted) arrive();
    } finally {
      lifecycle.abort();
      cancelAnimationFrame(raf);
      for (const effect of effects) effect.cancel();
      frame.inert = false;
      busy = false;
    }
  });

  async function changeView(render) {
    if (busy) return;
    busy = true;
    frame.setAttribute("aria-busy", "true");
    body.inert = true;
    const animated = !motion.matches && typeof body.animate === "function";
    const outgoingView = frame.dataset.view;
    const outgoingHeight = frame.getBoundingClientRect().height;
    if (animated) {
      await Promise.allSettled([...body.children].map(element =>
        element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 75, fill: "forwards" }).finished));
    }
    const heading = render();
    if (animated) {
      const effects = [...body.children].map(element =>
        element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 105, easing: "ease-out" }).finished);
      const incomingHeight = frame.getBoundingClientRect().height;
      if (outgoingView === "question" && frame.dataset.view === "question" && Math.abs(incomingHeight - outgoingHeight) > 1) {
        effects.push(frame.animate([
          { height: outgoingHeight + "px", overflow: "clip" },
          { height: incomingHeight + "px", overflow: "clip" },
        ], { duration: 290, easing: "cubic-bezier(.22, 1, .36, 1)" }).finished);
      }
      await Promise.allSettled(effects);
    }
    body.inert = false;
    frame.removeAttribute("aria-busy");
    busy = false;
    heading.focus({ preventScroll: true });
    const question = heading.getBoundingClientRect();
    const headerBottom = document.querySelector(".site-header .header-inner")?.getBoundingClientRect().bottom ?? 0;
    const safeTop = Math.max(0, headerBottom) + 12;
    if (question.top < safeTop || question.bottom > window.innerHeight) {
      const distance = question.top < safeTop ? question.top - safeTop
        : Math.min(question.bottom - window.innerHeight + 12, question.top - safeTop);
      if (distance) window.scrollBy({ top: distance, behavior: motion.matches ? "instant" : "smooth" });
    }
  }

  function navigate(id) {
    if (busy) return;
    const item = activeQuestion();
    const sequence = route();
    if (item && valid(item) && (id === "report" || sequence.findIndex(question => question.id === id) > sequence.indexOf(item))) {
      completedQuestions.add(item.id);
    }
    changeView(() => {
      current = id;
      return id === "report" ? renderReport() : renderQuestion();
    });
  }

  function start() {
    navigate(questions[0].id);
  }

  renderQuestion();
})();
