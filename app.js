/* 송구영신의 밤 · 찬양 퀴즈 — app.js */
(function () {
  'use strict';

  var DATA = window.QUIZ_DATA || { part1: [], part2: [] };
  var P1 = DATA.part1;
  var P2 = DATA.part2;

  function $(id) { return document.getElementById(id); }

  var el = {
    views: { home: $('view-home'), p1: $('view-p1'), p2: $('view-p2') },
    drawer: $('drawer'), drawerTitle: $('drawer-title'), drawerGrid: $('drawer-grid'),
    hostToggle: $('host-toggle'), drawerClose: $('drawer-close'),
    help: $('help'), helpTitle: $('help-title'), helpBody: $('help-body'), helpClose: $('help-close'),
    // part1
    p1Counter: $('p1-counter'), p1Steps: $('p1-steps'),
    p1Lines: $('p1-lines'), p1Answer: $('p1-answer'), p1Lyrics: $('p1-lyrics'),
    p1Practice: $('p1-practice'), p1PracticeSub: $('p1-practice-sub'),
    p1Artist: $('p1-artist'), p1Title: $('p1-title'), p1Kind: $('p1-kind'),
    p1Dots: $('p1-dots'), p1Prev: $('p1-prev'), p1Next: $('p1-next'),
    p1Main: document.querySelector('.p1-main'),
    // part2
    p2Counter: $('p2-counter'), p2Prompt: document.querySelector('.p2-prompt'),
    p2Play: $('p2-play'), p2Restart: $('p2-restart'), p2Progress: $('p2-progress'),
    p2Fill: $('p2-fill'), p2Thumb: $('p2-thumb'), p2Cur: $('p2-cur'), p2Dur: $('p2-dur'),
    p2Vol: $('p2-vol'), p2LyricsBtn: $('p2-lyrics-btn'), p2AnswerBtn: $('p2-answer-btn'),
    p2Lyrics: $('p2-lyrics'), p2LyricsBody: $('p2-lyrics-body'),
    p2Answer: $('p2-answer'), p2Person: $('p2-person'), p2Song: $('p2-song'),
    p2Practice: $('p2-practice'), p2PracticeSub: $('p2-practice-sub'),
    p2Card: document.querySelector('.p2-card'), p2Eq: $('p2-eq'),
    p2Dots: $('p2-dots'), p2Prev: $('p2-prev'), p2Next: $('p2-next'),
    // motion fx
    fxBg: $('fx-bg'), fxFx: $('fx-fx'),
    intro: $('intro'), introPart: $('intro-part'), introName: $('intro-name'),
    // opening screen (송구영신 인트로)
    opening: $('view-opening'), opPlay: $('op-play'), opPlayIco: document.querySelector('#op-play .op-play-ico'),
    opPlayLabel: $('op-play-label'), opEq: $('op-eq'), opMute: $('op-mute'), opVol: $('op-vol'),
    opStart: $('op-start'), opBokeh: $('op-bokeh'), opSnow: $('opening-snow'),
    opAudioHint: $('op-audio-hint'), homeOpening: $('home-opening')
  };

  var state = {
    view: 'home',
    p1: { idx: 0, stage: 0 },
    // step: 0 대기 → 1 재생 시작 → 2 가사 힌트 → 3 정답 공개 → 다음 곡
    p2: { idx: 0, step: 0, lyrics: false, answer: false },
    host: false,
    drawerPart: null,
    blackout: false
  };

  var P2_PROMPT_DEFAULT = '노래를 듣고, <b>누구에 관한 노래</b>인지 맞혀보세요';
  var P2_NEXT_LABELS = ['재생 시작 →', '가사 표시 →', '정답 공개 →', '다음 문제 →'];

  /* 모션 전환 추적용 */
  var lastP1 = { idx: -1, stage: -1 };
  var lastP2 = { idx: -1, answer: false };
  var p1SkipRevealFx = false;
  var p2SkipRevealFx = false;
  var p2LyricsIdx = -2;
  var p1RevealFromBack = false;  /* 1부: 뒤로가기로 이전 문제의 정답 화면에 들어온 경우(효과음 생략) */

  /* ---------- helpers ---------- */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function isPractice(r) { return !!(r && r.practice); }
  function practiceCount(list) {
    var n = 0;
    for (var i = 0; i < list.length; i++) if (isPractice(list[i])) n++;
    return n;
  }
  /* 연습문제(1·2번)는 "연습 1 / 2", 본게임은 1부터 다시 센다: ROUND 1 / 15 · 문제 01 / 15 */
  function counterText(list, idx, gamePrefix) {
    var pc = practiceCount(list);
    if (isPractice(list[idx])) return '연습 ' + (idx + 1) + ' / ' + pc;
    var gameNo = idx - pc + 1;          // 연습 2곡 다음이 본게임 1번
    return gamePrefix === 'round'
      ? 'ROUND ' + gameNo + ' / ' + (list.length - pc)
      : '문제 ' + pad2(gameNo) + ' / ' + (list.length - pc);
  }
  function practiceSubText(list, idx) {
    if (!isPractice(list[idx])) return '';
    return '연습 ' + (idx + 1) + ' / ' + practiceCount(list);
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function formatTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ':' + pad2(s);
  }

  function restartClass(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
  }

  /* ================= MOTION FX ================= */
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeGlowSprite(rgb) {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(' + rgb + ',1)');
    grad.addColorStop(0.35, 'rgba(' + rgb + ',0.55)');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return c;
  }

  /* ---------- 은은한 배경 빛 입자 (bokeh) ---------- */
  var bgCanvas = el.fxBg;
  var bgCtx = bgCanvas && bgCanvas.getContext ? bgCanvas.getContext('2d') : null;
  var bgParticles = [];
  var bgW = 0, bgH = 0, bgRaf = 0, bgLast = 0, bgSprites = null;

  function initBgParticles() {
    if (!bgCtx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    bgW = window.innerWidth;
    bgH = window.innerHeight;
    bgCanvas.width = Math.round(bgW * dpr);
    bgCanvas.height = Math.round(bgH * dpr);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!bgSprites) {
      bgSprites = [makeGlowSprite('246,216,140'), makeGlowSprite('232,185,85'), makeGlowSprite('255,246,221')];
    }
    var want = bgW < 820 ? 14 : 26;
    while (bgParticles.length > want) bgParticles.pop();
    while (bgParticles.length < want) {
      bgParticles.push({
        x: Math.random() * bgW,
        y: Math.random() * bgH,
        r: 10 + Math.random() * 26,
        vx: (Math.random() - 0.5) * 0.14,
        vy: -0.05 - Math.random() * 0.16,
        a: 0.045 + Math.random() * 0.11,
        ph: Math.random() * Math.PI * 2,
        sp: 0.4 + Math.random() * 0.8,
        s: (Math.random() * 3) | 0
      });
    }
  }

  function drawBg(ts) {
    if (!bgCtx) return;
    bgCtx.clearRect(0, 0, bgW, bgH);
    bgCtx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < bgParticles.length; i++) {
      var p = bgParticles[i];
      var tw = 0.72 + 0.28 * Math.sin(ts * 0.001 * p.sp + p.ph);
      bgCtx.globalAlpha = p.a * tw;
      bgCtx.drawImage(bgSprites[p.s], p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    bgCtx.globalAlpha = 1;
    bgCtx.globalCompositeOperation = 'source-over';
  }

  function bgFrame(ts) {
    bgRaf = requestAnimationFrame(bgFrame);
    if (bgLast && ts - bgLast < 32) return; /* ~30fps */
    var dt = bgLast ? Math.min(80, ts - bgLast) / 16.67 : 1;
    bgLast = ts;
    for (var i = 0; i < bgParticles.length; i++) {
      var p = bgParticles[i];
      p.x += (p.vx + Math.sin(ts * 0.0004 + p.ph) * 0.08) * dt;
      p.y += p.vy * dt;
      if (p.y < -p.r) { p.y = bgH + p.r; p.x = Math.random() * bgW; }
      if (p.x < -p.r) p.x = bgW + p.r;
      if (p.x > bgW + p.r) p.x = -p.r;
    }
    drawBg(ts);
  }

  function startBg() {
    if (!bgCtx) return;
    initBgParticles();
    if (reduceMotion) { drawBg(0); return; }
    if (!bgRaf) { bgLast = 0; bgRaf = requestAnimationFrame(bgFrame); }
  }
  function stopBg() {
    if (bgRaf) { cancelAnimationFrame(bgRaf); bgRaf = 0; }
  }

  /* ================= OPENING SCREEN (거제교회 송구영신 인트로) ================= */
  var openingEl = el.opening;
  var opAudio = new Audio();
  opAudio.preload = 'auto';
  opAudio.loop = true;
  opAudio.src = 'audio/intro-praise.mp3?v=18';
  if (openingEl) openingEl.__audio = opAudio;
  var openingOpen = false;
  var openingLeaving = false;
  var openingTimer = 0;
  var openingFadeTimer = 0;
  var opFading = false;
  var OP_FADE_MS = 800;

  /* 자동재생 정책 대응 상태: 차단되면 첫 제스처로 찬양만 켜고, 소리가 난 뒤 다음 제스처에 홈으로 */
  var opAudioStarted = false;       /* 이번 오프닝에서 실제로 소리가 났는가 */
  var opAudioAttempting = false;    /* play() 요청 후 결과 대기 중 */
  var opPlaySeq = 0;                /* 늦게 도착한 이전 play() 결과 무시용 */
  var opHintHideTimer = 0;

  function showOpAudioHint() {
    var hint = el.opAudioHint;
    if (!hint) return;
    clearTimeout(opHintHideTimer);
    opHintHideTimer = 0;
    hint.hidden = false;
    if (!hint.classList.contains('is-shown')) {
      void hint.offsetWidth;
      hint.classList.add('is-shown');
    }
  }
  function hideOpAudioHint(immediate) {
    var hint = el.opAudioHint;
    if (!hint) return;
    clearTimeout(opHintHideTimer);
    opHintHideTimer = 0;
    hint.classList.remove('is-shown');
    if (immediate) { hint.hidden = true; return; }
    if (hint.hidden) return;
    opHintHideTimer = setTimeout(function () {
      opHintHideTimer = 0;
      if (!hint.classList.contains('is-shown')) hint.hidden = true;
    }, 460);
  }

  /* ---------- 오프닝 전용 골드 빛 입자 (bokeh) ---------- */
  var opCanvas = el.opBokeh;
  var opCtx = opCanvas && opCanvas.getContext ? opCanvas.getContext('2d') : null;
  var opParticles = [];
  var opW = 0, opH = 0, opRaf = 0, opLast = 0, opSprites = null;

  function initOpBokeh() {
    if (!opCtx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    opW = window.innerWidth;
    opH = window.innerHeight;
    opCanvas.width = Math.round(opW * dpr);
    opCanvas.height = Math.round(opH * dpr);
    opCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!opSprites) {
      /* 겨울 밤 전구·별빛 같은 따뜻한 골드·호박빛 */
      opSprites = [makeGlowSprite('255,214,140'), makeGlowSprite('255,176,92'), makeGlowSprite('255,242,216')];
    }
    var want = opW < 820 ? 13 : 24;
    while (opParticles.length > want) opParticles.pop();
    while (opParticles.length < want) {
      opParticles.push({
        x: Math.random() * opW,
        y: Math.random() * opH,
        r: 11 + Math.random() * 29,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -0.06 - Math.random() * 0.18,
        a: 0.11 + Math.random() * 0.18,
        ph: Math.random() * Math.PI * 2,
        sp: 0.4 + Math.random() * 0.8,
        s: (Math.random() * 3) | 0
      });
    }
  }

  function drawOpBokeh(ts) {
    if (!opCtx) return;
    opCtx.clearRect(0, 0, opW, opH);
    opCtx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < opParticles.length; i++) {
      var p = opParticles[i];
      var tw = 0.7 + 0.3 * Math.sin(ts * 0.001 * p.sp + p.ph);
      opCtx.globalAlpha = p.a * tw;
      opCtx.drawImage(opSprites[p.s], p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
    opCtx.globalAlpha = 1;
    opCtx.globalCompositeOperation = 'source-over';
  }

  function opBokehFrame(ts) {
    opRaf = requestAnimationFrame(opBokehFrame);
    if (opLast && ts - opLast < 32) return; /* ~30fps */
    var dt = opLast ? Math.min(80, ts - opLast) / 16.67 : 1;
    opLast = ts;
    for (var i = 0; i < opParticles.length; i++) {
      var p = opParticles[i];
      p.x += (p.vx + Math.sin(ts * 0.0004 + p.ph) * 0.08) * dt;
      p.y += p.vy * dt;
      if (p.y < -p.r) { p.y = opH + p.r; p.x = Math.random() * opW; }
      if (p.x < -p.r) p.x = opW + p.r;
      if (p.x > opW + p.r) p.x = -p.r;
    }
    drawOpBokeh(ts);
  }

  function startOpBokeh() {
    if (!opCtx) return;
    initOpBokeh();
    if (reduceMotion) { drawOpBokeh(0); return; }
    if (!opRaf) { opLast = 0; opRaf = requestAnimationFrame(opBokehFrame); }
  }
  function stopOpBokeh() {
    if (opRaf) { cancelAnimationFrame(opRaf); opRaf = 0; }
  }

  /* ---------- 겨울 눈 내리는 레이어 (멀리·중간·가까이 3단계 깊이감) ---------- */
  var snowCanvas = el.opSnow;
  var snowCtx = snowCanvas && snowCanvas.getContext ? snowCanvas.getContext('2d') : null;
  var snowFlakes = [];
  var snowW = 0, snowH = 0, snowRaf = 0, snowLast = 0, snowSprites = null;

  function makeSnowSprite(coreStop, softStop) {
    var sz = 64, c = document.createElement('canvas');
    c.width = c.height = sz;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(coreStop, 'rgba(244,249,255,0.92)');
    gr.addColorStop(softStop, 'rgba(220,236,255,0.34)');
    gr.addColorStop(1, 'rgba(220,236,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, sz, sz);
    return c;
  }

  var SNOW_LAYERS = [
    /* 멀리: 작고 흐린 눈송이 */
    { share: 0.46, rMin: 0.8, rMax: 1.5, vyMin: 0.32, vyMax: 0.7, windMin: 0.14, windMax: 0.3,
      aMin: 0.26, aMax: 0.48, swayMin: 0.12, swayMax: 0.32, freqMin: 0.5, freqMax: 1.1 },
    /* 중간 */
    { share: 0.34, rMin: 1.5, rMax: 2.6, vyMin: 0.7, vyMax: 1.3, windMin: 0.3, windMax: 0.52,
      aMin: 0.46, aMax: 0.72, swayMin: 0.24, swayMax: 0.6, freqMin: 0.6, freqMax: 1.25 },
    /* 가까이: 살짝 크고 부드러운 눈송이 */
    { share: 0.2, rMin: 2.7, rMax: 4.4, vyMin: 1.25, vyMax: 2.2, windMin: 0.46, windMax: 0.8,
      aMin: 0.44, aMax: 0.72, swayMin: 0.4, swayMax: 0.95, freqMin: 0.5, freqMax: 1.05 }
  ];

  function initOpSnow() {
    if (!snowCtx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    snowW = window.innerWidth;
    snowH = window.innerHeight;
    snowCanvas.width = Math.round(snowW * dpr);
    snowCanvas.height = Math.round(snowH * dpr);
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!snowSprites) {
      snowSprites = [
        makeSnowSprite(0.1, 0.4),
        makeSnowSprite(0.16, 0.52),
        makeSnowSprite(0.22, 0.66)
      ];
    }
    var total = snowW < 820 ? 82 : 104;
    snowFlakes.length = 0;
    for (var li = 0; li < SNOW_LAYERS.length; li++) {
      var L = SNOW_LAYERS[li];
      var n = Math.max(1, Math.round(total * L.share));
      for (var i = 0; i < n; i++) {
        snowFlakes.push({
          layer: li,
          x: rand(-30, snowW + 30),
          y: rand(-20, snowH + 10),
          r: rand(L.rMin, L.rMax),
          vy: rand(L.vyMin, L.vyMax),
          wind: rand(L.windMin, L.windMax),
          a: rand(L.aMin, L.aMax),
          sway: rand(L.swayMin, L.swayMax),
          freq: rand(L.freqMin, L.freqMax),
          ph: rand(0, Math.PI * 2),
          tw: rand(0.7, 2.2)
        });
      }
    }
    snowCanvas.__flakes = snowFlakes;
  }

  function drawOpSnow(ts) {
    if (!snowCtx) return;
    snowCtx.clearRect(0, 0, snowW, snowH);
    var t = ts * 0.001;
    for (var i = 0; i < snowFlakes.length; i++) {
      var f = snowFlakes[i];
      var tw = 0.84 + 0.16 * Math.sin(t * f.tw + f.ph);
      var d = f.r * 5.2;
      snowCtx.globalAlpha = f.a * tw;
      snowCtx.drawImage(snowSprites[f.layer], f.x - d / 2, f.y - d / 2, d, d);
    }
    snowCtx.globalAlpha = 1;
  }

  function stepOpSnow(ts) {
    var dtMs = snowLast ? Math.min(50, ts - snowLast) : 16.67;
    snowLast = ts;
    var dt = dtMs / 16.67;
    var t = ts * 0.001;
    for (var i = 0; i < snowFlakes.length; i++) {
      var f = snowFlakes[i];
      f.y += f.vy * dt;
      f.x += (f.wind + Math.sin(t * f.freq + f.ph) * f.sway) * dt;
      if (f.y > snowH + 16) {
        f.y = -f.r * 3 - rand(0, 24);
        f.x = rand(-30, snowW + 30);
      }
      if (f.x > snowW + 30) f.x -= snowW + 60;
      else if (f.x < -30) f.x += snowW + 60;
    }
  }

  function snowFrame(ts) {
    snowRaf = requestAnimationFrame(snowFrame);
    if (snowLast && ts - snowLast < 15) return; /* 120Hz 화면에서도 60fps 부근으로 */
    stepOpSnow(ts);
    drawOpSnow(ts);
  }

  function startOpSnow() {
    if (!snowCtx) return;
    initOpSnow();
    if (reduceMotion) { drawOpSnow(0); return; }
    if (!snowRaf) { snowLast = 0; snowRaf = requestAnimationFrame(snowFrame); }
  }
  function stopOpSnow() {
    if (snowRaf) { cancelAnimationFrame(snowRaf); snowRaf = 0; }
  }

  /* ---------- 오프닝 찬양 오디오 ---------- */
  function opVolumeTarget() {
    return el.opVol ? Number(el.opVol.value) : 0.9;
  }
  function updateOpPlayUI(playing) {
    if (!el.opPlay) return;
    el.opPlay.classList.toggle('is-playing', !!playing);
    el.opPlay.setAttribute('aria-pressed', playing ? 'true' : 'false');
    el.opPlay.setAttribute('aria-label', playing ? '찬양 일시정지' : '찬양 재생');
    if (el.opPlayIco) el.opPlayIco.textContent = playing ? '❚❚' : '▶';
    if (el.opPlayLabel) el.opPlayLabel.textContent = playing ? '일시정지' : '찬양 재생';
    if (el.opEq) el.opEq.classList.toggle('is-playing', !!playing);
  }
  function updateOpMuteUI() {
    if (!el.opMute) return;
    var off = opAudio.muted || opAudio.volume === 0;
    el.opMute.textContent = off ? '🔇' : '🔊';
    el.opMute.setAttribute('aria-pressed', opAudio.muted ? 'true' : 'false');
    el.opMute.setAttribute('aria-label', opAudio.muted ? '음소거 해제' : '음소거');
  }
  function markOpAudioStarted() {
    opAudioAttempting = false;
    opAudioStarted = true;
    updateOpPlayUI(true);
    hideOpAudioHint();
  }
  function markOpAudioBlocked() {
    opAudioAttempting = false;
    if (!openingOpen || openingLeaving) return;
    if (!opAudio.paused) { markOpAudioStarted(); return; }
    updateOpPlayUI(false);
    showOpAudioHint();   /* 차단되어 소리가 아직 안 나는 동안에만 작은 한 줄 힌트 */
  }
  function tryPlayOpAudio() {
    opAudio.volume = opVolumeTarget();
    var seq = ++opPlaySeq;
    opAudioAttempting = true;
    var p;
    try {
      p = opAudio.play();
    } catch (err) {
      if (seq === opPlaySeq) markOpAudioBlocked();
      return;
    }
    if (p && typeof p.then === 'function') {
      /* 자동재생 허용 → 재생 시작. 차단 → 콘솔 에러 없이 힌트만 조용히 표시 */
      p.then(function () {
        if (seq !== opPlaySeq || !openingOpen || openingLeaving) return;
        markOpAudioStarted();
      }, function () {
        if (seq !== opPlaySeq) return;
        markOpAudioBlocked();
      });
    } else {
      /* play()가 Promise를 반환하지 않는 구형 브라우저 */
      setTimeout(function () {
        if (seq !== opPlaySeq) return;
        if (opAudio.paused) markOpAudioBlocked();
        else if (openingOpen && !openingLeaving) markOpAudioStarted();
      }, 250);
    }
  }
  function startOpAudioFromGesture() {
    if (opAudioAttempting) return; /* 이미 켜는 중 — 소리가 시작되면 다음 제스처에 홈으로 */
    opAudio.volume = opVolumeTarget();
    tryPlayOpAudio();
  }
  function resetOpAudio() {
    clearInterval(openingFadeTimer);
    openingFadeTimer = 0;
    opFading = false;
    opPlaySeq++;                   /* 늦게 도착한 이전 play() 결과 무시 */
    opAudioStarted = false;
    opAudioAttempting = false;
    hideOpAudioHint(true);
    try { opAudio.pause(); opAudio.currentTime = 0; } catch (e) {}
    opAudio.volume = opVolumeTarget();
    opAudio.muted = false;
    updateOpPlayUI(false);
    updateOpMuteUI();
  }
  function fadeOutOpAudio(ms) {
    clearInterval(openingFadeTimer);
    openingFadeTimer = 0;
    if (opAudio.paused) { updateOpPlayUI(false); return; }
    var from = opAudio.muted ? 0 : opAudio.volume;
    var targetVol = opVolumeTarget();
    var wasMuted = opAudio.muted;
    var startAt = (window.performance && performance.now) ? performance.now() : Date.now();
    opFading = true;
    openingFadeTimer = setInterval(function () {
      var now = (window.performance && performance.now) ? performance.now() : Date.now();
      var k = Math.min(1, (now - startAt) / ms);
      opAudio.volume = Math.max(0, from * (1 - k));
      if (k >= 1) {
        clearInterval(openingFadeTimer);
        openingFadeTimer = 0;
        opAudio.pause();
        try { opAudio.currentTime = 0; } catch (e) {}
        opFading = false;
        opAudio.volume = targetVol;   /* 다음 재생을 위해 볼륨 복원 (정지 상태) */
        opAudio.muted = wasMuted;
        updateOpPlayUI(false);
        updateOpMuteUI();
      }
    }, 40);
  }

  opAudio.addEventListener('play', function () { updateOpPlayUI(true); });
  opAudio.addEventListener('playing', function () {
    if (openingOpen && !openingLeaving && !opAudioStarted) markOpAudioStarted();
  });
  opAudio.addEventListener('pause', function () { updateOpPlayUI(false); });
  opAudio.addEventListener('ended', function () { updateOpPlayUI(false); });
  opAudio.addEventListener('volumechange', function () {
    if (!opFading && el.opVol && document.activeElement !== el.opVol && !opAudio.muted) {
      el.opVol.value = opAudio.volume;
    }
    updateOpMuteUI();
  });

  if (el.opPlay) el.opPlay.addEventListener('click', function () {
    if (openingLeaving || opFading) return;
    if (opAudio.paused) {
      opAudio.volume = opVolumeTarget();
      tryPlayOpAudio();
    } else {
      opAudio.pause();
    }
  });
  if (el.opMute) el.opMute.addEventListener('click', function () {
    opAudio.muted = !opAudio.muted;
    updateOpMuteUI();
  });
  if (el.opVol) el.opVol.addEventListener('input', function () {
    opAudio.volume = Number(el.opVol.value);
    if (opAudio.volume > 0 && opAudio.muted) {
      opAudio.muted = false;
      updateOpMuteUI();
    }
  });

  /* ---------- 오프닝 열기 / 닫기 전환 ---------- */
  function enterOpening(autoPlay) {
    if (!openingEl) return;
    clearTimeout(openingTimer);
    openingTimer = 0;
    openingLeaving = false;
    openingOpen = true;
    openingEl.hidden = false;
    openingEl.classList.remove('is-leaving');
    openingEl.classList.remove('is-live');
    void openingEl.offsetWidth;
    openingEl.classList.add('is-live');
    startOpBokeh();
    startOpSnow();
    resetOpAudio();
    if (autoPlay) tryPlayOpAudio();
  }
  function closeOpeningImmediately() {
    openingOpen = false;
    openingLeaving = false;
    clearTimeout(openingTimer);
    openingTimer = 0;
    if (openingEl) {
      openingEl.hidden = true;
      openingEl.classList.remove('is-live', 'is-leaving');
    }
    stopOpBokeh();
    stopOpSnow();
    resetOpAudio();
  }
  function leaveOpeningToHome() {
    if (!openingOpen || openingLeaving) return;
    openingLeaving = true;
    clearTimeout(openingTimer);
    hideOpAudioHint(true);
    if (openingEl) openingEl.classList.add('is-leaving');
    fadeOutOpAudio(OP_FADE_MS);
    showView('home');
    syncHash();
    openingTimer = setTimeout(function () {
      openingTimer = 0;
      openingLeaving = false;
      openingOpen = false;
      if (openingEl) {
        openingEl.hidden = true;
        openingEl.classList.remove('is-live', 'is-leaving');
      }
      stopOpBokeh();
      stopOpSnow();
      updateOpPlayUI(false);
    }, OP_FADE_MS + 60);
  }
  if (el.opStart) el.opStart.addEventListener('click', leaveOpeningToHome);

  /* ---------- 오프닝 화면에서 아무 곳이나 클릭/터치하면 홈(퀴즈 안내)으로 ---------- */
  var opPointerGuardUntil = 0;
  function opNow() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function suppressTrailingClick() {
    /* pointerup으로 전환되면 그 뒤에 따라오는 click(터치 합성 클릭 포함)이 아래 홈 카드에 떨어지지 않게 한 번만 막는다 */
    var h = function (ev) { ev.preventDefault(); ev.stopPropagation(); document.removeEventListener('click', h, true); };
    document.addEventListener('click', h, true);
    setTimeout(function () { document.removeEventListener('click', h, true); }, 500);
  }
  function onOpeningPointerUp() {
    if (!openingOpen || openingLeaving) return;
    if (opNow() < opPointerGuardUntil) return; /* 홈의 '오프닝 화면' 버튼으로 진입 직후의 즉시 닫힘 방지 */
    suppressTrailingClick();
    if (!opAudioStarted) {
      /* 자동재생이 차단된 환경: 첫 제스처는 홈으로 넘어가지 않고 찬양만 즉시 켠다 */
      startOpAudioFromGesture();
      return;
    }
    leaveOpeningToHome();
  }
  function onOpeningClick() {
    if (!openingOpen || openingLeaving) return;
    if (opNow() < opPointerGuardUntil) return;
    if (!opAudioStarted) {
      startOpAudioFromGesture();
      return;
    }
    leaveOpeningToHome();
  }
  if (openingEl) {
    openingEl.addEventListener('pointerup', onOpeningPointerUp);
    openingEl.addEventListener('click', onOpeningClick);
  }
  if (el.homeOpening) el.homeOpening.addEventListener('click', function () {
    showView('home');
    enterOpening(true);
    opPointerGuardUntil = opNow() + 400;
  });

  /* ---------- 정답 공개 컨페티 + 방사형 빛줄기 / 글로우 펄스 ---------- */
  var fxCanvas = el.fxFx;
  var fxCtx = fxCanvas && fxCanvas.getContext ? fxCanvas.getContext('2d') : null;
  var fxW = 0, fxH = 0;
  var fxPieces = [];
  var fxRaf = 0, fxLast = 0, fxBurstAt = 0, fxRunning = false;
  var FX_COLORS = ['#f6d88c', '#e8b955', '#fff6dd', '#ffffff', '#c8942e', '#ffe9ae', '#7fe3c4'];
  var FX_MAX = 150;

  function resizeFx() {
    if (!fxCtx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    fxW = window.innerWidth;
    fxH = window.innerHeight;
    fxCanvas.width = Math.round(fxW * dpr);
    fxCanvas.height = Math.round(fxH * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function fireBurst() {
    if (!fxCtx || reduceMotion) return;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (fxRunning && now - fxBurstAt < 300) return; /* 연속 클릭 시 중복 폭발 방지 */
    if (fxW !== window.innerWidth || fxH !== window.innerHeight || !fxCanvas.width) resizeFx();
    fxBurstAt = now;
    fxPieces.length = 0;
    var cx = fxW / 2;
    var cy = fxH * 0.44;
    var count = fxW < 820 ? 70 : 130;
    var speedBase = Math.max(fxW, fxH) / 720;
    for (var i = 0; i < count && fxPieces.length < FX_MAX; i++) {
      var ang = rand(-Math.PI * 0.92, -Math.PI * 0.08);
      if (Math.random() < 0.28) ang = rand(0, Math.PI * 2);
      var sp = rand(5, 15) * speedBase;
      fxPieces.push({
        x: cx + rand(-30, 30), y: cy + rand(-20, 20),
        vx: Math.cos(ang) * sp * rand(0.55, 1.15),
        vy: Math.sin(ang) * sp - rand(1, 4) * speedBase,
        w: rand(5, 11) * speedBase, h: rand(8, 16) * speedBase,
        rot: rand(0, Math.PI * 2), vr: rand(-0.28, 0.28),
        color: FX_COLORS[(Math.random() * FX_COLORS.length) | 0],
        life: rand(1300, 2400), age: 0,
        shape: Math.random() < 0.25 ? 1 : 0
      });
    }
    fxRunning = true;
    if (!fxRaf) {
      fxLast = now;
      fxRaf = requestAnimationFrame(fxFrame);
    }
  }

  function fxFrame(now) {
    var dt = Math.min(50, Math.max(0, now - fxLast)) / 16.67;
    fxLast = now;
    var elapsed = Math.max(0, now - fxBurstAt);
    fxCtx.clearRect(0, 0, fxW, fxH);

    /* 방사형 글로우 펄스 + 빛줄기 (약 1.4초) */
    if (elapsed < 1400) {
      var e = Math.min(1, Math.max(0, elapsed / 1400));
      var ea = Math.pow(1 - e, 2);
      var cx = fxW / 2, cy = fxH * 0.44;
      var rr = Math.max(fxW, fxH) * (0.18 + 0.7 * Math.pow(e, 0.5));
      var grad = fxCtx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      grad.addColorStop(0, 'rgba(255,244,210,' + (0.5 * ea) + ')');
      grad.addColorStop(0.35, 'rgba(246,216,140,' + (0.26 * ea) + ')');
      grad.addColorStop(1, 'rgba(246,216,140,0)');
      fxCtx.fillStyle = grad;
      fxCtx.fillRect(0, 0, fxW, fxH);

      fxCtx.save();
      fxCtx.translate(cx, cy);
      fxCtx.rotate(elapsed * 0.00025);
      fxCtx.globalCompositeOperation = 'lighter';
      var rays = 14;
      var len = Math.max(fxW, fxH) * 0.72;
      for (var k = 0; k < rays; k++) {
        var a0 = (k / rays) * Math.PI * 2;
        var a1 = a0 + (Math.PI * 2 / rays) * 0.32;
        fxCtx.beginPath();
        fxCtx.moveTo(0, 0);
        fxCtx.arc(0, 0, len * (0.55 + 0.45 * ea), a0, a1);
        fxCtx.closePath();
        fxCtx.fillStyle = 'rgba(246,216,140,' + (0.12 * ea) + ')';
        fxCtx.fill();
      }
      fxCtx.restore();
    }

    /* 종이 가루 */
    var alive = 0;
    for (var i = 0; i < fxPieces.length; i++) {
      var p = fxPieces[i];
      p.age += dt * 16.67;
      if (p.age >= p.life) continue;
      alive++;
      p.vy += 0.22 * dt;
      p.vx *= Math.pow(0.992, dt);
      p.vy *= Math.pow(0.994, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      var rem = p.life - p.age;
      var alpha = rem < 420 ? rem / 420 : 1;
      fxCtx.save();
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.globalAlpha = Math.max(0, alpha);
      fxCtx.fillStyle = p.color;
      if (p.shape === 1) {
        fxCtx.beginPath();
        fxCtx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2);
        fxCtx.fill();
      } else {
        fxCtx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(p.rot * 1.7)));
        fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      fxCtx.restore();
    }

    if (alive > 0 || elapsed < 1400) {
      fxRaf = requestAnimationFrame(fxFrame);
    } else {
      fxCtx.clearRect(0, 0, fxW, fxH);
      fxRunning = false;
      fxRaf = 0;
      fxPieces.length = 0;
    }
  }

  /* ================= ANSWER FANFARE (정답 공개 효과음) =================
     외부 음원 없이 Web Audio API로 합성 — 오프라인·저작권 안전.
     · 0.00s C5 → 0.11s E5 → 0.22s G5 : 밝은 벨/실로폰 「딩-동-댕」
     · 0.34s C5+E5+G5+C6 화음(약 0.75s 자연 감쇠) + E6·G6 은은한 반짝임
     · master gain 0.40 + 컴프레서로 출력 피크 0.30~0.35 유지(실측 ~0.31) */
  var fanfareAudio = null;

  function getFanfareAudio() {
    if (fanfareAudio) return fanfareAudio;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      var ctx = new AC();
      var mix = ctx.createGain();
      mix.gain.value = 1;
      var out = ctx.createGain();
      out.gain.value = 0.40;
      if (ctx.createDynamicsCompressor) {
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -1;      /* -1 dB */
        comp.knee.value = 6;
        comp.ratio.value = 3;
        comp.attack.value = 0.003;
        comp.release.value = 0.15;
        mix.connect(comp);
        comp.connect(out);
      } else {
        mix.connect(out);
      }
      out.connect(ctx.destination);
      fanfareAudio = { ctx: ctx, mix: mix };
    } catch (e) {
      fanfareAudio = null;
    }
    return fanfareAudio;
  }

  /* 밝은 벨·실로폰 한 음: triangle 본음 + 부드러운 sine 2배음(overtone), 지수 감쇠 */
  function fanfareBell(ctx, mix, freq, at, peak, decay, overtone) {
    try {
      var osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, at);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(peak, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      osc.connect(g);
      g.connect(mix);
      osc.start(at);
      osc.stop(at + decay + 0.04);

      if (overtone > 0) {
        var o2 = ctx.createOscillator();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(freq * 2, at);
        var g2 = ctx.createGain();
        g2.gain.setValueAtTime(0.0001, at);
        g2.gain.linearRampToValueAtTime(overtone, at + 0.005);
        g2.gain.exponentialRampToValueAtTime(0.0001, at + decay * 0.55);
        o2.connect(g2);
        g2.connect(mix);
        o2.start(at);
        o2.stop(at + decay * 0.55 + 0.04);
      }
    } catch (e) {}
  }

  function playAnswerFanfare() {
    try {
      var fa = getFanfareAudio();
      if (!fa) return false;
      var ctx = fa.ctx;
      if (ctx.state === 'suspended' && ctx.resume) {
        var rp = ctx.resume();
        if (rp && rp.catch) rp.catch(function () {});
      }
      var t0 = ctx.currentTime + 0.02;
      var mix = fa.mix;

      /* 딩 - 동 - 댕 (C5 → E5 → G5) */
      fanfareBell(ctx, mix, 523.25, t0 + 0.00, 0.28, 0.50, 0.07);    /* C5 */
      fanfareBell(ctx, mix, 659.25, t0 + 0.11, 0.28, 0.50, 0.07);    /* E5 */
      fanfareBell(ctx, mix, 783.99, t0 + 0.22, 0.28, 0.50, 0.07);    /* G5 */

      /* 댕! — C6 메인 + C5·E5·G5 화음 (약 0.75s 자연 감쇠) */
      fanfareBell(ctx, mix, 523.25, t0 + 0.34, 0.16, 0.75, 0.035);   /* C5 */
      fanfareBell(ctx, mix, 659.25, t0 + 0.34, 0.16, 0.75, 0.035);   /* E5 */
      fanfareBell(ctx, mix, 783.99, t0 + 0.34, 0.16, 0.75, 0.035);   /* G5 */
      fanfareBell(ctx, mix, 1046.50, t0 + 0.34, 0.34, 0.80, 0.085);  /* C6 */

      /* 은은한 반짝임 (E6 · G6) */
      fanfareBell(ctx, mix, 1318.51, t0 + 0.43, 0.06, 0.45, 0);      /* E6 */
      fanfareBell(ctx, mix, 1567.98, t0 + 0.49, 0.055, 0.45, 0);     /* G6 */
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- 1·2부 오프닝 타이틀 인트로 ---------- */
  var introEl = el.intro;
  var introActive = false;
  var introTimer = 0, introHideTimer = 0;
  var INTRO_TEXT = {
    p1: { part: 'PART 1 ·', name: '초성 찬양 퀴즈' },
    p2: { part: 'PART 2 ·', name: '성경 인물 음악 퀴즈' }
  };
  function showIntro(part) {
    if (!introEl) return;
    var t = INTRO_TEXT[part];
    if (!t) return;
    clearTimeout(introTimer);
    clearTimeout(introHideTimer);
    el.introPart.textContent = t.part;
    el.introName.textContent = t.name;
    introEl.classList.remove('is-out');
    introEl.hidden = false;
    void introEl.offsetWidth;
    introActive = true;
    introTimer = setTimeout(dismissIntro, reduceMotion ? 1000 : 1400);
  }
  function dismissIntro() {
    if (!introActive) return;
    introActive = false;
    clearTimeout(introTimer);
    clearTimeout(introHideTimer);
    if (reduceMotion || !introEl) {
      if (introEl) { introEl.hidden = true; introEl.classList.remove('is-out'); }
      return;
    }
    introEl.classList.add('is-out');
    introHideTimer = setTimeout(function () {
      introEl.hidden = true;
      introEl.classList.remove('is-out');
    }, 380);
  }
  if (introEl) {
    introEl.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      dismissIntro();
    });
  }

  /* 가사는 data.js에서 정리된 일반 텍스트를 그대로 화면에 표시한다.
     (추정 표현 점선·배지·안내 문구 없음) */
  function formatLyrics(text) {
    return esc(text);
  }

  /* ---------- view switching ---------- */
  function showView(name) {
    Object.keys(el.views).forEach(function (k) {
      el.views[k].classList.toggle('is-active', k === name);
    });
    state.view = name;
    document.title = name === 'p1' ? '1부 · 초성 찬양 퀴즈 — 송구영신의 밤'
      : name === 'p2' ? '2부 · 성경 인물 음악 퀴즈 — 송구영신의 밤'
      : '송구영신의 밤 · 찬양 퀴즈';
    if (name !== 'p2') audio.pause();
  }

  function go(name) {
    if (name === 'p1') {
      p1SkipRevealFx = true;
      showView('p1'); renderP1(); syncHash(); showIntro('p1');
    } else if (name === 'p2') {
      p2SkipRevealFx = true;
      showView('p2'); loadAudioForCurrent(); renderP2(); syncHash(); showIntro('p2');
    } else {
      dismissIntro();
      showView('home'); syncHash();
    }
  }

  function syncHash() {
    var h = '';
    if (state.view === 'p1') h = '#p1-' + (state.p1.idx + 1) + '-' + (state.p1.stage + 1);
    else if (state.view === 'p2') h = '#p2-' + (state.p2.idx + 1);
    try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) {}
  }

  function applyHash() {
    var h = location.hash || '';
    var m;
    if ((m = /^#p1-(\d+)(?:-(\d+))?$/.exec(h))) {
      var i = Math.min(P1.length, Math.max(1, parseInt(m[1], 10))) - 1;
      var s = Math.min(4, Math.max(1, parseInt(m[2] || '1', 10))) - 1;
      state.p1 = { idx: i, stage: s };
      showView('p1'); renderP1();
      return true;
    }
    if ((m = /^#p2-(\d+)$/.exec(h))) {
      var j = Math.min(P2.length, Math.max(1, parseInt(m[1], 10))) - 1;
      state.p2 = { idx: j, step: 0, lyrics: false, answer: false };
      showView('p2'); loadAudioForCurrent(); renderP2();
      return true;
    }
    showView('home');
    return false;
  }

  /* ================= PART 1 ================= */
  function buildP1Dots() {
    var frag = document.createDocumentFragment();
    P1.forEach(function (r) {
      var i = document.createElement('i');
      if (isPractice(r)) i.className = 'practice';
      frag.appendChild(i);
    });
    el.p1Dots.appendChild(frag);
  }

  /* 각 글자를 스태거 팝용 span으로 감싼다. prevChars와 비교해 새로 열린 글자는 hint 강조 */
  function charSpan(ch, gi, prevChars) {
    var cls = 'ch' + (prevChars && prevChars[gi] && prevChars[gi] !== ch ? ' hint' : '');
    return '<span class="' + cls + '" style="--i:' + Math.min(gi, 28) + '">' + esc(ch) + '</span>';
  }

  /* 1단계(띄어쓰기 없음)는 균일한 글자 간격, 2·3단계는 어절마다 .word 로 묶어
     어절 안은 촘촘하게(letter-spacing 0.1em), 어절 사이는 넓게(column-gap 1.15em) 보여 준다. */
  function renderP1Line(line, stage, prevLine) {
    var str = String(line);
    var prevChars = (stage >= 2 && prevLine)
      ? Array.from(String(prevLine).replace(/\s+/g, '')) : null;
    if (stage === 0) {
      var chars = Array.from(str);
      var html0 = '';
      for (var i = 0; i < chars.length; i++) {
        if (chars[i] === ' ') { html0 += ' '; continue; }
        html0 += charSpan(chars[i], i, null);
      }
      return '<div class="line plain">' + html0 + '</div>';
    }
    var words = str.trim().split(/\s+/);
    var gi = 0;
    var parts = [];
    for (var w = 0; w < words.length; w++) {
      var wc = Array.from(words[w]);
      var inner = '';
      for (var c = 0; c < wc.length; c++) {
        inner += charSpan(wc[c], gi, prevChars);
        gi++;
      }
      parts.push('<span class="word">' + inner + '</span>');
    }
    return '<div class="line spaced">' + parts.join('') + '</div>';
  }

  function renderP1() {
    var idx = state.p1.idx;
    var stage = state.p1.stage;
    var r = P1[idx];
    if (!r) return;
    var prevIdx = lastP1.idx;
    var prevStage = lastP1.stage;
    el.p1Counter.textContent = counterText(P1, idx, 'round');
    el.p1Counter.classList.toggle('is-practice', isPractice(r));

    // steps
    var steps = el.p1Steps.querySelectorAll('.step');
    for (var i = 0; i < steps.length; i++) {
      steps[i].classList.toggle('active', i === stage);
      steps[i].classList.toggle('done', i < stage);
    }

    if (stage < 3) {
      el.p1Answer.hidden = true;
      el.p1Lines.hidden = false;
      var prevLine = stage === 2 ? r.stages[1] : null;
      el.p1Lines.innerHTML = r.stages[stage].map(function (line) {
        return renderP1Line(line, stage, prevLine);
      }).join('');
    } else {
      el.p1Lines.hidden = true;
      el.p1Lines.innerHTML = '';
      el.p1Answer.hidden = false;
      el.p1Lyrics.innerHTML = r.lyrics.map(function (line) {
        return '<div>' + esc(line) + '</div>';
      }).join('');
      el.p1Practice.hidden = !isPractice(r);
      el.p1PracticeSub.textContent = practiceSubText(P1, idx);
      el.p1Artist.textContent = r.artist;
      el.p1Title.textContent = r.title;
      el.p1Kind.textContent = r.kind === 'hymn' ? '찬송가' : 'CCM';
    }

    // dots
    var dots = el.p1Dots.children;
    for (var d = 0; d < dots.length; d++) {
      dots[d].className = (isPractice(P1[d]) ? 'practice ' : '') + (d === idx ? 'current' : (d < idx ? 'done' : ''));
    }

    // 모션: 라운드 전환 슬라이드 / 정답 공개 컨페티 + 연습문제 스탬프
    if (prevIdx !== -1 && idx !== prevIdx) restartClass(el.p1Main, 'round-in');
    var fromBack = p1RevealFromBack;
    p1RevealFromBack = false;
    var reveal = stage === 3 && prevStage !== 3 && prevIdx !== -1 && !p1SkipRevealFx;
    if (stage === 3) {
      if (isPractice(r) && reveal) restartClass(el.p1Practice, 'stamp');
      if (reveal) fireBurst();
      /* 정답 공개 효과음: 앞으로 넘어와 처음 열릴 때 1회 (뒤로가기·홈/오프닝 전환 제외) */
      if (reveal && !fromBack) playAnswerFanfare();
    } else {
      el.p1Practice.classList.remove('stamp');
    }
    p1SkipRevealFx = false;
    lastP1.idx = idx;
    lastP1.stage = stage;

    el.p1Prev.disabled = (idx === 0 && stage === 0);
    el.p1Next.disabled = (idx === P1.length - 1 && stage === 3);
    syncHash();
  }

  function p1Next() {
    if (state.p1.stage < 3) {
      state.p1.stage++;
    } else if (state.p1.idx < P1.length - 1) {
      state.p1.idx++;
      state.p1.stage = 0;
    }
    renderP1();
  }
  function p1Prev() {
    if (state.p1.stage > 0) {
      state.p1.stage--;
    } else if (state.p1.idx > 0) {
      state.p1.idx--;
      state.p1.stage = 3;
      p1RevealFromBack = true;  /* 뒤로가기로 이전 문제 정답 화면에 들어오면 효과음 생략 */
    }
    renderP1();
  }

  /* ================= PART 2 ================= */
  var audio = new Audio();
  audio.preload = 'metadata';
  var audioSrc = '';
  var dragging = false;

  function buildP2Dots() {
    if (!el.p2Dots) return;
    var frag = document.createDocumentFragment();
    P2.forEach(function (r) {
      var i = document.createElement('i');
      if (isPractice(r)) i.className = 'practice';
      frag.appendChild(i);
    });
    el.p2Dots.appendChild(frag);
  }

  function loadAudioForCurrent() {
    var r = P2[state.p2.idx];
    if (!r) return;
    if (audioSrc === r.audio) return;
    audio.pause();
    audioSrc = r.audio;
    audio.src = r.audio;
    audio.load();
    audio.volume = Number(el.p2Vol.value);
    updateProgress(0, 0);
    updatePlayUI(false);
  }

  function reloadCurrentAudio() {
    var r = P2[state.p2.idx];
    if (!r) return;
    audio.pause();
    audioSrc = r.audio;
    audio.src = r.audio;
    audio.load();
    audio.volume = Number(el.p2Vol.value);
  }

  function updatePlayUI(playing) {
    el.p2Play.textContent = playing ? '⏸' : '▶';
    el.p2Play.setAttribute('aria-label', playing ? '일시정지' : '재생');
    if (el.p2Eq) el.p2Eq.classList.toggle('is-playing', !!playing);
  }

  function updateProgress(cur, dur) {
    var pct = (dur && isFinite(dur)) ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
    el.p2Fill.style.width = pct + '%';
    el.p2Thumb.style.left = pct + '%';
    el.p2Cur.textContent = formatTime(cur);
    el.p2Dur.textContent = formatTime(dur);
  }

  audio.addEventListener('loadedmetadata', function () {
    updateProgress(audio.currentTime || 0, audio.duration || 0);
  });
  audio.addEventListener('durationchange', function () {
    updateProgress(audio.currentTime || 0, audio.duration || 0);
  });
  audio.addEventListener('timeupdate', function () {
    if (!dragging) updateProgress(audio.currentTime || 0, audio.duration || 0);
  });
  audio.addEventListener('play', function () {
    updatePlayUI(true);
    /* 상단 재생 버튼·P 키로 먼저 재생을 시작한 경우: 포인터 클릭 순서를 1(재생 중)로 맞춰 둔다.
       그래야 다음 포인터 클릭 한 번에 바로 '가사 표시'로 넘어간다. */
    if (state.view === 'p2' && state.p2.step === 0) {
      state.p2.step = 1;
      renderP2();
    }
  });
  audio.addEventListener('pause', function () { updatePlayUI(false); });
  audio.addEventListener('ended', function () {
    updatePlayUI(false);
    updateProgress(audio.duration || 0, audio.duration || 0);
  });

  function togglePlay() {
    if (!audioSrc) loadAudioForCurrent();
    if (audio.paused) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () { updatePlayUI(false); });
    } else {
      audio.pause();
    }
  }

  function restartAudio() {
    if (!audioSrc) loadAudioForCurrent();
    try { audio.currentTime = 0; } catch (e) {}
    updateProgress(0, audio.duration || 0);
  }

  function seekFromX(clientX) {
    var rect = el.p2Progress.getBoundingClientRect();
    if (!rect.width) return;
    var ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    var dur = audio.duration;
    if (isFinite(dur) && dur > 0) {
      try { audio.currentTime = ratio * dur; } catch (e) {}
      updateProgress(ratio * dur, dur);
    } else {
      // metadata not loaded yet: show the visual position only
      el.p2Fill.style.width = (ratio * 100) + '%';
      el.p2Thumb.style.left = (ratio * 100) + '%';
    }
  }

  el.p2Progress.addEventListener('pointerdown', function (e) {
    if (!audioSrc) loadAudioForCurrent();
    dragging = true;
    try { el.p2Progress.setPointerCapture(e.pointerId); } catch (err) {}
    seekFromX(e.clientX);
    e.preventDefault();
  });
  el.p2Progress.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    seekFromX(e.clientX);
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false;
    try { el.p2Progress.releasePointerCapture(e.pointerId); } catch (err) {}
    updateProgress(audio.currentTime || 0, audio.duration || 0);
  }
  el.p2Progress.addEventListener('pointerup', endDrag);
  el.p2Progress.addEventListener('pointercancel', endDrag);

  el.p2Vol.addEventListener('input', function () {
    audio.volume = Number(el.p2Vol.value);
  });

  function renderP2() {
    var idx = state.p2.idx;
    var r = P2[idx];
    if (!r) return;
    var prevIdx = lastP2.idx;
    var prevAnswer = lastP2.answer;
    el.p2Counter.textContent = counterText(P2, idx, 'q');
    el.p2Counter.classList.toggle('is-practice', isPractice(r));
    el.p2Prompt.innerHTML = P2_PROMPT_DEFAULT;
    if (el.p2Card) {
      el.p2Card.classList.toggle('has-lyrics', !!state.p2.lyrics);
      el.p2Card.classList.toggle('has-answer', !!state.p2.answer);
    }

    // lyrics — 곡이 바뀔 때만 다시 그려서 가사 공개·정답 공개 시 줄별 페이드인이 자연스럽게 재생되게 한다
    el.p2Lyrics.hidden = !state.p2.lyrics;
    el.p2LyricsBtn.textContent = state.p2.lyrics ? '가사 힌트 숨기기' : '가사 힌트 보기';
    if (p2LyricsIdx !== idx) {
      if (r.hasDoc && r.lyrics && r.lyrics.length) {
        el.p2LyricsBody.innerHTML = r.lyrics.map(function (line) {
          return '<p>' + formatLyrics(line) + '</p>';
        }).join('');
      } else {
        el.p2LyricsBody.innerHTML = '<p class="lyrics-empty">이 곡은 원본 가사 문서가 없어 가사 힌트를 제공하지 않습니다. 음원으로 함께 들어 주세요.</p>';
      }
      p2LyricsIdx = idx;
    }

    // answer
    el.p2Answer.hidden = !state.p2.answer;
    el.p2Practice.hidden = !isPractice(r);
    el.p2PracticeSub.textContent = practiceSubText(P2, idx);
    el.p2Person.textContent = r.person;
    el.p2Song.innerHTML = '<span class="ans-song-title">' + esc(r.title) + '</span>';
    el.p2AnswerBtn.disabled = state.p2.answer;

    // dots
    if (el.p2Dots) {
      var dots = el.p2Dots.children;
      for (var d = 0; d < dots.length; d++) {
        dots[d].className = (isPractice(P2[d]) ? 'practice ' : '') + (d === idx ? 'current' : (d < idx ? 'done' : ''));
      }
    }

    // 모션: 곡 전환 슬라이드 / 정답 공개 컨페티 + 연습문제 스탬프
    if (prevIdx !== -1 && idx !== prevIdx) restartClass(el.p2Card, 'round-in');
    var reveal = state.p2.answer && !prevAnswer && prevIdx !== -1 && !p2SkipRevealFx;
    if (state.p2.answer) {
      if (isPractice(r) && reveal) restartClass(el.p2Practice, 'stamp');
      if (reveal) {
        fireBurst();
        /* 정답 공개 효과음: 앞으로 넘어와 처음 열릴 때 1회 (노래가 재생 중이면 살짝 겹쳐 들림) */
        playAnswerFanfare();
      }
    } else {
      el.p2Practice.classList.remove('stamp');
    }
    p2SkipRevealFx = false;
    lastP2.idx = idx;
    lastP2.answer = !!state.p2.answer;

    var step = state.p2.step;
    var isLastSong = idx === P2.length - 1;
    el.p2Prev.disabled = (idx === 0 && step === 0 && !state.p2.lyrics && !state.p2.answer);
    el.p2Next.disabled = (isLastSong && step === 3);
    el.p2Next.textContent = (isLastSong && step === 3) ? '마지막 곡' : P2_NEXT_LABELS[step];
    syncHash();
  }

  /* 포인터(프레젠터) 다음 키 한 번으로: 대기 → 재생 시작 → 가사 힌트 → 정답 공개 → 다음 곡 */
  function p2NextStep() {
    var s = state.p2;
    if (s.step === 0) {
      s.step = 1;
      if (!audioSrc) loadAudioForCurrent();
      if (audio.paused) {
        var p = audio.play();
        if (p && p.catch) p.catch(function () { updatePlayUI(false); });
      }
    } else if (s.step === 1) {
      s.step = 2;
      s.lyrics = true;
    } else if (s.step === 2) {
      s.step = 3;
      s.answer = true;
    } else if (s.idx < P2.length - 1) {
      s.idx++;
      s.step = 0;
      s.lyrics = false;
      s.answer = false;
      loadAudioForCurrent();
    }
    renderP2();
  }
  /* 포인터 이전 키: 역순으로 되돌아감 (정답 → 가사 → 재생 시작 → 대기 → 이전 곡) */
  function p2PrevStep() {
    var s = state.p2;
    if (s.step === 3) {
      s.step = 2;
      s.answer = false;
    } else if (s.step === 2) {
      s.step = 1;
      s.lyrics = false;
    } else if (s.step === 1) {
      s.step = 0;
      audio.pause();
    } else if (s.idx > 0) {
      s.idx--;
      s.step = 0;
      s.lyrics = false;
      s.answer = false;
      loadAudioForCurrent();
    }
    renderP2();
  }
  function toggleLyrics() {
    var s = state.p2;
    if (s.lyrics) {
      s.lyrics = false;
      if (s.step === 2) s.step = 1;
    } else {
      s.lyrics = true;
      if (s.step < 2) s.step = 2;
    }
    renderP2();
  }
  function revealAnswer() {
    var s = state.p2;
    s.answer = true;
    if (s.step < 3) s.step = 3;
    renderP2();
  }
  function jumpP2(idx) {
    state.p2 = { idx: idx, step: 0, lyrics: false, answer: false };
    loadAudioForCurrent();
    renderP2();
  }

  /* ---------- 블랙스크린 (B / . / 포인터) ---------- */
  var blackoutEl = document.createElement('div');
  blackoutEl.id = 'blackout';
  blackoutEl.setAttribute('aria-hidden', 'true');
  blackoutEl.style.cssText = 'position:fixed;inset:0;z-index:200;background:#000;display:none;cursor:pointer;';
  blackoutEl.addEventListener('click', function () { setBlackout(false); });
  document.body.appendChild(blackoutEl);
  function setBlackout(on) {
    state.blackout = !!on;
    blackoutEl.style.display = state.blackout ? 'block' : 'none';
  }

  /* ================= DRAWER (문제 목록) ================= */
  function openDrawer(part) {
    state.drawerPart = part;
    if (part === 'p1') {
      el.drawerTitle.textContent = '1부 · 초성 찬양 퀴즈 — 전체 ' + P1.length + '곡 (연습 ' + practiceCount(P1) + ' · 본게임 ' + (P1.length - practiceCount(P1)) + ')';
    } else {
      el.drawerTitle.textContent = '2부 · 성경 인물 음악 퀴즈 — 전체 ' + P2.length + '곡 (연습 ' + practiceCount(P2) + ' · 본게임 ' + (P2.length - practiceCount(P2)) + ')';
    }
    renderDrawerGrid();
    el.drawer.hidden = false;
  }
  function drawerNum(list, i) {
    var r = list[i];
    var pc = practiceCount(list);
    if (isPractice(r)) return '연습 ' + (i + 1);
    return pad2(i - pc + 1) + '번 문제';
  }
  function renderDrawerGrid() {
    var part = state.drawerPart;
    var html = '';
    if (part === 'p1') {
      P1.forEach(function (r, i) {
        var reveal = state.host
          ? '<span class="reveal"><b>' + esc(r.label) + '</b><span class="hnote">' + (r.kind === 'hymn' ? '찬송가' : 'CCM') + '</span></span>'
          : '';
        html += '<button type="button" class="drawer-item' + (isPractice(r) ? ' practice' : '') + (i === state.p1.idx ? ' current' : '') + '" data-i="' + i + '">'
          + '<span class="num">' + drawerNum(P1, i) + '</span>'
          + (isPractice(r) ? '<span class="tag">연습문제</span>' : '') + reveal + '</button>';
      });
    } else if (part === 'p2') {
      P2.forEach(function (r, i) {
        var reveal = state.host
          ? '<span class="reveal"><b>' + esc(r.person) + '</b> · ' + esc(r.title)
            + '<span class="hnote">' + esc(r.personRaw) + '</span></span>'
          : '';
        html += '<button type="button" class="drawer-item' + (isPractice(r) ? ' practice' : '') + (i === state.p2.idx ? ' current' : '') + '" data-i="' + i + '">'
          + '<span class="num">' + drawerNum(P2, i) + '</span>'
          + (isPractice(r) ? '<span class="tag">연습문제</span>' : '') + reveal + '</button>';
      });
    }
    el.drawerGrid.innerHTML = html;
  }
  el.drawerGrid.addEventListener('click', function (e) {
    var btn = e.target.closest('.drawer-item');
    if (!btn) return;
    var i = parseInt(btn.getAttribute('data-i'), 10);
    if (isNaN(i)) return;
    closeOverlays();
    if (state.drawerPart === 'p1') {
      state.p1 = { idx: i, stage: 0 };
      renderP1();
    } else {
      jumpP2(i);
    }
  });
  el.hostToggle.addEventListener('change', function () {
    state.host = el.hostToggle.checked;
    renderDrawerGrid();
  });

  /* ================= HELP ================= */
  function helpHtml(part) {
    var keysAll = '<div class="keys"><span><kbd>→</kbd> <kbd>↓</kbd> <kbd>PageDown</kbd> <kbd>Space</kbd> <kbd>Enter</kbd> 다음 단계</span>'
      + '<span><kbd>←</kbd> <kbd>↑</kbd> <kbd>PageUp</kbd> 이전</span><span><kbd>B</kbd> / <kbd>.</kbd> 블랙스크린</span>'
      + '<span><kbd>F</kbd> 전체화면</span><span><kbd>H</kbd> 홈</span></div>'
      + '<p>무선 프레젠터(포인터)의 PageDown/PageUp(또는 →/←)만으로 진행됩니다. 블랙스크린은 아무 키로도 닫힙니다.</p>';
    if (part === 'p1') {
      return ''
        + '<div class="help-rule">제목을 말하고, 해당 부분을 따라 불러야 정답 인정</div>'
        + '<div class="help-grid">'
        + '<div class="help-box"><b>1단계</b>초성만 오픈<br>띄어쓰기 없음</div>'
        + '<div class="help-box"><b>2단계</b>초성만 오픈<br>띄어쓰기 추가</div>'
        + '<div class="help-box"><b>3단계</b>단어 끝 글자<br>힌트 추가</div>'
        + '</div>'
        + '<p>세 단계의 힌트를 순서대로 보여 주고, 마지막에 정답 가사와 곡명을 공개합니다. 점수판과 타이머는 없습니다.</p>'
        + '<p>처음 두 문제(1·2번)는 <b>연습문제</b>이며, 정답 화면에 <b>연습문제</b> 배지가 표시됩니다. 3번부터가 본게임(ROUND 1~15)입니다.</p>'
        + '<h3>단축키</h3>' + keysAll
        + '<p>목록 버튼으로 17곡 중 원하는 문제를 바로 열 수 있고, <b>정답 미리보기</b>를 켜면 사회자용 정답이 목록에 표시됩니다.</p>';
    }
    if (part === 'p2') {
      return ''
        + '<p>노래를 재생해 참가자들이 듣게 한 뒤, 필요하면 <b>가사 힌트</b>를 보여 주고 <b>정답 공개</b>로 성경 인물을 공개합니다.</p>'
        + '<div class="help-rule">포인터 다음 키 순서: ① 재생 시작 → ② 가사 표시 → ③ 정답 공개 → ④ 다음 문제</div>'
        + '<ul><li>오디오: 재생/일시정지, 처음부터, 진행바 클릭(드래그) 탐색, 볼륨</li>'
        + '<li>가사 힌트는 기본 숨김 상태이며, 정답 공개 전에만 의미가 있습니다.</li>'
        + '<li>처음 두 곡(1·2번)은 <b>연습문제</b>이며, 정답 화면에 <b>연습문제</b> 배지가 표시됩니다. 3번부터가 본게임(문제 01~15)입니다.</li></ul>'
        + '<h3>단축키</h3>'
        + '<div class="keys"><span><kbd>→</kbd> <kbd>↓</kbd> <kbd>PageDown</kbd> <kbd>Space</kbd> <kbd>Enter</kbd> 다음 단계 (재생 → 가사 → 정답 → 다음 문제)</span>'
        + '<span><kbd>←</kbd> <kbd>↑</kbd> <kbd>PageUp</kbd> 이전 (역순)</span>'
        + '<span><kbd>P</kbd> 재생/일시정지</span><span><kbd>L</kbd> 가사 힌트</span><span><kbd>A</kbd> 정답 공개</span>'
        + '<span><kbd>B</kbd> / <kbd>.</kbd> 블랙스크린</span><span><kbd>F</kbd> 전체화면</span><span><kbd>H</kbd> 홈</span></div>'
        + '<p>목록 버튼으로 17곡 중 원하는 곡을 바로 열 수 있고, <b>정답 미리보기</b>를 켜면 사회자용 정답이 목록에 표시됩니다.</p>';
    }
    return ''
      + '<h3>1부 · 초성 찬양 퀴즈 (17곡)</h3>'
      + '<p>찬송가와 CCM을 번갈아 배치했습니다. 처음 두 문제(1·2번)는 연습문제이고, 3번부터 본게임 15문제입니다. 한 곡마다 1단계(초성·띄어쓰기 없음) → 2단계(띄어쓰기 힌트) → 3단계(끝 글자 오픈) → 정답(가사·곡명) 순서로 넘어갑니다.</p>'
      + '<div class="help-rule">제목을 말하고, 해당 부분을 따라 불러야 정답 인정</div>'
      + '<h3>2부 · 성경 인물 음악 퀴즈 (17곡)</h3>'
      + '<p>노래를 듣고 누구에 관한 노래인지 맞힙니다. 처음 두 곡(1·2번)은 연습문제이고, 3번부터 본게임 15문제입니다. 오디오 재생 → 가사 힌트(기본 숨김) → 정답 공개 순서입니다.</p>'
      + '<h3>단축키</h3>' + keysAll
      + '<p>2부에서는 <kbd>P</kbd> 재생/일시정지 · <kbd>L</kbd> 가사 힌트 · <kbd>A</kbd> 정답 공개를 더 씁니다.</p>';
  }
  function openHelp(part) {
    el.helpTitle.textContent = part === 'p1' ? '1부 진행 안내' : part === 'p2' ? '2부 진행 안내' : '진행 안내';
    el.helpBody.innerHTML = helpHtml(part);
    el.help.hidden = false;
  }

  function closeOverlays() {
    el.drawer.hidden = true;
    el.help.hidden = true;
  }
  [el.drawer, el.help].forEach(function (ov) {
    ov.addEventListener('click', function (e) { if (e.target === ov) closeOverlays(); });
  });
  el.drawerClose.addEventListener('click', closeOverlays);
  el.helpClose.addEventListener('click', closeOverlays);

  /* ================= fullscreen ================= */
  function toggleFullscreen() {
    var d = document;
    if (!d.fullscreenElement) {
      var p = d.documentElement.requestFullscreen && d.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(function () {});
    } else if (d.exitFullscreen) {
      d.exitFullscreen();
    }
  }

  /* ================= events ================= */
  $('card-p1').addEventListener('click', function () { go('p1'); });
  $('card-p2').addEventListener('click', function () { go('p2'); });
  $('home-help').addEventListener('click', function () { openHelp('home'); });
  $('home-fs').addEventListener('click', toggleFullscreen);

  $('p1-home').addEventListener('click', function () { go('home'); });
  $('p1-list').addEventListener('click', function () { openDrawer('p1'); });
  $('p1-help').addEventListener('click', function () { openHelp('p1'); });
  $('p1-fs').addEventListener('click', toggleFullscreen);
  el.p1Next.addEventListener('click', p1Next);
  el.p1Prev.addEventListener('click', p1Prev);

  $('p2-home').addEventListener('click', function () { go('home'); });
  $('p2-list').addEventListener('click', function () { openDrawer('p2'); });
  $('p2-help').addEventListener('click', function () { openHelp('p2'); });
  $('p2-fs').addEventListener('click', toggleFullscreen);
  el.p2Play.addEventListener('click', togglePlay);
  el.p2Restart.addEventListener('click', restartAudio);
  el.p2LyricsBtn.addEventListener('click', toggleLyrics);
  el.p2AnswerBtn.addEventListener('click', revealAnswer);
  el.p2Next.addEventListener('click', p2NextStep);
  el.p2Prev.addEventListener('click', p2PrevStep);

  /* 무선 프레젠터(포인터)·키보드 공통 키 */
  var NEXT_KEYS = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, Spacebar: 1, Enter: 1 };
  var PREV_KEYS = { ArrowLeft: 1, ArrowUp: 1, PageUp: 1 };
  function isNextKey(k) { return !!NEXT_KEYS[k]; }
  function isPrevKey(k) { return !!PREV_KEYS[k]; }
  function isBlackoutKey(k) { return k === 'b' || k === 'B' || k === '.'; }

  /* 단독으로 눌린 보조키(Shift·Control·Alt·Meta 등)는 '아무 키'에서 제외 */
  var OP_MODIFIER_KEYS = { Shift: 1, Control: 1, Alt: 1, Meta: 1, OS: 1, AltGraph: 1, CapsLock: 1, NumLock: 1, ScrollLock: 1, Fn: 1, FnLock: 1, Dead: 1, Process: 1, Unidentified: 1 };
  function isOpModifierOnly(k) { return !!OP_MODIFIER_KEYS[k]; }

  document.addEventListener('keydown', function (e) {
    var key = e.key || '';

    // 송구영신 오프닝: 소리가 난 뒤 아무 키나 누르면 퀴즈 안내(홈)로 전환
    if (openingOpen) {
      if (isOpModifierOnly(key)) return;
      if (openingLeaving) { e.preventDefault(); return; }
      if (!e.ctrlKey && !e.altKey && !e.metaKey && key !== 'F5' && key !== 'F11' && key !== 'F12') e.preventDefault();
      if (e.repeat) return;
      if (!opAudioStarted) {
        /* 자동재생이 차단된 환경: 첫 키 입력은 찬양 재생만 시작하고 오프닝은 유지 */
        startOpAudioFromGesture();
        return;
      }
      leaveOpeningToHome();
      return;
    }

    if (e.altKey || e.ctrlKey || e.metaKey) return;

    // 블랙스크린이 켜져 있으면 아무 동작 키로도 닫는다
    if (state.blackout) {
      e.preventDefault();
      setBlackout(false);
      return;
    }

    // 인트로 표시 중에는 아무 키나 즉시 스킵 (진행 단계는 건드리지 않음)
    if (introActive) {
      e.preventDefault();
      dismissIntro();
      return;
    }

    if (!el.drawer.hidden || !el.help.hidden) {
      if (key === 'Escape') { e.preventDefault(); closeOverlays(); }
      return;
    }

    if (isBlackoutKey(key)) { e.preventDefault(); setBlackout(true); return; }
    if (key === 'f' || key === 'F') { e.preventDefault(); toggleFullscreen(); return; }
    if (key === 'h' || key === 'H') { e.preventDefault(); go('home'); return; }
    if (key === '?') { e.preventDefault(); openHelp(state.view); return; }

    var tgt = e.target;
    var inRange = tgt && tgt.tagName === 'INPUT' && tgt.type === 'range';

    if (state.view === 'home') {
      if (key === '1') { e.preventDefault(); go('p1'); }
      else if (key === '2') { e.preventDefault(); go('p2'); }
      return;
    }

    var nextKey = isNextKey(key);
    var prevKey = isPrevKey(key);

    if (state.view === 'p1') {
      if (nextKey) { e.preventDefault(); p1Next(); }
      else if (prevKey) { e.preventDefault(); p1Prev(); }
      return;
    }

    if (state.view === 'p2') {
      if (key === 'p' || key === 'P') { e.preventDefault(); togglePlay(); return; }
      if (key === 'l' || key === 'L') { e.preventDefault(); toggleLyrics(); return; }
      if (key === 'a' || key === 'A') { e.preventDefault(); revealAnswer(); return; }
      if (inRange && (prevKey || nextKey)) return; // let volume slider handle arrows
      if (nextKey) { e.preventDefault(); p2NextStep(); }
      else if (prevKey) { e.preventDefault(); p2PrevStep(); }
    }
  });

  /* ================= init ================= */
  buildP1Dots();
  buildP2Dots();
  startBg();
  resizeFx();
  window.addEventListener('resize', function () {
    initBgParticles();
    if (reduceMotion) drawBg(0);
    if (openingOpen && opCtx) {
      initOpBokeh();
      if (reduceMotion) drawOpBokeh(0);
    }
    if (openingOpen && snowCtx) {
      initOpSnow();
      if (reduceMotion) drawOpSnow(0);
    }
    if (!fxRunning) resizeFx();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopBg();
      if (opRaf) stopOpBokeh();
      stopOpSnow();
    } else {
      startBg();
      if (openingOpen && opCtx && !reduceMotion) startOpBokeh();
      if (openingOpen && snowCtx && !reduceMotion) startOpSnow();
    }
  });
  var openerDeepLink = applyHash();
  if (openerDeepLink) {
    closeOpeningImmediately();
  } else {
    enterOpening(true);
  }
})();
