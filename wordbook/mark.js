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
})();
