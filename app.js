/* MONTHLY — Hero (❶ Logo Reveal + 1~12월 Selected Issues)
   레퍼런스: telhaclarke.com.au (Selected Works 슬라이더)

   배경 영상 넣는 법: ./images/01.mp4 ~ 12.mp4 처럼 폴더 안에 넣고
   아래 VIDEOS 배열에 경로를 적으면 그 달 화면 전체 배경으로 반복 재생돼요.
   예) VIDEOS[0] = './images/01.mp4';
   비워 두면 배경은 검정으로 비어 있어요. (영상 위 글자는 그대로 유지)
   영상에 소리가 있으면 그대로 재생돼요. 브라우저는 첫 클릭·키 입력 전에는 소리 자동재생을 막기 때문에
   처음엔 무음으로 시작하고, 사용자가 화면을 한 번 누르거나 왼쪽 아래 Sound 버튼을 누르면 소리가 켜져요.

   이슈 페이지: 1~12월 모두 각 달 화면에서 Discover + 를 누르면 열림. 내용은 ISSUE 데이터(Figma 시안과 같은 글).
   상세 화면: 장소 지도(직접 그린 약도) · 데이트 상세 · 스토리 상세. 사진(images/01~06-*.jpg, 12-*.jpg)은 Figma 시안에 직접 넣은 사진.
   음악(audio/jan~dec.mp3): 12곡 모두 직접 작곡·합성한 오리지널 로파이 루프. 모든 달에 재생(영상 속 소리는 꺼 둠).
   1·2·3·12월 영상(images/01~03.mp4, 12.mp4): 직접 Gemini로 생성한 영상. 오른쪽 아래 워터마크가 보이지 않도록 화면을 잘라서(crop) 넣음.
   4~11월 영상(images/04~11.mp4): Pexels 무료 영상(Pexels License)을 10~14초 720p로 줄여서 넣음. */
(() => {
  'use strict';

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const KO = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
  const VIDEOS = Array(12).fill('');
  VIDEOS[0] = './images/01.mp4';  // January — 해돋이
  VIDEOS[1] = './images/02.mp4';  // February — 초콜릿
  VIDEOS[2] = './images/03.mp4';  // March — 봄 숲
  VIDEOS[3] = './images/04.mp4';  // April — 벚꽃잎
  VIDEOS[4] = './images/05.mp4';  // May — 초록 잎
  VIDEOS[5] = './images/06.mp4';  // June — 창문 빗물
  VIDEOS[6] = './images/07.mp4';  // July — 바다
  VIDEOS[7] = './images/08.mp4';  // August — 별이 뜬 밤 숲
  VIDEOS[8] = './images/09.mp4';  // September — 억새
  VIDEOS[9] = './images/10.mp4';  // October — 단풍
  VIDEOS[10] = './images/11.mp4';  // November — 은행잎
  VIDEOS[11] = './images/12.mp4'; // December

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s);
  const body = document.body;
  const loader = $('#loader'), big = $('#bigLogo'), pct = $('#pct'), logo = $('#logo');
  const titleEl = $('#title'), idxEl = $('#idx'), bg = $('#bg'), pillName = $('#pillName'), toastEl = $('#toast');
  const pad = n => String(n + 1).padStart(2, '0');

  let cur = 0, busy = false, introDone = false, finishing = false, skipped = false, ready = false, raf = 0;
  const h = parseInt(location.hash.slice(1), 10);
  if (h >= 1 && h <= 12) cur = h - 1;

  /* ---------- 글자 단위 롤 전환 ---------- */
  function word(text, cls) {
    const w = document.createElement('span');
    w.className = 'word' + (cls ? ' ' + cls : '');
    w.setAttribute('aria-hidden', 'true');
    [...text].forEach((c, i) => {
      const ch = document.createElement('span'); ch.className = 'ch';
      const k = document.createElement('i'); k.textContent = c === ' ' ? '\u00A0' : c; k.style.setProperty('--i', i);
      ch.appendChild(k); w.appendChild(ch);
    });
    return w;
  }
  const nextFrame = fn => requestAnimationFrame(() => requestAnimationFrame(fn));
  function roll(el, text, dir) {
    const old = [...el.querySelectorAll('.word:not(.leaving)')];
    const nw = word(text, dir > 0 ? 'from-below' : 'from-above');
    el.appendChild(nw);
    nextFrame(() => nw.classList.remove('from-below', 'from-above'));
    old.forEach(o => { o.classList.add('leaving', dir > 0 ? 'to-above' : 'to-below'); setTimeout(() => o.remove(), 1300); });
  }
  /* ---------- 배경 영상 + 소리 ---------- */
  let soundOn = true;                         // 사용자가 끄기 전까지 음악 켜기
  const soundBtn = $('#soundBtn'), soundLabel = $('#soundLabel');
  const curVideo = () => bg.querySelector('.cv:last-child')?._track;   // 소리는 항상 배경음악에서만
  // 끊김 없는 배경음악: 같은 곡을 두 개로 번갈아 틀면서, 끝나기 2초 전부터 다음 바퀴를 겹쳐 자연스럽게 이어요
  const XF = 2;
  class LoopTrack {
    constructor(src) {
      this.els = [0, 1].map(() => { const a = new Audio(src); a.preload = 'auto'; a.muted = true; a.volume = 0; return a; });
      this.cur = 0; this.w = [1, 0]; this.gain = 0; this._muted = true; this.xf = null; this.alive = true;
      const tick = () => { if (!this.alive) return; this.update(); this.raf = requestAnimationFrame(tick); };
      this.raf = requestAnimationFrame(tick);
    }
    update() {
      const a = this.els[this.cur], b = this.els[1 - this.cur];
      if (!this.xf && !a.paused && a.duration && a.currentTime > a.duration - XF) {
        b.currentTime = 0; b.muted = this._muted; b.play().catch(() => {}); this.xf = performance.now();
      }
      if (this.xf) {
        const p = Math.min(1, (performance.now() - this.xf) / (XF * 1000));
        this.w[this.cur] = Math.cos(p * Math.PI / 2); this.w[1 - this.cur] = Math.sin(p * Math.PI / 2);   // 같은 크기로 들리게 겹치기
        if (p >= 1) { a.pause(); this.cur = 1 - this.cur; this.w = this.cur ? [0, 1] : [1, 0]; this.xf = null; }
      }
      this.els.forEach((e, k) => { e.volume = Math.max(0, Math.min(1, this.gain * this.w[k])); });
    }
    get volume() { return this.gain; }
    set volume(v) { this.gain = v; this.update(); }
    get muted() { return this._muted; }
    set muted(m) { this._muted = m; this.els.forEach(e => { e.muted = m; }); }
    get paused() { return this.els[this.cur].paused; }
    play() { return this.els[this.cur].play().then(() => { if (this.xf) this.els[1 - this.cur].play().catch(() => {}); }); }
    pause() { this.els.forEach(e => e.pause()); }
    destroy() { this.alive = false; cancelAnimationFrame(this.raf); this.pause(); this.els.forEach(e => { e.removeAttribute('src'); e.load(); }); }
  }
  const activated = () => !navigator.userActivation || navigator.userActivation.hasBeenActive;
  function fadeVol(v, to, ms, done) {
    const from = v.volume, t0 = performance.now();
    cancelAnimationFrame(v._fade);
    const step = now => {
      const p = Math.min(1, (now - t0) / ms);
      v.volume = Math.max(0, Math.min(1, from + (to - from) * p));
      if (p < 1) v._fade = requestAnimationFrame(step); else if (done) done();
    };
    v._fade = requestAnimationFrame(step);
  }
  function syncSound() {
    const v = curVideo();
    const playing = !!v && !v.muted && soundOn && !v.paused;
    soundBtn.classList.toggle('playing', playing);
    soundBtn.setAttribute('aria-pressed', String(playing));
    soundLabel.textContent = playing ? 'Sound On' : 'Sound Off';
    const isS = document.getElementById('isSound'); if (isS) isS.textContent = playing ? 'Sound On' : 'Sound Off';
  }
  function tryUnmute() {
    const v = curVideo();
    if (!v || !soundOn || !activated()) { syncSound(); return; }
    v.muted = false;
    v.play().then(() => { fadeVol(v, 1, 1100); syncSound(); })
      .catch(() => { v.muted = true; v.play().catch(() => {}); syncSound(); });
  }
  function muteNow() { const v = curVideo(); if (v) fadeVol(v, 0, 400, () => { v.muted = true; syncSound(); }); syncSound(); }
  // 달이 바뀌면 새 영상이 아래(또는 위)에서 화면을 덮으며 열리고, 이전 영상 소리는 서서히 줄어듦
  function setBg(i, dir) {
    const el = document.createElement('div');
    el.className = 'cv ' + (dir > 0 ? 'enter-next' : 'enter-prev');
    if (VIDEOS[i]) {
      // 영상은 화면만 — 영상 속 소리는 항상 꺼 둠
      const v = document.createElement('video');
      v.src = VIDEOS[i]; v.loop = true; v.preload = 'auto'; v.muted = true; v.defaultMuted = true;
      v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.setAttribute('aria-hidden', 'true');
      el.appendChild(v);
      v.play().catch(() => {});
    }
    {
      // 모든 달에 그 달의 배경음악(audio/xxx.mp3) — 무음으로 먼저 재생(자동재생 허용) 후 소리 켜기
      const t = el._track = new LoopTrack(`./audio/${['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'][i]}.mp3`);
      t.play().then(tryUnmute).catch(() => {});
    }
    const olds = [...bg.querySelectorAll('.cv')];
    olds.forEach(o => { const ov = o._track; if (ov && !ov.muted) fadeVol(ov, 0, 1100); });   // 이전 달 음악은 서서히 줄이고 새 음악은 서서히 키워서 겹쳐 넘어가요
    bg.appendChild(el);
    bg.classList.toggle('has-video', !!VIDEOS[i]);
    body.classList.toggle('video-on', !!VIDEOS[i]); body.classList.add('media-on');
    syncSound();
    nextFrame(() => el.classList.remove('enter-next', 'enter-prev'));
    setTimeout(() => olds.forEach(o => { o.querySelectorAll('video').forEach(m => m.pause()); o._track?.destroy(); o.remove(); }), 1300);
  }
  // 브라우저가 허용하는 첫 사용자 입력(클릭·키·터치)에서 소리 켜기
  ['pointerdown', 'keydown', 'touchend'].forEach(t => addEventListener(t, () => {
    const v = curVideo(); if (v && v.muted && soundOn) setTimeout(tryUnmute, 0);
  }, true));
  function render(dir) {
    roll(titleEl, MONTHS[cur], dir);
    roll(idxEl, pad(cur), dir);
    setBg(cur, dir);
    titleEl.setAttribute('aria-label', MONTHS[cur]);
    pillName.textContent = `${MONTHS[cur]} Issue`;
    document.title = `MONTHLY — ${MONTHS[cur]}`;
    history.replaceState(null, '', '#' + pad(cur));
  }
  function go(d) {
    if (busy || !introDone) return;
    busy = true;
    cur = (cur + d + 12) % 12;
    render(d);
    setTimeout(() => { busy = false; }, reduce ? 50 : 900);
  }

  /* ---------- ❶ Logo Reveal ---------- */
  function buildBig() {
    big.innerHTML = '';
    [...'MONTHLY'].forEach((c, i) => {
      const ch = document.createElement('span'); ch.className = 'ch';
      const k = document.createElement('i'); k.textContent = c; k.style.setProperty('--i', i);
      ch.appendChild(k); big.appendChild(ch);
    });
  }
  function fitBig() {
    big.style.fontSize = '100px';
    const w = big.getBoundingClientRect().width;
    const padPx = innerWidth <= 720 ? 32 : 64;
    big.style.fontSize = (100 * (innerWidth - padPx) / w).toFixed(2) + 'px';
  }
  function intro() {
    cancelAnimationFrame(raf);
    introDone = false; finishing = false; skipped = false; ready = false;
    body.classList.add('is-loading');
    loader.hidden = false; loader.className = 'loader';
    resetScrub();
    pillName.textContent = `${MONTHS[cur]} Issue`;
    titleEl.innerHTML = ''; idxEl.innerHTML = ''; bg.innerHTML = '';
    buildBig(); fitBig();
    pct.textContent = '0%';
    if (reduce) { pct.textContent = '100%'; loader.classList.add('go'); setReady(); return; }
    nextFrame(() => loader.classList.add('go'));
    const t0 = performance.now(), D = 1900;
    const tick = now => {
      if (skipped) return;
      const p = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - p, 3);
      pct.textContent = Math.round(e * 100) + '%';
      if (p < 1) raf = requestAnimationFrame(tick); else setTimeout(setReady, 380);
    };
    raf = requestAnimationFrame(tick);
  }
  // 로고가 다 나온 뒤에는 자동으로 넘어가지 않고, 사용자가 스크롤할 때까지 기다림
  function setReady() { if (ready || finishing) return; ready = true; loader.classList.add('ready'); }
  function skip() {
    if (skipped || ready || finishing) return;
    skipped = true; cancelAnimationFrame(raf); pct.textContent = '100%';
    loader.classList.add('go');
    setTimeout(setReady, 700);
  }

  /* ---------- 스크롤로 '자연스럽게' 입장 ----------
     휠을 돌리는 만큼(P: 0→1) 로고가 헤더 자리로 줄어들고 배경·헤더·제목이 서서히 열림.
     손을 떼면: 30% 넘게 갔으면 끝까지 부드럽게 들어가고, 아니면 제자리로 돌아옴. */
  let P = 0, T = 0, scrubRaf = 0, geo = null, committed = false, rendered = false;
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function measure() {
    big.style.transform = '';
    const a = big.getBoundingClientRect(), b = logo.getBoundingClientRect();
    geo = { s: b.width / a.width, dx: b.left - a.left, dy: b.top - a.top };
  }
  function applyP(p) {
    if (!geo) measure();
    const e = easeIO(p);
    big.style.transform = `translate(${(geo.dx * e).toFixed(2)}px, ${(geo.dy * e).toFixed(2)}px) scale(${(1 + (geo.s - 1) * e).toFixed(4)})`;
    loader.style.backgroundColor = `rgba(10,10,10,${(1 - e).toFixed(3)})`;
    loader.style.setProperty('--p', p.toFixed(3));
    body.style.setProperty('--enter', Math.max(0, (p - .3) / .7).toFixed(3));
  }
  function loop() {
    P += (T - P) * (committed ? .075 : .14);   // 손 움직임을 살짝 늦게 따라와 부드럽게
    if (Math.abs(T - P) < .001) P = T;
    applyP(P);
    if (!rendered && P > .5) { rendered = true; render(1); }
    if (P === T) {
      scrubRaf = 0;
      if (committed) done(); else if (P === 0) body.classList.remove('scrubbing');
      return;
    }
    scrubRaf = requestAnimationFrame(loop);
  }
  function setTarget(t) {
    T = Math.max(0, Math.min(1, t));
    body.classList.add('scrubbing');
    if (!scrubRaf) scrubRaf = requestAnimationFrame(loop);
  }
  function commit() {
    if (committed) return;
    committed = true; finishing = true;
    if (reduce) { P = T = 1; applyP(1); render(1); rendered = true; done(); return; }
    setTarget(1);
  }
  function release() { if (committed || !ready) return; T > .3 ? commit() : setTarget(0); }
  function done() {
    loader.hidden = true;
    body.classList.remove('is-loading', 'scrubbing');
    body.style.removeProperty('--enter');
    introDone = true; finishing = false;
  }
  // 클릭·Enter·스와이프: 아직이면 로고를 끝까지 보여주고, 다 나왔으면 부드럽게 입장
  function advance() { if (introDone || committed) return; ready ? commit() : skip(); }
  function resetScrub() {
    cancelAnimationFrame(scrubRaf); scrubRaf = 0;
    P = T = 0; geo = null; committed = false; rendered = false;
    big.style.transform = ''; loader.style.backgroundColor = ''; loader.style.removeProperty('--p');
    body.style.removeProperty('--enter'); body.classList.remove('scrubbing');
  }

  /* ---------- D-day (서울 날짜 기준) ----------
     · New Year : 다음 해 1월 1일까지
     · Next Issue : 다음 달 호가 나오는 다음 달 1일까지 */
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
  const SHORT = MONTHS.map(m => m.slice(0, 3));
  const dd = n => n === 0 ? 'D-DAY' : 'D-' + String(n).padStart(2, '0');
  function dday() {
    const [y, m, d] = ymd.format(new Date()).split('-').map(Number);
    const today = Date.UTC(y, m - 1, d), DAY = 86400000;
    const set = (sel, v) => document.querySelectorAll(sel).forEach(el => { el.textContent = v; });
    set('.dd-year', y + 1);
    set('.dd-y', dd(Math.round((Date.UTC(y + 1, 0, 1) - today) / DAY)));
    set('.dd-month', SHORT[m % 12]);
    set('.dd-month-long', MONTHS[m % 12]);
    set('.dd-m', dd(Math.round((Date.UTC(y, m, 1) - today) / DAY)));
  }
  dday(); setInterval(dday, 60000);

  /* ---------- 토스트 ---------- */
  let tt = 0;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 2200); }

  /* ---------- 입력: 휠 · 키보드 · 스와이프 · 클릭 ---------- */
  let wheelLock = false, wheelT = 0, acc = 0;
  addEventListener('wheel', e => {
    if (issueOpen || bucketOpen) return;   // 이슈 · 버킷리스트 페이지는 일반 스크롤
    e.preventDefault();
    const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    clearTimeout(wheelT);
    wheelT = setTimeout(() => { // 제스처가 끝나면
      wheelLock = false; acc = 0;
      if (!introDone) release();
    }, 170);
    if (!introDone) {
      if (committed) return;
      if (ready) { setTarget(T + d / (innerHeight * .9)); if (T >= 1) commit(); return; } // 휠 = 진행도
      if (!wheelLock) { acc += d; if (acc > 60) { skip(); wheelLock = true; acc = 0; } }
      return;
    }
    if (wheelLock) return;
    acc += d;
    if (Math.abs(acc) > 30) { go(acc > 0 ? 1 : -1); wheelLock = true; acc = 0; }
  }, { passive: false });

  addEventListener('keydown', e => {
    if (bucketOpen) { if (e.key === 'Escape') { bkLbId ? bkCloseLb() : closeBucket(); } return; }
    if (issueOpen) { if (e.key === 'Escape') { depthOpen() ? closeDepth() : closeIssue(); } return; }
    if (!introDone) { if (['Enter', ' ', 'ArrowDown', 'PageDown', 'ArrowRight'].includes(e.key)) { e.preventDefault(); advance(); } return; }
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); go(1); }
    if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
  });

  let tx = 0, ty = 0, t0 = 0;
  addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; t0 = T; }, { passive: true });
  addEventListener('touchmove', e => {
    if (issueOpen || introDone || committed || !ready) return;
    setTarget(t0 + (ty - e.touches[0].clientY) / (innerHeight * .7)); // 위로 끌어올리는 만큼 입장
  }, { passive: true });
  addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    const m = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (issueOpen || bucketOpen) return;
    if (!introDone) { if (ready) release(); else if (m < -45) skip(); return; }
    if (Math.abs(m) > 45) go(m < 0 ? 1 : -1);
  }, { passive: true });

  document.addEventListener('click', e => {
    if (e.target.closest('#soundBtn, #isSound')) { soundOn = !soundOn; soundOn ? tryUnmute() : muteNow(); return; }
    if (bucketClick(e)) return;
    if (issueClick(e)) return;
    const dirBtn = e.target.closest('[data-dir]');
    if (dirBtn) { go(+dirBtn.dataset.dir); return; }
    const soon = e.target.closest('[data-soon]');
    if (soon) { e.preventDefault(); toast(`${soon.dataset.soon} 페이지는 준비 중이에요`); return; }
    if (e.target.closest('#logo')) { e.preventDefault(); if (introDone) intro(); return; }
    if (e.target.closest('#pill')) { openIssue(); return; }
  });
  loader.addEventListener('click', advance);


  /* =========================================================
     이슈 페이지 (1~12월) — 각 달 화면에서 Discover + 로 열림
     내용은 아래 ISSUE 데이터로 그려요. Figma 「Monthly Point」 · 「Depth 상세 화면」과 같은 구성.
     ========================================================= */
  /* =========================================================
     12개월 이슈 데이터 (Figma 「Monthly Point」 + 「Depth 상세 화면」 기준)
     v: 달마다 다른 레이아웃 변형 · acc: 포인트 컬러 · font: 월 제목 서체 · motif: 상징 그래픽
     img: images 폴더 사진 (없으면 자리 표시)
     ========================================================= */
  const ISSUE = [
  { // 01 January
    acc: "#E8A33D", motif: "sun", font: "sans-light", nav: ["Letter", "Stories", "Sunrise", "Walk"], v: ["stepsVertical", "invert03"],
    letter: { st: "새 달력의 첫 장,\n가장 먼저 뜨는 해를 보러 가요.", p: ["1월호는 새해의 첫 장처럼 깨끗하게 만들었어요.\n하얀 다이어리와 따뜻한 차 한 잔, 일찍 일어난 아침!", "이번 호에서 해돋이 명소, 겨울 산책 코스 뿐만 아니라\n새해 다짐을 지키는 다양한 정보들로 채웠으니 MONTHLY와 한 해를 시작해보세요!"] },
    toc: ["새 다이어리, 차 한 잔, 아침 루틴", "해돋이 명소 4곳", "따뜻한 겨울 산책 코스"],
    story: { ft: "Fresh Start", tag: "Desk · Editor’s Pick", ct: "새해 첫 책상 정리", img: "01-story.jpg", cards: [["Object · 2 min", "[ 오래 쓰는 다이어리 고르는 법 ]", "종이는 넉넉하게 두꺼운 것, 칸은 단순한 것으로."], ["Ritual · 2 min", "[ 아침 10분 루틴 ]", "물 한 잔, 창문 열기, 오늘 할 일 세 줄 쓰기."]] },
    spot: { t: "Sunrise Spot", map: "korea", pill: "Korea · 4 places", desc: "해돋이 명소 4곳", note: "해돋이 시각은 날짜와 날씨에 따라 달라요. 출발 전 기상청 일출 시각을 확인해 주세요.",
      rows: [["정동진", "기차역 바로 앞 바다에서 보는 해돋이", "강원 강릉", "정동진역 앞 해변"], ["간절곶", "한반도에서 해가 가장 먼저 뜨는 곳 중 하나", "울산 울주", "간절곶 등대 일대"], ["호미곶", "상생의 손 너머로 떠오르는 해", "경북 포항", "호미곶 해맞이광장"], ["성산일출봉", "분화구 정상에서 맞는 첫 해", "제주 서귀포", "성산일출봉 정상"]],
      pts: [[129.03, 37.69], [129.35, 35.362], [129.555, 36.077], [126.94, 33.46]] },
    date: { t: "Winter Walk", ih: "따뜻하게 걷는\n북촌 · 삼청동 코스", ip: "안국역에서 시작해 한옥 골목을 걷고, 따뜻한 점심과 전시로 몸을 녹이는 겨울 낮 코스예요. 추운 날엔 실내 일정을 하나 더 넣어 두면 여유 있어요.",
      steps: [["10:00", "[ 안국역 ]", "따뜻한 차 한 잔으로 시작하는 아침."], ["11:00", "[ 북촌 골목 ]", "한옥 지붕 위 겨울 햇살 따라 걷기."], ["12:30", "[ 삼청동 ]", "따뜻한 국물로 점심 한 끼."], ["14:00", "[ 국립현대미술관 서울 ]", "실내에서 몸 녹이며 전시 보기."]],
      cards: [["01.01 · New Year’s Day", "[ 첫 해돋이 ]", "가까운 산이나 강변에서 올해 첫 해를 보고 소원 한 줄 적기.", "01-date.jpg"], ["Weekend · Winter", "[ 온실 식물원 산책 ]", "추운 날엔 식물원 온실에서 초록을 보며 천천히 걷기."]] },
    B: { lead: "새해 첫날, 올해 처음 뜨는 해를 보러 가는 작은 의식. 멀리 가지 않아도 동쪽이 트인 언덕이나 강변이면 충분해요.", info: [["When", "1월 1일 · 일출 30분 전 도착"], ["Bring", "보온병 차, 핫팩, 무릎 담요, 소원 적을 펜"], ["Tip", "해 뜨기 직전 하늘이 가장 붉어요. 해가 다 뜬 뒤 10분은 더 머물러 보세요."]], check: ["알람 두 개 맞추기", "소원 한 줄 적기", "첫 해 사진 한 장 남기기"] },
    C: { lead: "다 쓴 펜은 정리하고, 새 다이어리 한 권과 좋아하는 머그 하나만 남겨요. 비워 둔 자리만큼 올해 하고 싶은 일이 들어옵니다.", parts: [["01", "비우기", "서랍을 모두 꺼내 바닥에 펼쳐요. 지난 1년 동안 한 번도 쓰지 않은 물건은 상자 하나에 모아 두고, 한 달 뒤에도 생각나지 않으면 보내 줍니다."], ["02", "남기기", "책상 위에는 매일 쓰는 것만 세 가지. 다이어리, 펜 한 자루, 머그 하나면 하루를 시작하기에 충분해요."], ["03", "매일 1분", "하루를 마칠 때 1분만 책상을 원래 자리로 돌려놓아요. 아침의 첫 장면이 가벼워집니다."]], quote: "“비워 둔 자리만큼\n올해 하고 싶은 일이 들어옵니다.”", next: "[ 오래 쓰는 다이어리 고르는 법 → ]" } },
  { // 02 February
    acc: "#C8374B", motif: "heart", font: "serif-i-600", nav: ["Letter", "Stories", "Dessert", "Date"], v: ["contentsGrid", "labelTop", "storiesSplit"],
    letter: { st: "초콜릿처럼 달고 진한,\n겨울의 마지막 한 조각.", p: ["2월호는 발렌타인 무드로 만들었어요.\n리본 묶은 초콜릿 상자와 손으로 쓴 카드!", "이번 호에서 디저트 거리, 발렌타인 데이트 코스 뿐만 아니라\n겨울을 마무리하는 다양한 정보들로 채웠으니 MONTHLY와 달콤한 2월을 보내보세요!"] },
    toc: ["리본 병, 생초콜릿, 손편지", "디저트 거리 4곳", "발렌타인 데이트 코스"],
    story: { ft: "Ribbon Bottle", tag: "Gift · Editor’s Pick", ct: "발렌타인데이 이색 선물", img: "02-story.jpg", cards: [["Make · 2 min", "[ 실패 없는 생초콜릿 ]", "생크림과 초콜릿은 1:2, 서두르지 말고 천천히 녹이기."], ["Write · 2 min", "[ 손편지 첫 문장 쓰기 ]", "날씨 이야기 대신, 함께한 장면 하나로 시작하기."]] },
    spot: { t: "Dessert Spot", map: "seoul", pill: "Seoul · 4 places", desc: "디저트 거리 4곳", note: "가게마다 영업 시간과 휴무일이 달라요. 방문 전 한 번 더 확인해 주세요.",
      rows: [["성수동", "카페와 쇼룸이 모인 디저트 거리", "서울 성동구", "성수역 · 서울숲 일대"], ["연남동", "경의선숲길 따라 이어지는 작은 디저트 가게들", "서울 마포구", "경의선숲길 연남 구간"], ["한남동", "갤러리와 함께 즐기는 디저트 산책", "서울 용산구", "한남동 · 이태원 일대"], ["익선동", "한옥 골목 속 카페와 디저트", "서울 종로구", "익선동 한옥거리"]],
      pts: [[127.0559, 37.5446], [126.9245, 37.5635], [127.0010, 37.5345], [126.9895, 37.5743]] },
    date: { t: "Valentine Date", ih: "달콤하게 걷는\n서울숲 · 성수 코스", ip: "겨울 숲길을 걷고, 성수의 디저트 가게를 들른 뒤 해 질 녘 한강에서 마무리하는 오후 코스예요. 걷는 거리 약 3km, 4시간 정도 잡으면 여유 있어요.",
      steps: [["14:00", "[ 서울숲 ]", "겨울 숲길을 천천히 한 바퀴."], ["15:30", "[ 성수 카페거리 ]", "디저트 하나씩 골라 나눠 먹기."], ["17:00", "[ 성수 쇼룸 ]", "서로에게 작은 선물 하나 고르기."], ["18:30", "[ 뚝섬한강공원 ]", "노을 보며 손편지 건네기."]],
      cards: [["02.14 · Valentine’s Day", "[ 초콜릿 클래스 ]", "둘이 함께 초콜릿을 만들고 서로의 상자에 담아 주기.", "02-date.jpg"], ["Weekend · Winter", "[ 겨울 바다 드라이브 ]", "붐비지 않는 겨울 바다에서 따뜻한 커피 한 잔."]] },
    B: { lead: "둘이 함께 초콜릿을 만들고 서로의 상자에 담아 주는 발렌타인 데이트. 완성도보다 함께 만든 시간이 선물이 돼요.", info: [["When", "2월 14일 전후 주말 · 2시간 정도"], ["Bring", "앞치마, 작은 선물 상자, 손편지 카드"], ["Tip", "틀에 붓기 전 초콜릿을 충분히 식혀야 윤기가 나요. 이니셜 장식은 마지막에 올려 주세요."]], check: ["클래스 예약하기", "상자와 리본 고르기", "손편지 한 장 쓰기"] },
    C: { lead: "초콜릿 대신 스파클링 한 병. 버건디 레이스 리본과 크림색 새틴 리본을 겹쳐 묶고, 손으로 쓴 편지 태그를 병 목에 걸면 세상에 하나뿐인 선물이 돼요.", parts: [["01", "고르기", "코르크와 철사 마개가 달린 스파클링 병이면 리본이 예쁘게 걸려요. 술을 마시지 않는 사람에게는 같은 모양의 스파클링 주스로 대신해도 좋아요."], ["02", "묶기", "버건디 레이스 리본을 병 목에 두 번 감고, 그 위에 크림색 새틴 리본을 겹쳐 나비 모양으로 묶어요. 리본 끝은 사선으로 잘라 길게 늘어뜨려요."], ["03", "편지 태그", "작은 종이에 손글씨로 짧은 편지를 쓰고, 끈으로 병 목에 걸어요. 둘만 아는 이야기 한 줄이면 충분해요."]], quote: "“리본 두 줄과 손글씨 한 장이면\n평범한 병도 고백이 돼요.”", next: "[ 손편지 첫 문장 쓰기 → ]" } },
  { // 03 March
    acc: "#8DBA5E", motif: "sprout", font: "serif-i-500", nav: ["Letter", "Stories", "Flower", "Walk"], v: ["featureFirst", "spotSide", "invert04"],
    letter: { st: "꽃샘추위 사이로\n봄이 먼저 고개를 내밀어요.", p: ["3월호는 새 학기처럼 설레는 마음으로 만들었어요.\n얇은 니트와 새 노트, 창가의 작은 화분!", "이번 호에서 봄꽃 명소, 봄맞이 산책 코스 뿐만 아니라\n새 출발을 돕는 다양한 정보들로 채웠으니 MONTHLY와 봄을 먼저 맞이해보세요!"] },
    toc: ["봄 화분, 새 노트, 가벼운 니트", "매화 · 산수유 명소", "봄맞이 산책 코스"],
    story: { ft: "New Season", tag: "Home · Editor’s Pick", ct: "창가에 들이는 봄 화분", img: "03-story.jpg", cards: [["Object · 2 min", "[ 새 학기 노트 고르기 ]", "줄 간격은 넓게, 제본은 활짝 펼쳐지는 것으로."], ["Wear · 2 min", "[ 환절기 니트 한 벌 ]", "얇은 니트에 셔츠를 겹쳐 아침저녁 온도 차 대비."]] },
    spot: { t: "Spring Flower", map: "korea", pill: "Korea · 4 places", desc: "매화 · 산수유 명소 4곳", note: "개화 시기는 날씨에 따라 해마다 달라요. 출발 전 개화 소식을 확인해 주세요.",
      rows: [["광양 매화마을", "섬진강 따라 하얗게 피는 매화", "전남 광양", "다압면 매화마을"], ["구례 산수유마을", "노랗게 물드는 돌담길", "전남 구례", "산동면 산수유마을"], ["통도사", "오래된 절 마당의 홍매화", "경남 양산", "통도사 경내"], ["봉은사", "도심 속 절에서 만나는 봄꽃", "서울 강남구", "봉은사 일대"]],
      pts: [[127.73, 35.07], [127.47, 35.31], [129.06, 35.49], [127.057, 37.515]] },
    date: { t: "Spring Walk", ih: "봄볕을 따라 걷는\n덕수궁 · 정동길 코스", ip: "대한문에서 시작해 돌담길과 정동길을 걷고, 미술관에서 마무리하는 봄 낮 코스예요. 걷는 거리 약 2km, 3시간 정도면 충분해요.",
      steps: [["11:00", "[ 대한문 ]", "덕수궁 정문 앞에서 출발."], ["12:00", "[ 덕수궁 돌담길 ]", "봄볕 따라 천천히 걷기."], ["13:30", "[ 정동길 ]", "오래된 건물 사이에서 점심."], ["15:00", "[ 서울시립미술관 ]", "봄 전시 한 편 보고 마무리."]],
      cards: [["03.01 · Holiday", "[ 첫 봄 소풍 ]", "도시락과 돗자리 하나 챙겨 가까운 공원으로.", "03-date.jpg"], ["03.14 · White Day", "[ 사탕 대신 꽃 한 송이 ]", "작은 꽃다발에 손글씨 카드 한 장 끼워 건네기."]] },
    B: { lead: "아직 쌀쌀하지만 햇볕은 봄인 날. 도시락 하나 들고 가까운 공원에서 올해 첫 소풍을 열어요.", info: [["When", "3월 1일 · 볕이 좋은 낮 12시~3시"], ["Bring", "도시락, 돗자리, 얇은 담요, 따뜻한 차"], ["Tip", "3월 바람은 아직 차가워요. 볕이 잘 드는 남향 잔디밭을 고르세요."]], check: ["도시락 메뉴 정하기", "돗자리 챙기기", "첫 봄꽃 사진 찍기"] },
    C: { lead: "햇빛이 드는 창가에 허브 화분 두세 개를 놓아 보세요. 물은 흙이 마를 때만, 아침마다 잎을 한 번 쓰다듬으면 방 안에 봄 냄새가 납니다.", parts: [["01", "고르기", "처음이라면 로즈마리, 바질, 민트처럼 잘 자라는 허브부터 시작해요."], ["02", "두기", "하루 4시간 이상 해가 드는 창가가 좋아요. 화분 받침은 꼭 함께."], ["03", "돌보기", "손가락으로 흙을 눌러 보고 말랐을 때만 물을 흠뻑 줘요."]], quote: "“창가 화분 하나로\n방 안에 먼저 봄이 와요.”", next: "[ 새 학기 노트 고르기 → ]" } },
  { // 04 April
    acc: "#F07AA8", motif: "blossom", font: "round", nav: ["Letter", "Stories", "Blossom", "Picnic"], v: ["contentsGrid", "stepsVertical", "dateStack"],
    letter: { st: "벚꽃이 흩날리는 날엔\n돗자리 하나면 충분해요.", p: ["4월호는 피크닉 무드로 만들었어요.\n체크 돗자리와 샌드위치, 꽃잎이 내려앉은 오후!", "이번 호에서 벚꽃 명소, 피크닉 데이트 코스 뿐만 아니라\n봄을 즐기는 다양한 정보들로 채웠으니 MONTHLY와 꽃길을 걸어보세요!"] },
    toc: ["피크닉 바구니, 샌드위치, 봄 원피스", "벚꽃 명소 4곳", "피크닉 데이트 코스"],
    story: { ft: "Picnic Day", tag: "Outdoor · Editor’s Pick", ct: "꽃잎 아래 피크닉 바구니", img: "04-story.jpg", cards: [["Taste · 2 min", "[ 식어도 맛있는 샌드위치 ]", "빵에 버터를 얇게 발라 눅눅해지지 않게."], ["Wear · 2 min", "[ 피크닉 날의 옷차림 ]", "밝은 원피스에 얇은 카디건, 편한 운동화."]] },
    spot: { t: "Cherry Blossom", map: "korea", pill: "Korea · 4 places", desc: "벚꽃 명소 4곳", note: "개화 시기와 축제 일정은 해마다 달라요. 방문 전 지자체 공지를 확인해 주세요.",
      rows: [["석촌호수", "호수를 한 바퀴 두르는 벚꽃길", "서울 송파구", "석촌호수 동호 · 서호"], ["여의도 윤중로", "국회 뒤편으로 이어지는 벚꽃 터널", "서울 영등포구", "여의서로 일대"], ["경주 보문호", "호숫가를 따라 피는 벚꽃", "경북 경주", "보문관광단지"], ["진해 여좌천", "개천 위로 늘어진 벚꽃", "경남 창원", "진해 여좌천 일대"]],
      pts: [[127.10, 37.51], [126.917, 37.53], [129.28, 35.84], [128.69, 35.15]] },
    date: { t: "Picnic Date", ih: "꽃잎을 따라 걷는\n석촌호수 · 올림픽공원 코스", ip: "호수 벚꽃길을 걷고, 올림픽공원 잔디밭에서 피크닉으로 마무리하는 봄 낮 코스예요. 돗자리와 보온병을 챙기면 더 오래 머물 수 있어요.",
      steps: [["11:00", "[ 석촌호수 ]", "벚꽃길 한 바퀴 산책."], ["12:30", "[ 송리단길 ]", "골목 식당에서 점심과 커피."], ["14:00", "[ 올림픽공원 ]", "잔디밭에 돗자리 펴고 피크닉."], ["16:30", "[ 나홀로나무 ]", "언덕 위 나무 앞에서 사진 한 장."]],
      cards: [["Weekend · Spring", "[ 한강 피크닉 ]", "한강공원 잔디밭에서 해 질 녘까지 머무르기.", "04-date.jpg"], ["Night · Spring", "[ 밤 벚꽃 산책 ]", "조명이 켜진 벚꽃길을 천천히 걷기."]] },
    B: { lead: "벚꽃이 지기 전 주말, 한강공원 잔디밭에 돗자리를 펴고 해 질 녘까지 머무르는 피크닉 데이트예요.", info: [["When", "4월 주말 · 오후 2시부터 해 질 녘까지"], ["Bring", "돗자리, 배달음식, 보온병, 얇은 카디건"], ["Tip", "해가 지면 강바람이 차가워져요. 겉옷 하나는 꼭 챙기고, 쓰레기는 가져온 봉투에 담아 와요."]], check: ["돗자리 자리 정하기", "배달음식 준비", "노을 사진 남기기"] },
    C: { lead: "바구니에는 샌드위치 두 개, 과일 한 통, 보온병 하나면 충분해요. 돗자리는 바람에 날리지 않게 모서리에 신발을 올려 두세요.", parts: [["01", "담기", "무거운 건 아래, 눌리기 쉬운 빵과 과일은 위에 담아요."], ["02", "펴기", "나무 그늘과 볕이 반씩 드는 자리를 고르면 오래 머물 수 있어요."], ["03", "남기기", "떠나기 전 자리를 한 번 둘러보고 꽃잎만 남겨 두고 와요."]], quote: "“꽃잎이 내려앉는 오후엔\n바구니 하나면 충분해요.”", next: "[ 식어도 맛있는 샌드위치 → ]" } },
  { // 05 May
    acc: "#2E9E5B", motif: "leaf", font: "dm-i", nav: ["Letter", "Stories", "Rose", "Family"], v: ["labelTop", "spotSide", "invert02"],
    letter: { st: "초록이 가장 짙어지는 달,\n고마운 사람에게 꽃을 건네요.", p: ["5월호는 초록과 꽃으로 가득 채웠어요.\n카네이션 한 송이와 담장의 장미, 오후의 산들바람!", "이번 호에서 장미 명소, 가족 나들이 코스 뿐만 아니라\n고마운 마음을 전하는 다양한 정보들로 채웠으니 MONTHLY와 따뜻한 5월을 보내보세요!"] },
    toc: ["꽃다발, 감사 카드, 초록 베란다", "장미 명소 4곳", "가족 나들이 코스"],
    story: { ft: "Green Terrace", tag: "Home · Editor’s Pick", ct: "작은 베란다를 정원으로", img: "05-story.jpg", cards: [["Make · 2 min", "[ 카네이션 꽃다발 묶기 ]", "줄기는 사선으로 자르고, 리본은 두 번 감아 묶기."], ["Write · 2 min", "[ 고마움을 전하는 카드 ]", "고맙다는 말 뒤에 구체적인 장면 하나를 덧붙이기."]] },
    spot: { t: "Rose Garden", map: "korea", pill: "Korea · 4 places", desc: "장미 명소 4곳", note: "장미 개화와 축제 일정은 해마다 달라요. 방문 전 공지를 확인해 주세요.",
      rows: [["서울대공원 장미원", "다양한 품종이 모인 장미 정원", "경기 과천", "서울대공원"], ["중랑장미공원", "중랑천 따라 이어지는 장미 터널", "서울 중랑구", "중랑천 장미공원"], ["에버랜드 로즈가든", "테마파크 안의 장미 정원", "경기 용인", "에버랜드"], ["울산대공원 장미원", "넓은 공원 속 장미 정원", "울산 남구", "울산대공원"]],
      pts: [[127.01, 37.43], [127.07, 37.60], [127.20, 37.29], [129.31, 35.53]] },
    date: { t: "Family Day", ih: "가족과 함께 걷는\n서울대공원 코스", ip: "호숫가 산책에서 시작해 장미원과 피크닉, 미술관까지 하루를 채우는 가족 코스예요. 아이와 함께라면 그늘 쉼터를 중간중간 넣어 두세요.",
      steps: [["10:30", "[ 서울대공원 ]", "호숫가 산책으로 시작."], ["12:00", "[ 장미원 ]", "장미 사이에서 가족사진 한 장."], ["13:30", "[ 잔디 쉼터 ]", "그늘 아래 도시락 점심."], ["15:30", "[ 국립현대미술관 과천 ]", "실내에서 전시 보며 쉬기."]],
      cards: [["05.05 · Children’s Day", "[ 어린이날 나들이 ]", "어릴 적 사진을 들고 같은 장소에서 다시 찍어 보기.", "05-date.jpg"], ["05.08 · Parents’ Day", "[ 부모님과 저녁 한 끼 ]", "꽃 한 송이와 함께 부모님이 좋아하는 식당 예약하기."]] },
    B: { lead: "어릴 적 사진 한 장을 들고 같은 장소를 다시 찾아가요. 그때와 지금을 나란히 찍는 가족 나들이예요.", info: [["When", "5월 5일 · 붐비기 전 오전"], ["Bring", "어릴 적 사진, 카메라, 돗자리, 간식"], ["Tip", "옛날 사진과 같은 각도로 서 보세요. 배경이 바뀌어도 웃는 얼굴은 닮아 있어요."]], check: ["옛날 사진 찾기", "그 장소 다시 찾아가기", "같은 자세로 한 장"] },
    C: { lead: "화분은 높낮이를 다르게 세 개, 접이식 의자 하나와 작은 조명을 더하면 베란다가 5월의 정원이 됩니다.", parts: [["01", "높낮이", "키 큰 화분은 뒤에, 늘어지는 식물은 선반 위에 두면 공간이 넓어 보여요."], ["02", "의자 하나", "접이식 의자 하나만 두어도 베란다가 머무는 곳이 돼요."], ["03", "작은 빛", "저녁엔 전구 조명 한 줄로 초록을 은은하게 비춰요."]], quote: "“화분 세 개와 의자 하나,\n그걸로 5월의 정원이 돼요.”", next: "[ 카네이션 꽃다발 묶기 → ]" } },
  { // 06 June
    acc: "#5B8CE0", motif: "drop", font: "serif-i-500", nav: ["Letter", "Stories", "Hydrangea", "Rain"], v: ["storiesSplit", "featureFirst", "stepsVertical", "invert06"],
    letter: { st: "수국이 피고 비가 오면,\n여름이 시작됐다는 신호예요.", p: ["6월호는 초여름의 싱그러움으로 만들었어요.\n파란 수국과 투명 우산, 창밖의 빗소리!", "이번 호에서 수국 명소, 비 오는 날 데이트 코스 뿐만 아니라\n장마를 즐겁게 보내는 다양한 정보들로 채웠으니 MONTHLY와 여름을 맞이해보세요!"] },
    toc: ["수국, 우산, 빗소리 플레이리스트", "수국 명소 4곳", "비 오는 날 데이트 코스"],
    story: { ft: "Rainy Days", tag: "Mood · Editor’s Pick", ct: "비 오는 날의 방", img: "06-story.jpg", cards: [["Object · 2 min", "[ 오래 쓰는 우산 고르기 ]", "살이 촘촘하고 손잡이가 손에 맞는 것으로."], ["Listen · 2 min", "[ 빗소리 플레이리스트 ]", "느린 피아노와 어쿠스틱 기타로 채운 열 곡."]] },
    spot: { t: "Hydrangea", map: "korea", pill: "Korea · 4 places", desc: "수국 명소 4곳", note: "수국 개화 시기는 날씨에 따라 달라요. 방문 전 공지를 확인해 주세요.",
      rows: [["휴애리", "제주 남쪽 정원의 수국길", "제주 서귀포", "휴애리 자연생활공원"], ["카멜리아힐", "동백 숲 사이로 피는 수국", "제주 서귀포", "카멜리아힐"], ["태종사", "절 마당을 가득 채우는 수국", "부산 영도구", "태종대 태종사"], ["저구항 수국동산", "바다를 배경으로 핀 수국길", "경남 거제", "남부면 저구항"]],
      pts: [[126.62, 33.31], [126.37, 33.29], [129.08, 35.06], [128.62, 34.71]] },
    date: { t: "Rainy Date", ih: "비가 와도 좋은\n실내 데이트 코스", ip: "서점과 미술관, 창가 카페를 잇는 비 오는 날 오후 코스예요. 우산 하나로 이동할 수 있게 가까운 곳끼리 묶어 두면 편해요.",
      steps: [["13:00", "[ 동네 서점 ]", "서로에게 책 한 권씩 골라 주기."], ["14:30", "[ 미술관 ]", "비 오는 날 조용한 전시 산책."], ["16:30", "[ 창가 카페 ]", "빗소리 들으며 따뜻한 차."], ["18:30", "[ 저녁 ]", "따뜻한 국물로 마무리."]],
      cards: [["06.21 · Summer Solstice", "[ 가장 긴 저녁 ]", "해가 가장 긴 날, 퇴근 후 강변에서 노을 보기.", "06-date.jpg"], ["Weekend · Rain", "[ 비 갠 날 수국 산책 ]", "비가 그친 다음 날, 물방울 맺힌 수국 보러 가기."]] },
    B: { lead: "일 년 중 해가 가장 긴 날. 퇴근 후에도 하늘이 밝아서, 강변에서 노을이 다 지는 순간까지 볼 수 있어요.", info: [["When", "6월 21일 · 퇴근 후 저녁 7시~8시"], ["Bring", "얇은 겉옷, 시원한 음료, 이어폰 한 쪽씩"], ["Tip", "해가 진 뒤 20분 정도가 하늘이 가장 다채로워요. 바로 일어나지 마세요."]], check: ["노을 시각 확인하기", "강변 자리 잡기", "하늘 사진 한 장"] },
    C: { lead: "창문을 조금 열어 빗소리를 들이고, 따뜻한 차와 읽다 만 책 한 권을 꺼내요. 비가 오는 날은 집이 가장 좋은 카페가 됩니다.", parts: [["01", "소리", "창문은 한 뼘만. 빗소리가 들어오면 음악은 작게 줄여요."], ["02", "온기", "습한 날엔 따뜻한 차 한 잔과 담요 하나가 몸을 가볍게 해요."], ["03", "한 권", "미뤄 둔 책 한 권. 비가 그칠 때까지만 읽기로 해요."]], quote: "“비가 오는 날엔\n집이 가장 좋은 카페가 돼요.”", next: "[ 오래 쓰는 우산 고르기 → ]" } },
  { // 07 July
    acc: "#1EA0D6", motif: "wave", font: "round", nav: ["Letter", "Stories", "Beach", "Summer"], v: ["contentsGrid", "storiesSplit", "invert03"],
    letter: { st: "파란 바다와 하얀 파라솔,\n여름이 가장 반짝이는 순간.", p: ["7월호는 바캉스 무드로 만들었어요.\n밀짚모자와 선크림, 수박 한 조각의 오후!", "이번 호에서 여름 바다 명소, 바닷가 데이트 코스 뿐만 아니라\n더위를 이기는 다양한 정보들로 채웠으니 MONTHLY와 시원한 7월을 보내보세요!"] },
    toc: ["바캉스 가방, 수박, 선크림", "여름 바다 4곳", "바닷가 데이트 코스"],
    story: { ft: "Blue Holiday", tag: "Travel · Editor’s Pick", ct: "가볍게 싸는 바캉스 가방", cards: [["Taste · 2 min", "[ 수박 화채 만들기 ]", "수박은 숟가락으로 동그랗게, 사이다는 먹기 직전에."], ["Care · 2 min", "[ 선크림 바르는 순서 ]", "외출 20분 전 넉넉히, 두세 시간마다 덧바르기."]] },
    spot: { t: "Summer Beach", map: "korea", pill: "Korea · 4 places", desc: "여름 바다 4곳", note: "해수욕장 개장 기간과 안전 수칙은 지자체 공지를 확인해 주세요.",
      rows: [["협재해수욕장", "에메랄드빛 바다와 비양도 풍경", "제주 제주시", "한림읍 협재리"], ["양양 서피비치", "서핑하기 좋은 동해 바다", "강원 양양", "현북면 하조대 일대"], ["해운대해수욕장", "도심 옆 넓은 백사장", "부산 해운대구", "해운대 해변"], ["을왕리해수욕장", "서울에서 가까운 서해 노을 바다", "인천 중구", "을왕동 해변"]],
      pts: [[126.24, 33.39], [128.718, 38.03], [129.16, 35.16], [126.37, 37.45]] },
    date: { t: "Summer Date", ih: "바다를 따라 걷는\n부산 해운대 코스", ip: "아침 바다에서 시작해 해변열차와 노을 전망대로 이어지는 하루 코스예요. 한낮 더위를 피해 실내 점심을 중간에 넣었어요.",
      steps: [["10:00", "[ 해운대해수욕장 ]", "아침 바다에 발 담그기."], ["12:00", "[ 해리단길 ]", "골목 식당에서 점심."], ["14:00", "[ 블루라인파크 ]", "해변열차 타고 바다 구경."], ["17:00", "[ 청사포 ]", "다릿돌전망대에서 노을 보기."]],
      cards: [["Weekend · Summer", "[ 강변 야경 피크닉 ]", "더위가 식은 밤, 강바람 맞으며 늦은 저녁."], ["Night · Summer", "[ 별 보러 가는 밤 ]", "도시 불빛을 벗어나 돗자리 위에 누워 별 세기."]] },
    B: { lead: "한낮 더위가 식은 밤, 강바람을 맞으며 늦은 저녁을 먹는 여름 피크닉이에요.", info: [["When", "7월 주말 · 저녁 8시 이후"], ["Bring", "돗자리, 모기 기피제, 얼린 물병, 작은 랜턴"], ["Tip", "얼린 물병을 함께 넣어 두면 음료도 차갑고 마실 물도 생겨요."]], check: ["저녁 메뉴 정하기", "모기 기피제 챙기기", "강 위 야경 한 장"] },
    C: { lead: "옷은 돌돌 말아 넣고, 수영복과 선크림, 얇은 셔츠 한 장만 챙겨요. 가방이 가벼울수록 여름이 더 멀리까지 갑니다.", parts: [["01", "말기", "옷은 접지 말고 돌돌 말아야 구김도 적고 자리도 덜 차지해요."], ["02", "세 가지", "수영복, 선크림, 얇은 셔츠. 나머지는 여행지에서도 구할 수 있어요."], ["03", "비워 두기", "가방의 3분의 1은 비워 두세요. 돌아올 때 여름이 담겨요."]], quote: "“가방이 가벼울수록\n여름은 더 멀리 가요.”", next: "[ 수박 화채 만들기 → ]" } },
  { // 08 August
    acc: "#36B7A5", motif: "moon", font: "dm-i", nav: ["Letter", "Stories", "Valley", "Night"], v: ["spotSide", "invert02", "invert04"],
    letter: { st: "매미 소리가 잦아들면,\n여름밤이 길게 이어져요.", p: ["8월호는 늦여름 밤의 무드로 만들었어요.\n시원한 계곡물과 수박 한 통, 밤하늘의 별!", "이번 호에서 계곡 명소, 여름밤 데이트 코스 뿐만 아니라\n늦여름을 즐기는 다양한 정보들로 채웠으니 MONTHLY와 여름의 끝을 함께해요!"] },
    toc: ["베란다 캠핑, 아이스티, 여름밤", "계곡 명소 4곳", "여름밤 데이트 코스"],
    story: { ft: "Summer Night", tag: "Mood · Editor’s Pick", ct: "여름밤 베란다 캠핑", cards: [["Taste · 2 min", "[ 집에서 만드는 아이스티 ]", "찬물에 티백을 넣고 냉장고에서 밤새 우리기."], ["Listen · 2 min", "[ 여름밤 플레이리스트 ]", "창문 열고 듣기 좋은 시티팝 열 곡."]] },
    spot: { t: "Cool Valley", map: "korea", pill: "Korea · 4 places", desc: "계곡 명소 4곳", note: "계곡은 비가 온 뒤 물이 갑자기 불어날 수 있어요. 출입 통제 구역과 날씨를 꼭 확인해 주세요.",
      rows: [["가평 용추계곡", "맑은 물이 길게 이어지는 계곡", "경기 가평", "가평읍 승안리"], ["포천 백운계곡", "물가와 식당이 함께 있는 계곡", "경기 포천", "이동면 백운계곡"], ["백담계곡", "설악산 품속의 맑은 계곡", "강원 인제", "백담사 일대"], ["뱀사골", "지리산 깊은 골짜기의 시원한 물", "전북 남원", "산내면 뱀사골"]],
      pts: [[127.47, 37.86], [127.42, 38.07], [128.37, 38.16], [127.62, 35.34]] },
    date: { t: "Night Date", ih: "여름밤을 걷는\n반포 한강 코스", ip: "노을 지는 강변에서 시작해 분수와 다리 위 산책으로 이어지는 저녁 코스예요. 분수 운영 시간은 계절마다 달라서 출발 전 확인해 두면 좋아요.",
      steps: [["18:30", "[ 반포한강공원 ]", "노을 지는 강변 산책."], ["19:30", "[ 세빛섬 ]", "물 위의 섬에서 야경 보기."], ["20:30", "[ 달빛무지개분수 ]", "음악에 맞춰 춤추는 분수."], ["21:30", "[ 잠수교 ]", "강 위를 걸으며 마무리."]],
      cards: [["Weekend · Summer", "[ 계곡 피크닉 ]", "발 담글 수 있는 얕은 물가에 돗자리 펴기."], ["08.15 · Holiday", "[ 늦여름 짧은 여행 ]", "연휴엔 가까운 바다로 1박 2일."]] },
    B: { lead: "발을 담글 수 있는 얕은 물가에 돗자리를 펴고, 수박 한 통과 함께 한낮을 보내는 늦여름 피크닉이에요.", info: [["When", "8월 주말 · 오전 일찍 도착"], ["Bring", "아쿠아슈즈, 돗자리, 수박, 갈아입을 옷"], ["Tip", "비가 온 다음 날은 물이 갑자기 불어날 수 있어요. 출입 통제 구역은 꼭 피하세요."]], check: ["날씨 확인하기", "아쿠아슈즈 챙기기", "물가 그늘 자리 잡기"] },
    C: { lead: "작은 조명 하나와 접이식 의자, 얼음 가득한 아이스티면 베란다가 캠핑장이 돼요. 모기향 하나 잊지 마세요.", parts: [["01", "조명", "천장 불은 끄고 작은 랜턴 하나만. 여름밤은 어두울수록 좋아요."], ["02", "한 잔", "얼음 가득한 아이스티를 큰 병에 담아 두면 밤새 시원해요."], ["03", "소리", "창문 너머 풀벌레 소리에 맞춰 음악은 아주 작게."]], quote: "“불을 끄면\n베란다가 캠핑장이 돼요.”", next: "[ 집에서 만드는 아이스티 → ]" } },
  { // 09 September
    acc: "#C9A227", motif: "reed", font: "serif-i-600", nav: ["Letter", "Stories", "Reed", "Autumn"], v: ["contentsGrid", "labelTop", "featureFirst", "dateStack"],
    letter: { st: "하늘이 높아지는 계절,\n바람에서 가을 냄새가 나요.", p: ["9월호는 초가을의 맑은 하늘로 만들었어요.\n얇은 트렌치코트와 햇사과, 오후의 산책!", "이번 호에서 억새 명소, 가을 소풍 코스 뿐만 아니라\n명절과 환절기를 위한 다양한 정보들로 채웠으니 MONTHLY와 가을을 시작해보세요!"] },
    toc: ["트렌치코트, 햇사과, 명절 선물", "억새 명소 4곳", "가을 소풍 코스"],
    story: { ft: "Autumn Sky", tag: "Wear · Editor’s Pick", ct: "가을의 첫 트렌치코트", cards: [["Make · 2 min", "[ 보자기 선물 포장 ]", "보자기 한 장으로 상자를 감싸고 매듭은 위로."], ["Taste · 2 min", "[ 햇사과 시나몬 구이 ]", "사과를 반으로 갈라 버터와 시나몬을 올려 굽기."]] },
    spot: { t: "Autumn Reed", map: "korea", pill: "Korea · 4 places", desc: "억새 명소 4곳", note: "억새는 보통 9월 말부터 10월에 가장 예뻐요. 방문 전 개화 소식을 확인해 주세요.",
      rows: [["하늘공원", "서울 하늘 아래 은빛 억새밭", "서울 마포구", "월드컵공원 하늘공원"], ["민둥산", "산 정상을 덮은 억새 물결", "강원 정선", "남면 민둥산"], ["황매산", "봄엔 철쭉, 가을엔 억새로 물드는 산", "경남 합천", "가회면 황매산"], ["간월재", "영남알프스의 넓은 억새 평원", "울산 울주", "간월재 일대"]],
      pts: [[126.885, 37.568], [128.70, 37.22], [127.98, 35.49], [129.04, 35.55]] },
    date: { t: "Autumn Date", ih: "하늘을 올려다보는\n하늘공원 · 망원 코스", ip: "억새밭 언덕을 오르고, 강변 노을과 시장 간식으로 마무리하는 가을 오후 코스예요. 언덕 계단이 있으니 편한 신발을 신어 주세요.",
      steps: [["15:00", "[ 하늘공원 ]", "억새밭 사이 계단 오르기."], ["16:30", "[ 억새밭 전망 ]", "서울 하늘과 한강 내려다보기."], ["17:30", "[ 망원한강공원 ]", "노을 보며 잠깐 쉬기."], ["19:00", "[ 망원시장 ]", "시장 간식으로 저녁."]],
      cards: [["Chuseok · Holiday", "[ 보름달 산책 ]", "추석 밤, 가족과 동네 한 바퀴 돌며 달 보기."], ["Weekend · Autumn", "[ 가을 소풍 ]", "김밥 한 줄과 돗자리 들고 가까운 공원으로."]] },
    B: { lead: "추석 밤, 식사를 마치고 가족과 동네를 한 바퀴 걸으며 둥근 달을 올려다보는 짧은 산책이에요.", info: [["When", "추석 당일 저녁 · 달이 뜬 뒤"], ["Bring", "얇은 겉옷, 편한 신발, 소원 하나"], ["Tip", "달은 막 떠올라 낮게 걸려 있을 때 가장 크게 보여요."]], check: ["달 뜨는 시각 확인하기", "가족과 함께 걷기", "소원 하나 빌기"] },
    C: { lead: "베이지 트렌치코트 하나에 흰 셔츠와 데님이면 충분해요. 소매를 한 번 접고 허리끈은 뒤로 묶으면 바람 부는 날에도 단정합니다.", parts: [["01", "기장", "무릎을 살짝 덮는 기장이 가장 오래 입기 좋아요."], ["02", "허리끈", "묶지 않을 땐 뒤로 매듭지어 두면 실루엣이 정리돼요."], ["03", "소매", "소매를 한 번 접어 셔츠 끝을 보이면 가벼워 보여요."]], quote: "“트렌치코트 한 벌로\n가을이 시작돼요.”", next: "[ 보자기 선물 포장 → ]" } },
  { // 10 October
    acc: "#C8562A", motif: "maple", font: "dm", nav: ["Letter", "Stories", "Leaves", "Walk"], v: ["featureFirst", "stepsVertical", "invert03"],
    letter: { st: "단풍이 물드는 동안,\n천천히 책장을 넘겨요.", p: ["10월호는 깊어지는 가을색으로 만들었어요.\n붉은 단풍과 따뜻한 라떼, 읽다 만 소설 한 권!", "이번 호에서 단풍 명소, 가을 산책 코스 뿐만 아니라\n할로윈과 독서의 계절을 위한 다양한 정보들로 채웠으니 MONTHLY와 가을을 즐겨보세요!"] },
    toc: ["가을 책, 라떼, 할로윈 소품", "단풍 명소 4곳", "단풍 산책 코스"],
    story: { ft: "Reading Room", tag: "Book · Editor’s Pick", ct: "가을밤 독서 코너", cards: [["Book · 2 min", "[ 가을에 읽는 소설 다섯 권 ]", "긴 밤에 어울리는, 천천히 읽히는 이야기들."], ["Make · 2 min", "[ 할로윈 호박 랜턴 ]", "작은 호박 속을 파내고 LED 초를 넣어 현관에."]] },
    spot: { t: "Autumn Leaves", map: "korea", pill: "Korea · 4 places", desc: "단풍 명소 4곳", note: "단풍 절정 시기는 지역마다 달라요. 산림청 단풍 예보를 확인해 주세요.",
      rows: [["내장산", "붉게 물드는 단풍 터널", "전북 정읍", "내장사 일대"], ["설악산", "가장 먼저 물드는 가을 산", "강원 속초", "설악동 · 비선대"], ["남이섬", "은행나무와 메타세쿼이아 길", "강원 춘천", "남이섬"], ["창덕궁 후원", "궁궐 안 고요한 단풍 숲", "서울 종로구", "창덕궁 (후원 예약 관람)"]],
      pts: [[126.89, 35.49], [128.49, 38.17], [127.525, 37.79], [126.991, 37.579]] },
    date: { t: "Autumn Walk", ih: "단풍을 따라 걷는\n창덕궁 · 북촌 코스", ip: "궁궐 마당과 후원의 단풍 숲을 지나 한옥 골목으로 이어지는 가을 낮 코스예요. 후원은 예약 관람이라 시간을 먼저 정해 두세요.",
      steps: [["13:00", "[ 창덕궁 ]", "궁궐 마당의 가을 햇살."], ["14:30", "[ 창덕궁 후원 ]", "예약한 시간에 단풍 숲 산책."], ["16:00", "[ 북촌 ]", "한옥 골목 따라 걷기."], ["17:30", "[ 삼청동 ]", "따뜻한 라떼로 마무리."]],
      cards: [["10.31 · Halloween", "[ 할로윈 홈파티 ]", "호박 랜턴과 직접 구운 쿠키로 작은 파티 열기."], ["Weekend · Autumn", "[ 단풍 드라이브 ]", "단풍길 따라 천천히 달리며 창문 조금 열기."]] },
    B: { lead: "호박 랜턴과 직접 구운 쿠키로 집에서 여는 작은 할로윈 파티. 소품 하나씩만 준비해도 분위기가 살아나요.", info: [["When", "10월 31일 · 해 진 뒤 저녁"], ["Bring", "작은 호박, LED 초, 쿠키 틀, 소품 하나씩"], ["Tip", "진짜 촛불 대신 LED 초를 쓰면 호박 안이 타지 않고 오래 밝아요."]], check: ["호박 랜턴 만들기", "쿠키 굽기", "소품 하나 준비하기"] },
    C: { lead: "창가에 의자 하나, 무릎 담요와 스탠드 조명을 두면 집 안에 작은 서재가 생겨요. 이번 달엔 오래 미뤄 둔 소설 한 권부터.", parts: [["01", "자리", "창가 의자 하나를 정해 두면 그곳에 앉는 순간 읽는 시간이 시작돼요."], ["02", "빛", "눈이 편한 따뜻한 색 스탠드를 어깨 뒤에 두세요."], ["03", "습관", "하루 20쪽. 작게 정하면 가을이 끝날 때 한 권이 남아요."]], quote: "“의자 하나와 스탠드 하나,\n그걸로 작은 서재가 돼요.”", next: "[ 가을에 읽는 소설 다섯 권 → ]" } },
  { // 11 November
    acc: "#E0B21B", motif: "ginkgo", font: "serif-i-500", nav: ["Letter", "Stories", "Ginkgo", "Walk"], v: ["storiesSplit", "spotSide", "dateStack", "invert04"],
    letter: { st: "낙엽이 바스락거리는 길,\n니트 한 벌로 계절을 건너요.", p: ["11월호는 늦가을의 차분함으로 만들었어요.\n도톰한 니트와 군고구마, 낙엽 밟는 소리!", "이번 호에서 은행나무 명소, 늦가을 산책 코스 뿐만 아니라\n겨울을 준비하는 다양한 정보들로 채웠으니 MONTHLY와 포근한 11월을 보내보세요!"] },
    toc: ["니트, 군고구마, 겨울 준비", "은행나무 명소 4곳", "늦가을 산책 코스"],
    story: { ft: "Knit Season", tag: "Wear · Editor’s Pick", ct: "오래 입는 니트 한 벌", cards: [["Taste · 2 min", "[ 오븐 군고구마 ]", "200도에서 40분, 뒤집어서 10분 더."], ["Home · 2 min", "[ 겨울맞이 집 정리 ]", "여름 옷은 넣고, 담요와 가습기 꺼내기."]] },
    spot: { t: "Ginkgo Road", map: "korea", pill: "Korea · 4 places", desc: "은행나무 명소 4곳", note: "은행잎은 보통 11월 초중순에 가장 노래요. 방문 전 소식을 확인해 주세요.",
      rows: [["아산 곡교천", "강변 따라 이어지는 노란 터널", "충남 아산", "곡교천 은행나무길"], ["반계리 은행나무", "수백 년을 지켜 온 거대한 은행나무", "강원 원주", "문막읍 반계리"], ["용문사 은행나무", "천 년 넘게 자란 은행나무", "경기 양평", "용문산 용문사"], ["덕수궁 돌담길", "도심 속 노란 은행잎 산책", "서울 중구", "덕수궁 돌담길"]],
      pts: [[127.02, 36.79], [127.84, 37.33], [127.58, 37.55], [126.975, 37.566]] },
    date: { t: "Late Autumn", ih: "낙엽을 밟으며 걷는\n남산 · 해방촌 코스", ip: "낙엽 쌓인 남산 산책로를 오르고, 해방촌 골목에서 노을을 보는 늦가을 오후 코스예요. 해가 빨리 지니 조금 일찍 출발하세요.",
      steps: [["14:00", "[ 남산공원 ]", "낙엽 쌓인 산책로 오르기."], ["15:30", "[ N서울타워 ]", "서울 전경 내려다보기."], ["17:00", "[ 해방촌 ]", "골목 카페에서 노을 보기."], ["18:30", "[ 이태원 ]", "따뜻한 저녁 한 끼."]],
      cards: [["11.11 · Day", "[ 과자 대신 손편지 ]", "작은 과자 한 상자에 짧은 편지 한 장 붙여 건네기."], ["Weekend · Late Autumn", "[ 첫눈 기다리기 ]", "따뜻한 차 한 잔 들고 창밖을 보는 저녁."]] },
    B: { lead: "작은 과자 한 상자에 짧은 편지 한 장을 붙여 건네는 날. 말로 못 한 고마움을 세 줄로 적어 보세요.", info: [["When", "11월 11일 · 하루 중 아무 때나"], ["Bring", "작은 과자 상자, 카드 한 장, 펜"], ["Tip", "편지는 세 줄이면 충분해요. 고마움, 기억 하나, 앞으로의 바람 하나."]], check: ["받을 사람 정하기", "세 줄 편지 쓰기", "직접 건네기"] },
    C: { lead: "울 함량이 높고 짜임이 촘촘한 니트를 골라요. 세탁은 손으로, 말릴 때는 눕혀서. 잘 관리한 니트는 겨울을 몇 번이고 함께 건넙니다.", parts: [["01", "고르기", "빛에 비춰 봤을 때 짜임이 촘촘하고 어깨선이 맞는 것으로."], ["02", "빨기", "미지근한 물에 울 전용 세제로 눌러 빨고, 비틀어 짜지 않아요."], ["03", "말리기", "수건 위에 눕혀서 모양을 잡아 말리면 늘어나지 않아요."]], quote: "“잘 관리한 니트 한 벌이\n겨울을 몇 번이고 건너요.”", next: "[ 오븐 군고구마 → ]" } },
  { // 12 December
    acc: "#C8202F", motif: "snow", font: "dm", nav: ["Letter", "Stories", "Market", "Date"], v: [],
    letter: { st: "첫눈과 오너먼트, 벨벳 리본으로 묶은\n한 해의 마지막 페이지.", p: ["12월호는 화이트 크리스마스 무드로 만들었어요.\n은빛 리본과 유리 오너먼트, 촛불이 일렁이는 거실!", "이번 호에서 크리스마스 마켓 위치, 크리스마스 필수 데이트 코스 뿐만 아니라\n연말에 꼭 해야하는 다양한 정보들로 이뤄져있으니 MONTHLY와 즐거운 연말을 준비해보세요!"] },
    toc: ["은빛 거실, 오너먼트, 선물 포장", "크리스마스 마켓 위치와 기간", "크리스마스 필수 데이트 코스"],
    story: { ft: "Silver Living", tag: "Living · Editor’s Pick", ct: "은빛으로 꾸미는 연말 거실", img: "12-living.jpg", cards: [["Object · 2 min", "[ 유리 오너먼트 고르는 법 ]", "전구 빛을 머금는 투명한 유리, 리본은 한 가지 색으로만.", "12-ornament.jpg"], ["Make · 2 min", "[ 리본 하나로 끝내는 선물 포장 ]", "포장지는 은색 한 장, 리본은 두 번 감아 한 번에 묶기.", "12-gift.jpg"]] },
    spot: { t: "Christmas Market", map: "seoul", pill: "Seoul · 4 places", desc: "크리스마스 마켓 4곳", img: "12-market.jpg", note: "일정은 서울시·주최 측 공지(2026년 11월) 기준이에요. 운영 시간과 세부 프로그램은 방문 전 공식 채널에서 한 번 더 확인해 주세요.",
      rows: [["광화문 마켓", "15m 트리 아래 산타마을 · 무료", "26.12.11 — 27.01.10", "광화문광장 · 세종로공원 일대"], ["서울빛초롱축제", "한지등과 빛 조형물 산책길 · 무료", "26.12.11 — 27.01.31", "청계천 일대 · 청계광장 출발"], ["서울윈터페스티벌 점등식", "빛 퍼레이드 · 시민합창단 · 점등식", "26.12.12 (토) 18:00", "광화문광장 특설무대"], ["로맨틱 한강 크리스마스 마켓", "한강에서 열리는 크리스마스 마켓", "26.12.24 ~", "뚝섬한강공원 청담대교 하부"]],
      pts: [[126.9755, 37.5742], [126.9792, 37.5690], [126.9769, 37.5712], [127.0665, 37.5292]] },
    date: { t: "Christmas Date", ih: "빛을 따라 걷는\n광화문 · 청계천 코스", ip: "해 질 무렵 청계광장에서 시작해 빛초롱 길을 걷고, 광화문 마켓의 큰 트리 아래에서 마무리하는 저녁 코스예요. 걷는 거리 약 2km, 3시간 정도 잡으면 여유 있어요.",
      steps: [["17:30", "[ 청계광장 ]", "빛초롱 산책로 입구에서 출발. 해가 지면 길에 불이 들어와요."], ["18:30", "[ 청계천 빛초롱 ]", "한지등과 빛 조형물을 따라 천천히 걷기."], ["19:30", "[ 광화문 마켓 ]", "15m 트리 아래 산타마을에서 따뜻한 음료 한 잔."], ["20:30", "[ 광화문광장 ]", "미디어파사드를 보며 오늘의 사진 한 장 남기기."]],
      cards: [["12.24 · Christmas Eve", "[ 한강 크리스마스 마켓 ]", "뚝섬한강공원 청담대교 아래 마켓에서 이브 저녁을 보내고, 한강 야경으로 마무리.", "12-date-1224.jpg"], ["12.31 · New Year’s Eve", "[ 광화문 카운트다운 ]", "광화문광장의 미디어파사드와 공연, 불꽃쇼로 새해를 함께 맞이하기.", "12-date-1231.jpg"]] },
    B: { lead: "뚝섬한강공원 청담대교 아래 마켓에서 이브 저녁을 보내고, 한강 야경으로 마무리하는 크리스마스이브 데이트예요.", info: [["When", "12월 24일 · 해 질 무렵부터"], ["Bring", "목도리, 장갑, 핫팩, 따뜻한 음료 컵"], ["Tip", "강바람이 차가워요. 마켓을 둘러본 뒤 실내에서 몸을 한 번 녹이고 야경을 보러 나가세요."]], check: ["운영 시간 확인하기", "따뜻하게 입기", "야경 사진 한 장"] },
    C: { lead: "흰 커튼과 은색 포장지, 키가 다른 촛대 세 개면 충분해요. 조명은 끄고 촛불과 트리 전구만 남겨 두면 거실이 한 장의 연말 카드가 됩니다.", parts: [["01", "흰색", "커튼과 쿠션 커버를 흰색으로 맞추면 은색 소품이 더 빛나요."], ["02", "촛대 셋", "키가 다른 촛대 세 개를 삼각형으로 놓으면 자연스러워요."], ["03", "불빛", "천장 조명은 끄고 촛불과 트리 전구만 남겨 두세요."]], quote: "“불을 끄고 촛불만 남기면\n거실이 연말 카드가 돼요.”", next: "[ 유리 오너먼트 고르는 법 → ]" } },
  ];

  // 사진 파일 이름 규칙 (images/ 폴더): 01-story.jpg 스토리 대표 · 01-card1.jpg / 01-card2.jpg 스토리 카드
  // · 01-spot.jpg 장소 대표 · 01-date.jpg / 01-date2.jpg 데이트 카드 — 파일을 넣으면 바로 보여요
  ISSUE.forEach((D, m) => {
    const P = pad(m);
    D.story.img ||= `${P}-story.jpg`; D.spot.img ||= `${P}-spot.jpg`;
    D.story.cards.forEach((c, k) => { c[3] ||= `${P}-card${k + 1}.jpg`; });
    D.date.cards.forEach((c, k) => { c[3] ||= k ? `${P}-date2.jpg` : `${P}-date.jpg`; });
  });
  const MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const HINTS = ['마우스를 움직이면 빛이 따라 번져요', '마우스를 움직이면 하트가 따라 떠올라요', '새싹이 화면 아래에서 자라나요', '화면을 누르면 바람이 불어 꽃잎이 흩날려요', '초록 잎이 천천히 흔들리며 떨어져요', '마우스 주변에 빗방울 물결이 생겨요', '마우스를 움직이면 물결이 높아져요', '초승달 아래 반딧불이 마우스를 따라와요', '억새가 마우스를 따라 흔들려요', '화면을 누르면 단풍잎이 더 떨어져요', '은행잎이 쌓이고, 스크롤하면 흩어져요', '화면을 누르면 눈이 더 많이 내려요'];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const br = s => esc(s).replace(/\n/g, ' <br>');   // 모바일에서 줄바꿈이 사라져도 띄어쓰기는 남게
  const unbr = s => s.replace(/^\[\s*|\s*\]$/g, '');

  /* ---------- 달별 상징 그래픽 (48×48 라인) ---------- */
  const MOTIF = (() => {
    const rays = [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return `M${(24 + c * 13).toFixed(1)} ${(24 + s * 13).toFixed(1)}L${(24 + c * 19).toFixed(1)} ${(24 + s * 19).toFixed(1)}`; }).join('');
    const petal = a => { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), cx = 24 - 10 * s, cy = 24 - 10 * c, ex = 9 * s, ey = 9 * c;
      return `M${(cx + ex).toFixed(2)} ${(cy + ey).toFixed(2)}A5 9 ${-a} 1 0 ${(cx - ex).toFixed(2)} ${(cy - ey).toFixed(2)}A5 9 ${-a} 1 0 ${(cx + ex).toFixed(2)} ${(cy + ey).toFixed(2)}Z`; };
    return {
      sun: ['M32 24A8 8 0 1 1 16 24A8 8 0 1 1 32 24Z', rays],
      heart: ['M24 40C10 30 4 22 8 14C12 7 20 8 24 15C28 8 36 7 40 14C44 22 38 30 24 40Z'],
      sprout: ['M24 44V22', 'M24 30C16 30 11 24 11 17C19 17 24 22 24 30Z', 'M24 25C32 25 37 19 37 12C29 12 24 17 24 25Z'],
      blossom: [0, 72, 144, 216, 288].map(petal).concat(['M26.5 24A2.5 2.5 0 1 1 21.5 24A2.5 2.5 0 1 1 26.5 24Z']),
      leaf: ['M24 42C10 34 10 15 24 6C38 15 38 34 24 42Z', 'M24 42V14'],
      drop: ['M24 6C24 6 12 22 12 30A12 12 0 0 0 36 30C36 22 24 6 24 6Z'],
      wave: ['M4 22Q14 12 24 22T44 22', 'M4 32Q14 22 24 32T44 32'],
      moon: ['M30 8A16 16 0 1 0 40 32A12 12 0 1 1 30 8Z'],
      reed: ['M20 44C20 30 22 18 30 6', 'M28 44C28 34 30 26 38 18', 'M30 6C26 10 24 13 25 17', 'M38 18C34 20 32 23 33 26'],
      maple: ['M24 5L29 17L41 15L33 25L37 37L24 31L11 37L15 25L7 15L19 17Z', 'M24 31V44'],
      ginkgo: ['M24 42V28', 'M24 28C12 26 6 16 8 8C16 12 20 10 24 6C28 10 32 12 40 8C42 16 36 26 24 28Z'],
      snow: ['M24 4V44M7 14L41 34M41 14L7 34', 'M19 8L24 12L29 8M19 40L24 36L29 40'],
    };
  })();
  const icon = (k, cls = '') => `<svg class="motif ${cls}" viewBox="0 0 48 48" aria-hidden="true">${MOTIF[k].map(d => `<path d="${d}"/>`).join('')}</svg>`;
  const phHTML = (label, m) => `${icon(ISSUE[m].motif)}<span>Photo · ${esc(label)}</span>`;
  // 사진 파일이 images/ 폴더에 있으면 보이고, 아직 없으면 상징 그래픽 칸으로 보여요
  const pic = (src, label, m, cls = '') => src
    ? `<div class="is-img ${cls}"><img src="./images/${src}" alt="${esc(label)}" decoding="async" data-m="${m}" onerror="window.__ph(this)"></div>`
    : `<div class="is-img ph ${cls}" role="img" aria-label="${esc(label)} 사진 자리">${phHTML(label, m)}</div>`;
  window.__ph = img => { const box = img.parentElement; if (!box) return; box.classList.add('ph'); box.setAttribute('role', 'img'); box.setAttribute('aria-label', img.alt + ' 사진 자리'); box.innerHTML = phHTML(img.alt, +img.dataset.m); };
  const lum = h => { const n = parseInt(h.slice(1), 16); return (.2126 * (n >> 16 & 255) + .7152 * (n >> 8 & 255) + .0722 * (n & 255)) / 255; };
  function preloadIssue(m) {
    const D = ISSUE[m];
    [D.story.img, D.spot.img, ...D.story.cards.map(c => c[3]), ...D.date.cards.map(c => c[3])].filter(Boolean).forEach(s => { const i = new Image(); i.decoding = 'async'; i.src = './images/' + s; });
  }

  const issue = $('#issue'), isHd = $('#isHd'), isBody = $('#isBody');
  let issueOpen = false, revealIO = null, curIssue = 0;

  /* ---------- 이슈 그리기 ---------- */
  function renderIssue(m) {
    curIssue = m;
    const D = ISSUE[m], P = pad(m), nm = MONTHS[m], nx = (m + 1) % 12, pv = (m + 11) % 12;
    [...issue.classList].filter(c => /^v-|^tf-/.test(c)).forEach(c => issue.classList.remove(c));
    D.v.forEach(v => issue.classList.add('v-' + v)); issue.classList.add('tf-' + D.font);
    issue.classList.toggle('has-video', !!VIDEOS[m]);
    issue.style.setProperty('--acc', D.acc);
    issue.style.setProperty('--on-acc', lum(D.acc) > .55 ? '#0A0A0A' : '#FFFFFF');
    issue.setAttribute('aria-label', `MONTHLY ${KO[m]}호`);
    $('#isSub').textContent = `ISSUE ${P} — ${nm.toUpperCase()}`;
    const ids = ['is-letter', 'is-stories', 'is-spot', 'is-date'];
    $('#isNav').innerHTML = D.nav.map((n, i) => `<a href="#${ids[i]}" data-jump>${n}</a>`).join(', ');
    $('#isVol').textContent = `Vol.${P}`;
    $('#isMotif').innerHTML = D.noIcon ? '' : icon(D.motif);
    $('#isHint').textContent = HINTS[m];
    const inv = n => D.v.includes('invert' + n) ? ' inv' : '';
    const lab = (no, label) => `<div class="is-label">${D.noIcon ? '' : icon(D.motif, 'lab-motif')}<span>${no}</span><span>${label}</span></div>`;
    const bt = t => `<div class="is-bt rv"><span>[</span><h3 class="roll" data-roll="${esc(t)}">${esc(t)}</h3><span>]</span></div>`;
    const card = (c, bk) => `<article class="is-card rv">${pic(c[3], unbr(c[1]), m, 'is-img-32')}<div class="is-card-txt"><p class="is-meta">${esc(c[0])}</p><h4>${esc(c[1])}</h4><p>${esc(c[2])}</p><button class="bk-add" data-bk="${bk}" aria-pressed="false"><span class="bk-lab">Bucket +</span></button></div></article>`;
    const toc = [["Editor’s Letter", '이번 달 에디터의 편지', 'is-letter'], ['Stories', D.toc[0], 'is-stories'], [D.spot.t, D.toc[1], 'is-spot'], [D.date.t, D.toc[2], 'is-date'], ['Archive', '1월부터 12월까지 지난 호', 'is-archive'], ['Newsletter', '다음 달 이슈 받아보기', 'is-newsletter']];
    const dc = D.date.cards;
    isBody.innerHTML = `
      <section class="is-sec is-sec-letter" id="is-letter">${lab('01', 'Editor’s Letter')}
        <div class="is-content">
          <h3 class="is-statement rv">${br(D.letter.st)}</h3>
          <div class="is-letter rv"><div class="is-letter-body">${D.letter.p.map(p => `<p>${br(p)}</p>`).join('')}</div><p class="is-sign">— 에디터 윤수아</p></div>
        </div></section>
      <section class="is-sec" id="is-contents">${lab('00', 'Contents')}
        <ol class="is-content is-toc">${toc.map((t, i) => `<li class="rv"><a href="#${t[2]}" data-jump><b>${esc(t[0])}</b><span>${esc(t[1])}</span><i>[ 0${i + 1} ]</i></a></li>`).join('')}</ol></section>
      <section class="is-sec${inv('02')}" id="is-stories">${lab('02', 'Stories')}
        <div class="is-content">
          ${bt(D.story.ft)}
          <figure class="is-feature rv">${pic(D.story.img, D.story.ct, m)}<button class="is-pill" data-depth="C"><span>${esc(D.story.tag)}</span><span>Discover <span class="plus">+</span></span></button></figure>
          <div class="is-two-col is-cap rv"><h4>${esc(D.story.ct)}</h4><p>${esc(D.C.lead)} <span class="muted">3분 읽기</span></p></div>
          <div class="is-cards">${D.story.cards.map((c, i) => card(c, `${m}-c${i}`)).join('')}</div>
        </div></section>
      <section class="is-sec${inv('03')}" id="is-spot">${lab('03', D.spot.t)}
        <div class="is-content">
          ${bt(D.spot.t)}
          <div class="is-spot">
            <figure class="is-feature rv">${pic(D.spot.img, D.spot.desc, m)}<button class="is-pill" data-depth="A"><span>${esc(D.spot.pill)}</span><span>Map <span class="plus">+</span></span></button></figure>
            <ol class="is-list">${D.spot.rows.map((r, i) => `<li class="rv" role="button" tabindex="0" data-depth="A" data-pin="${i}" aria-label="${esc(r[0])} 지도에서 보기"><i>[ 0${i + 1} ]</i><div><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div><div class="is-info"><b>${esc(r[2])}</b><span>${esc(r[3])}</span></div><button class="bk-add sm" data-bk="${m}-s${i}" aria-pressed="false" aria-label="${esc(r[0])} 버킷리스트에 담기"><span class="bk-lab">Bucket +</span></button></li>`).join('')}</ol>
          </div>
          <p class="is-note rv">${esc(D.spot.note)}</p>
        </div></section>
      <section class="is-sec${inv('04')}" id="is-date">${lab('04', D.date.t)}
        <div class="is-content">
          ${bt(D.date.t)}
          <div class="is-two-col rv"><h4>${br(D.date.ih)}</h4><p>${esc(D.date.ip)}</p></div>
          <ol class="is-steps">${D.date.steps.map(s => `<li class="rv"><b>${esc(s[0])}</b><span>${esc(s[1])}</span><p>${esc(s[2])}</p></li>`).join('')}</ol>
          <div class="is-cards">
            <article class="is-card is-click rv" role="button" tabindex="0" data-depth="B" aria-label="${esc(unbr(dc[0][1]))} 자세히 보기">${pic(dc[0][3], unbr(dc[0][1]), m, 'is-img-32')}<div class="is-card-txt"><p class="is-meta">${esc(dc[0][0])} <em>· 자세히 보기 +</em></p><h4>${esc(dc[0][1])}</h4><p>${esc(dc[0][2])}</p><button class="bk-add" data-bk="${m}-d0" aria-pressed="false"><span class="bk-lab">Bucket +</span></button></div></article>
            ${card(dc[1], `${m}-d1`)}
          </div>
        </div></section>
      <section class="is-sec" id="is-archive">${lab('05', 'Archive')}
        <div class="is-content">
          <ol class="is-archive">${MONTHS.map((n, i) => `<li class="rv"><button data-issue="${i}" class="${i === m ? 'is-cur' : ''}"><small>${pad(i)}</small><span>${i === m ? `[ ${n} ]` : n}</span></button></li>`).join('')}</ol>
          <div class="is-archive-foot rv"><span class="muted">2026년 열두 달의 이슈</span><button data-close>All Issues →</button></div>
        </div></section>
      <section class="is-sec${inv('06')}" id="is-newsletter">${lab('06', 'Newsletter')}
        <div class="is-content">
          <h3 class="is-big rv">다음 달 이슈를<br>메일로 받아 보세요</h3>
          <form class="is-form rv" id="isForm" novalidate>
            <label class="sr" for="isEmail">이메일 주소</label>
            <input id="isEmail" type="email" placeholder="이메일 주소" autocomplete="email">
            <button class="is-pill is-pill-inline" type="submit"><span>Next Issue · <span class="dd-month-long">January</span> <span class="dd-m">D-00</span></span><span>Subscribe <span class="plus">+</span></span></button>
          </form>
        </div></section>
      <nav class="is-nav" aria-label="이슈 이동">
        <button data-issue="${pv}">[ ← ${MONTHS[pv]} ]</button>
        <span class="muted">${pad(pv)} · ${P} · ${pad(nx)}</span>
        <button data-issue="${nx}">[ ${MONTHS[nx]} → ]</button>
      </nav>
      <footer class="is-foot">
        <div class="is-foot-links"><a href="#is-top" data-jump>Back to top ↑</a><span>Instagram</span><span>monthly@newsletter.kr</span><span>Photos · Unsplash, Videos · Pexels</span><span>© 2026 MONTHLY</span></div>
        <p class="is-foot-logo" id="isFootLogo">MONTHLY</p>
      </footer>`;
    dday();
    $('#isForm').addEventListener('submit', e => {
      e.preventDefault();
      const v = $('#isEmail').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { toast('이메일 주소를 다시 확인해 주세요'); $('#isEmail').focus(); return; }
      $('#isEmail').value = ''; toast(`구독 신청이 완료됐어요. ${KO[(m + 1) % 12]}호에서 만나요!`);
    });
    const t = $('#isTitle'); t.innerHTML = ''; roll(t, nm, 1);
    fitIssueTitle();
    if (typeof bkSync === 'function') bkSync();
    fitFootLogo();
  }

  // 월 이름이 길거나 서체가 넓으면(November · Playfair 등) 괄호 사이에 들어가게 줄이기
  function fitIssueTitle() {
    const row = issue.querySelector('.is-title-row'), t = $('#isTitle'); if (!row || !t) return;
    row.style.fontSize = '';
    const avail = row.clientWidth - 2 * row.querySelector('.is-br').offsetWidth - 24, w = t.scrollWidth;
    if (w > avail && w > 0) row.style.fontSize = (parseFloat(getComputedStyle(row).fontSize) * avail / w).toFixed(1) + 'px';
  }
  function fitFootLogo() {
    const el = $('#isFootLogo'); if (!el) return; el.style.fontSize = '100px';
    const ps = getComputedStyle(el.parentElement);
    el.style.fontSize = (100 * (el.parentElement.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight)) / el.scrollWidth).toFixed(2) + 'px';
  }
  // 화면에 들어오면 등장 — 사진은 다 불러온 뒤에 열려서 회색 상자가 먼저 보이지 않게
  function setupReveal() {
    if (revealIO) revealIO.disconnect();
    revealIO = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target; revealIO.unobserve(el);
      const show = () => { el.classList.add('in'); const r = el.querySelector('[data-roll]'); if (r && !reduce) { r.innerHTML = ''; roll(r, r.dataset.roll, 1); } };
      const img = el.querySelector('img');
      if (img && !img.complete) Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 1500))]).then(show); else show();
    }), { root: issue, threshold: .12, rootMargin: '0px 0px 12% 0px' });
    issue.querySelectorAll('.rv').forEach(el => revealIO.observe(el));
  }
  function openIssue() {
    if (issueOpen || busy) return;
    issueOpen = true;
    renderIssue(cur);
    issue.hidden = false; issue.scrollTop = 0; isHd.classList.remove('solid');
    body.classList.add('issue-open');
    nextFrame(() => { issue.classList.add('on'); fitFootLogo(); setupReveal(); fx.start(cur); });
    history.replaceState(null, '', `#${pad(cur)}-issue`);
    document.title = `MONTHLY — Issue ${pad(cur)} · ${MONTHS[cur]}`;
  }
  function closeIssue(toMonth) {
    if (!issueOpen) return;
    closeDepth(true);
    issue.classList.remove('on'); body.classList.remove('issue-open'); fx.stop();
    setTimeout(() => { issue.hidden = true; issueOpen = false; }, reduce ? 0 : 1050);
    if (toMonth != null && toMonth !== cur) { const d = toMonth > cur ? 1 : -1; cur = toMonth; setTimeout(() => render(d), 350); }
    else { document.title = `MONTHLY — ${MONTHS[cur]}`; history.replaceState(null, '', '#' + pad(cur)); }
  }
  // 이슈 안에서 다른 달로 이동 (아카이브 · 지난 호 / 다음 호)
  function switchIssue(m) {
    if (m === curIssue) { jump('is-top'); return; }
    const d = m > curIssue ? 1 : -1;
    issue.classList.add('swap');
    setTimeout(() => {
      cur = m; render(d);
      renderIssue(m); issue.scrollTop = 0; isHd.classList.remove('solid');
      setupReveal(); fx.start(m);
      history.replaceState(null, '', `#${pad(m)}-issue`); document.title = `MONTHLY — Issue ${pad(m)} · ${MONTHS[m]}`;
      issue.classList.remove('swap');
    }, reduce ? 0 : 420);
  }
  function jump(id) {
    const el = document.getElementById(id); if (!el) return;
    const top = el.getBoundingClientRect().top - issue.getBoundingClientRect().top + issue.scrollTop;
    issue.scrollTo({ top: Math.max(0, top - (id === 'is-top' ? 0 : 90)), behavior: reduce ? 'auto' : 'smooth' });
  }

  /* ---------- 상세 화면: A 지도 · B 데이트 · C 스토리 ---------- */
  const depth = $('#depth'), dpView = $('#dpView'), dpCrumb = $('#dpCrumb');
  let dpStack = [];
  const depthOpen = () => dpStack.length > 0;
  function openDepth(kind, opt = {}) { dpStack.push({ kind, opt }); showDepth(); }
  function closeDepth(all) {
    if (all) dpStack = []; else dpStack.pop();
    if (dpStack.length) { showDepth(); return; }
    depth.classList.remove('on');
    setTimeout(() => { if (!dpStack.length) depth.hidden = true; }, reduce ? 0 : 600);
  }
  function showDepth() {
    const { kind, opt } = dpStack[dpStack.length - 1], m = curIssue, D = ISSUE[m], P = pad(m);
    const crumbs = { A: `03 ${D.spot.t}  /  Map`, B: `04 ${D.date.t}  /  ${unbr(D.date.cards[0][1])}`, C: `02 Stories  /  ${D.story.ft}` };
    dpCrumb.textContent = `Issue ${P} — ${MONTHS[m]}  /  ${crumbs[kind]}`;
    depth.style.setProperty('--acc', D.acc); depth.style.setProperty('--on-acc', lum(D.acc) > .55 ? '#0A0A0A' : '#FFFFFF');
    depth.setAttribute('aria-label', `${KO[m]}호 ${kind === 'A' ? D.spot.desc + ' 지도' : kind === 'B' ? unbr(D.date.cards[0][1]) : D.story.ct}`);
    const paint = () => {
      dpView.innerHTML = kind === 'A' ? depthMap(m, opt.pin || 0) : kind === 'B' ? depthDate(m) : depthStory(m);
      dpView.dataset.kind = kind; depth.scrollTop = 0;
      if (kind === 'A') layoutPins();
      if (kind === 'B') restoreChecks(m);
      bkSync();
    };
    if (depth.hidden) { paint(); depth.hidden = false; nextFrame(() => depth.classList.add('on')); }
    else { dpView.classList.add('swap'); setTimeout(() => { paint(); dpView.classList.remove('swap'); }, reduce ? 0 : 220); }
    setTimeout(() => depth.querySelector('.dp-close')?.focus({ preventScroll: true }), 50);
  }

  // 약도 (경위도 → 화면 좌표). 실제 지도가 아니라 위치를 보여 주는 단순한 약도예요.
  // 남한 행정구역 경계(통계청 2013, southkorea-maps 공개 데이터)를 단순화한 윤곽선 — [경도,위도] 문자열 목록
  const KR = ["126.783,33.564 126.830,33.557 126.860,33.524 126.904,33.523 126.918,33.498 126.907,33.484 126.915,33.470 126.938,33.471 126.942,33.459 126.929,33.449 126.909,33.388 126.875,33.368 126.838,33.305 126.781,33.303 126.747,33.275 126.661,33.268 126.600,33.233 126.523,33.237 126.472,33.219 126.452,33.237 126.433,33.229 126.415,33.241 126.387,33.228 126.322,33.235 126.274,33.191 126.234,33.231 126.184,33.256 126.161,33.289 126.169,33.343 126.262,33.414 126.262,33.431 126.307,33.448 126.310,33.463 126.495,33.518 126.635,33.535 126.646,33.553","128.239,34.648 128.268,34.643 128.279,34.616 128.245,34.620 128.226,34.633","128.486,34.813 128.511,34.764 128.474,34.758 128.462,34.785","128.239,34.837 128.266,34.815 128.249,34.797 128.216,34.804 128.202,34.820","128.036,34.916 128.039,34.895 128.069,34.867 128.066,34.827 128.027,34.843 127.989,34.833 127.971,34.840 127.964,34.867 128.009,34.916","127.898,34.943 127.920,34.937 127.932,34.911 127.901,34.869 127.957,34.802 127.992,34.830 128.063,34.819 128.059,34.742 128.028,34.716 127.958,34.706 127.948,34.730 127.951,34.774 127.906,34.763 127.915,34.733 127.889,34.719 127.838,34.747 127.854,34.766 127.809,34.854 127.873,34.939","128.682,35.037 128.715,35.029 128.724,35.015 128.705,35.003 128.698,34.976 128.730,34.944 128.726,34.912 128.698,34.886 128.717,34.872 128.737,34.888 128.746,34.865 128.704,34.837 128.743,34.789 128.712,34.791 128.711,34.809 128.676,34.810 128.677,34.783 128.641,34.760 128.655,34.740 128.686,34.735 128.626,34.729 128.635,34.716 128.612,34.698 128.582,34.713 128.608,34.732 128.579,34.738 128.540,34.785 128.587,34.799 128.580,34.851 128.519,34.805 128.504,34.830 128.484,34.837 128.474,34.874 128.529,34.921 128.550,34.905 128.585,34.911 128.614,34.898 128.588,34.943 128.649,34.960 128.652,34.976 128.624,34.983 128.633,35.006 128.649,35.015 128.655,34.985","128.373,35.608 128.434,35.620 128.449,35.635 128.507,35.636 128.511,35.672 128.529,35.679 128.539,35.621 128.609,35.577 128.660,35.595 128.789,35.563 128.803,35.585 128.856,35.594 128.875,35.618 128.914,35.635 128.984,35.605 129.006,35.617 129.023,35.612 129.022,35.581 128.973,35.558 128.997,35.526 129.109,35.492 129.142,35.446 129.180,35.429 129.199,35.436 129.222,35.406 129.196,35.358 129.177,35.348 129.151,35.361 129.114,35.306 129.015,35.270 129.000,35.231 128.886,35.211 128.873,35.199 128.884,35.179 128.868,35.164 128.796,35.155 128.834,35.126 128.844,35.104 128.804,35.086 128.781,35.099 128.735,35.089 128.705,35.102 128.691,35.147 128.665,35.127 128.637,35.146 128.616,35.142 128.588,35.207 128.567,35.181 128.603,35.130 128.605,35.101 128.639,35.065 128.580,35.048 128.536,35.109 128.521,35.094 128.491,35.104 128.470,35.094 128.464,35.068 128.383,35.046 128.391,35.032 128.447,35.048 128.450,35.067 128.485,35.061 128.474,35.038 128.505,35.011 128.465,34.984 128.441,34.991 128.423,34.892 128.434,34.874 128.453,34.912 128.471,34.884 128.454,34.843 128.425,34.830 128.444,34.824 128.438,34.776 128.409,34.759 128.379,34.792 128.381,34.812 128.341,34.825 128.361,34.837 128.378,34.823 128.380,34.849 128.396,34.861 128.377,34.878 128.366,34.867 128.301,34.899 128.358,34.906 128.336,34.941 128.302,34.933 128.303,34.909 128.285,34.901 128.268,34.910 128.272,34.931 128.243,34.941 128.198,34.934 128.205,34.891 128.124,34.901 128.057,34.925 128.032,34.953 128.054,34.975 128.041,34.998 128.052,35.013 128.028,35.030 128.010,35.021 128.018,34.989 127.985,34.975 127.963,34.985 127.950,34.974 127.930,35.010 127.906,34.955 127.787,34.937 127.767,34.970 127.789,35.014 127.771,35.047 127.697,35.100 127.697,35.127 127.624,35.185 127.612,35.259 127.598,35.265 127.580,35.306 127.623,35.329 127.612,35.363 127.664,35.414 127.669,35.445 127.638,35.459 127.639,35.475 127.655,35.483 127.626,35.531 127.590,35.562 127.630,35.615 127.622,35.639 127.663,35.707 127.664,35.756 127.722,35.794 127.748,35.840 127.774,35.836 127.843,35.864 127.854,35.887 127.890,35.912 127.887,35.890 127.918,35.889 127.935,35.853 127.988,35.854 128.014,35.826 128.073,35.838 128.126,35.819 128.131,35.786 128.155,35.783 128.204,35.720 128.204,35.681 128.166,35.670 128.166,35.650 128.238,35.638 128.246,35.653 128.263,35.640 128.308,35.652 128.357,35.639","129.452,35.648 129.356,35.677 129.305,35.645 129.263,35.651 129.256,35.698 129.210,35.718 129.163,35.712 129.148,35.722 129.138,35.709 129.091,35.699 129.072,35.678 129.076,35.637 129.050,35.647 128.984,35.605 128.914,35.635 128.875,35.618 128.856,35.594 128.803,35.585 128.789,35.563 128.660,35.595 128.609,35.577 128.587,35.583 128.539,35.621 128.529,35.679 128.546,35.716 128.582,35.736 128.619,35.734 128.612,35.722 128.625,35.700 128.686,35.719 128.698,35.755 128.685,35.787 128.719,35.803 128.711,35.824 128.754,35.854 128.765,35.881 128.759,35.912 128.741,35.925 128.748,35.968 128.728,36.002 128.693,36.012 128.620,36.003 128.592,35.976 128.558,35.968 128.529,35.973 128.537,35.937 128.495,35.893 128.470,35.904 128.478,35.933 128.420,35.918 128.388,35.862 128.392,35.847 128.425,35.848 128.480,35.824 128.471,35.805 128.422,35.806 128.389,35.760 128.395,35.743 128.435,35.722 128.435,35.700 128.420,35.690 128.353,35.700 128.358,35.678 128.405,35.639 128.388,35.609 128.373,35.608 128.357,35.639 128.308,35.652 128.263,35.640 128.246,35.653 128.238,35.638 128.166,35.650 128.166,35.670 128.204,35.681 128.204,35.720 128.155,35.783 128.131,35.786 128.126,35.819 128.073,35.838 128.014,35.826 127.988,35.854 127.935,35.853 127.918,35.889 127.887,35.890 127.884,35.925 127.911,35.938 127.897,35.982 127.878,35.994 127.879,36.019 127.919,36.051 127.938,36.048 127.964,36.065 127.969,36.115 127.989,36.126 127.998,36.150 127.978,36.185 127.988,36.197 128.016,36.206 128.041,36.191 128.055,36.198 128.032,36.237 128.049,36.254 128.012,36.269 127.970,36.248 127.894,36.289 127.882,36.272 127.853,36.273 127.843,36.307 127.893,36.354 127.875,36.434 127.883,36.478 127.909,36.505 127.903,36.522 127.876,36.535 127.864,36.565 127.826,36.568 127.800,36.588 127.826,36.610 127.852,36.610 127.850,36.630 127.865,36.632 127.876,36.652 127.892,36.627 127.934,36.615 127.934,36.662 127.890,36.688 127.934,36.690 127.963,36.734 127.989,36.715 128.024,36.723 128.074,36.704 128.071,36.719 128.035,36.745 128.061,36.813 128.109,36.803 128.142,36.831 128.221,36.812 128.216,36.846 128.236,36.845 128.244,36.870 128.285,36.854 128.323,36.812 128.369,36.798 128.384,36.811 128.423,36.809 128.451,36.846 128.450,36.862 128.427,36.874 128.444,36.925 128.517,36.984 128.547,36.990 128.586,37.041 128.633,37.036 128.654,37.063 128.754,37.026 128.764,37.032 128.754,37.055 128.787,37.085 128.829,37.075 128.849,37.049 128.898,37.042 128.925,37.089 128.947,37.092 128.963,37.075 128.985,37.081 129.067,37.065 129.079,37.090 129.098,37.098 129.197,37.038 129.235,37.042 129.228,37.071 129.274,37.114 129.297,37.112 129.342,37.142 129.366,37.144 129.384,37.117 129.382,37.097 129.430,37.061 129.413,37.021 129.421,37.003 129.411,36.977 129.422,36.948 129.418,36.886 129.481,36.765 129.470,36.755 129.479,36.696 129.440,36.667 129.415,36.620 129.413,36.592 129.443,36.549 129.449,36.500 129.437,36.480 129.439,36.426 129.382,36.330 129.377,36.286 129.375,36.252 129.387,36.237 129.379,36.187 129.402,36.162 129.400,36.132 129.443,36.097 129.379,36.047 129.386,36.027 129.454,35.989 129.505,36.023 129.549,36.082 129.572,36.074 129.586,36.017 129.521,35.924 129.530,35.861 129.517,35.813 129.494,35.784 129.478,35.683","130.908,37.546 130.921,37.511 130.916,37.479 130.866,37.457 130.803,37.481 130.806,37.500 130.794,37.510","125.097,34.094 125.113,34.092 125.148,34.049 125.137,34.043 125.096,34.066","126.551,34.176 126.586,34.167 126.579,34.141 126.527,34.118 126.507,34.134 126.517,34.167","126.663,34.192 126.684,34.182 126.671,34.160 126.683,34.136 126.665,34.108 126.636,34.125 126.629,34.142 126.650,34.165 126.636,34.176 126.652,34.197","126.894,34.213 126.927,34.171 126.918,34.151 126.886,34.148 126.849,34.171 126.874,34.207","126.570,34.231 126.617,34.213 126.627,34.200 126.612,34.193 126.619,34.177 126.589,34.169 126.550,34.186","126.042,34.316 126.057,34.301 126.082,34.305 126.097,34.274 126.056,34.271 126.030,34.280 126.023,34.300","126.988,34.337 127.017,34.329 127.005,34.311 126.974,34.298 126.959,34.326","126.842,34.350 126.900,34.329 126.886,34.307 126.869,34.312 126.847,34.295 126.834,34.320 126.782,34.324 126.790,34.344 126.805,34.330","127.037,34.373 127.056,34.358 127.093,34.355 127.099,34.332 127.085,34.333 127.052,34.326 127.009,34.355 127.013,34.373","126.687,34.399 126.734,34.373 126.751,34.318 126.773,34.310 126.762,34.289 126.734,34.284 126.696,34.289 126.651,34.330 126.641,34.379","126.947,34.409 126.953,34.399 126.920,34.353 126.866,34.370 126.874,34.392 126.906,34.399 126.933,34.387","126.837,34.439 126.868,34.387 126.793,34.377 126.775,34.351 126.767,34.357 126.777,34.378 126.757,34.383 126.766,34.403 126.790,34.430","127.050,34.454 127.068,34.448 127.077,34.426 127.069,34.401 127.038,34.421 127.034,34.446","127.466,34.469 127.509,34.465 127.539,34.445 127.537,34.426 127.495,34.409 127.493,34.430 127.457,34.452","127.225,34.490 127.237,34.472 127.215,34.429 127.127,34.428 127.100,34.463 127.127,34.486 127.139,34.470 127.190,34.491","127.461,34.543 127.481,34.533 127.464,34.507 127.493,34.505 127.504,34.492 127.454,34.476 127.446,34.494 127.461,34.500 127.436,34.516","127.743,34.550 127.759,34.549 127.799,34.490 127.774,34.484 127.728,34.513 127.716,34.536","126.253,34.586 126.306,34.568 126.309,34.549 126.340,34.543 126.384,34.502 126.360,34.453 126.368,34.440 126.317,34.402 126.267,34.394 126.265,34.376 126.175,34.350 126.137,34.357 126.136,34.371 126.116,34.378 126.091,34.415 126.147,34.473 126.175,34.482 126.180,34.499 126.227,34.532 126.257,34.534 126.263,34.545 126.243,34.566","126.070,34.632 126.113,34.586 126.098,34.571 126.104,34.552 126.050,34.526 126.048,34.562 126.067,34.558 126.082,34.575 126.065,34.606 126.050,34.605 126.051,34.626","126.051,34.656 126.039,34.612 126.067,34.581 126.057,34.564 126.021,34.561 126.012,34.628","126.149,34.671 126.186,34.659 126.193,34.629 126.164,34.613 126.130,34.617 126.110,34.643 126.119,34.661","125.444,34.697 125.467,34.690 125.417,34.635 125.416,34.619 125.387,34.640 125.400,34.674 125.415,34.695","127.751,34.731 127.788,34.714 127.793,34.699 127.779,34.678 127.797,34.658 127.794,34.608 127.808,34.587 127.788,34.582 127.752,34.589 127.712,34.620 127.726,34.653 127.760,34.686","125.971,34.727 126.017,34.707 126.010,34.681 125.968,34.653 125.918,34.674 125.917,34.707 125.944,34.711 125.963,34.734","126.083,34.776 126.126,34.773 126.196,34.729 126.198,34.716 126.147,34.683 126.122,34.680 126.070,34.714 126.082,34.750 126.070,34.769","125.999,34.802 126.001,34.757 125.944,34.750 125.953,34.731 125.944,34.718 125.921,34.711 125.896,34.723 125.891,34.762","126.172,34.800 126.177,34.759 126.102,34.775 126.102,34.789 126.135,34.797 126.158,34.820","126.117,34.880 126.140,34.872 126.153,34.842 126.116,34.823 126.122,34.800 126.103,34.794 126.060,34.846 126.084,34.856 126.105,34.848","127.720,34.896 127.748,34.888 127.749,34.870 127.720,34.865 127.694,34.882","126.298,34.919 126.338,34.906 126.345,34.891 126.327,34.887 126.327,34.858 126.359,34.861 126.374,34.844 126.360,34.812 126.334,34.816 126.341,34.835 126.336,34.845 126.279,34.853 126.257,34.837 126.230,34.847 126.284,34.864 126.304,34.890 126.283,34.907","126.065,34.933 126.094,34.920 126.106,34.898 126.087,34.861 126.052,34.850 125.999,34.862 125.991,34.874 126.016,34.910 126.060,34.917","127.739,34.944 127.741,34.929 127.767,34.929 127.787,34.912 127.787,34.883 127.763,34.890 127.761,34.903 127.706,34.909 127.727,34.945","126.217,34.983 126.233,34.977 126.197,34.912 126.190,34.943","126.136,35.024 126.174,35.012 126.190,34.983 126.177,34.943 126.160,34.935 126.125,34.948 126.137,34.964 126.135,34.998 126.100,34.998","126.149,35.055 126.203,35.035 126.198,35.022 126.151,35.031 126.135,35.048","126.164,35.141 126.130,35.113 126.121,35.058 126.093,35.049 126.075,35.057 126.050,35.058 126.050,35.099 126.087,35.109 126.120,35.140","127.580,35.306 127.598,35.265 127.612,35.259 127.624,35.185 127.697,35.127 127.697,35.100 127.771,35.047 127.789,35.014 127.763,34.963 127.642,34.883 127.620,34.913 127.593,34.916 127.616,34.889 127.592,34.872 127.645,34.827 127.701,34.856 127.777,34.857 127.772,34.809 127.747,34.773 127.752,34.733 127.706,34.717 127.660,34.752 127.626,34.698 127.642,34.643 127.572,34.640 127.554,34.659 127.553,34.686 127.592,34.755 127.559,34.804 127.526,34.807 127.540,34.829 127.517,34.875 127.475,34.842 127.403,34.822 127.422,34.808 127.397,34.793 127.389,34.776 127.403,34.764 127.399,34.754 127.375,34.738 127.393,34.708 127.454,34.692 127.452,34.668 127.480,34.669 127.476,34.652 127.489,34.649 127.508,34.589 127.489,34.575 127.447,34.573 127.414,34.587 127.396,34.578 127.410,34.558 127.436,34.549 127.403,34.501 127.332,34.470 127.341,34.442 127.324,34.438 127.270,34.479 127.285,34.494 127.259,34.516 127.212,34.517 127.196,34.529 127.138,34.520 127.114,34.544 127.115,34.556 127.174,34.592 127.175,34.624 127.202,34.645 127.210,34.626 127.230,34.640 127.253,34.707 127.281,34.716 127.282,34.670 127.317,34.662 127.336,34.705 127.326,34.749 127.306,34.746 127.295,34.728 127.273,34.738 127.264,34.729 127.241,34.764 127.183,34.689 127.130,34.699 127.109,34.674 126.997,34.611 127.011,34.602 126.985,34.567 126.990,34.537 126.961,34.528 126.979,34.484 126.939,34.445 126.879,34.454 126.889,34.425 126.792,34.463 126.795,34.567 126.774,34.600 126.760,34.491 126.743,34.485 126.750,34.469 126.730,34.442 126.620,34.399 126.623,34.355 126.605,34.344 126.606,34.321 126.560,34.318 126.547,34.300 126.519,34.295 126.514,34.316 126.529,34.331 126.522,34.358 126.483,34.355 126.492,34.400 126.519,34.411 126.491,34.432 126.479,34.423 126.460,34.446 126.469,34.459 126.458,34.474 126.473,34.504 126.462,34.529 126.432,34.552 126.404,34.541 126.382,34.560 126.316,34.563 126.308,34.587 126.281,34.593 126.287,34.627 126.272,34.630 126.257,34.661 126.288,34.755 126.302,34.759 126.337,34.735 126.353,34.700 126.344,34.671 126.379,34.615 126.437,34.587 126.430,34.611 126.376,34.641 126.346,34.683 126.370,34.696 126.391,34.728 126.369,34.735 126.381,34.764 126.451,34.780 126.443,34.796 126.403,34.780 126.371,34.778 126.364,34.788 126.409,34.849 126.391,34.887 126.407,34.908 126.394,34.917 126.396,34.959 126.381,34.968 126.369,34.925 126.345,34.912 126.297,34.962 126.308,34.983 126.335,34.968 126.361,34.984 126.346,34.999 126.391,35.022 126.383,35.044 126.354,35.036 126.330,35.085 126.303,35.045 126.293,35.056 126.262,35.050 126.276,35.035 126.258,35.010 126.229,35.020 126.237,35.041 126.225,35.055 126.163,35.064 126.169,35.101 126.193,35.110 126.235,35.095 126.259,35.139 126.327,35.131 126.347,35.148 126.337,35.089 126.370,35.068 126.399,35.074 126.409,35.061 126.401,35.030 126.443,35.053 126.454,35.070 126.442,35.081 126.462,35.089 126.422,35.104 126.342,35.190 126.309,35.175 126.300,35.224 126.313,35.252 126.326,35.250 126.325,35.285 126.360,35.286 126.380,35.303 126.408,35.406 126.424,35.425 126.481,35.421 126.491,35.408 126.484,35.383 126.522,35.347 126.533,35.304 126.594,35.302 126.583,35.321 126.606,35.332 126.647,35.317 126.669,35.348 126.701,35.347 126.707,35.362 126.733,35.373 126.732,35.392 126.754,35.420 126.750,35.447 126.766,35.463 126.815,35.466 126.828,35.483 126.907,35.438 126.900,35.430 126.935,35.392 126.979,35.400 126.972,35.424 127.037,35.462 127.040,35.433 127.051,35.428 127.033,35.387 127.049,35.374 127.059,35.381 127.072,35.363 127.067,35.333 127.054,35.337 127.049,35.315 127.118,35.297 127.171,35.329 127.217,35.313 127.225,35.334 127.263,35.309 127.308,35.300 127.358,35.318 127.387,35.300 127.433,35.356 127.474,35.364","126.306,35.619 126.316,35.611 126.307,35.594 126.265,35.568 126.250,35.584 126.272,35.587","127.640,36.065 127.662,36.036 127.687,36.059 127.708,36.030 127.790,36.011 127.856,36.036 127.879,36.019 127.878,35.994 127.897,35.982 127.911,35.938 127.884,35.925 127.890,35.912 127.854,35.887 127.843,35.864 127.774,35.836 127.748,35.840 127.722,35.794 127.664,35.756 127.663,35.707 127.622,35.639 127.630,35.615 127.590,35.562 127.626,35.531 127.655,35.483 127.639,35.475 127.638,35.459 127.669,35.445 127.664,35.414 127.612,35.363 127.623,35.329 127.594,35.308 127.580,35.306 127.474,35.364 127.433,35.356 127.387,35.300 127.358,35.318 127.308,35.300 127.263,35.309 127.225,35.334 127.217,35.313 127.171,35.329 127.118,35.297 127.049,35.315 127.054,35.337 127.067,35.333 127.072,35.363 127.059,35.381 127.049,35.374 127.033,35.387 127.051,35.428 127.040,35.433 127.037,35.462 126.972,35.424 126.979,35.400 126.935,35.392 126.900,35.430 126.907,35.438 126.828,35.483 126.815,35.466 126.766,35.463 126.750,35.447 126.754,35.420 126.732,35.392 126.733,35.373 126.707,35.362 126.701,35.347 126.669,35.348 126.647,35.317 126.606,35.332 126.583,35.321 126.594,35.302 126.533,35.304 126.522,35.347 126.484,35.383 126.491,35.408 126.481,35.421 126.431,35.435 126.485,35.516 126.605,35.540 126.619,35.567 126.650,35.567 126.667,35.552 126.674,35.578 126.638,35.590 126.530,35.576 126.494,35.583 126.470,35.601 126.467,35.631 126.535,35.684 126.573,35.692 126.604,35.717 126.629,35.745 126.625,35.786 126.701,35.796 126.772,35.775 126.779,35.798 126.694,35.849 126.733,35.864 126.790,35.862 126.803,35.891 126.786,35.899 126.772,35.886 126.617,35.883 126.617,35.940 126.530,35.937 126.523,35.968 126.645,35.976 126.682,35.996 126.727,35.992 126.751,36.021 126.812,36.031 126.866,36.058 126.875,36.110 126.894,36.138 126.925,36.136 126.959,36.153 127.026,36.134 127.052,36.139 127.063,36.091 127.084,36.075 127.136,36.067 127.139,36.084 127.202,36.083 127.207,36.097 127.248,36.092 127.254,36.110 127.275,36.105 127.341,36.128 127.377,36.031 127.403,36.005 127.428,36.023 127.458,35.981 127.490,35.975 127.536,35.989 127.540,36.030 127.594,36.022 127.620,36.005 127.633,36.038 127.621,36.039 127.626,36.064","126.435,36.383 126.461,36.352 126.398,36.365 126.388,36.378","126.363,36.610 126.387,36.603 126.401,36.579 126.399,36.516 126.429,36.459 126.437,36.416 126.421,36.402 126.383,36.415 126.373,36.407 126.340,36.436 126.323,36.555 126.312,36.566 126.312,36.582","126.911,36.902 126.998,36.933 127.034,36.925 127.076,36.936 127.116,36.970 127.146,36.969 127.272,36.910 127.310,36.882 127.308,36.860 127.338,36.852 127.336,36.828 127.358,36.826 127.404,36.792 127.397,36.781 127.414,36.769 127.414,36.754 127.399,36.744 127.390,36.756 127.339,36.750 127.343,36.729 127.310,36.718 127.310,36.702 127.288,36.688 127.250,36.692 127.206,36.722 127.165,36.731 127.136,36.704 127.167,36.675 127.158,36.603 127.195,36.578 127.173,36.509 127.207,36.456 127.203,36.439 127.260,36.405 127.284,36.412 127.280,36.346 127.262,36.324 127.252,36.280 127.283,36.262 127.285,36.233 127.317,36.218 127.343,36.186 127.367,36.217 127.362,36.261 127.375,36.269 127.392,36.262 127.410,36.210 127.445,36.191 127.495,36.235 127.533,36.246 127.581,36.230 127.600,36.214 127.604,36.159 127.592,36.131 127.640,36.065 127.626,36.064 127.621,36.039 127.633,36.038 127.620,36.005 127.594,36.022 127.540,36.030 127.536,35.989 127.490,35.975 127.458,35.981 127.428,36.023 127.403,36.005 127.377,36.031 127.341,36.128 127.275,36.105 127.254,36.110 127.248,36.092 127.207,36.097 127.202,36.083 127.139,36.084 127.136,36.067 127.084,36.075 127.063,36.091 127.052,36.139 127.026,36.134 126.959,36.153 126.925,36.136 126.894,36.138 126.875,36.110 126.866,36.058 126.812,36.031 126.751,36.021 126.737,35.998 126.663,36.008 126.670,36.029 126.646,36.053 126.634,36.053 126.635,36.090 126.579,36.135 126.562,36.127 126.514,36.149 126.526,36.182 126.545,36.194 126.532,36.236 126.549,36.261 126.505,36.322 126.554,36.345 126.511,36.377 126.482,36.380 126.499,36.424 126.475,36.500 126.487,36.513 126.464,36.536 126.449,36.583 126.478,36.603 126.459,36.623 126.463,36.662 126.444,36.664 126.446,36.641 126.426,36.597 126.367,36.624 126.363,36.666 126.343,36.665 126.358,36.624 126.295,36.581 126.284,36.593 126.298,36.627 126.287,36.661 126.265,36.671 126.273,36.723 126.199,36.672 126.132,36.665 126.132,36.685 126.149,36.684 126.148,36.701 126.173,36.716 126.210,36.703 126.223,36.719 126.167,36.755 126.149,36.748 126.154,36.728 126.138,36.716 126.124,36.724 126.136,36.738 126.104,36.770 126.131,36.772 126.144,36.786 126.160,36.823 126.148,36.836 126.165,36.844 126.177,36.833 126.195,36.846 126.190,36.865 126.211,36.898 126.251,36.909 126.244,36.886 126.223,36.878 126.244,36.861 126.272,36.881 126.295,36.927 126.286,36.961 126.310,36.971 126.304,36.919 126.323,36.889 126.297,36.840 126.319,36.836 126.283,36.815 126.299,36.806 126.340,36.815 126.323,36.835 126.326,36.854 126.365,36.848 126.366,36.874 126.412,36.905 126.383,36.941 126.336,36.957 126.341,36.972 126.328,36.991 126.428,37.012 126.453,37.003 126.480,36.966 126.489,36.980 126.456,37.023 126.500,37.062 126.642,36.995 126.707,36.997 126.783,36.974 126.804,36.922 126.814,36.922 126.834,36.859 126.850,36.875 126.914,36.888","128.654,37.063 128.633,37.036 128.586,37.041 128.547,36.990 128.517,36.984 128.444,36.925 128.427,36.874 128.450,36.862 128.451,36.846 128.423,36.809 128.384,36.811 128.369,36.798 128.323,36.812 128.285,36.854 128.244,36.870 128.236,36.845 128.216,36.846 128.221,36.812 128.142,36.831 128.109,36.803 128.061,36.813 128.035,36.745 128.071,36.719 128.074,36.704 128.024,36.723 127.989,36.715 127.963,36.734 127.934,36.690 127.890,36.688 127.934,36.662 127.934,36.615 127.892,36.627 127.876,36.652 127.865,36.632 127.850,36.630 127.852,36.610 127.826,36.610 127.800,36.588 127.826,36.568 127.864,36.565 127.876,36.535 127.903,36.522 127.909,36.505 127.883,36.478 127.875,36.434 127.893,36.354 127.843,36.307 127.853,36.273 127.882,36.272 127.894,36.289 127.970,36.248 128.012,36.269 128.049,36.254 128.032,36.237 128.055,36.198 128.041,36.191 128.016,36.206 127.978,36.185 127.998,36.150 127.989,36.126 127.969,36.115 127.964,36.065 127.938,36.048 127.919,36.051 127.879,36.019 127.856,36.036 127.790,36.011 127.708,36.030 127.687,36.059 127.662,36.036 127.592,36.131 127.604,36.159 127.600,36.214 127.533,36.246 127.495,36.235 127.488,36.256 127.503,36.330 127.529,36.366 127.527,36.384 127.557,36.396 127.545,36.418 127.518,36.419 127.505,36.405 127.491,36.430 127.505,36.446 127.405,36.453 127.404,36.538 127.310,36.581 127.303,36.613 127.281,36.632 127.310,36.679 127.288,36.688 127.310,36.702 127.310,36.718 127.343,36.729 127.339,36.750 127.390,36.756 127.399,36.744 127.414,36.754 127.414,36.769 127.397,36.781 127.404,36.792 127.358,36.826 127.336,36.828 127.338,36.852 127.308,36.860 127.310,36.882 127.292,36.891 127.311,36.926 127.404,36.965 127.387,36.982 127.396,36.995 127.432,36.999 127.460,37.018 127.460,37.041 127.518,37.055 127.569,37.044 127.568,37.060 127.633,37.093 127.640,37.138 127.689,37.132 127.750,37.214 127.756,37.173 127.791,37.142 127.875,37.161 127.904,37.149 127.939,37.186 127.923,37.223 127.987,37.255 128.021,37.242 128.041,37.213 128.032,37.199 128.042,37.186 128.081,37.191 128.127,37.218 128.175,37.216 128.176,37.230 128.203,37.246 128.231,37.225 128.255,37.225 128.271,37.205 128.318,37.221 128.336,37.213 128.328,37.194 128.278,37.169 128.267,37.158 128.276,37.144 128.296,37.135 128.339,37.155 128.403,37.144 128.399,37.126 128.426,37.110 128.474,37.107 128.489,37.117 128.540,37.087","129.366,37.144 129.342,37.142 129.297,37.112 129.274,37.114 129.228,37.071 129.235,37.042 129.197,37.038 129.098,37.098 129.079,37.090 129.067,37.065 128.985,37.081 128.963,37.075 128.947,37.092 128.925,37.089 128.898,37.042 128.849,37.049 128.829,37.075 128.787,37.085 128.754,37.055 128.764,37.032 128.754,37.026 128.630,37.072 128.540,37.087 128.515,37.111 128.426,37.110 128.399,37.126 128.403,37.144 128.339,37.155 128.296,37.135 128.267,37.158 128.328,37.194 128.336,37.213 128.318,37.221 128.271,37.205 128.255,37.225 128.231,37.225 128.203,37.246 128.176,37.230 128.175,37.216 128.127,37.218 128.081,37.191 128.042,37.186 128.032,37.199 128.041,37.213 128.021,37.242 127.987,37.255 127.923,37.223 127.939,37.186 127.904,37.149 127.875,37.161 127.791,37.142 127.756,37.173 127.746,37.208 127.760,37.255 127.757,37.295 127.771,37.305 127.762,37.364 127.780,37.368 127.806,37.426 127.776,37.503 127.809,37.532 127.845,37.536 127.852,37.550 127.815,37.562 127.795,37.583 127.710,37.584 127.605,37.649 127.561,37.626 127.539,37.640 127.555,37.659 127.565,37.718 127.510,37.728 127.547,37.758 127.524,37.789 127.538,37.806 127.528,37.821 127.535,37.839 127.587,37.873 127.603,37.872 127.620,37.904 127.605,37.952 127.546,37.965 127.542,37.998 127.504,37.997 127.460,38.013 127.433,38.112 127.415,38.099 127.386,38.112 127.323,38.092 127.313,38.113 127.285,38.114 127.278,38.134 127.291,38.174 127.273,38.179 127.225,38.144 127.192,38.158 127.169,38.197 127.165,38.229 127.112,38.239 127.111,38.289 127.139,38.307 127.145,38.326 127.161,38.332 127.184,38.314 127.246,38.336 127.313,38.314 127.390,38.337 127.511,38.301 127.590,38.337 127.641,38.326 127.780,38.351 127.804,38.323 127.887,38.341 128.066,38.311 128.218,38.380 128.284,38.433 128.304,38.469 128.313,38.589 128.323,38.607 128.353,38.611 128.399,38.564 128.442,38.475 128.470,38.449 128.458,38.444 128.460,38.427 128.518,38.369 128.529,38.336 128.553,38.311 128.592,38.240 128.612,38.148 128.729,38.021 128.793,37.932 128.837,37.895 128.833,37.882 128.882,37.827 129.059,37.673 129.047,37.640 129.057,37.619 129.120,37.574 129.125,37.518 129.190,37.453 129.200,37.413 129.253,37.378 129.272,37.320 129.332,37.278 129.329,37.263 129.359,37.233 129.344,37.223 129.342,37.192","126.610,37.306 126.572,37.277 126.611,37.260 126.625,37.234 126.652,37.223 126.649,37.208 126.614,37.216 126.605,37.205 126.587,37.218 126.571,37.201 126.546,37.204 126.544,37.222 126.565,37.253 126.551,37.277","127.750,37.214 127.689,37.132 127.640,37.138 127.633,37.093 127.568,37.060 127.569,37.044 127.518,37.055 127.460,37.041 127.460,37.018 127.432,36.999 127.396,36.995 127.387,36.982 127.404,36.965 127.311,36.926 127.292,36.891 127.272,36.910 127.222,36.927 127.204,36.949 127.116,36.970 127.076,36.936 127.034,36.925 126.998,36.933 126.911,36.902 126.907,36.923 126.866,36.930 126.864,36.946 126.791,37.026 126.753,37.026 126.772,37.100 126.761,37.108 126.771,37.125 126.797,37.126 126.807,37.149 126.792,37.172 126.749,37.163 126.730,37.136 126.691,37.113 126.675,37.135 126.685,37.146 126.663,37.159 126.679,37.221 126.667,37.234 126.689,37.260 126.791,37.242 126.792,37.264 126.828,37.286 126.728,37.299 126.695,37.331 126.691,37.346 126.771,37.425 126.780,37.448 126.744,37.484 126.747,37.511 126.762,37.514 126.770,37.551 126.824,37.538 126.824,37.473 126.870,37.491 126.905,37.431 126.928,37.446 126.942,37.433 126.965,37.438 127.006,37.464 127.013,37.453 127.039,37.454 127.038,37.438 127.068,37.426 127.100,37.456 127.149,37.474 127.163,37.497 127.142,37.506 127.184,37.558 127.176,37.577 127.103,37.557 127.104,37.581 127.120,37.602 127.110,37.642 127.094,37.647 127.097,37.686 127.084,37.694 127.052,37.685 127.018,37.698 126.982,37.652 126.987,37.634 126.977,37.629 126.949,37.656 126.915,37.642 126.904,37.592 126.878,37.577 126.853,37.573 126.808,37.601 126.796,37.579 126.727,37.589 126.701,37.615 126.659,37.635 126.638,37.625 126.630,37.604 126.575,37.585 126.531,37.650 126.537,37.664 126.525,37.674 126.521,37.710 126.530,37.746 126.517,37.764 126.538,37.769 126.612,37.750 126.664,37.787 126.676,37.828 126.662,37.836 126.693,37.864 126.674,37.884 126.675,37.953 126.716,37.937 126.747,37.949 126.742,37.970 126.765,37.982 126.832,37.990 126.834,38.031 126.875,38.016 126.895,38.072 126.852,38.092 126.830,38.076 126.824,38.085 126.798,38.079 126.750,38.125 126.772,38.152 126.875,38.220 126.897,38.202 126.955,38.208 126.967,38.195 126.986,38.209 126.977,38.231 127.111,38.289 127.112,38.239 127.165,38.229 127.169,38.197 127.192,38.158 127.225,38.144 127.273,38.179 127.291,38.174 127.278,38.134 127.285,38.114 127.313,38.113 127.323,38.092 127.386,38.112 127.415,38.099 127.433,38.112 127.460,38.013 127.504,37.997 127.542,37.998 127.546,37.965 127.605,37.952 127.616,37.937 127.620,37.904 127.603,37.872 127.587,37.873 127.535,37.839 127.528,37.821 127.538,37.806 127.524,37.789 127.547,37.758 127.510,37.728 127.565,37.718 127.555,37.659 127.539,37.640 127.561,37.626 127.605,37.649 127.710,37.584 127.795,37.583 127.815,37.562 127.852,37.550 127.845,37.536 127.809,37.532 127.776,37.503 127.806,37.426 127.780,37.368 127.762,37.364 127.771,37.305 127.757,37.295","127.288,36.688 127.310,36.679 127.281,36.632 127.303,36.613 127.310,36.581 127.339,36.560 127.375,36.557 127.411,36.521 127.409,36.492 127.383,36.497 127.361,36.482 127.355,36.445 127.329,36.419 127.284,36.412 127.260,36.405 127.203,36.439 127.207,36.456 127.173,36.509 127.195,36.578 127.158,36.603 127.167,36.675 127.136,36.704 127.165,36.731 127.206,36.722 127.250,36.692","129.452,35.648 129.444,35.628 129.467,35.583 129.455,35.569 129.442,35.483 129.387,35.472 129.352,35.445 129.367,35.439 129.348,35.373 129.361,35.353 129.307,35.326 129.282,35.338 129.286,35.360 129.268,35.383 129.220,35.376 129.205,35.385 129.222,35.406 129.199,35.436 129.163,35.432 129.109,35.492 128.997,35.526 128.973,35.558 129.022,35.581 129.023,35.612 129.006,35.617 129.050,35.647 129.076,35.637 129.072,35.678 129.091,35.699 129.138,35.709 129.148,35.722 129.163,35.712 129.210,35.718 129.265,35.688 129.263,35.651 129.305,35.645 129.356,35.677","127.495,36.235 127.445,36.191 127.410,36.210 127.392,36.262 127.375,36.269 127.362,36.261 127.367,36.217 127.343,36.186 127.317,36.218 127.285,36.233 127.283,36.262 127.252,36.280 127.262,36.324 127.280,36.346 127.284,36.412 127.296,36.419 127.329,36.419 127.355,36.445 127.361,36.482 127.383,36.497 127.406,36.480 127.405,36.453 127.505,36.446 127.491,36.430 127.505,36.405 127.518,36.419 127.545,36.418 127.557,36.396 127.527,36.384 127.529,36.366 127.503,36.330 127.488,36.256","126.909,35.256 126.933,35.248 126.978,35.184 127.004,35.185 127.023,35.164 126.989,35.091 126.954,35.070 126.934,35.071 126.924,35.087 126.858,35.075 126.821,35.049 126.797,35.058 126.780,35.050 126.764,35.088 126.742,35.104 126.680,35.103 126.654,35.117 126.656,35.162 126.673,35.166 126.662,35.189 126.680,35.191 126.689,35.212 126.720,35.209 126.739,35.249 126.766,35.251 126.758,35.231 126.808,35.216","126.110,37.270 126.163,37.233 126.144,37.211 126.119,37.206 126.093,37.227","126.473,37.285 126.491,37.280 126.504,37.255 126.460,37.223 126.433,37.232 126.440,37.270","126.581,37.498 126.587,37.487 126.509,37.463 126.498,37.445 126.444,37.418 126.374,37.445 126.358,37.464 126.434,37.501 126.485,37.501 126.500,37.529","126.796,37.579 126.770,37.551 126.762,37.514 126.747,37.511 126.744,37.484 126.780,37.448 126.731,37.385 126.663,37.340 126.619,37.340 126.600,37.382 126.600,37.426 126.608,37.551 126.575,37.585 126.630,37.604 126.638,37.625 126.659,37.635 126.727,37.589","126.331,37.747 126.323,37.713 126.374,37.692 126.379,37.665 126.327,37.639 126.329,37.659 126.319,37.679 126.272,37.706 126.287,37.715 126.291,37.741","126.268,37.813 126.337,37.796 126.294,37.762 126.250,37.763 126.229,37.750 126.209,37.766 126.225,37.803","126.528,37.735 126.525,37.674 126.537,37.664 126.533,37.636 126.549,37.602 126.526,37.594 126.518,37.577 126.503,37.587 126.482,37.581 126.475,37.595 126.406,37.591 126.380,37.607 126.374,37.630 126.407,37.648 126.389,37.687 126.345,37.718 126.344,37.746 126.357,37.756 126.351,37.789 126.396,37.823 126.439,37.828 126.510,37.781","124.687,37.979 124.731,37.976 124.733,37.951 124.710,37.941 124.698,37.913 124.639,37.921 124.613,37.958 124.617,37.974 124.640,37.966","128.529,35.679 128.511,35.672 128.507,35.636 128.449,35.635 128.434,35.620 128.373,35.608 128.388,35.609 128.405,35.639 128.358,35.678 128.353,35.700 128.420,35.690 128.435,35.700 128.435,35.722 128.395,35.743 128.389,35.760 128.422,35.806 128.471,35.805 128.480,35.824 128.425,35.848 128.392,35.847 128.388,35.862 128.420,35.918 128.443,35.932 128.478,35.933 128.470,35.904 128.478,35.892 128.526,35.915 128.537,35.937 128.529,35.973 128.592,35.976 128.620,36.003 128.693,36.012 128.728,36.002 128.748,35.968 128.741,35.925 128.759,35.912 128.765,35.881 128.754,35.854 128.711,35.824 128.719,35.803 128.685,35.787 128.694,35.729 128.625,35.700 128.612,35.722 128.619,35.734 128.582,35.736 128.546,35.716","129.307,35.326 129.268,35.316 129.263,35.278 129.245,35.261 129.256,35.244 129.227,35.183 129.201,35.175 129.196,35.158 129.139,35.151 129.123,35.131 129.125,35.097 129.069,35.105 129.068,35.120 129.052,35.120 129.043,35.105 129.071,35.093 129.098,35.057 129.085,35.047 129.037,35.082 129.025,35.059 128.969,35.030 128.953,35.075 128.837,35.077 128.852,35.049 128.838,35.010 128.808,35.017 128.814,35.037 128.799,35.051 128.823,35.058 128.833,35.070 128.825,35.096 128.844,35.104 128.834,35.126 128.796,35.155 128.868,35.164 128.884,35.179 128.873,35.199 128.886,35.211 129.000,35.231 129.015,35.270 129.114,35.306 129.151,35.361 129.177,35.348 129.196,35.358 129.205,35.385 129.220,35.376 129.268,35.383 129.286,35.360 129.282,35.338","126.770,37.551 126.808,37.601 126.853,37.573 126.878,37.577 126.904,37.592 126.915,37.642 126.949,37.656 126.977,37.629 126.987,37.634 126.982,37.652 127.018,37.698 127.097,37.686 127.094,37.647 127.110,37.642 127.120,37.602 127.104,37.581 127.103,37.557 127.176,37.577 127.184,37.558 127.142,37.506 127.163,37.497 127.149,37.474 127.054,37.426 127.038,37.438 127.039,37.454 127.013,37.453 127.006,37.464 126.965,37.438 126.942,37.433 126.928,37.446 126.905,37.431 126.870,37.491 126.824,37.473 126.824,37.538"];
  const LL = t => t.split(' ').map(p => p.split(',').map(Number));
  const SEOUL = LL('126.7698,37.5514 126.7958,37.5788 126.8076,37.6009 126.8225,37.5880 126.8530,37.5728 126.8780,37.5768 126.9040,37.5923 126.9030,37.6100 126.9146,37.6415 126.9494,37.6561 126.9773,37.6286 126.9870,37.6345 126.9817,37.6521 126.9951,37.6748 127.0100,37.6819 127.0180,37.6983 127.0523,37.6851 127.0839,37.6936 127.0971,37.6864 127.0944,37.6471 127.1101,37.6419 127.1201,37.6018 127.1036,37.5810 127.1033,37.5572 127.1761,37.5768 127.1841,37.5581 127.1812,37.5438 127.1653,37.5422 127.1421,37.5058 127.1635,37.4974 127.1486,37.4738 127.1196,37.4594 127.1003,37.4560 127.0678,37.4262 127.0542,37.4257 127.0375,37.4384 127.0388,37.4538 127.0132,37.4526 127.0055,37.4645 126.9652,37.4382 126.9415,37.4332 126.9281,37.4457 126.9049,37.4313 126.8699,37.4910 126.8415,37.4729 126.8242,37.4730 126.8165,37.4905 126.8305,37.5239 126.8242,37.5379 126.7732,37.5459');
  const HAN = [[126.78,37.595],[126.85,37.578],[126.90,37.552],[126.95,37.522],[127.00,37.513],[127.05,37.524],[127.09,37.528],[127.12,37.548],[127.17,37.56]];
  const proj = mode => mode === 'seoul' ? (lo, la) => [80 + (lo - 126.76) * 1364, 250 + (37.70 - la) * 1727] : (lo, la) => [150 + (lo - 125.9) * 103.6, 100 + (38.7 - la) * 128];
  const poly = (pts, px, close) => pts.map((p, i) => { const [x, y] = px(p[0], p[1]); return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }).join('') + (close ? 'Z' : '');
  function depthMap(m, active) {
    const D = ISSUE[m], S = D.spot, px = proj(S.map);
    let base = '';
    if (S.map === 'seoul') {
      base = `<path class="mp-land" d="${poly(SEOUL, px, true)}"/><path class="mp-river" d="${poly(HAN, px)}"/>`;
      const [hx, hy] = px(126.93, 37.515); base += `<text class="mp-muted" x="${hx}" y="${hy + 22}">한강</text><text class="mp-muted mp-wide" x="80" y="214">SEOUL</text>`;
    } else {
      [34, 35, 36, 37, 38].forEach(la => { const [, y] = px(126, la); base += `<line class="mp-lat" x1="60" x2="700" y1="${y}" y2="${y}"/><text class="mp-muted mp-sm" x="60" y="${y - 6}">${la}°N</text>`; });
      const [sx, sy] = px(126.98, 37.57), d = KR.map(r => poly(LL(r), px, true)).join('');
      base += `<path class="mp-coast" d="${d}"/><path class="mp-fill" d="${d}"/><circle class="mp-dot" cx="${sx}" cy="${sy}" r="4"/><text class="mp-muted" x="${sx + 9}" y="${sy - 8}">Seoul</text>`;
    }
    // 아주 가까운 핀(서로 30px 안)은 실제 위치에 작은 점을 남기고, 번호 핀을 그 둘레로 벌려 모두 보이게
    const P0 = S.pts.map(p => px(p[0], p[1])), PP = P0.map(p => p.slice());
    const close = P0.map((p, i) => P0.some((q, j) => j !== i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 30));
    const grp = P0.map((_, i) => i).filter(i => close[i]);
    let ticks = '';
    if (grp.length > 1) {
      const cx = grp.reduce((a, i) => a + P0[i][0], 0) / grp.length, cy = grp.reduce((a, i) => a + P0[i][1], 0) / grp.length, R = 30;
      grp.sort((i, j) => Math.atan2(P0[i][1] - cy, P0[i][0] - cx) - Math.atan2(P0[j][1] - cy, P0[j][0] - cx));
      grp.forEach((i, k) => { const t = -Math.PI / 2 + k * 2 * Math.PI / grp.length; PP[i] = [cx + R * Math.cos(t), cy + R * Math.sin(t)];
        ticks += `<line class="mp-tick" x1="${P0[i][0].toFixed(1)}" y1="${P0[i][1].toFixed(1)}" x2="${PP[i][0].toFixed(1)}" y2="${PP[i][1].toFixed(1)}"/><circle class="mp-true" cx="${P0[i][0].toFixed(1)}" cy="${P0[i][1].toFixed(1)}" r="3.5"/>`; });
    }
    const pins = S.pts.map((p, i) => { const [x, y] = PP[i]; return `<g class="pin${i === active ? ' on' : ''}" data-pin="${i}" data-x="${x.toFixed(1)}" data-y="${y.toFixed(1)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" tabindex="0" role="button" aria-label="${esc(S.rows[i][0])}"><circle class="pin-ring" r="30"/><circle class="pin-dot" r="15"/><text class="pin-no" y="4.5">0${i + 1}</text></g>`; }).join('');
    const labels = S.rows.map((r, i) => `<text class="pin-label" data-for="${i}">${esc(r[0])}</text>`).join('');
    return `<div class="dp-a">
      <div class="dp-map"><svg viewBox="0 0 760 900" role="img" aria-label="${esc(S.desc)} 약도">${base}<g class="mp-leaders"></g>${ticks}${labels}${pins}</svg><p class="dp-map-note">지도는 위치를 보여 주는 약도예요.</p></div>
      <div class="dp-panel">
        <div class="dp-title"><span>[</span><h3>${esc(S.t)}</h3><span>]</span></div>
        <p class="dp-lead">${esc(S.desc)}. 번호를 누르면 지도에서 위치를 보여 줘요.</p>
        <ol class="dp-list">${S.rows.map((r, i) => `<li><button class="dp-row${i === active ? ' on' : ''}" data-pin="${i}"><i>[ 0${i + 1} ]</i><span class="dp-row-t"><b>${esc(r[0])}</b><small>${esc(r[2])} · ${esc(r[3])}</small><em>${esc(r[1])}</em></span><span class="dp-row-go">${i === active ? 'On map' : '→'}</span></button><button class="bk-add sm" data-bk="${m}-s${i}" aria-pressed="false" aria-label="${esc(r[0])} 버킷리스트에 담기"><span class="bk-lab">Bucket +</span></button></li>`).join('')}</ol>
        <p class="dp-note">${esc(S.note)}</p>
      </div></div>`;
  }
  // 핀 이름표 배치: 겹치지 않는 자리를 찾고, 모여 있는 핀은 옆에 한 줄로 세워 가는 선으로 이어요
  function layoutPins() {
    const svg = dpView.querySelector('svg'); if (!svg) return;
    const pins = [...svg.querySelectorAll('.pin')].map(g => ({ i: +g.dataset.pin, x: +g.dataset.x, y: +g.dataset.y, lab: svg.querySelector(`.pin-label[data-for="${g.dataset.pin}"]`) }));
    const fs = parseFloat(getComputedStyle(pins[0]?.lab || svg).fontSize) || 18, gapY = Math.max(36, fs * 1.35), pr = fs > 24 ? 24 : 16;
    pins.forEach(p => { p.w = p.lab.getComputedTextLength() || p.lab.textContent.length * fs; p.h = fs; });
    const placed = pins.map(p => ({ x: p.x - pr, y: p.y - pr, w: pr * 2, h: pr * 2 }));
    const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    const near = p => pins.some(q => q !== p && Math.hypot(p.x - q.x, p.y - q.y) < 70);
    const lead = svg.querySelector('.mp-leaders'); lead.innerHTML = '';
    // 가까운 핀끼리 묶음 만들기
    const groups = [], seen = new Set();
    pins.forEach(p => { if (seen.has(p) || !near(p)) return; const g = [p]; seen.add(p);
      for (let k = 0; k < g.length; k++) pins.forEach(q => { if (!seen.has(q) && Math.hypot(g[k].x - q.x, g[k].y - q.y) < 70) { seen.add(q); g.push(q); } });
      groups.push(g); });
    const cl = groups.flat();
    groups.forEach(grp => {
      const cy = grp.reduce((a, p) => a + p.y, 0) / grp.length, half = grp.length * gapY / 2 + 24; grp.sort((a, b) => a.y - b.y);
      // 이름표 줄이 지나가는 높이에 있는 다른 핀도 피해서 그 바깥에 세워요
      const band = pins.filter(p => Math.abs(p.y - cy) < half);
      const maxX = Math.max(...band.map(p => p.x)) - 50, minX = Math.min(...band.map(p => p.x)) + 50, right = maxX + 120 + Math.max(...grp.map(p => p.w)) < 740;
      grp.forEach((p, k) => {
        const ly = cy + (k - (grp.length - 1) / 2) * gapY, lx = right ? maxX + 90 : minX - 90 - p.w;
        p.lab.setAttribute('x', lx); p.lab.setAttribute('y', ly + fs * .33); placed.push({ x: lx, y: ly - fs * .7, w: p.w, h: fs * 1.4 });
        const sx = p.x + (right ? pr : -pr), ex = right ? lx - 8 : lx + p.w + 8;
        lead.insertAdjacentHTML('beforeend', `<path d="M${sx} ${p.y}L${right ? sx + 24 : sx - 24} ${ly}L${ex} ${ly}"/>`);
      });
    });
    pins.filter(p => !cl.includes(p)).forEach(p => {
      const o = pr + 8, c = [[p.x + o, p.y + fs * .33], [p.x - o - p.w, p.y + fs * .33], [p.x + o, p.y + fs * 1.5], [p.x - o - p.w, p.y + fs * 1.5], [p.x + o, p.y - fs * .9], [p.x - o - p.w, p.y - fs * .9]];
      if (p.x > 520) [c[0], c[1]] = [c[1], c[0]];
      let pos = c[0]; for (const k of c) { const r = { x: k[0], y: k[1] - fs * .85, w: p.w, h: fs * 1.2 }; if (!placed.some(q => hit(q, r)) && k[0] > 10 && k[0] + p.w < 750) { pos = k; break; } }
      p.lab.setAttribute('x', pos[0]); p.lab.setAttribute('y', pos[1]); placed.push({ x: pos[0], y: pos[1] - fs * .85, w: p.w, h: fs * 1.2 });
    });
  }
  function setPin(i) {
    dpView.querySelectorAll('.pin').forEach(g => g.classList.toggle('on', +g.dataset.pin === i));
    dpView.querySelectorAll('.dp-row').forEach(b => { const on = +b.dataset.pin === i; b.classList.toggle('on', on); b.querySelector('.dp-row-go').textContent = on ? 'On map' : '→'; });
    const top = dpStack[dpStack.length - 1]; if (top) top.opt.pin = i;
  }
  function depthDate(m) {
    const D = ISSUE[m], c = D.date.cards[0];
    return `<div class="dp-b">
      <div class="dp-b-img">${pic(c[3], unbr(c[1]), m)}<i class="dp-glow" aria-hidden="true"></i></div>
      <div class="dp-panel">
        <p class="dp-meta">${esc(c[0])}</p>
        <h3 class="dp-h">${esc(c[1])}</h3>
        <p class="dp-lead">${esc(D.B.lead)}</p>
        <dl class="dp-info">${D.B.info.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        <div class="dp-check"><p class="dp-meta">Checklist</p>${D.B.check.map((s, i) => `<label class="dp-chk"><input type="checkbox" data-chk="${i}"${i === 0 ? ' checked' : ''}><i aria-hidden="true"></i><span>${esc(s)}</span></label>`).join('')}</div>
        <div class="dp-b-btns"><button class="is-pill is-pill-inline" data-dp="A"><span>${esc(D.spot.desc)}</span><span>Map <span class="plus">+</span></span></button><button class="bk-add" data-bk="${m}-d0" aria-pressed="false"><span class="bk-lab">Bucket +</span></button></div>
      </div></div>`;
  }
  // 체크리스트는 이 브라우저에 저장돼요
  const CK = m => 'monthly.check.' + m;
  function restoreChecks(m) {
    let saved = null; try { saved = JSON.parse(localStorage.getItem(CK(m)) || 'null'); } catch (e) { }
    if (saved) dpView.querySelectorAll('[data-chk]').forEach(b => { b.checked = !!saved[b.dataset.chk]; });
    dpView.querySelectorAll('[data-chk]').forEach(b => b.addEventListener('change', () => {
      const s = [...dpView.querySelectorAll('[data-chk]')].map(x => x.checked); try { localStorage.setItem(CK(m), JSON.stringify(s)); } catch (e) { }
    }));
  }
  function depthStory(m) {
    const D = ISSUE[m], C = D.C;
    return `<article class="dp-c">
      ${pic(D.story.img, D.story.ct, m, 'dp-c-img')}
      <div class="dp-c-art">
        <div class="dp-c-meta"><p>${esc(D.story.tag)}</p><p>3분 읽기</p><p>— 에디터 윤수아</p></div>
        <div class="dp-c-body">
          <h3 class="dp-c-ft">[ ${esc(D.story.ft)} ]</h3>
          <h4>${esc(D.story.ct)}</h4>
          <p class="dp-c-lead">${esc(C.lead)}</p>
          ${C.parts.map(([n, h, p]) => `<section class="dp-part"><h5><small>${n}</small>${esc(h)}</h5><p>${esc(p)}</p></section>`).join('')}
          <blockquote>${br(C.quote)}</blockquote>
          <div class="dp-next"><span>Next</span><button data-toast="다음 스토리는 다음 업데이트에서 열려요">${esc(C.next)}</button></div>
        </div></div></article>`;
  }

  /* ---------- Hero 인터랙션 (달마다 다른 움직임) ---------- */
  const fx = (() => {
    const cv = $('#isFx'), hero = $('#is-top'), ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, kind = '', acc = '#fff', raf = 0, on = false, visible = true, t = 0;
    let mx = -999, my = -999, wind = 0, parts = [], ripples = [], stars = [], lastSpawn = 0, scrollKick = 0;
    const P2D = {};
    const paths = k => P2D[k] || (P2D[k] = MOTIF[k].map(d => new Path2D(d)));
    const R = (a, b) => a + Math.random() * (b - a);
    function size() { const r = hero.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; }
    function drawMotif(k, x, y, s, rot, col, a) {
      ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s / 48, s / 48); ctx.translate(-24, -24);
      ctx.strokeStyle = col; ctx.lineWidth = 1.6 * 48 / s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      paths(k).forEach(p => ctx.stroke(p)); ctx.restore();
    }
    const col = () => Math.random() < .42 ? acc : '#FFFFFF';
    function spawn(k, init) {
      const p = { k, x: R(0, W), y: init ? R(0, H) : -40, s: R(14, 34), r: R(-3, 3), vr: R(-.02, .02), vx: R(-.3, .3), vy: R(.35, .9), a: R(.3, .75), c: col(), ph: R(0, 6.28) };
      if (k === 'heart') { p.y = init ? R(H * .3, H) : H + 30; p.vy = -R(.35, .85); p.r = R(-.3, .3); p.vr = 0; }
      if (k === 'leaf' || k === 'maple' || k === 'ginkgo') { p.vy = R(.4, 1); p.vr = R(-.03, .03) * (k === 'maple' ? 2 : 1); }
      return p;
    }
    function init(m) {
      kind = ISSUE[m].motif; acc = ISSUE[m].acc; parts = []; ripples = []; stars = []; wind = 0; t = 0;
      const n = { heart: 26, blossom: 34, leaf: 22, maple: 26, ginkgo: 30, snow: 0, drop: 0, sprout: 0, wave: 0, moon: 0, reed: 0, sun: 0 }[kind] || 0;
      for (let i = 0; i < n; i++) parts.push(spawn(kind, true));
      if (kind === 'snow') { for (let i = 0; i < 160; i++) parts.push({ dot: 1, x: R(0, W), y: R(0, H), r: R(.8, 2.6), vy: R(.4, 1.3), vx: R(-.2, .2), a: R(.35, .9) }); for (let i = 0; i < 12; i++) parts.push(spawn('snow', true)); }
      if (kind === 'drop') for (let i = 0; i < 140; i++) parts.push({ x: R(0, W), y: R(0, H), l: R(10, 22), v: R(7, 12), a: R(.15, .45) });
      if (kind === 'sprout') for (let i = 0; i < 22; i++) parts.push({ x: R(20, W - 20), s: R(22, 54), g: 0, d: R(0, 3), sp: R(.006, .014), a: R(.4, .85), c: col(), ph: R(0, 6.28) });
      if (kind === 'reed') for (let i = 0; i < 70; i++) parts.push({ x: R(0, W), h: R(70, 220), ph: R(0, 6.28), a: R(.25, .7), c: col(), w: R(.6, 1.4) });
      if (kind === 'moon') { for (let i = 0; i < 90; i++) stars.push({ x: R(0, W), y: R(0, H * .75), r: R(.6, 1.8), ph: R(0, 6.28) }); for (let i = 0; i < 26; i++) parts.push({ x: R(0, W), y: R(H * .3, H), vx: R(-.4, .4), vy: R(-.4, .4), r: R(1.5, 3.2), ph: R(0, 6.28) }); }
      if (kind === 'sun') for (let i = 0; i < 40; i++) parts.push({ x: R(W * .2, W * .8), y: R(H * .4, H), vy: -R(.2, .6), r: R(1, 2.6), a: R(.2, .8) });
    }
    function step() {
      t++; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      wind *= .96; scrollKick *= .9;
      if (kind === 'sun') {
        const rise = Math.min(1, t / 360), cx = W / 2 + (mx > 0 ? (mx - W / 2) * .15 : 0), cy = H + H * .35 - rise * H * .3, rad = Math.max(W, H) * .55 * (1 + .03 * Math.sin(t / 50));
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, acc + 'CC'); g.addColorStop(.35, acc + '44'); g.addColorStop(1, acc + '00');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        parts.forEach(p => { p.y += p.vy; if (p.y < H * .25) { p.y = H + 10; p.x = R(W * .2, W * .8); } ctx.globalAlpha = p.a * Math.min(1, (H - p.y) / 200); ctx.fillStyle = '#FFF4DD'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); });
      } else if (kind === 'snow') {
        parts.forEach(p => {
          p.x += (p.vx || 0) + Math.sin((t + p.y) / 90) * .3 + wind; p.y += p.dot ? p.vy : p.vy * .7; if (!p.dot) p.r += p.vr;
          if (p.y > H + 20) { p.y = -20; p.x = R(0, W); } if (p.x > W + 20) p.x = -20; if (p.x < -20) p.x = W + 20;
          if (p.dot) { ctx.globalAlpha = p.a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); } else drawMotif('snow', p.x, p.y, p.s, p.r, p.c, p.a);
        });
        parts = parts.filter(p => !p.burst || p.y < H + 10);
      } else if (kind === 'drop') {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
        parts.forEach(p => { p.y += p.v; p.x -= p.v * .12; if (p.y > H) { p.y = -p.l; p.x = R(0, W + 80); } ctx.globalAlpha = p.a; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.l * .12, p.y - p.l); ctx.stroke(); });
        ripples.forEach(r => { r.r += 1.4; r.a *= .965; ctx.globalAlpha = r.a; ctx.strokeStyle = acc; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * .45, 0, 0, 6.28); ctx.stroke(); });
        ripples = ripples.filter(r => r.a > .03);
      } else if (kind === 'wave') {
        const amp = 1 + (my > 0 ? Math.max(0, (my - H * .4) / H) * 2.2 : 0);
        for (let k = 0; k < 7; k++) {
          ctx.globalAlpha = .18 + k * .09; ctx.strokeStyle = k % 2 ? '#fff' : acc; ctx.lineWidth = 1.4; ctx.beginPath();
          const base = H * .6 + k * H * .055;
          for (let x = 0; x <= W; x += 8) { const y = base + Math.sin(x / 120 + t / 40 + k * .7) * (10 + k * 3) * amp + Math.sin(x / 47 - t / 25) * 4; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
          ctx.stroke();
        }
      } else if (kind === 'moon') {
        stars.forEach(s => { ctx.globalAlpha = .25 + .55 * (.5 + .5 * Math.sin(t / 30 + s.ph)); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.28); ctx.fill(); });
        drawMotif('moon', W * .82, H * .2, Math.min(W, H) * .16, -.2, '#fff', .35);
        parts.forEach(p => {
          if (mx > 0) { p.vx += (mx - p.x) * .00004; p.vy += (my - p.y) * .00004; }
          p.vx += R(-.03, .03); p.vy += R(-.03, .03); p.vx *= .99; p.vy *= .99; p.x += p.vx; p.y += p.vy;
          if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < H * .2 || p.y > H) p.vy *= -1;
          const a = .35 + .65 * (.5 + .5 * Math.sin(t / 22 + p.ph)); ctx.globalAlpha = a; ctx.shadowColor = acc; ctx.shadowBlur = 14; ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); ctx.shadowBlur = 0;
        });
      } else if (kind === 'reed') {
        parts.forEach(p => {
          const push = mx > 0 ? Math.max(-1, Math.min(1, (p.x - mx) / 160)) * Math.max(0, 1 - Math.abs(p.x - mx) / 260) * 40 : 0;
          const sway = Math.sin(t / 45 + p.ph) * 14 + push + wind * 8, tx = p.x + sway, ty = H - p.h;
          ctx.globalAlpha = p.a; ctx.strokeStyle = p.c; ctx.lineWidth = p.w; ctx.beginPath(); ctx.moveTo(p.x, H + 4); ctx.quadraticCurveTo(p.x + sway * .2, H - p.h * .5, tx, ty); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(tx + sway * .05, ty - 10, 3, 12, sway / 60, 0, 6.28); ctx.stroke();
        });
      } else if (kind === 'sprout') {
        parts.forEach(p => {
          if (p.d > 0) { p.d -= .016; return; } p.g = Math.min(1, p.g + p.sp);
          const s = p.s * (.2 + .8 * p.g), sway = Math.sin(t / 60 + p.ph) * .08;
          drawMotif('sprout', p.x, H - s / 2 + 2, s, sway, p.c, p.a * Math.min(1, p.g * 2));
        });
      } else {
        // 떨어지는 것들: 꽃잎 · 잎 · 단풍 · 은행 / 떠오르는 하트
        const pile = H - 26;
        parts.forEach(p => {
          if (p.settled) { if (scrollKick > 1.5) { p.settled = false; p.vy = -R(2, 6) - scrollKick * .3; p.vx = R(-3, 3); p.vr = R(-.1, .1); } }
          else {
            p.x += p.vx + Math.sin(t / 50 + p.ph) * (p.k === 'heart' ? .5 : .7) + wind; p.y += p.vy; p.r += p.vr;
            if (p.k === 'heart' && mx > 0 && Math.hypot(p.x - mx, p.y - my) < 140) p.x += (mx - p.x) * .01;
            if (p.k === 'ginkgo' && p.y > pile && p.vy > 0) { p.settled = true; p.y = pile + R(-6, 10); }
            if (p.vy < 0 && p.k !== 'heart') p.vy += .12;
          }
          if (p.k === 'heart' ? p.y < -40 : p.y > H + 40) Object.assign(p, spawn(p.k, false));
          if (p.x > W + 40) p.x = -40; if (p.x < -40) p.x = W + 40;
          drawMotif(p.k, p.x, p.y, p.s, p.r, p.c, p.a);
        });
        if (kind === 'ginkgo') { const st = parts.filter(p => p.settled); if (st.length > 18) Object.assign(st[0], spawn('ginkgo', false)); }
      }
      ctx.globalAlpha = 1;
    }
    function loop() { if (!on) return; if (visible) step(); raf = requestAnimationFrame(loop); }
    function start(m) {
      size(); init(m); cancelAnimationFrame(raf); on = true;
      if (reduce) { for (let i = 0; i < 240; i++) step(); on = false; return; }
      raf = requestAnimationFrame(loop);
    }
    function stop() { on = false; cancelAnimationFrame(raf); }
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
      const now = performance.now();
      if (kind === 'heart' && now - lastSpawn > 90) { lastSpawn = now; const p = spawn('heart', false); p.x = mx + R(-20, 20); p.y = my + R(-10, 10); p.s = R(12, 22); p.vy = -R(.8, 1.6); p.a = .8; parts.push(p); if (parts.length > 70) parts.splice(0, 1); }
      if (kind === 'drop' && now - lastSpawn > 120) { lastSpawn = now; ripples.push({ x: mx, y: my, r: 2, a: .8 }); }
    });
    hero.addEventListener('pointerleave', () => { mx = my = -999; });
    hero.addEventListener('pointerdown', e => {
      if (e.target.closest('button, a')) return;
      if (kind === 'blossom' || kind === 'leaf' || kind === 'reed') wind = 6;
      if (kind === 'maple') for (let i = 0; i < 10; i++) parts.push(spawn('maple', false));
      if (kind === 'snow') for (let i = 0; i < 70; i++) parts.push({ dot: 1, burst: 1, x: R(0, W), y: R(-H * .3, 0), r: R(1, 3), vy: R(1, 2.2), vx: R(-.3, .3), a: R(.5, 1) });
      if (kind === 'drop') { const r = hero.getBoundingClientRect(); for (let i = 0; i < 3; i++) ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, r: 2 + i * 12, a: .9 }); }
    });
    let lastTop = 0;
    issue.addEventListener('scroll', () => { scrollKick = Math.min(12, scrollKick + Math.abs(issue.scrollTop - lastTop) * .08); lastTop = issue.scrollTop; }, { passive: true });
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { root: issue, threshold: 0 }).observe(hero);
    addEventListener('resize', () => { if (on) { size(); } });
    return { start, stop };
  })();

  /* ---------- 클릭 ---------- */
  function issueClick(e) {
    if (!issueOpen) return false;
    const t = e.target;
    if (depthOpen()) {
      if (t.closest('[data-dp-close-all]')) { closeDepth(true); return true; }
      if (t.closest('[data-dp-close]')) { closeDepth(); return true; }
      const pin = t.closest('.dp-row, .pin'); if (pin) { setPin(+pin.dataset.pin); return true; }
      const dp = t.closest('[data-dp]'); if (dp) { openDepth(dp.dataset.dp, { pin: 0 }); return true; }
      const tt = t.closest('[data-toast]'); if (tt) { toast(tt.dataset.toast); return true; }
      return t.closest('#depth') ? true : false;
    }
    const c = t.closest('[data-close]'); if (c) { e.preventDefault(); closeIssue(c.dataset.close ? +c.dataset.close : null); return true; }
    const is = t.closest('[data-issue]'); if (is) { switchIssue(+is.dataset.issue); return true; }
    const d = t.closest('[data-depth]'); if (d) { openDepth(d.dataset.depth, { pin: +(d.dataset.pin || 0) }); return true; }
    const j = t.closest('[data-jump]'); if (j) { e.preventDefault(); jump(j.getAttribute('href').slice(1)); return true; }
    const tt = t.closest('[data-toast]'); if (tt) { toast(tt.dataset.toast); return true; }
    return false;
  }
  // 키보드로도 카드 · 목록 · 핀을 열 수 있게
  addEventListener('keydown', e => {
    if (!issueOpen || (e.key !== 'Enter' && e.key !== ' ')) return;
    const el = document.activeElement; if (!el || !el.matches('[data-depth][role="button"], .pin')) return;
    e.preventDefault(); el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  issue.addEventListener('scroll', () => { isHd.classList.toggle('solid', issue.scrollTop > innerHeight * .75); }, { passive: true });
  addEventListener('resize', () => { if (issueOpen) { fitFootLogo(); fitIssueTitle(); } if (depthOpen() && dpView.dataset.kind === 'A') layoutPins(); });
  $('#pill').addEventListener('pointerenter', () => preloadIssue(cur));

  /* =========================================================
     버킷리스트 · 폴라로이드 벽 (상단 Bucket List 메뉴로 열림)
     달마다 추천(장소 · 데이트 · 해 보기)을 담고, 해낼 때마다 인증샷을 올리면 끈에 폴라로이드가 걸려요.
     목록은 localStorage, 사진은 IndexedDB — 둘 다 이 브라우저에만 저장돼요(서버로 보내지 않음).
     ========================================================= */
  const bucket = $('#bucket'), bkWall = $('#bkWall'), bkFile = $('#bkFile'), bkLb = $('#bkLb');
  let bucketOpen = false, bkPickMonth = 11, bkFilter = 'all', bkUploadFor = null, bkLbId = null;
  const BK_KEY = 'monthly.bucket.v1';
  let bkList = [];
  try { bkList = JSON.parse(localStorage.getItem(BK_KEY) || '[]'); } catch (e) { bkList = []; }
  const bkSave = () => { try { localStorage.setItem(BK_KEY, JSON.stringify(bkList)); } catch (e) { toast('브라우저 저장 공간이 부족해요'); } };
  const bkGet = id => bkList.find(x => x.id === id);

  // 사진 저장소 (IndexedDB · 안 되면 이 창에서만 기억)
  const bkPhotos = new Map();
  let bkDB = null;
  const idb = (() => new Promise(res => {
    try {
      const r = indexedDB.open('monthly', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos');
      r.onsuccess = () => { bkDB = r.result; res(); };
      r.onerror = () => res();
    } catch (e) { res(); }
  }))();
  const idbStore = mode => bkDB.transaction('photos', mode).objectStore('photos');
  async function photoLoadAll() {
    await idb; if (!bkDB) return;
    await new Promise(res => { try { const c = idbStore('readonly').openCursor(); c.onsuccess = () => { const k = c.result; if (k) { bkPhotos.set(k.key, k.value); k.continue(); } else res(); }; c.onerror = () => res(); } catch (e) { res(); } });
  }
  async function photoPut(id, url) { bkPhotos.set(id, url); await idb; if (bkDB) try { idbStore('readwrite').put(url, id); } catch (e) { } }
  async function photoDel(id) { bkPhotos.delete(id); await idb; if (bkDB) try { idbStore('readwrite').delete(id); } catch (e) { } }

  // 달마다 추천 항목: 장소 4 · 데이트 2 · 해 보기 2
  function bkItems(m) {
    const D = ISSUE[m], L = [];
    D.spot.rows.forEach((r, i) => L.push({ id: `${m}-s${i}`, m, kind: 'Place', title: r[0], sub: `${r[2]} · ${r[3]}`, desc: r[1], img: i === 0 ? D.spot.img : null }));
    D.date.cards.forEach((c, i) => L.push({ id: `${m}-d${i}`, m, kind: 'Date', title: unbr(c[1]), sub: c[0], desc: c[2], img: c[3] }));
    D.story.cards.forEach((c, i) => L.push({ id: `${m}-c${i}`, m, kind: 'Try', title: unbr(c[1]), sub: c[0], desc: c[2], img: c[3] }));
    return L;
  }
  const bkInfo = id => { const m = +id.split('-')[0]; return bkItems(m).find(x => x.id === id); };
  const KIND = { Place: '장소', Date: '데이트', Try: '해 보기' };
  const md = t => { const d = new Date(t); return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };

  function bkToggle(id) {
    const it = bkGet(id), info = bkInfo(id);
    if (it) {
      if (it.done && !confirmRemove()) return;
      bkList = bkList.filter(x => x.id !== id); photoDel(id); toast(`버킷리스트에서 뺐어요 · ${info.title}`);
    } else { bkList.push({ id, added: Date.now(), done: null, note: '' }); toast(`버킷리스트에 담았어요 · ${info.title}`); }
    bkSave(); bkSync();
  }
  // 인증샷이 있는 항목을 빼면 사진도 지워져서 한 번 물어봐요 (브라우저 기본 확인창 대신 두 번 누르기)
  let rmArm = null;
  function confirmRemove() { if (rmArm && Date.now() - rmArm < 2500) { rmArm = null; return true; } rmArm = Date.now(); toast('인증샷도 함께 지워져요. 한 번 더 누르면 빼요'); return false; }

  // 화면 곳곳의 담기 버튼 · 개수 갱신
  function bkSync() {
    document.querySelectorAll('[data-bk]').forEach(b => {
      const it = bkGet(b.dataset.bk), on = !!it;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      const lab = b.querySelector('.bk-lab'); if (lab) lab.textContent = on ? (it.done ? 'Done ✓' : 'Added ✓') : 'Bucket +';
    });
    const done = bkList.filter(x => x.done).length;
    document.querySelectorAll('.bk-count').forEach(c => { c.textContent = bkList.length ? `${done}/${bkList.length}` : '0'; });
    if (bucketOpen) bkRender();
  }

  /* ---------- 페이지 그리기 ---------- */
  function bkRender() {
    const done = bkList.filter(x => x.done).length, total = bkList.length;
    $('#bkStats').innerHTML = `<span><b>${String(total).padStart(2, '0')}</b>담은 것</span><span><b>${String(done).padStart(2, '0')}</b>완료</span><span><b>${String(total - done).padStart(2, '0')}</b>남은 것</span>`;
    $('#bkBar').style.setProperty('--p', total ? done / total : 0);
    $('#bkCrumb').textContent = `My Bucket List — ${done} / ${total}`;
    bkRenderWall(); bkRenderList(); bkRenderPick();
  }

  function seeded(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; }
  function bkRenderWall() {
    const W = bkWall.clientWidth; if (!W) return;
    const post = W > 720 ? 54 : 26, x0 = post - 6, x1 = W - post + 6;
    const k = W > 1180 ? 6 : W > 900 ? 5 : W > 640 ? 4 : W > 430 ? 3 : 2;
    const cell = (x1 - x0) / k, pw = Math.min(196, cell * .8), ph = pw * 1.24, pitch = ph + 78, top0 = 58;
    const done = bkList.filter(x => x.done).sort((a, b) => a.done - b.done), todo = bkList.filter(x => !x.done);
    const slots = [...done.map(x => ['p', x]), ...todo.map(x => ['g', x])];
    const rows = Math.max(2, Math.ceil(slots.length / k) + 1);   // 맨 아래 한 줄은 빈 집게만 (다음 사진 자리)
    const sag = Math.min(34, (x1 - x0) * .035);
    const H = top0 + rows * pitch;
    let svg = `<svg class="bk-strings" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">`;
    let html = '';
    for (let r = 0; r < rows; r++) {
      const y = top0 + r * pitch, s = sag * (r % 2 ? 1.15 : 1);
      const d = `M${x0} ${y}Q${(x0 + x1) / 2} ${y + 2 * s} ${x1} ${y}`;
      svg += `<path class="tw" d="${d}"/><path class="tw2" d="${d}"/><circle class="knot" cx="${x0}" cy="${y}" r="3.5"/><circle class="knot" cx="${x1}" cy="${y}" r="3.5"/>`;
      for (let c = 0; c < k; c++) {
        const i = r * k + c, x = x0 + cell * (c + .5), t = (x - x0) / (x1 - x0), yy = y + 4 * s * t * (1 - t);
        const slope = Math.atan2(4 * s * (1 - 2 * t), x1 - x0) * 180 / Math.PI;
        const slot = slots[i];
        const rot = slot ? (seeded(slot[1].id) - .5) * 11 + slope * .6 : slope;
        if (slot) {
          const [type, it] = slot, info = bkInfo(it.id), cap = it.note || info.title;
          if (type === 'p') {
            const src = bkPhotos.get(it.id);
            html += `<figure class="pl" data-pl="${it.id}" tabindex="0" role="button" aria-label="${esc(info.title)} 인증샷 크게 보기" style="left:${x - pw / 2}px;top:${yy + 4}px;width:${pw}px;--pw:${pw}px;--r:${rot.toFixed(2)}deg;--d:${(seeded(it.id + 'd') * 1.6).toFixed(2)}s">
              <div class="pl-photo">${src ? `<img src="${src}" alt="">` : ''}</div>
              <figcaption><span>${esc(cap)}</span><small>${KO[info.m]} · ${md(it.done)}</small></figcaption></figure>`;
          } else {
            html += `<figure class="pl ghost" data-up="${it.id}" tabindex="0" role="button" aria-label="${esc(info.title)} 인증샷 올리기" style="left:${x - pw / 2}px;top:${yy + 4}px;width:${pw}px;--pw:${pw}px;--r:${rot.toFixed(2)}deg">
              <div class="pl-photo"><span>인증샷<br>올리기 +</span></div>
              <figcaption><span>${esc(info.title)}</span><small>${KO[info.m]} · ${KIND[info.kind]}</small></figcaption></figure>`;
          }
        }
        html += `<i class="clip${slot ? '' : ' empty'}" style="left:${x}px;top:${yy}px;--r:${(slot ? rot : slope).toFixed(2)}deg" aria-hidden="true"></i>`;
      }
    }
    svg += '</svg>';
    bkWall.style.height = H + 'px';
    bkWall.innerHTML = `<i class="post l" aria-hidden="true"></i><i class="post r" aria-hidden="true"></i>${svg}${html}` +
      (bkList.length ? '' : `<div class="bk-empty"><p>아직 걸린 사진이 없어요</p><span>아래에서 이번 달 추천을 담고, 해낸 날 인증샷을 올리면<br>이 끈에 폴라로이드가 하나씩 걸려요.</span><button class="is-pill is-pill-inline" data-bk-jump="bk-pick"><span>추천 담으러 가기</span><span>Pick <span class="plus">+</span></span></button></div>`);
  }

  function bkRenderList() {
    const L = bkList.filter(x => bkFilter === 'all' || (bkFilter === 'done' ? x.done : !x.done)).sort((a, b) => (+a.id.split('-')[0]) - (+b.id.split('-')[0]) || a.added - b.added);
    document.querySelectorAll('[data-bk-filter]').forEach(b => b.classList.toggle('on', b.dataset.bkFilter === bkFilter));
    $('#bkList').innerHTML = L.length ? L.map(it => {
      const info = bkInfo(it.id), src = bkPhotos.get(it.id);
      return `<li class="${it.done ? 'done' : ''}" style="--acc:${ISSUE[info.m].acc}">
        <i class="bk-mon">[ ${pad(info.m)} ]</i>
        <div class="bk-t"><small>${MONTHS[info.m]} · ${KIND[info.kind]}</small><b>${esc(info.title)}</b><span>${esc(info.sub)}</span></div>
        <div class="bk-act">${it.done
          ? `<button class="bk-thumb" data-pl="${it.id}" aria-label="${esc(info.title)} 인증샷 보기">${src ? `<img src="${src}" alt="">` : ''}</button><span class="bk-when">완료 · ${md(it.done)}</span>`
          : `<button class="is-pill is-pill-inline bk-up" data-up="${it.id}"><span>인증샷 올리기</span><span class="plus">+</span></button>`}
          <button class="bk-x" data-bk="${it.id}" aria-label="${esc(info.title)} 버킷리스트에서 빼기">✕</button></div></li>`;
    }).join('') : `<li class="bk-none">${bkFilter === 'done' ? '아직 완료한 항목이 없어요. 첫 인증샷을 기다리고 있어요.' : bkFilter === 'todo' ? '남은 항목이 없어요. 전부 해냈어요!' : '담은 항목이 없어요. 아래 추천에서 마음에 드는 걸 담아 보세요.'}</li>`;
  }

  function bkRenderPick() {
    const m = bkPickMonth, D = ISSUE[m];
    $('#bk-pick').style.setProperty('--acc', D.acc);
    $('#bk-pick').style.setProperty('--on-acc', lum(D.acc) > .55 ? '#0A0A0A' : '#FFFFFF');
    $('#bkMonths').innerHTML = MONTHS.map((n, i) => `<button data-bk-month="${i}" class="${i === m ? 'on' : ''}" style="--acc:${ISSUE[i].acc}"><small>${pad(i)}</small>${n.slice(0, 3)}${bkItems(i).some(x => bkGet(x.id)) ? '<i aria-label="담은 항목 있음"></i>' : ''}</button>`).join('');
    $('#bkPickHead').innerHTML = `<h4>${KO[m]}의 추천 <span class="muted">· ${D.spot.t} · ${D.date.t}</span></h4><button class="bk-all" data-bk-all="${m}">${bkItems(m).every(x => bkGet(x.id)) ? '이 달 전부 담김 ✓' : '이 달 전부 담기 +'}</button>`;
    $('#bkCards').innerHTML = bkItems(m).map(x => `<article class="bk-card">
      ${x.img ? `<div class="bk-cimg"><img src="./images/${x.img}" alt="" loading="lazy" decoding="async"></div>` : `<div class="bk-cimg ph" aria-hidden="true">${icon(D.motif)}<span>${esc(x.sub.split(' · ')[0])}</span></div>`}
      <p class="is-meta">${KIND[x.kind]} · ${esc(x.sub)}</p><h5>${esc(x.title)}</h5><p class="bk-desc">${esc(x.desc)}</p>
      <button class="bk-add" data-bk="${x.id}" aria-pressed="false"><span class="bk-lab">Bucket +</span></button></article>`).join('');
  }

  /* ---------- 인증샷 올리기: 정사각형으로 잘라 줄여서 저장 ---------- */
  function bkAskPhoto(id) { bkUploadFor = id; bkFile.value = ''; bkFile.click(); }
  bkFile.addEventListener('change', async () => {
    const f = bkFile.files && bkFile.files[0], id = bkUploadFor; if (!f || !id) return;
    if (!/^image\//.test(f.type)) { toast('사진 파일만 올릴 수 있어요'); return; }
    try {
      const url = URL.createObjectURL(f), im = new Image();
      await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; });
      const s = Math.min(im.naturalWidth, im.naturalHeight), N = Math.min(720, s), cv = document.createElement('canvas');
      cv.width = cv.height = N;
      cv.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, N, N);
      URL.revokeObjectURL(url);
      await photoPut(id, cv.toDataURL('image/jpeg', .82));
      let it = bkGet(id); if (!it) { it = { id, added: Date.now(), done: null, note: '' }; bkList.push(it); }
      const first = !it.done; it.done = it.done || Date.now(); bkSave();
      const info = bkInfo(id); bkSync();
      if (first) {
        toast(`폴라로이드가 걸렸어요 · ${info.title}`);
        const left = bkItems(info.m).filter(x => bkGet(x.id) && !bkGet(x.id).done).length;
        if (bkItems(info.m).filter(x => bkGet(x.id)).length > 1 && !left) setTimeout(() => toast(`${KO[info.m]}에 담은 버킷리스트를 모두 해냈어요!`), 2300);
        if (bucketOpen) { bkJump('bk-wall'); requestAnimationFrame(() => bkWall.querySelector(`[data-pl="${id}"]`)?.classList.add('drop')); }
      } else toast('사진을 바꿨어요');
      if (bkLbId === id) bkOpenLb(id);
    } catch (e) { toast('사진을 불러오지 못했어요. 다른 사진으로 해 주세요'); }
  });

  /* ---------- 크게 보기 ---------- */
  function bkOpenLb(id) {
    const it = bkGet(id), info = bkInfo(id); if (!it) return;
    bkLbId = id;
    $('#bkLbBody').innerHTML = `<figure class="pl big" style="--r:${((seeded(id) - .5) * 5).toFixed(2)}deg"><div class="pl-photo">${bkPhotos.get(id) ? `<img src="${bkPhotos.get(id)}" alt="${esc(info.title)} 인증샷">` : ''}</div><figcaption><span>${esc(it.note || info.title)}</span><small>${KO[info.m]} · ${md(it.done)}</small></figcaption></figure>
      <div class="bk-lb-info" style="--acc:${ISSUE[info.m].acc}">
        <p class="is-meta">${MONTHS[info.m]} · ${KIND[info.kind]} · 완료 ${md(it.done)}</p>
        <h4>${esc(info.title)}</h4><p class="muted">${esc(info.sub)}</p>
        <label class="bk-note"><span>폴라로이드에 쓸 한 줄</span><input id="bkNote" maxlength="22" value="${esc(it.note)}" placeholder="${esc(info.title)}"></label>
        <div class="bk-lb-btns"><button class="is-pill is-pill-inline" data-up="${id}"><span>사진 바꾸기</span><span class="plus">+</span></button><button class="bk-undo" data-undo="${id}">완료 취소</button></div>
      </div>`;
    $('#bkNote').addEventListener('input', e => { it.note = e.target.value.trim(); bkSave(); const c = $('#bkLbBody figcaption span'); if (c) c.textContent = it.note || info.title; bkRenderWall(); });
    bkLb.hidden = false; requestAnimationFrame(() => bkLb.classList.add('on'));
    setTimeout(() => $('#bkLbClose').focus({ preventScroll: true }), 50);
  }
  function bkCloseLb() { bkLb.classList.remove('on'); bkLbId = null; setTimeout(() => { if (!bkLbId) bkLb.hidden = true; }, 300); }

  /* ---------- 열기 · 닫기 ---------- */
  async function openBucket() {
    if (bucketOpen) return;
    bucketOpen = true; bkPickMonth = issueOpen ? curIssue : cur;
    bucket.hidden = false; bucket.scrollTop = 0; body.classList.add('bucket-open');
    await photosReady; bkRender();
    requestAnimationFrame(() => { bucket.classList.add('on'); bkRenderWall(); });
    history.replaceState(null, '', '#bucket'); document.title = 'MONTHLY — My Bucket List';
    setTimeout(() => $('#bkClose').focus({ preventScroll: true }), 80);
  }
  function closeBucket() {
    if (!bucketOpen) return;
    bkCloseLb(); bucket.classList.remove('on'); body.classList.remove('bucket-open');
    setTimeout(() => { bucket.hidden = true; bucketOpen = false; }, reduce ? 0 : 650);
    history.replaceState(null, '', issueOpen ? `#${pad(curIssue)}-issue` : '#' + pad(cur));
    document.title = issueOpen ? `MONTHLY — Issue ${pad(curIssue)} · ${MONTHS[curIssue]}` : `MONTHLY — ${MONTHS[cur]}`;
  }
  function bkJump(id) { const el = document.getElementById(id); if (el) bucket.scrollTo({ top: el.offsetTop - 70, behavior: reduce ? 'auto' : 'smooth' }); }

  function bucketClick(e) {
    const t = e.target;
    if (t.closest('[data-bucket-open]')) { e.preventDefault(); openBucket(); return true; }
    const add = t.closest('[data-bk]'); if (add) { e.preventDefault(); e.stopPropagation(); bkToggle(add.dataset.bk); return true; }
    if (!bucketOpen) return false;
    if (t.closest('#bkLbClose') || t === bkLb) { bkCloseLb(); return true; }
    if (t.closest('[data-bk-close]')) { closeBucket(); return true; }
    const up = t.closest('[data-up]'); if (up) { bkAskPhoto(up.dataset.up); return true; }
    const pl = t.closest('[data-pl]'); if (pl) { bkOpenLb(pl.dataset.pl); return true; }
    const un = t.closest('[data-undo]'); if (un) { const it = bkGet(un.dataset.undo); if (it) { it.done = null; it.note = ''; photoDel(it.id); bkSave(); bkCloseLb(); bkSync(); toast('완료를 취소했어요. 다시 인증샷을 기다릴게요'); } return true; }
    const mo = t.closest('[data-bk-month]'); if (mo) { bkPickMonth = +mo.dataset.bkMonth; bkRenderPick(); bkSync(); return true; }
    const all = t.closest('[data-bk-all]'); if (all) { const L = bkItems(+all.dataset.bkAll).filter(x => !bkGet(x.id)); L.forEach(x => bkList.push({ id: x.id, added: Date.now(), done: null, note: '' })); bkSave(); bkSync(); if (L.length) toast(`${L.length}개를 담았어요`); return true; }
    const fl = t.closest('[data-bk-filter]'); if (fl) { bkFilter = fl.dataset.bkFilter; bkRenderList(); return true; }
    const j = t.closest('[data-bk-jump]'); if (j) { e.preventDefault(); bkJump(j.dataset.bkJump); return true; }
    return !!t.closest('#bucket');
  }
  // 키보드: 폴라로이드도 Enter로 열기
  addEventListener('keydown', e => {
    if (!bucketOpen || (e.key !== 'Enter' && e.key !== ' ')) return;
    const el = document.activeElement; if (!el || !el.matches('.pl[role="button"]')) return;
    e.preventDefault(); el.click();
  });
  bucket.addEventListener('scroll', () => { $('#bkHd').classList.toggle('solid', bucket.scrollTop > 40); }, { passive: true });
  let bkRT = 0; addEventListener('resize', () => { if (!bucketOpen) return; clearTimeout(bkRT); bkRT = setTimeout(bkRenderWall, 120); });
  const photosReady = photoLoadAll();
  photosReady.then(bkSync);
  bkSync();

  /* 제목 크기: 가장 긴 'September'가 [ ] 사이에 들어가도록 맞춤 (모든 달 같은 크기) */
  const titleRow = document.querySelector('.title-row');
  function fitTitle() {
    const m = document.createElement('span');
    m.textContent = 'September';
    m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;font-weight:500;letter-spacing:-.04em;';
    body.appendChild(m);
    const w = m.getBoundingClientRect().width; m.remove();
    const avail = innerWidth * (innerWidth <= 720 ? .7 : .72);
    titleRow.style.fontSize = Math.min(184, 100 * avail / w).toFixed(1) + 'px';
    document.documentElement.style.setProperty('--tfs', titleRow.style.fontSize);
  }
  fitTitle();

  addEventListener('resize', () => { fitTitle(); if (!introDone && !finishing) { fitBig(); geo = null; if (P) applyP(P); } });

  (document.fonts ? document.fonts.ready : Promise.resolve()).then(intro);
})();
