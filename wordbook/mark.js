/* 自作単語帳 マーク用共有スクリプト (tools.pug-o.jp)
 * 単語カードページ（window.CARDS と deck/pos が使えるページ）でのみ動作し、
 * それ以外のページでは何もしません。
 * セーブは本体アプリ /wordbook/ と共通キー paguo-wordbook-v1。
 * 保存するのは「setId:カード番号」の参照だけです（カード本文は保存しません）。
 */
(function () {
  'use strict';
  var KEY = 'paguo-wordbook-v1';

  function isCardPage() {
    return typeof window.CARDS !== 'undefined' && Array.isArray(window.CARDS) &&
      Array.isArray(window.deck) && typeof window.pos === 'number' &&
      !!document.getElementById('fc-count');
  }
  if (!isCardPage()) return;

  var setId = location.pathname.replace(/^\//, '').replace(/\.html$/, '');

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.marks)) return s;
    } catch (e) { /* fall through */ }
    return { v: 1, marks: [], known: [], rewarded: [], coins: 0, flipDaily: null, bookmark: { pos: 0 } };
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ }
  }
  function currentKey() {
    var c = window.deck[window.pos];
    if (!c || typeof c.no === 'undefined') return null;
    return setId + ':' + c.no;
  }

  var style = document.createElement('style');
  style.textContent =
    '.wbk-toggle{margin-left:6px;padding:6px 12px;border-radius:8px;border:1px solid #5b3a8e;' +
    'background:#fff;color:#5b3a8e;cursor:pointer;font-size:.92rem}' +
    '.wbk-toggle.on{background:#5b3a8e;color:#fff;font-weight:700}' +
    '.wbk-open{margin:10px 0 0;text-align:center}' +
    '.wbk-open a{color:#5b3a8e;font-weight:700}' +
    '.wbk-bulk{margin:10px 0 0;text-align:center}' +
    '.wbk-bulk button{padding:8px 14px;border-radius:8px;border:1px solid #5b3a8e;' +
    'background:#fff;color:#5b3a8e;cursor:pointer;font-size:.92rem;font-weight:700}' +
    '.wbk-bulk-msg{display:block;margin-top:6px;font-size:.9rem}' +
    '.wbk-bulk-msg button{margin-left:8px;padding:2px 10px;font-weight:400}';
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'wbk-toggle';
  btn.id = 'wbk-toggle';

  var bulkPaint = null;
  var nav = document.querySelector('.fc-nav');
  if (nav) {
    nav.appendChild(btn);
    var p = document.createElement('p');
    p.className = 'wbk-open';
    p.innerHTML = '<a href="/wordbook/">📖 自作単語帳を開く</a>（★を付けたカードだけを集めた、自分の単語帳です）';
    nav.parentNode.insertBefore(p, nav.nextSibling);
    addBulkButton(p);
  } else {
    var cnt = document.getElementById('fc-count');
    cnt.parentNode.insertBefore(btn, cnt.nextSibling);
  }

  function update() {
    var k = currentKey();
    var s = load();
    var on = k !== null && s.marks.indexOf(k) >= 0;
    btn.textContent = on ? '★ 単語帳に入っています' : '☆ 自作単語帳に入れる';
    btn.classList.toggle('on', on);
    btn.disabled = (k === null);
  }

  btn.addEventListener('click', function () {
    var k = currentKey();
    if (k === null) return;
    var s = load();
    var i = s.marks.indexOf(k);
    if (i >= 0) { s.marks.splice(i, 1); } else { s.marks.push(k); }
    save(s);
    update();
    if (bulkPaint) bulkPaint();
  });

  function setRefs() {
    var refs = [];
    window.CARDS.forEach(function (c) {
      if (c && typeof c.no !== 'undefined') refs.push(setId + ':' + c.no);
    });
    return refs;
  }
  function addBulkButton(anchor) {
    var wrap = document.createElement('p');
    wrap.className = 'wbk-bulk';
    var bulk = document.createElement('button');
    bulk.type = 'button';
    bulk.id = 'wbk-bulk-add';
    var msg = document.createElement('span');
    msg.className = 'wbk-bulk-msg';
    function paintBulk() {
      var refs = setRefs();
      var s = load();
      var have = refs.filter(function (r) { return s.marks.indexOf(r) >= 0; }).length;
      bulk.textContent = 'このセットを全部単語帳に追加（全' + refs.length + '枚／追加済み' + have + '枚）';
      bulk.disabled = (have >= refs.length);
    }
    bulk.addEventListener('click', function () {
      var refs = setRefs();
      var s = load();
      var missing = refs.filter(function (r) { return s.marks.indexOf(r) < 0; });
      if (!missing.length) { paintBulk(); return; }
      if (!window.confirm('このセットのカード' + missing.length + '枚を自作単語帳に追加しますか？')) return;
      missing.forEach(function (r) { s.marks.push(r); });
      save(s);
      update();
      paintBulk();
      msg.textContent = missing.length + '枚追加しました（単語帳は合計' + s.marks.length + '枚）';
      var undo = document.createElement('button');
      undo.type = 'button';
      undo.textContent = '取り消す';
      undo.addEventListener('click', function () {
        var s2 = load();
        s2.marks = s2.marks.filter(function (r) { return missing.indexOf(r) < 0; });
        save(s2);
        update();
        paintBulk();
        msg.textContent = '一括追加を取り消しました（単語帳は合計' + s2.marks.length + '枚）';
      });
      msg.appendChild(undo);
    });
    wrap.appendChild(bulk);
    wrap.appendChild(msg);
    anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
    paintBulk();
    bulkPaint = paintBulk;
  }
  var fcCount = document.getElementById('fc-count');
  if (window.MutationObserver && fcCount) {
    new MutationObserver(function () { update(); })
      .observe(fcCount, { childList: true, characterData: true, subtree: true });
  }
  update();

  /* --- 表裏反転の見える化・全画面・詳しい解説リンク（2026-12-07） --- */
  var EXPLAIN = {
    'takken/words/gyoho': {
      base: '/takken/35-37-jomen-kaisetsu.html',
      map: {143:'juyo-jiko-setsumei',144:'juyo-jiko-setsumei',146:'juyo-jiko-setsumei',
        145:'jomen-35-kimei',149:'jomen-35-kimei',147:'aite-gyosha',148:'it-jusetsu',
        150:'setsumei-jiko-toki-horei',151:'setsumei-jiko-toki-horei',
        152:'infra-shido',153:'infra-shido',154:'kizon-tatemono',238:'kizon-tatemono',239:'kizon-tatemono',
        155:'kinsen-hozen',156:'kinsen-hozen',157:'kinsen-hozen',167:'kinsen-hozen',
        158:'kyotakusho-35-2',159:'jomen-37-jiki-aite',160:'jomen-37-jiki-aite',161:'jomen-37-jiki-aite',
        162:'jomen-37-kimei',163:'jomen-37-kisai',164:'jomen-37-kisai',165:'jomen-37-bassoku',
        166:'chigai-35-37'}
    }
  };
  var stage = document.querySelector('.fc-stage');
  var flipBtn = document.getElementById('fc-flip');
  var fcCard = document.getElementById('fc-card');
  if (stage && flipBtn && fcCard) {
    var st2 = document.createElement('style');
    st2.textContent =
      '.fc-stage.fc-pseudo-fs{position:fixed;inset:0;z-index:9999;background:#fdfbf7;color:#26231f;overflow:auto;padding:16px;box-sizing:border-box;max-width:none}' +
      '.fc-stage:fullscreen{background:#fdfbf7;color:#26231f;overflow:auto;padding:16px;box-sizing:border-box;max-width:none}' +
      '.fc-stage.fc-pseudo-fs .fc-card,.fc-stage:fullscreen .fc-card{min-height:46vh;display:flex;flex-direction:column;justify-content:center}' +
      '@media (prefers-color-scheme:dark){.fc-stage.fc-pseudo-fs,.fc-stage:fullscreen{background:#211e1a;color:#f0ebe2}}' +
      '.fc-explain{margin:10px 0 0;text-align:center}' +
      '.fc-explain a.fc-explain-off{background:#e8e2f2;color:#7a6f92;pointer-events:none}' +
      '.fc-exit{display:none;position:fixed;top:12px;left:12px;z-index:10000;padding:10px 16px;border-radius:999px;border:1px solid #5b3a8e;background:#fff;color:#5b3a8e;font-weight:700;cursor:pointer}' +
      '.fc-stage.fc-pseudo-fs .fc-exit,.fc-stage:fullscreen .fc-exit{display:block}' +
      '.fc-explain a{display:inline-block;padding:9px 18px;border-radius:999px;background:#5b3a8e;color:#fff;font-weight:700;text-decoration:none}';
    document.head.appendChild(st2);

    var fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.id = 'fc-fullscreen';
    fsBtn.textContent = '⛶ 全画面';
    flipBtn.parentNode.appendChild(fsBtn);
    var prevBtn = document.createElement('button');
    prevBtn.type = 'button'; prevBtn.id = 'fc-prev'; prevBtn.textContent = '← 前のカード';
    var nextBtn = document.createElement('button');
    nextBtn.type = 'button'; nextBtn.id = 'fc-next'; nextBtn.textContent = '次のカード →';
    flipBtn.parentNode.insertBefore(prevBtn, flipBtn);
    flipBtn.parentNode.insertBefore(nextBtn, flipBtn.nextSibling);
    prevBtn.addEventListener('click', function () {
      if (window.pos > 0) { window.pos--; window.showCard(); }
    });
    nextBtn.addEventListener('click', function () {
      if (window.pos < window.deck.length - 1) { window.pos++; window.showCard(); }
    });
    var exitBtn = document.createElement('button');
    exitBtn.type = 'button'; exitBtn.className = 'fc-exit'; exitBtn.id = 'fc-exit';
    exitBtn.textContent = '← 元の画面に戻す';
    stage.appendChild(exitBtn);
    exitBtn.addEventListener('click', function () { fsBtn.click(); });
    function fsActive() {
      return !!(document.fullscreenElement || stage.classList.contains('fc-pseudo-fs'));
    }
    function fsPaint() { fsBtn.textContent = fsActive() ? '✕ 全画面を終了' : '⛶ 全画面'; }
    fsBtn.addEventListener('click', function () {
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      if (stage.classList.contains('fc-pseudo-fs')) { stage.classList.remove('fc-pseudo-fs'); fsPaint(); return; }
      if (stage.requestFullscreen) {
        var p = stage.requestFullscreen();
        if (p && p.catch) p.catch(function () { stage.classList.add('fc-pseudo-fs'); fsPaint(); });
      } else { stage.classList.add('fc-pseudo-fs'); fsPaint(); }
    });
    document.addEventListener('fullscreenchange', fsPaint);

    var explainP = document.createElement('p');
    explainP.className = 'fc-explain';
    var explainA = document.createElement('a');
    explainA.textContent = '詳しい解説はこちら →';
    explainP.appendChild(explainA);
    stage.appendChild(explainP);

    function paintFlip() {
      var flippedNow = fcCard.classList.contains('flipped');
      flipBtn.textContent = flippedNow ? '表に戻る' : '答えを見る';
      var ex = EXPLAIN[setId];
      var c = window.deck[window.pos];
      var anchor = (ex && c && typeof c.no !== 'undefined') ? ex.map[c.no] : null;
      if (anchor) {
        explainA.href = ex.base + '#' + anchor;
        explainA.className = '';
        explainA.textContent = '詳しい解説はこちら →';
        explainA.removeAttribute('aria-disabled');
      } else {
        explainA.removeAttribute('href');
        explainA.className = 'fc-explain-off';
        explainA.textContent = '詳しい解説はこちら（準備中）';
        explainA.setAttribute('aria-disabled', 'true');
      }
      prevBtn.disabled = (window.pos <= 0);
      nextBtn.disabled = (window.pos >= window.deck.length - 1);
    }
    new MutationObserver(paintFlip).observe(fcCard, { attributes: true, attributeFilter: ['class'] });
    if (fcCount) new MutationObserver(paintFlip)
      .observe(fcCount, { childList: true, characterData: true, subtree: true });
    paintFlip();

    /* 参考配置：カード主役・右上しおり・右下チェック・進捗バー・上部切り替え */
    var st3 = document.createElement('style');
    st3.textContent =
      '.fc-stage{position:relative}' +
      '.fc-card{min-height:340px;display:flex;flex-direction:column;justify-content:center;text-align:center}' +
      '.fc-topbar{display:flex;gap:8px;justify-content:flex-end;margin:0 0 10px;flex-wrap:wrap}' +
      '.fc-topbar button,.fc-topbar a{padding:8px 14px;border-radius:999px;border:1px solid #5b3a8e;background:#fff;color:#5b3a8e;cursor:pointer;font-size:.92rem;text-decoration:none;font-weight:700}' +
      '.fc-corner{position:absolute;z-index:5;width:46px;height:46px;border-radius:12px;border:1px solid #5b3a8e;background:#fff;color:#5b3a8e;font-size:1.25rem;cursor:pointer;line-height:1}' +
      '.fc-corner-bookmark{top:10px;right:10px}' +
      '.fc-corner-bookmark.on{background:#5b3a8e;color:#fff}' +
      '.fc-corner-check{bottom:10px;right:10px;border-color:#2e4a3a;color:#2e4a3a}' +
      '.fc-progress{height:8px;background:#e8e2f2;border-radius:999px;margin:14px 0 4px;overflow:hidden}' +
      '.fc-progress i{display:block;height:100%;background:#5b3a8e;border-radius:999px;transition:width .25s}' +
      '.fc-count{text-align:right}' +
      '.fc-mascot{right:auto;left:12px}';
    document.head.appendChild(st3);
    var topbar = document.createElement('div');
    topbar.className = 'fc-topbar';
    var tbFs = document.createElement('button'); tbFs.type='button'; tbFs.textContent='⛶ 全画面';
    tbFs.addEventListener('click', function(){ fsBtn.click(); });
    var tbList = document.createElement('a');
    tbList.textContent = '一覧';
    tbList.href = location.pathname.replace(/\.html$/, '-list.html');
    var tbQuiz = document.createElement('button'); tbQuiz.type='button'; tbQuiz.textContent='テスト';
    tbQuiz.addEventListener('click', function(){
      var q = document.querySelector('[data-tab="quiz"]');
      if (q) { q.click(); q.scrollIntoView({behavior:'smooth'}); }
    });
    topbar.appendChild(tbFs); topbar.appendChild(tbList); topbar.appendChild(tbQuiz);
    stage.insertBefore(topbar, stage.firstChild);
    var bm = document.createElement('button');
    bm.type='button'; bm.className='fc-corner fc-corner-bookmark'; bm.id='fc-bookmark';
    bm.setAttribute('aria-label','自作単語帳に追加');
    bm.addEventListener('click', function(e){ e.stopPropagation(); btn.click(); paintCorner(); });
    fcCard.appendChild(bm);
    var ck = document.createElement('button');
    ck.type='button'; ck.className='fc-corner fc-corner-check'; ck.id='fc-check';
    ck.textContent='✓'; ck.setAttribute('aria-label','覚えた');
    ck.addEventListener('click', function(e){
      e.stopPropagation();
      var k=document.getElementById('fc-known'); if(k) k.click();
    });
    fcCard.appendChild(ck);
    var prog = document.createElement('div');
    prog.className='fc-progress'; prog.innerHTML='<i id="fc-progress-bar"></i>';
    var cntEl = document.getElementById('fc-count');
    cntEl.parentNode.insertBefore(prog, cntEl);
    function paintCorner(){
      var k = currentKey(); var st = load();
      var on = k !== null && st.marks.indexOf(k) >= 0;
      bm.textContent = on ? '★' : '☆';
      bm.classList.toggle('on', on);
      var bar = document.getElementById('fc-progress-bar');
      if (bar && window.deck.length) bar.style.width = ((window.pos+1)/window.deck.length*100) + '%';
    }
    if (fcCount) new MutationObserver(paintCorner)
      .observe(fcCount, {childList:true, characterData:true, subtree:true});
    paintCorner();

    /* 全画面時の配置：カードいっぱい・左右矢印・下部操作バー・枚数中央 */
    var st4 = document.createElement('style');
    st4.textContent =
      '.fc-stage.fc-pseudo-fs .fc-card,.fc-stage:fullscreen .fc-card{min-height:62vh}' +
      '.fc-stage.fc-pseudo-fs .fc-count,.fc-stage:fullscreen .fc-count{text-align:center;font-size:1.05rem}' +
      '.fc-stage.fc-pseudo-fs #fc-prev,.fc-stage:fullscreen #fc-prev{position:fixed;left:8px;top:50%;transform:translateY(-50%);z-index:10000;width:52px;height:76px;border-radius:14px;font-size:0;background:#fff}' +
      '.fc-stage.fc-pseudo-fs #fc-next,.fc-stage:fullscreen #fc-next{position:fixed;right:8px;top:50%;transform:translateY(-50%);z-index:10000;width:52px;height:76px;border-radius:14px;font-size:0;background:#fff}' +
      '.fc-stage.fc-pseudo-fs #fc-prev::after,.fc-stage:fullscreen #fc-prev::after{content:"‹";font-size:2rem}' +
      '.fc-stage.fc-pseudo-fs #fc-next::after,.fc-stage:fullscreen #fc-next::after{content:"›";font-size:2rem}' +
      '.fc-stage.fc-pseudo-fs .fc-nav,.fc-stage:fullscreen .fc-nav{position:sticky;bottom:0;background:inherit;padding:10px 0}' +
      '@media (max-width:560px){.fc-stage.fc-pseudo-fs #fc-prev,.fc-stage:fullscreen #fc-prev,.fc-stage.fc-pseudo-fs #fc-next,.fc-stage:fullscreen #fc-next{width:44px;height:64px}}';
    document.head.appendChild(st4);
    document.querySelectorAll('.fc-front .fc-meta').forEach(function (el) {
      if (el.textContent.indexOf('タップすると答え') >= 0)
        el.textContent = 'カードをタップすると答えが出ます。もう一度タップで表に戻ります';
    });
  }
})();
