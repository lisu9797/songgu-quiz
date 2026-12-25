/* 송구영신의 밤 · 찬양 퀴즈 — rtdb.js
   Firebase Realtime Database (geojo-end-game) REST + SSE(EventSource) 헬퍼.
   외부 SDK 없이 순수 Vanilla JS로 동작한다.

   - 구독: EventSource(url) → Accept: text/event-stream (Firebase REST 스트리밍)
     · SSE가 막히거나 끊기면 1.5초 폴링으로 자동 대체하고, 연결이 돌아오면 다시 SSE로 복귀한다.
   - 쓰기: REST PUT / PATCH
   - 서버 시각: 응답 Date 헤더로 서버와의 시각 차이를 보정한다(부저 ts·roundId 정렬용). */
(function (global) {
  'use strict';

  var BASE = 'https://geojo-end-game-default-rtdb.asia-southeast1.firebasedatabase.app';
  var POLL_MS = 1500;

  var clockOffset = 0;   // 서버시각 - 로컬시각 (ms)
  var clockSynced = false;

  function normPath(path) { return String(path || '').replace(/^\/+|\/+$/g, ''); }
  function url(path) { return BASE + '/' + normPath(path) + '.json'; }

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }

  function noteServerTime(resp, t0) {
    try {
      var d = resp.headers && resp.headers.get && resp.headers.get('date');
      if (!d) return;
      var server = Date.parse(d);
      if (!isFinite(server)) return;
      var t1 = Date.now();
      var sample = server - (t0 + t1) / 2;
      // 첫 동기화는 그대로, 이후에는 완만하게 보정
      clockOffset = clockSynced ? Math.round(clockOffset * 0.6 + sample * 0.4) : Math.round(sample);
      clockSynced = true;
    } catch (e) {}
  }

  function request(method, path, value) {
    var opts = { method: method, cache: 'no-store' };
    if (value !== undefined) {
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(value);
    }
    var t0 = Date.now();
    return fetch(url(path), opts).then(function (r) {
      noteServerTime(r, t0);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function get(path) { return request('GET', path); }
  function put(path, value) { return request('PUT', path, value); }
  function patch(path, value) { return request('PATCH', path, value); }
  function del(path) { return request('DELETE', path); }

  function serverNow() { return Date.now() + clockOffset; }

  /* Firebase 패치(경로별 병합, null=삭제)를 로컬 트리에 반영 */
  function mergeInto(target, patchObj) {
    Object.keys(patchObj || {}).forEach(function (k) {
      var v = patchObj[k];
      if (v === null) { delete target[k]; }
      else if (isObj(v)) {
        if (!isObj(target[k])) target[k] = {};
        mergeInto(target[k], v);
      } else { target[k] = v; }
    });
    return target;
  }

  function setAt(tree, parts, value) {
    if (!parts.length) return value;
    var root = isObj(tree) ? tree : {};
    var t = root;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!isObj(t[parts[i]])) t[parts[i]] = {};
      t = t[parts[i]];
    }
    var last = parts[parts.length - 1];
    if (value === null) delete t[last]; else t[last] = value;
    return root;
  }

  /* rooms/{code} 구독.
     opts: { onData(data, via), onStatus(state, detail) }
     state: 'connecting' | 'live'(SSE) | 'polling'(1.5초 폴링) | 'error' */
  function subscribeRoom(code, opts) {
    opts = opts || {};
    var path = 'rooms/' + code;
    var closed = false;
    var es = null;
    var sseOk = false;
    var seq = 0;
    var pollTimer = null;
    var refetchTimer = null;
    var reconnectTimer = null;
    var watchdog = null;
    var tree = undefined;
    var lastStatus = null;

    function status(st, detail) {
      if (closed || st === lastStatus) return;
      lastStatus = st;
      if (opts.onStatus) { try { opts.onStatus(st, detail); } catch (e) {} }
    }
    function emit(data, via) {
      tree = data;
      if (opts.onData) { try { opts.onData(data, via); } catch (e) {} }
    }
    function scheduleRefetch(delay) {
      if (closed) return;
      clearTimeout(refetchTimer);
      refetchTimer = setTimeout(function () { if (!closed) fetchOnce('sync'); }, delay || 120);
    }
    function fetchOnce(via) {
      if (closed) return Promise.resolve();
      var mySeq = ++seq;
      return get(path).then(function (data) {
        if (closed) return;
        if (mySeq !== seq) { scheduleRefetch(60); return; }   // 그 사이 더 새 이벤트 도착 → 버리고 다시
        emit(data, via);
        if (!sseOk) status(pollTimer ? 'polling' : 'connecting');
      }).catch(function (err) {
        if (closed) return;
        if (!sseOk) status('error', err);
      });
    }
    function startPolling() {
      if (closed || pollTimer) return;
      pollTimer = setInterval(function () { fetchOnce('poll'); }, POLL_MS);
      status('polling');
    }
    function stopPolling() {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    }
    function handleEvent(type, raw) {
      if (closed) return;
      var ev;
      try { ev = JSON.parse(raw); } catch (e) { return; }
      var p = ev && ev.path ? ev.path : '/';
      var parts = p.split('/').filter(Boolean);
      if (type === 'put') {
        if (!parts.length) { seq++; emit(ev.data === undefined ? null : ev.data, 'sse'); }
        else if (tree !== undefined) { seq++; tree = setAt(tree, parts, ev.data === undefined ? null : ev.data); emit(tree, 'sse'); }
        else scheduleRefetch(60);
      } else if (type === 'patch') {
        if (!parts.length && isObj(tree) && isObj(ev.data)) { seq++; mergeInto(tree, ev.data); emit(tree, 'sse'); }
        else scheduleRefetch(60);
      }
    }
    function closeES() {
      if (!es) return;
      try { es.onopen = es.onerror = null; es.close(); } catch (e) {}
      es = null;
    }
    function startSSE() {
      if (closed || typeof EventSource === 'undefined') { startPolling(); return; }
      closeES();
      try { es = new EventSource(url(path)); } catch (e) { sseOk = false; startPolling(); return; }
      es.onopen = function () {
        if (closed) return;
        sseOk = true;
        stopPolling();
        status('live');
        fetchOnce('sync');          // 끊긴 사이 놓친 변경분 따라잡기
      };
      es.onerror = function () {
        if (closed) return;
        sseOk = false;
        startPolling();
        if (es && es.readyState === 2) {     // 브라우저가 스트림을 닫아 버린 경우 → 잠시 뒤 재연결 시도
          closeES();
          clearTimeout(reconnectTimer);
          reconnectTimer = setTimeout(function () { if (!closed) startSSE(); }, 6000);
        }
      };
      ['put', 'patch'].forEach(function (t) {
        es.addEventListener(t, function (e) { handleEvent(t, e.data); });
      });
      es.addEventListener('keep-alive', function () { sseOk = true; });
      es.addEventListener('cancel', function () {
        sseOk = false; closeES(); startPolling();
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(function () { if (!closed) startSSE(); }, 6000);
      });
      es.addEventListener('auth_revoked', function () {
        sseOk = false; closeES(); startPolling();
      });
    }

    fetchOnce('initial');
    startSSE();
    watchdog = setTimeout(function () {
      if (!closed && !sseOk) startPolling();
    }, 3500);

    return {
      close: function () {
        closed = true;
        closeES();
        stopPolling();
        clearTimeout(refetchTimer);
        clearTimeout(reconnectTimer);
        clearTimeout(watchdog);
      },
      refresh: function () { return fetchOnce('manual'); }
    };
  }

  global.SongguRTDB = {
    BASE: BASE,
    POLL_MS: POLL_MS,
    get: get,
    put: put,
    patch: patch,
    del: del,
    serverNow: serverNow,
    isObj: isObj,
    subscribeRoom: subscribeRoom
  };
})(window);
