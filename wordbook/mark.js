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
    '.wbk-open a{color:#5b3a8e;font-weight:700}';
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'wbk-toggle';
  btn.id = 'wbk-toggle';

  var nav = document.querySelector('.fc-nav');
  if (nav) {
    nav.appendChild(btn);
    var p = document.createElement('p');
    p.className = 'wbk-open';
    p.innerHTML = '<a href="/wordbook/">📖 自作単語帳を開く</a>（★を付けたカードだけを集めた、自分の単語帳です）';
    nav.parentNode.insertBefore(p, nav.nextSibling);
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
  });

  var fcCount = document.getElementById('fc-count');
  if (window.MutationObserver && fcCount) {
    new MutationObserver(function () { update(); })
      .observe(fcCount, { childList: true, characterData: true, subtree: true });
  }
  update();
})();
