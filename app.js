/* 송구영신의 밤 · 찬양 퀴즈 — app.js */
(function () {
  'use strict';

  var DATA = window.QUIZ_DATA || { part1: [], part2: [] };
  var P1 = DATA.part1;
  var P2 = DATA.part2;

  function $(id) { return document.getElementById(id); }

  var el = {
    views: { home: $('view-home'), p1: $('view-p1'), p2: $('view-p2'), testend: $('view-testend') },
    drawer: $('drawer'), drawerTitle: $('drawer-title'), drawerGrid: $('drawer-grid'),
    hostToggle: $('host-toggle'), drawerClose: $('drawer-close'),
    help: $('help'), helpTitle: $('help-title'), helpBody: $('help-body'), helpClose: $('help-close'),
    // part1
    p1Counter: $('p1-counter'), p1Steps: $('p1-steps'),
    p1Lines: $('p1-lines'), p1Answer: $('p1-answer'), p1Lyrics: $('p1-lyrics'),
    p1Artist: $('p1-artist'), p1Title: $('p1-title'), p1Kind: $('p1-kind'),
    p1Dots: $('p1-dots'), p1Prev: $('p1-prev'), p1Next: $('p1-next'),
    // part2
    p2Counter: $('p2-counter'), p2Prompt: document.querySelector('.p2-prompt'),
    p2Play: $('p2-play'), p2Restart: $('p2-restart'), p2Progress: $('p2-progress'),
    p2Fill: $('p2-fill'), p2Thumb: $('p2-thumb'), p2Cur: $('p2-cur'), p2Dur: $('p2-dur'),
    p2Vol: $('p2-vol'), p2LyricsBtn: $('p2-lyrics-btn'), p2AnswerBtn: $('p2-answer-btn'),
    p2Lyrics: $('p2-lyrics'), p2LyricsNote: $('p2-lyrics-note'), p2LyricsBody: $('p2-lyrics-body'),
    p2Answer: $('p2-answer'), p2Person: $('p2-person'), p2Song: $('p2-song'),
    p2Card: document.querySelector('.p2-card'),
    p2Dots: $('p2-dots'), p2Prev: $('p2-prev'), p2Next: $('p2-next')
  };

  var state = {
    view: 'home',
    p1: { idx: 0, stage: 0 },
    // step: 0 대기 → 1 재생 시작 → 2 가사 힌트 → 3 정답 공개 → 다음 곡
    p2: { idx: 0, step: 0, lyrics: false, answer: false },
    host: false,
    drawerPart: null,
    blackout: false,
    // 5문제 빠른 테스트 모드 (전체 덱은 그대로 두고 앞부분만 1부 3곡 → 2부 2곡)
    test: { active: false, p1n: 3, p2n: 2 }
  };

  /* 현재 모드에서 보여 주는 문제 수 (전체 모드에서는 원래 덱 길이 그대로) */
  function p1Len() { return state.test.active ? Math.min(state.test.p1n, P1.length) : P1.length; }
  function p2Len() { return state.test.active ? Math.min(state.test.p2n, P2.length) : P2.length; }

  var P2_PROMPT_DEFAULT = '노래를 듣고, <b>누구에 관한 노래</b>인지 맞혀보세요';
  var P2_NEXT_LABELS = ['▶ 재생 시작', '가사 힌트 →', '정답 공개 →', '다음 곡 →'];

  /* ---------- helpers ---------- */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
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

  /* 가사 안의 내부 검수 주석을 화면용 표기로 정돈한다.
     - [추정: …]  → 밑줄 점선 표현
     - [청취 불명확] → 배지
     - [허밍/가사 여부 불명확] → 배지 */
  function formatLyrics(text) {
    return esc(text)
      .replace(/\[추정:\s*([^\]]+?)\s*\]/g, '<span class="guess" title="음원 발음 기준 추정 표현">$1</span>')
      .replace(/\[청취\s*불명확\]/g, '<span class="unclear" title="정확한 단어를 확정하기 어려운 구간">청취 불명확 구간</span>')
      .replace(/\[허밍\s*\/\s*가사\s*여부\s*불명확\]/g, '<span class="unclear" title="허밍인지 가사인지 불명확한 구간">허밍 구간</span>');
  }

  /* ---------- view switching ---------- */
  function showView(name) {
    Object.keys(el.views).forEach(function (k) {
      el.views[k].classList.toggle('is-active', k === name);
    });
    state.view = name;
    document.title = name === 'p1' ? '1부 · 초성 찬양 퀴즈 — 송구영신의 밤'
      : name === 'p2' ? '2부 · 성경 인물 음악 퀴즈 — 송구영신의 밤'
      : name === 'testend' ? '테스트 완료 — 송구영신의 밤'
      : '송구영신의 밤 · 찬양 퀴즈';
    if (name !== 'p2') audio.pause();
    bzOnViewChange();
  }

  function go(name) {
    if (name === 'p1') {
      showView('p1'); renderP1(); syncHash();
    } else if (name === 'p2') {
      showView('p2'); loadAudioForCurrent(); renderP2(); syncHash();
    } else if (name === 'testend') {
      showView('testend'); renderTestEnd(); syncHash();
    } else {
      setTestMode(false);
      showView('home'); syncHash();
    }
  }

  function syncHash() {
    var h = '';
    if (state.view === 'p1') h = '#p1-' + (state.p1.idx + 1) + '-' + (state.p1.stage + 1);
    else if (state.view === 'p2') h = '#p2-' + (state.p2.idx + 1);
    else if (state.view === 'testend') h = '#test-end';
    try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) {}
  }

  function applyHash() {
    var h = location.hash || '';
    var m;
    if (h === '#test-end' && state.test.active) {
      showView('testend'); renderTestEnd();
      return true;
    }
    if ((m = /^#p1-(\d+)(?:-(\d+))?$/.exec(h))) {
      var i = Math.min(p1Len(), Math.max(1, parseInt(m[1], 10))) - 1;
      var s = Math.min(4, Math.max(1, parseInt(m[2] || '1', 10))) - 1;
      state.p1 = { idx: i, stage: s };
      showView('p1'); renderP1();
      return true;
    }
    if ((m = /^#p2-(\d+)$/.exec(h))) {
      var j = Math.min(p2Len(), Math.max(1, parseInt(m[1], 10))) - 1;
      state.p2 = { idx: j, step: 0, lyrics: false, answer: false };
      showView('p2'); loadAudioForCurrent(); renderP2();
      return true;
    }
    showView('home');
    return false;
  }

  /* ================= PART 1 ================= */
  /* 현재 모드(전체/5문제 테스트)의 문제 수만큼 진행 점을 다시 만든다 */
  function buildP1Dots() {
    if (!el.p1Dots) return;
    el.p1Dots.innerHTML = '';
    var frag = document.createDocumentFragment();
    var n = p1Len();
    for (var i = 0; i < n; i++) frag.appendChild(document.createElement('i'));
    el.p1Dots.appendChild(frag);
  }
  /* 5문제 테스트 모드 켜기/끄기 — 전체 덱(P1 27, P2 26) 데이터는 건드리지 않는다 */
  function setTestMode(on) {
    var next = !!on;
    if (state.test.active === next) return;
    state.test.active = next;
    state.test.results = {};
    bzResults = {};
    bzRoundOwner = {};
    if (!next) {
      // 테스트를 빠져나오면 전체 덱은 첫 문제부터 다시 시작한다
      state.p1 = { idx: 0, stage: 0 };
      state.p2 = { idx: 0, step: 0, lyrics: false, answer: false };
    }
    buildP1Dots();
    buildP2Dots();
  }
  function startTest5() {
    state.test.active = true;
    state.test.results = {};
    bzResults = {};
    bzRoundOwner = {};
    buildP1Dots();
    buildP2Dots();
    state.p1 = { idx: 0, stage: 0 };
    state.p2 = { idx: 0, step: 0, lyrics: false, answer: false };
    go('p1');
  }

  /* 1단계(띄어쓰기 없음)는 균일한 글자 간격, 2·3단계는 어절마다 .word 로 묶어
     어절 안은 촘촘하게(letter-spacing 0.1em), 어절 사이는 넓게(column-gap 1.15em) 보여 준다. */
  function renderP1Line(line, stage) {
    if (stage === 0) return '<div class="line plain">' + esc(line) + '</div>';
    var words = String(line).trim().split(/\s+/);
    return '<div class="line spaced">' + words.map(function (w) {
      return '<span class="word">' + esc(w) + '</span>';
    }).join('') + '</div>';
  }

  function renderP1() {
    var idx = state.p1.idx;
    var stage = state.p1.stage;
    var r = P1[idx];
    if (!r) return;
    var p1Total = p1Len();
    el.p1Counter.textContent = (state.test.active ? '🧪 ROUND ' : 'ROUND ') + (idx + 1) + ' / ' + p1Total;

    // steps
    var steps = el.p1Steps.querySelectorAll('.step');
    for (var i = 0; i < steps.length; i++) {
      steps[i].classList.toggle('active', i === stage);
      steps[i].classList.toggle('done', i < stage);
    }

    if (stage < 3) {
      el.p1Answer.hidden = true;
      el.p1Lines.hidden = false;
      el.p1Lines.innerHTML = r.stages[stage].map(function (line) {
        return renderP1Line(line, stage);
      }).join('');
    } else {
      el.p1Lines.hidden = true;
      el.p1Lines.innerHTML = '';
      el.p1Answer.hidden = false;
      el.p1Lyrics.innerHTML = r.lyrics.map(function (line) {
        return '<div>' + esc(line) + '</div>';
      }).join('');
      el.p1Artist.textContent = r.artist;
      el.p1Title.textContent = r.title;
      el.p1Kind.textContent = r.kind === 'hymn' ? '찬송가' : 'CCM';
    }

    // dots
    var dots = el.p1Dots.children;
    for (var d = 0; d < dots.length; d++) {
      dots[d].className = d === idx ? 'current' : (d < idx ? 'done' : '');
    }

    el.p1Prev.disabled = (idx === 0 && stage === 0);
    el.p1Next.disabled = (!state.test.active) && (idx === P1.length - 1 && stage === 3);
    if (state.test.active) {
      el.p1Next.innerHTML = (idx === p1Total - 1 && stage === 3) ? '2부 테스트 → <kbd>Space</kbd>' : '다음 → <kbd>Space</kbd>';
    } else {
      el.p1Next.innerHTML = '다음 → <kbd>Space</kbd>';
    }
    syncHash();
  }

  function p1Next() {
    var prevQ = bzCurrentQKey();   // 다음 문제로 넘어갈 때만 부저 자동 초기화(같은 문제의 단계 전환은 유지)
    if (state.p1.stage < 3) {
      state.p1.stage++;
    } else if (state.p1.idx < p1Len() - 1) {
      state.p1.idx++;
      state.p1.stage = 0;
      bzOnNextQuestion(prevQ);
    } else if (state.test.active) {
      // 5문제 테스트: 1부 마지막 문제 정답 다음 → 2부 테스트 첫 곡
      state.p2 = { idx: 0, step: 0, lyrics: false, answer: false };
      bzSnapshotResult(prevQ);
      go('p2');
      bzOnNextQuestion(prevQ);
      return;
    }
    renderP1();
  }
  function p1Prev() {
    if (state.p1.stage > 0) {
      state.p1.stage--;
    } else if (state.p1.idx > 0) {
      state.p1.idx--;
      state.p1.stage = 3;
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
    el.p2Dots.innerHTML = '';
    var frag = document.createDocumentFragment();
    var n = p2Len();
    for (var i = 0; i < n; i++) frag.appendChild(document.createElement('i'));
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
  audio.addEventListener('play', function () { updatePlayUI(true); });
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

  function lyricsNoteFor(r) {
    if (!r.lyrics || !r.lyrics.length) return '';
    var joined = r.lyrics.join(' ');
    var notes = [];
    if (/\[추정:/.test(joined)) notes.push('노란 점선 부분은 음원 발음으로 추정한 표현');
    if (/\[청취\s*불명확\]/.test(joined)) notes.push('배지는 정확한 단어를 확정하기 어려운 구간');
    if (/\[허밍/.test(joined)) notes.push('배지는 허밍 구간');
    return notes.length ? notes.join(' · ') : '';
  }

  function renderP2() {
    var idx = state.p2.idx;
    var r = P2[idx];
    if (!r) return;
    var p2Total = p2Len();
    el.p2Counter.textContent = (state.test.active ? '🧪 문제 ' : '문제 ') + pad2(idx + 1) + ' / ' + p2Total;
    el.p2Prompt.innerHTML = P2_PROMPT_DEFAULT;
    if (el.p2Card) el.p2Card.classList.toggle('has-lyrics', !!state.p2.lyrics);

    // lyrics
    el.p2Lyrics.hidden = !state.p2.lyrics;
    el.p2LyricsBtn.innerHTML = (state.p2.lyrics ? '가사 힌트 숨기기' : '가사 힌트 보기') + ' <kbd>L</kbd>';
    el.p2LyricsNote.textContent = lyricsNoteFor(r);
    if (r.hasDoc && r.lyrics && r.lyrics.length) {
      el.p2LyricsBody.innerHTML = r.lyrics.map(function (line) {
        return '<p>' + formatLyrics(line) + '</p>';
      }).join('');
    } else {
      el.p2LyricsBody.innerHTML = '<p class="lyrics-empty">이 곡은 원본 가사 문서가 없어 가사 힌트를 제공하지 않습니다. 음원으로 함께 들어 주세요.</p>';
    }

    // answer
    el.p2Answer.hidden = !state.p2.answer;
    el.p2Person.textContent = r.person;
    el.p2Song.innerHTML = '<span class="ans-song-title">' + esc(r.title) + '</span>';
    el.p2AnswerBtn.disabled = state.p2.answer;

    // dots
    if (el.p2Dots) {
      var dots = el.p2Dots.children;
      for (var d = 0; d < dots.length; d++) {
        dots[d].className = d === idx ? 'current' : (d < idx ? 'done' : '');
      }
    }

    var step = state.p2.step;
    el.p2Prev.disabled = (!state.test.active) && (idx === 0 && step === 0 && !state.p2.lyrics && !state.p2.answer);
    el.p2Next.disabled = (!state.test.active) && (idx === P2.length - 1 && step === 3);
    var nextLabel = P2_NEXT_LABELS[step];
    if (state.test.active && idx === p2Total - 1 && step === 3) nextLabel = '테스트 완료 →';
    el.p2Next.innerHTML = nextLabel + ' <kbd>Space</kbd>';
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
    } else if (s.idx < p2Len() - 1) {
      var prevQ = bzCurrentQKey();   // 다음 곡으로 넘어갈 때만 부저 자동 초기화
      s.idx++;
      s.step = 0;
      s.lyrics = false;
      s.answer = false;
      loadAudioForCurrent();
      bzOnNextQuestion(prevQ);
    } else if (state.test.active) {
      // 5문제 테스트: 2부 마지막 곡 다음 → 테스트 완료 화면
      finishTest();
      return;
    }
    renderP2();
  }

  /* 5문제 테스트 완료 화면 */
  function finishTest() {
    go('testend');
  }
  function renderTestEnd() {
    var list = $('testend-list');
    if (!list) return;
    var html = '';
    var n = 0;
    for (var i = 0; i < p1Len(); i++) {
      n++;
      var w1 = bzResults['p1:' + i];
      html += '<li><span class="te-num">' + n + '</span>'
        + '<span class="te-what">1부 ' + pad2(i + 1) + '번 · ' + esc(P1[i].title) + ' <small>' + esc(P1[i].artist) + '</small></span>'
        + (w1 ? '<span class="te-win">🥇 ' + esc(w1.name) + (w1.team ? ' (' + esc(w1.team) + ')' : '') + '</span>' : '<span class="te-none">부저 기록 없음</span>')
        + '</li>';
    }
    for (var j = 0; j < p2Len(); j++) {
      n++;
      var w2 = bzResults['p2:' + j];
      html += '<li><span class="te-num">' + n + '</span>'
        + '<span class="te-what">2부 ' + pad2(j + 1) + '번 · ' + esc(P2[j].title) + ' <small>정답 ' + esc(P2[j].person) + '</small></span>'
        + (w2 ? '<span class="te-win">🥇 ' + esc(w2.name) + (w2.team ? ' (' + esc(w2.team) + ')' : '') + '</span>' : '<span class="te-none">부저 기록 없음</span>')
        + '</li>';
    }
    list.innerHTML = html;
    var note = $('testend-note');
    if (note) {
      note.textContent = (bz.room && bz.connected)
        ? ('부저 방 ' + bz.room + ' 연결 상태로 진행했습니다. 🥇 표시는 각 문제에서 1등으로 들어온 부저입니다.')
        : '부저 방은 연결하지 않고 진행했습니다.';
    }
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
    } else if (state.test.active) {
      // 5문제 테스트: 2부 첫 곡 대기에서 이전 → 1부 마지막 문제 정답
      state.p1 = { idx: p1Len() - 1, stage: 3 };
      go('p1');
      return;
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
      el.drawerTitle.textContent = '1부 · 초성 찬양 퀴즈 — ' + (state.test.active ? '테스트 ' + p1Len() + '곡' : '전체 ' + P1.length + '곡');
    } else {
      el.drawerTitle.textContent = '2부 · 성경 인물 음악 퀴즈 — ' + (state.test.active ? '테스트 ' + p2Len() + '곡' : '전체 ' + P2.length + '곡');
    }
    renderDrawerGrid();
    el.drawer.hidden = false;
  }
  function renderDrawerGrid() {
    var part = state.drawerPart;
    var html = '';
    if (part === 'p1') {
      for (var i = 0; i < p1Len(); i++) {
        var r = P1[i];
        var reveal = state.host
          ? '<span class="reveal"><b>' + esc(r.label) + '</b><span class="hnote">' + (r.kind === 'hymn' ? '찬송가' : 'CCM') + '</span></span>'
          : '';
        html += '<button type="button" class="drawer-item' + (i === state.p1.idx ? ' current' : '') + '" data-i="' + i + '">'
          + '<span class="num">' + pad2(i + 1) + '번 문제</span>' + reveal + '</button>';
      }
    } else if (part === 'p2') {
      for (var j = 0; j < p2Len(); j++) {
        var r2 = P2[j];
        var reveal2 = state.host
          ? '<span class="reveal"><b>' + esc(r2.person) + '</b> · ' + esc(r2.title)
            + '<span class="hnote">' + esc(r2.personRaw) + '</span></span>'
          : '';
        html += '<button type="button" class="drawer-item' + (j === state.p2.idx ? ' current' : '') + '" data-i="' + j + '">'
          + '<span class="num">' + pad2(j + 1) + '번 문제</span>' + reveal2 + '</button>';
      }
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
      + '<span><kbd>F</kbd> 전체화면</span><span><kbd>H</kbd> 홈</span>'
      + '<span><kbd>R</kbd> 부저 초기화·다시 열기 (다음 문제로 넘기면 자동)</span><span><kbd>K</kbd> 부저 잠금/열기</span><span><kbd>Q</kbd> 참가자 QR</span><span><kbd>Z</kbd> 부저 배너 표시/숨김</span></div>'
      + '<p>무선 프레젠터(포인터)의 PageDown/PageUp(또는 →/←)만으로 진행됩니다. 블랙스크린은 아무 키로도 닫힙니다.</p>'
      + '<p>🔔 실시간 부저(테스트): 홈에서 방을 연결하면 1부·2부 화면 왼쪽 위에 부저 배너가 뜹니다. 누군가 누르면 1등 이름(팀)과 2·3등의 시간차가 보입니다. <b>다음 문제로 넘기면 자동 초기화 (수동: <kbd>R</kbd>)</b> — 1부 다음 라운드·2부 다음 곡·2부 테스트로 넘어갈 때 한 번씩 초기화되고, 같은 문제 안의 단계 전환(1→2→3단계, 재생→가사→정답)과 이전 이동에서는 유지됩니다. <kbd>R</kbd> 초기화(다시 열기) · <kbd>K</kbd> 잠금/열기 · <kbd>Q</kbd> 참가자 QR · <kbd>Z</kbd> 배너 숨김. 홈의 <b>🧪 5문제 빠른 테스트</b>는 1부 3곡 → 2부 2곡만 진행하고, 전체 덱(27곡·26곡)은 그대로 둡니다.</p>';
    if (part === 'p1') {
      return ''
        + '<div class="help-rule">제목을 말하고, 해당 부분을 따라 불러야 정답 인정</div>'
        + '<div class="help-grid">'
        + '<div class="help-box"><b>1단계</b>초성만 오픈<br>띄어쓰기 없음</div>'
        + '<div class="help-box"><b>2단계</b>초성만 오픈<br>띄어쓰기 추가</div>'
        + '<div class="help-box"><b>3단계</b>단어 끝 글자<br>힌트 추가</div>'
        + '</div>'
        + '<p>세 단계의 힌트를 순서대로 보여 주고, 마지막에 정답 가사와 곡명을 공개합니다. 점수판과 타이머는 없습니다.</p>'
        + '<h3>단축키</h3>' + keysAll
        + '<p>목록 버튼으로 27곡 중 원하는 문제를 바로 열 수 있고, <b>정답 미리보기</b>를 켜면 사회자용 정답이 목록에 표시됩니다.</p>';
    }
    if (part === 'p2') {
      return ''
        + '<p>노래를 재생해 참가자들이 듣게 한 뒤, 필요하면 <b>가사 힌트</b>를 보여 주고 <b>정답 공개</b>로 성경 인물을 공개합니다.</p>'
        + '<div class="help-rule">포인터 다음 키 순서: ① 재생 시작 → ② 가사 힌트 → ③ 정답 공개 → ④ 다음 곡</div>'
        + '<ul><li>오디오: 재생/일시정지, 처음부터, 진행바 클릭(드래그) 탐색, 볼륨</li>'
        + '<li>가사 힌트는 기본 숨김 상태이며, 정답 공개 전에만 의미가 있습니다.</li>'
        + '<li>26번 곡은 원본 가사 문서가 없어 가사 힌트 없이 음원만 제공됩니다.</li></ul>'
        + '<h3>단축키</h3>'
        + '<div class="keys"><span><kbd>→</kbd> <kbd>↓</kbd> <kbd>PageDown</kbd> <kbd>Space</kbd> <kbd>Enter</kbd> 다음 단계 (재생 → 가사 → 정답 → 다음 곡)</span>'
        + '<span><kbd>←</kbd> <kbd>↑</kbd> <kbd>PageUp</kbd> 이전 (역순)</span>'
        + '<span><kbd>P</kbd> 재생/일시정지</span><span><kbd>L</kbd> 가사 힌트</span><span><kbd>A</kbd> 정답 공개</span>'
        + '<span><kbd>B</kbd> / <kbd>.</kbd> 블랙스크린</span><span><kbd>F</kbd> 전체화면</span><span><kbd>H</kbd> 홈</span></div>'
        + '<p>목록 버튼으로 26곡 중 원하는 곡을 바로 열 수 있고, <b>정답 미리보기</b>를 켜면 사회자용 정답이 목록에 표시됩니다.</p>';
    }
    return ''
      + '<h3>1부 · 초성 찬양 퀴즈 (27곡)</h3>'
      + '<p>찬송가와 CCM을 번갈아 배치했습니다. 한 곡마다 1단계(초성·띄어쓰기 없음) → 2단계(띄어쓰기 힌트) → 3단계(끝 글자 오픈) → 정답(가사·곡명) 순서로 넘어갑니다.</p>'
      + '<div class="help-rule">제목을 말하고, 해당 부분을 따라 불러야 정답 인정</div>'
      + '<h3>2부 · 성경 인물 음악 퀴즈 (26곡)</h3>'
      + '<p>노래를 듣고 누구에 관한 노래인지 맞힙니다. 오디오 재생 → 가사 힌트(기본 숨김) → 정답 공개 순서입니다.</p>'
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
    bzCloseQR();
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
  $('card-p1').addEventListener('click', function () { setTestMode(false); go('p1'); });
  $('card-p2').addEventListener('click', function () { setTestMode(false); go('p2'); });
  $('home-help').addEventListener('click', function () { openHelp('home'); });
  $('home-fs').addEventListener('click', toggleFullscreen);
  var teHome = $('testend-home'), teAgain = $('testend-again');
  if (teHome) teHome.addEventListener('click', function () { go('home'); });
  if (teAgain) teAgain.addEventListener('click', startTest5);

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

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var key = e.key;
    bzUnlockAudio();

    // 글자 입력칸(방 코드 등)에 타이핑 중에는 전역 단축키를 가로채지 않는다 (range 슬라이더는 기존대로)
    var tgt = e.target;
    var tName = tgt && tgt.tagName;
    if ((tName === 'INPUT' && tgt.type !== 'range') || tName === 'TEXTAREA' || tName === 'SELECT' || (tgt && tgt.isContentEditable)) {
      if (key === 'Escape' && tgt.blur) tgt.blur();
      return;
    }

    // 블랙스크린이 켜져 있으면 아무 동작 키로도 닫는다
    if (state.blackout) {
      e.preventDefault();
      setBlackout(false);
      return;
    }

    if (!el.drawer.hidden || !el.help.hidden || bzQRisOpen()) {
      if (key === 'Escape') { e.preventDefault(); closeOverlays(); }
      return;
    }

    if (isBlackoutKey(key)) { e.preventDefault(); setBlackout(true); return; }
    if (key === 'f' || key === 'F') { e.preventDefault(); toggleFullscreen(); return; }
    if (key === 'h' || key === 'H') { e.preventDefault(); go('home'); return; }
    if (key === '?') { e.preventDefault(); openHelp(state.view); return; }

    // 부저 전용 보조 단축키 (포인터 다음/이전 키와 겹치지 않음)
    if (key === 'r' || key === 'R') { e.preventDefault(); bzResetRound(); return; }
    if (key === 'k' || key === 'K') { e.preventDefault(); bzToggleLock(); return; }
    if (key === 'q' || key === 'Q') { e.preventDefault(); bzToggleQR(); return; }
    if (key === 'z' || key === 'Z') { e.preventDefault(); bzToggleVisible(); return; }

    var inRange = tgt && tgt.tagName === 'INPUT' && tgt.type === 'range';

    if (state.view === 'home') {
      if (key === '1') { e.preventDefault(); setTestMode(false); go('p1'); }
      else if (key === '2') { e.preventDefault(); setTestMode(false); go('p2'); }
      return;
    }

    if (state.view === 'testend') {
      if (isNextKey(key)) { e.preventDefault(); go('home'); }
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

  /* ================= 실시간 부저 (테스트) =================
     Firebase Realtime Database(geojo-end-game)의 rooms/{CODE}/{meta,state,buzzes} 스키마와
     100% 호환되게 동작한다. 구독은 rtdb.js(SSE + 1.5초 풀링 대체), 길기만 PATCH/PUT REST. */
  var BZ_CODE_RE = /^[A-Z0-9]{4}$/;
  var BZ_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var BZ_BUZZER_URL = 'https://lisu9797.github.io/songgu-quiz/buzzer.html';
  var BZ_LS_ROOM = 'songgu_host_room';
  var BZ_LS_MUTE = 'songgu_buzzer_muted';

  var bz = {
    room: null, sub: null, connected: false, connState: 'idle', data: null, missing: false,
    visible: true, muted: false, dingKey: undefined, lastFirstKey: ''
  };
  var bzResults = {};     // 'p1:0' 등 문제별 1등 기록 (5문제 테스트 요약용)
  var bzRoundOwner = {};  // roundId → 해당 라운드가 시작된 문제 key
  var bzEl = {};
  var bzCtx = null;
  var bzFlashTimer = null;

  function bzCacheEls() {
    bzEl = {
      banner: $('bz-banner'), idle: $('bz-idle'), idleCode: $('bz-idle-code'), idleLock: $('bz-idle-lock'),
      winner: $('bz-winner'), winName: $('bz-win-name'), winTeam: $('bz-win-team'), winLock: $('bz-win-lock'), sub: $('bz-sub'),
      conn: $('bz-conn'), connText: $('bz-conn-text'),
      codeInput: $('bz-code-input'), connectBtn: $('bz-connect'), newBtn: $('bz-new'), createHere: $('bz-create-here'),
      qrBtn: $('bz-qr-btn'), soundBtn: $('bz-sound-btn'), visibleBtn: $('bz-visible-btn'), disconnectBtn: $('bz-disconnect'),
      msg: $('bz-msg'), test5: $('bz-test5'),
      qrModal: $('qr-modal'), qrCode: $('qr-code'), qrRoomBadge: $('qr-room-code'), qrUrl: $('qr-url'), qrClose: $('qr-close'), qrTitle: $('qr-title')
    };
  }

  function bzNormCode(s) {
    return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
  }
  function bzSetMsg(text, tone) {
    if (!bzEl.msg) return;
    bzEl.msg.textContent = text || '';
    bzEl.msg.style.color = tone === 'error' ? '#ff9b8a' : tone === 'ok' ? 'var(--gold-2)' : '';
  }
  function bzQuery() {
    var out = { room: null, test: false };
    try {
      var sp = new URLSearchParams(location.search);
      out.room = sp.get('room') || sp.get('code') || null;
      var t = sp.get('test') || sp.get('limit');
      out.test = !!t && t !== '0' && t !== 'false';
    } catch (e) {}
    return out;
  }

  /* ----- 방 데이터 해석 ----- */
  function bzStatus(data) {
    var st = data && data.state;
    if (!st || !st.status) return 'open';   // 상태 기록이 없으면 열림으로 간주
    return String(st.status);
  }
  function bzIsLocked(data) { return bzStatus(data) === 'locked'; }

  /* 현재 방의 부저 기록을 누른 시각 순으로 정렬 (buzzes = 이번 라운드 기록) */
  function bzRanking(data) {
    if (!data) return [];
    var buzzes = data.buzzes || {};
    var arr = [];
    Object.keys(buzzes).forEach(function (k) {
      var b = buzzes[k];
      if (!b || typeof b !== 'object') return;
      arr.push({
        id: String(b.id || k),
        name: String(b.name == null ? '' : b.name).trim() || '이름 없음',
        team: String(b.team == null ? '' : b.team).trim(),
        ts: Number(b.ts) || 0
      });
    });
    arr.sort(function (a, b) { return a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    return arr;
  }

  /* ----- 연결/해제 ----- */
  function bzConnect(code) {
    code = bzNormCode(code);
    if (!BZ_CODE_RE.test(code)) { bzSetMsg('방 코드는 영문·숫자 4자리예요. (예: XVJB)', 'error'); return; }
    if (!window.SongguRTDB) { bzSetMsg('rtdb.js를 불러오지 못했습니다.', 'error'); return; }
    bzDisconnect(true);
    bz.room = code;
    bz.connected = false;
    bz.missing = false;
    bz.data = null;
    bz.connState = 'connecting';
    bz.dingKey = undefined;
    bz.lastFirstKey = '';
    if (bzEl.codeInput) bzEl.codeInput.value = code;
    try { localStorage.setItem(BZ_LS_ROOM, code); } catch (e) {}
    bzSetMsg('방 ' + code + '에 연결 중…', '');
    bzRenderPanel();
    bzUpdate();
    bz.sub = window.SongguRTDB.subscribeRoom(code, {
      onData: function (data) {
        if (bz.room !== code) return;
        var wasConnected = bz.connected;
        if (data === null) {
          bz.missing = true;
          bz.connected = false;
          bz.data = null;
          if (!bz.missingShown) { bz.missingShown = true; bzSetMsg('방 ' + code + '가 아직 없습니다. 코드를 확인하거나 이 코드로 새 방을 만드세요.', 'error'); }
        } else {
          bz.missingShown = false;
          bz.missing = false;
          bz.connected = true;
          bz.data = data;
          if (!wasConnected) {
            var title = (data.meta && data.meta.title) ? data.meta.title : '부저 방';
            bzSetMsg('방 ' + code + ' 연결됨 · ' + title, 'ok');
          }
        }
        bzRenderPanel();
        bzUpdate();
      },
      onStatus: function (st) {
        if (bz.room !== code) return;
        bz.connState = st;
        bzRenderPanel();
      }
    });
  }

  function bzDisconnect(silent) {
    if (bz.sub) { try { bz.sub.close(); } catch (e) {} }
    bz.sub = null;
    var had = !!bz.room;
    bz.room = null; bz.connected = false; bz.data = null; bz.missing = false; bz.missingShown = false;
    bz.connState = 'idle'; bz.dingKey = undefined; bz.lastFirstKey = '';
    if (!silent) bzSetMsg(had ? '부저 연결을 끊었습니다.' : '연결된 방이 없습니다.', '');
    bzRenderPanel();
    bzUpdate();
  }

  function bzRandCode() {
    var s = 'T';
    for (var i = 0; i < 3; i++) s += BZ_ALPHA.charAt(Math.floor(Math.random() * BZ_ALPHA.length));
    return s;
  }

  /* 새 테스트 방 만들기 — rooms/CODE에 meta·state 기록 (기존 방은 건드리지 않음) */
  function bzCreateRoom(fixedCode) {
    if (!window.SongguRTDB) { bzSetMsg('rtdb.js를 불러오지 못했습니다.', 'error'); return; }
    var RT = window.SongguRTDB;
    var code = fixedCode ? bzNormCode(fixedCode) : bzRandCode();
    if (!BZ_CODE_RE.test(code)) { bzSetMsg('방 코드 4자리를 확인하세요.', 'error'); return; }
    bzDisconnect(true);
    bzSetMsg('새 테스트 방 ' + code + ' 준비 중…', '');
    var tryCreate = function (attempt, c) {
      RT.get('rooms/' + c).then(function (existing) {
        if (existing !== null) {
          if (fixedCode) throw new Error('이미 있는 방 코드예요. 다른 코드를 쓰거나 [연결]을 누르세요.');
          if (attempt >= 5) throw new Error('빈 코드를 찾지 못했어요. 다시 시도해 주세요.');
          return tryCreate(attempt + 1, bzRandCode());
        }
        return RT.put('rooms/' + c, {
          meta: { date: '2026년 12월 31일', title: '거제교회 송구영신의 밤 성도퀴즈 (부저 테스트)' },
          state: { roundId: RT.serverNow(), status: 'open' }
        }).then(function () {
          bzConnect(c);
        });
      }).catch(function (err) { bzSetMsg('방 만들기 실패: ' + err.message, 'error'); });
    };
    tryCreate(0, code);
  }

  /* ----- 호스트 동작: R 초기화 / K 잠금·열기 ----- */
  /* auto=true면 다음 문제로 넘어갈 때 자동 호출된 것 (미연결이면 조용히 넘어감) */
  function bzResetRound(auto) {
    if (!bz.room || !bz.connected) {
      if (!auto) bzSetMsg('먼저 부저 방을 연결하세요.', 'error');
      return;
    }
    var code = bz.room;
    var RT = window.SongguRTDB;
    RT.patch('rooms/' + code, {
      state: { roundId: RT.serverNow(), status: 'open' },
      buzzes: null
    }).then(function () {
      bzSetMsg('방 ' + code + ' · ' + (auto ? '다음 문제로 넘어가 부저를 자동 초기화했습니다.' : '부저를 초기화하고 다시 열었습니다.'), 'ok');
    }).catch(function (err) { bzSetMsg('초기화 실패: ' + err.message, 'error'); });
  }
  function bzToggleLock() {
    if (!bz.room || !bz.connected || !bz.data) { bzSetMsg('먼저 부저 방을 연결하세요.', 'error'); return; }
    var code = bz.room;
    var next = bzIsLocked(bz.data) ? 'open' : 'locked';
    window.SongguRTDB.patch('rooms/' + code, { state: { status: next } })
      .then(function () { bzSetMsg('방 ' + code + ' · ' + (next === 'locked' ? '🔒 잠김' : '🔓 열림'), 'ok'); })
      .catch(function (err) { bzSetMsg('잠금 변경 실패: ' + err.message, 'error'); });
  }
  function bzToggleVisible() {
    bz.visible = !bz.visible;
    bzRenderPanel();
    bzUpdate();
  }
  function bzToggleMute() {
    bz.muted = !bz.muted;
    try { localStorage.setItem(BZ_LS_MUTE, bz.muted ? '1' : '0'); } catch (e) {}
    bzRenderPanel();
  }

  /* ----- 참가자 QR (Q) ----- */
  function bzQrUrl(code) { return BZ_BUZZER_URL + '?room=' + code; }
  function bzQRisOpen() { return !!(bzEl.qrModal && !bzEl.qrModal.hidden); }
  function bzCloseQR() { if (bzEl.qrModal) bzEl.qrModal.hidden = true; }
  function bzOpenQR() {
    var code = bz.room || bzNormCode(bzEl.codeInput && bzEl.codeInput.value);
    if (!BZ_CODE_RE.test(code)) {
      bzSetMsg('QR을 만들려면 먼저 방 코드를 입력하거나 [＋ 새 테스트 방]을 누르세요.', 'error');
      if (bzEl.codeInput) bzEl.codeInput.focus();
      return;
    }
    var link = bzQrUrl(code);
    if (bzEl.qrRoomBadge) bzEl.qrRoomBadge.textContent = code;
    if (bzEl.qrUrl) bzEl.qrUrl.textContent = link;
    if (bzEl.qrTitle) bzEl.qrTitle.textContent = '참가자 부저 QR — 방 ' + code;
    if (bzEl.qrCode) {
      try {
        var qr = window.qrcode(0, 'M');
        qr.addData(link);
        qr.make();
        bzEl.qrCode.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true, alt: '참가자 부저 QR — ' + link });
      } catch (e) {
        bzEl.qrCode.innerHTML = '<p class="qr-fail">QR을 만들지 못했습니다. 주소를 직접 입력하세요: ' + esc(link) + '</p>';
      }
    }
    bzEl.qrModal.hidden = false;
  }
  function bzToggleQR() { if (bzQRisOpen()) bzCloseQR(); else bzOpenQR(); }

  /* ----- 패널(홈) 상태 ----- */
  function bzRenderPanel() {
    if (!bzEl.conn) return;
    var label = '연결 안 됨', cls = 'off';
    if (bz.room) {
      if (bz.missing) { label = '방 없음'; cls = 'err'; }
      else if (bz.connected) {
        if (bz.connState === 'live') { label = '실시간 연결됨'; cls = 'on'; }
        else if (bz.connState === 'polling') { label = '폴링 연결 (1.5초 간격)'; cls = 'warn'; }
        else { label = '연결됨'; cls = 'on'; }
      } else if (bz.connState === 'error') { label = '연결 오류 · 재시도 중'; cls = 'err'; }
      else { label = '연결 중…'; cls = 'wait'; }
    }
    bzEl.conn.className = 'bz-conn ' + cls;
    bzEl.connText.textContent = label;
    if (bzEl.disconnectBtn) bzEl.disconnectBtn.disabled = !bz.room;
    if (bzEl.createHere) {
      bzEl.createHere.hidden = !(bz.room && bz.missing);
      if (bz.room) bzEl.createHere.textContent = '이 코드(' + bz.room + ')로 새 방 만들기';
    }
    if (bzEl.soundBtn) {
      bzEl.soundBtn.textContent = bz.muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐';
      bzEl.soundBtn.setAttribute('aria-pressed', bz.muted ? 'false' : 'true');
      bzEl.soundBtn.style.opacity = bz.muted ? '0.72' : '';
    }
    if (bzEl.visibleBtn) {
      bzEl.visibleBtn.innerHTML = (bz.visible ? '배너 표시' : '배너 숨김') + ' <kbd>Z</kbd>';
      bzEl.visibleBtn.setAttribute('aria-pressed', bz.visible ? 'true' : 'false');
      bzEl.visibleBtn.style.opacity = bz.visible ? '' : '0.72';
    }
  }

  /* ----- 효과음 (Web Audio, 1등 부저 첫 도착 시 "띵!") ----- */
  function bzUnlockAudio() {
    try {
      if (!bzCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        bzCtx = new AC();
      }
      if (bzCtx.state === 'suspended') bzCtx.resume();
    } catch (e) {}
  }
  function bzDing() {
    if (bz.muted) return;
    bzUnlockAudio();
    if (!bzCtx) return;
    try {
      var t0 = bzCtx.currentTime + 0.01;
      var notes = [[880, 0], [1318.51, 0.11]];
      notes.forEach(function (n) {
        var osc = bzCtx.createOscillator();
        var gain = bzCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n[0], t0 + n[1]);
        gain.gain.setValueAtTime(0.0001, t0 + n[1]);
        gain.gain.exponentialRampToValueAtTime(0.22, t0 + n[1] + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n[1] + 0.42);
        osc.connect(gain);
        gain.connect(bzCtx.destination);
        osc.start(t0 + n[1]);
        osc.stop(t0 + n[1] + 0.45);
      });
    } catch (e) {}
  }

  /* ----- 배너 위치: 1부는 단계 줄 아래, 2부는 상단바 아래 (겹치지 않게) ----- */
  function bzPosition() {
    if (!bzEl.banner || bzEl.banner.hidden) return;
    var v = state.view === 'p1' ? el.views.p1 : state.view === 'p2' ? el.views.p2 : null;
    if (!v) return;
    var anchor = v.querySelector('.topbar');
    if (state.view === 'p1') {
      var st = v.querySelector('.steps');
      if (st && st.getBoundingClientRect().height) anchor = st;
    }
    var bottom = anchor ? anchor.getBoundingClientRect().bottom : 0;
    bzEl.banner.style.top = Math.round(bottom + 6) + 'px';
  }

  /* ----- 배너/기록 렌더 ----- */
  function bzUpdate() {
    if (!bzEl.banner) return;
    var inQuiz = state.view === 'p1' || state.view === 'p2';
    var show = !!(bz.room && bz.connected && bz.data && bz.visible && inQuiz);
    bzEl.banner.hidden = !show;
    if (!show) return;
    bzPosition();

    var ranking = bzRanking(bz.data);
    var locked = bzIsLocked(bz.data);
    var first = ranking[0] || null;
    var rid = String((bz.data.state && bz.data.state.roundId) || '0');
    var firstKey = bz.room + '|' + rid + '|' + (first ? (first.id + '|' + first.ts) : '');

    if (!first) {
      bzEl.idle.hidden = false;
      bzEl.winner.hidden = true;
      bzEl.idleCode.textContent = bz.room;
      if (bzEl.idleLock) bzEl.idleLock.hidden = !locked;
    } else {
      bzEl.idle.hidden = true;
      bzEl.winner.hidden = false;
      bzEl.winName.textContent = first.name;
      bzEl.winTeam.textContent = first.team ? '(' + first.team + ')' : '';
      if (bzEl.winLock) bzEl.winLock.hidden = !locked;
      var sub = '';
      if (ranking.length > 1) {
        var lim = Math.min(3, ranking.length);
        for (var i = 1; i < lim; i++) {
          var b = ranking[i];
          var dsec = (b.ts - first.ts) / 1000;
          sub += '<span class="bz-sub-item">' + (i === 1 ? '🥈' : '🥉') + ' ' + (i + 1) + '등 <b>' + esc(b.name) + '</b>'
            + (b.team ? ' (' + esc(b.team) + ')' : '') + ' <em>+' + (dsec > 0 ? dsec.toFixed(2) : '0.00') + '초</em></span>';
        }
        if (ranking.length > 3) sub += '<span class="bz-sub-more">외 ' + (ranking.length - 3) + '명</span>';
      } else {
        sub = '<span class="bz-sub-wait">다음 참가자 대기 중…</span>';
      }
      sub += '<span class="bz-sub-room">방 ' + esc(bz.room) + ' · R 초기화</span>';
      bzEl.sub.innerHTML = sub;
      if (firstKey !== bz.lastFirstKey) {
        bzEl.winner.classList.remove('is-flash');
        void bzEl.winner.offsetWidth;
        bzEl.winner.classList.add('is-flash');
      }
    }
    bz.lastFirstKey = firstKey;

    // 1등 부저가 새로 들어오면 "띵!" (연결 직후 첫 스냅샷·기존 기록에는 울리지 않음)
    if (bz.dingKey !== firstKey) {
      if (bz.dingKey !== undefined && first && inQuiz) bzDing();
      bz.dingKey = firstKey;
    }

    // 5문제 테스트 요약용: 이 라운드가 시작된 문제에 1등 기록
    if (state.test.active && inQuiz) bzRecordResult(bzCurrentQKey());
  }

  function bzOnViewChange() { bzUpdate(); }

  /* ----- 다음 문제 전환 시 부저 자동 초기화 -----
     현재 화면이 몇 번째 문제인지 가리키는 키 ('p1:0' / 'p2:3'), 1부·2부가 아니면 null */
  function bzCurrentQKey() {
    if (state.view === 'p1') return 'p1:' + state.p1.idx;
    if (state.view === 'p2') return 'p2:' + state.p2.idx;
    return null;
  }

  /* 이 라운드(roundId)가 시작된 문제를 고정하고, 5문제 테스트면 그 문제의 1등을 bzResults에 남긴다.
     부저를 초기화하기 전에 불러야 요약이 날아가지 않는다. */
  function bzRecordResult(qkey) {
    if (!qkey || !bz.data) return;
    var rid = String((bz.data.state && bz.data.state.roundId) || '0');
    if (!bzRoundOwner[rid]) bzRoundOwner[rid] = qkey;
    if (!state.test.active || bzRoundOwner[rid] !== qkey) return;
    var ranking = bzRanking(bz.data);
    var first = ranking[0];
    if (!first) return;
    bzResults[qkey] = { name: first.name, team: first.team, count: ranking.length };
  }
  function bzSnapshotResult(qkey) { bzRecordResult(qkey); }

  /* 문제 키가 실제로 바뀐 경우에만 1회: 직전 문제의 1등을 먼저 기록한 뒤,
     부저가 연결되어 있으면 R과 똑같이 초기화한다. 같은 문제 안의 단계 전환·이전 이동에는 부르지 않는다. */
  function bzOnNextQuestion(prevKey) {
    var nextKey = bzCurrentQKey();
    if (!prevKey || !nextKey || prevKey === nextKey) return;
    bzRecordResult(prevKey);
    if (bz.room && bz.connected) bzResetRound(true);
  }

  /* ----- 초기화 ----- */
  function bzInit() {
    bzCacheEls();
    try {
      bz.muted = localStorage.getItem(BZ_LS_MUTE) === '1';
      var lastRoom = localStorage.getItem(BZ_LS_ROOM);
      if (lastRoom && bzEl.codeInput && !bzEl.codeInput.value) bzEl.codeInput.value = lastRoom;
    } catch (e) {}

    if (bzEl.connectBtn) bzEl.connectBtn.addEventListener('click', function () { bzConnect(bzEl.codeInput.value); });
    if (bzEl.newBtn) bzEl.newBtn.addEventListener('click', function () { bzCreateRoom(null); });
    if (bzEl.createHere) bzEl.createHere.addEventListener('click', function () { if (bz.room) bzCreateRoom(bz.room); });
    if (bzEl.disconnectBtn) bzEl.disconnectBtn.addEventListener('click', function () { bzDisconnect(false); });
    if (bzEl.qrBtn) bzEl.qrBtn.addEventListener('click', bzToggleQR);
    if (bzEl.soundBtn) bzEl.soundBtn.addEventListener('click', bzToggleMute);
    if (bzEl.visibleBtn) bzEl.visibleBtn.addEventListener('click', bzToggleVisible);
    if (bzEl.test5) bzEl.test5.addEventListener('click', startTest5);
    if (bzEl.qrClose) bzEl.qrClose.addEventListener('click', bzCloseQR);
    if (bzEl.qrModal) bzEl.qrModal.addEventListener('click', function (e) { if (e.target === bzEl.qrModal) bzCloseQR(); });
    if (bzEl.codeInput) {
      bzEl.codeInput.addEventListener('input', function () {
        var v = bzNormCode(bzEl.codeInput.value);
        if (bzEl.codeInput.value !== v) bzEl.codeInput.value = v;
      });
      bzEl.codeInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); bzConnect(bzEl.codeInput.value); bzEl.codeInput.blur(); }
      });
    }
    document.addEventListener('pointerdown', bzUnlockAudio, { passive: true });
    window.addEventListener('resize', function () { bzPosition(); });
    bzRenderPanel();
  }

  /* ================= init ================= */
  bzInit();
  buildP1Dots();
  buildP2Dots();
  var keysHint = document.querySelector('.p2-keys');
  if (keysHint) keysHint.textContent = '포인터/키: PageDown·→ 다음 단계(재생→가사→정답→다음 곡) · PageUp·← 이전 · P 재생 · L 가사 · A 정답 · B 블랙스크린';
  var qs = bzQuery();
  if (qs.test) {
    // ?test=5 또는 ?limit=5 — 전체 덱은 두고 5문제 빠른 테스트(1부 3곡 → 2부 2곡)로 시작
    state.test.active = true;
    buildP1Dots();
    buildP2Dots();
  }
  var hashMatched = applyHash();
  if (state.test.active && !hashMatched) {
    state.p1 = { idx: 0, stage: 0 };
    go('p1');
  }
  if (qs.room) {
    var qc = bzNormCode(qs.room);
    if (bzEl.codeInput) bzEl.codeInput.value = qc;
    if (BZ_CODE_RE.test(qc)) bzConnect(qc);
  }
})();
