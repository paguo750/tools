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
    '.wbk-bulk .wbk-bulk-remove{margin-left:8px}' +
    '.wbk-bulk-msg{display:block;margin-top:6px;font-size:.9rem}' +
    '.wbk-bulk-msg button{margin-left:8px;padding:2px 10px;font-weight:400}';
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'wbk-toggle';
  btn.id = 'wbk-toggle';

  var bulkPaint = null;
  var cornerPaint = null;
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

  function toggleMark() {
    var k = currentKey();
    if (k === null) return;
    var s = load();
    var i = s.marks.indexOf(k);
    if (i >= 0) { s.marks.splice(i, 1); } else { s.marks.push(k); }
    save(s);
    update();
    if (bulkPaint) bulkPaint();
    if (cornerPaint) cornerPaint();
  }
  btn.addEventListener('click', toggleMark);

  function setRefs() {
    var refs = [];
    window.CARDS.forEach(function (c) {
      if (c && typeof c.no !== 'undefined') refs.push(setId + ':' + c.no);
    });
    return refs;
  }
  function addBulkButton(anchor) {
    var wrap2 = document.createElement('p');
    wrap2.className = 'wbk-bulk';
    var bulk = document.createElement('button');
    bulk.type = 'button';
    bulk.id = 'wbk-bulk-add';
    var bulkRm = document.createElement('button');
    bulkRm.type = 'button';
    bulkRm.id = 'wbk-bulk-remove';
    bulkRm.className = 'wbk-bulk-remove';
    var msg = document.createElement('span');
    msg.className = 'wbk-bulk-msg';
    function paintBulk() {
      var refs = setRefs();
      var s = load();
      var have = refs.filter(function (r) { return s.marks.indexOf(r) >= 0; }).length;
      bulk.textContent = 'このセットを全部単語帳に追加（全' + refs.length + '枚／追加済み' + have + '枚）';
      bulk.disabled = (have >= refs.length);
      bulkRm.textContent = 'このセットを全部単語帳から外す（追加済み' + have + '枚）';
      bulkRm.disabled = (have === 0);
    }
    function afterBulk(s, text, undoFn) {
      save(s);
      update();
      if (cornerPaint) cornerPaint();
      paintBulk();
      msg.textContent = text;
      var undo = document.createElement('button');
      undo.type = 'button';
      undo.textContent = '取り消す';
      undo.addEventListener('click', function () {
        var s2 = load();
        undoFn(s2);
        save(s2);
        update();
      if (cornerPaint) cornerPaint();
      paintBulk();
        msg.textContent = '取り消しました（単語帳は合計' + s2.marks.length + '枚）';
      });
      msg.appendChild(undo);
    }
    bulk.addEventListener('click', function () {
      var refs = setRefs();
      var s = load();
      var missing = refs.filter(function (r) { return s.marks.indexOf(r) < 0; });
      if (!missing.length) { paintBulk(); return; }
      if (!window.confirm('このセットのカード' + missing.length + '枚を自作単語帳に追加しますか？')) return;
      missing.forEach(function (r) { s.marks.push(r); });
      afterBulk(s, missing.length + '枚追加しました（単語帳は合計' + s.marks.length + '枚）', function (s2) {
        s2.marks = s2.marks.filter(function (r) { return missing.indexOf(r) < 0; });
      });
    });
    bulkRm.addEventListener('click', function () {
      var refs = setRefs();
      var s = load();
      var present = refs.filter(function (r) { return s.marks.indexOf(r) >= 0; });
      if (!present.length) { paintBulk(); return; }
      if (!window.confirm('このセットのカード' + present.length + '枚を自作単語帳から外しますか？（コインは減りません）')) return;
      s.marks = s.marks.filter(function (r) { return present.indexOf(r) < 0; });
      afterBulk(s, present.length + '枚外しました（単語帳は合計' + s.marks.length + '枚）', function (s2) {
        present.forEach(function (r) { if (s2.marks.indexOf(r) < 0) s2.marks.push(r); });
      });
    });
    wrap2.appendChild(bulk);
    wrap2.appendChild(bulkRm);
    wrap2.appendChild(msg);
    anchor.parentNode.insertBefore(wrap2, anchor.nextSibling);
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
    },
    /* shokenka-explain:start */
    'shokenka/words/101-106': { base: '', map: { 1:'/shokenka/kigyo-kachi-kaisetsu.html#kigyo-kachi-kabunushi-kachi',2:'/shokenka/kigyo-kachi-kaisetsu.html#kigyo-kachi-kabunushi-kachi',3:'/shokenka/kigyo-kachi-kaisetsu.html#kigyo-kachi-kabunushi-kachi',4:'/shokenka/kigyo-kachi-kaisetsu.html#jika-sogaku',5:'/shokenka/kigyo-kachi-kaisetsu.html#jika-sogaku',6:'/shokenka/kigyo-kachi-kaisetsu.html#jika-sogaku',7:'/shokenka/kigyo-kachi-kaisetsu.html#kabunushi-kachi-max',8:'/shokenka/kigyo-kachi-kaisetsu.html#kabunushi-kachi-max',9:'/shokenka/kigyo-kachi-kaisetsu.html#jun-fusai',10:'/shokenka/kigyo-kachi-kaisetsu.html#jun-fusai',11:'/shokenka/shihon-cost-kaisetsu.html#shihon-cost-toha',12:'/shokenka/shihon-cost-kaisetsu.html#shihon-cost-toha',13:'/shokenka/shihon-cost-kaisetsu.html#shihon-cost-toha',14:'/shokenka/shihon-cost-kaisetsu.html#wacc-keisan',15:'/shokenka/shihon-cost-kaisetsu.html#wacc-keisan',16:'/shokenka/shihon-cost-kaisetsu.html#wacc-keisan',17:'/shokenka/shihon-cost-kaisetsu.html#shihon-kosei',18:'/shokenka/shihon-cost-kaisetsu.html#shihon-kosei',19:'/shokenka/shihon-cost-kaisetsu.html#eva-keisan',20:'/shokenka/shihon-cost-kaisetsu.html#eva-keisan',21:'/shokenka/shihon-cost-kaisetsu.html#eva-minus',22:'/shokenka/shihon-cost-kaisetsu.html#eva-minus',23:'/shokenka/roe-roic-kaisetsu.html#roe-roa-roic',24:'/shokenka/roe-roic-kaisetsu.html#roe-roa-roic',25:'/shokenka/roe-roic-kaisetsu.html#roe-roa-roic',26:'/shokenka/roe-roic-kaisetsu.html#roic-wacc-dupont',27:'/shokenka/roe-roic-kaisetsu.html#roic-wacc-dupont',28:'/shokenka/roe-roic-kaisetsu.html#roic-wacc-dupont',29:'/shokenka/roe-roic-kaisetsu.html#fcf-toha',30:'/shokenka/roe-roic-kaisetsu.html#fcf-toha',31:'/shokenka/roe-roic-kaisetsu.html#fcf-rieki-chigai',32:'/shokenka/roe-roic-kaisetsu.html#fcf-rieki-chigai',33:'/shokenka/dcf-kigyo-kachi-kaisetsu.html#dcf-toha',34:'/shokenka/dcf-kigyo-kachi-kaisetsu.html#dcf-toha',35:'/shokenka/dcf-kigyo-kachi-kaisetsu.html#dcf-tejun',36:'/shokenka/dcf-kigyo-kachi-kaisetsu.html#dcf-tejun',37:'/shokenka/dcf-kigyo-kachi-kaisetsu.html#dcf-chuui',38:'/shokenka/dcf-kigyo-kachi-kaisetsu.html#dcf-chuui',39:'/shokenka/dcf-kigyo-kachi-kaisetsu.html#multiple-ebitda',40:'/shokenka/dcf-kigyo-kachi-kaisetsu.html#multiple-ebitda',41:'/shokenka/cre-pre-kaisetsu.html#cre-pre-toha',42:'/shokenka/cre-pre-kaisetsu.html#cre-pre-toha',43:'/shokenka/cre-pre-kaisetsu.html#cre-pre-toha',44:'/shokenka/cre-pre-kaisetsu.html#hoyu-merit-demerit',45:'/shokenka/cre-pre-kaisetsu.html#hoyu-merit-demerit',46:'/shokenka/cre-pre-kaisetsu.html#hoyu-chinshaku-handan',47:'/shokenka/cre-pre-kaisetsu.html#hoyu-chinshaku-handan',48:'/shokenka/cre-pre-kaisetsu.html#cre-management-pre-katsuyo',49:'/shokenka/cre-pre-kaisetsu.html#cre-management-pre-katsuyo',50:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#ryudoka-sale-leaseback',51:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#ryudoka-sale-leaseback',52:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#sale-leaseback-merit-chuiten',53:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#sale-leaseback-merit-chuiten',54:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#baikyaku-zaimu-shokenka',55:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#baikyaku-zaimu-shokenka',56:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#baikyaku-shinai-chotatsu-haikei',57:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#baikyaku-shinai-chotatsu-haikei',58:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#kakaku-kettei-chinshaku-risk',59:'/shokenka/hoyu-baikyaku-ryudoka-kaisetsu.html#kakaku-kettei-chinshaku-risk',60:'/shokenka/balance-sheet-shihyo-kaisetsu.html#balance-sheet-offbalance',61:'/shokenka/balance-sheet-shihyo-kaisetsu.html#balance-sheet-offbalance',62:'/shokenka/balance-sheet-shihyo-kaisetsu.html#jiko-shihon-hiritsu-chobo-jika',63:'/shokenka/balance-sheet-shihyo-kaisetsu.html#jiko-shihon-hiritsu-chobo-jika',64:'/shokenka/balance-sheet-shihyo-kaisetsu.html#genson-jika-kaiji',65:'/shokenka/balance-sheet-shihyo-kaisetsu.html#genson-jika-kaiji',66:'/shokenka/balance-sheet-shihyo-kaisetsu.html#lease-onbalance-shihyo-matome',67:'/shokenka/balance-sheet-shihyo-kaisetsu.html#lease-onbalance-shihyo-matome',68:'/shokenka/corporate-governance-kaisetsu.html#governance-toha-hoyu',69:'/shokenka/corporate-governance-kaisetsu.html#governance-toha-hoyu',70:'/shokenka/corporate-governance-kaisetsu.html#kabunushi-taiwa-zengkan',71:'/shokenka/corporate-governance-kaisetsu.html#kabunushi-taiwa-zengkan',72:'/shokenka/corporate-governance-kaisetsu.html#rieki-sohan-seisaku-kaiji',73:'/shokenka/corporate-governance-kaisetsu.html#rieki-sohan-seisaku-kaiji',74:'/shokenka/corporate-governance-kaisetsu.html#rieki-sohan-seisaku-kaiji',75:'/shokenka/shokugyo-rinri-kaisetsu.html#shokugyo-rinri-toha',76:'/shokenka/shokugyo-rinri-kaisetsu.html#shokugyo-rinri-toha',77:'/shokenka/shokugyo-rinri-kaisetsu.html#chujitsu-gimu',78:'/shokenka/shokugyo-rinri-kaisetsu.html#chujitsu-gimu',79:'/shokenka/shokugyo-rinri-kaisetsu.html#chujitsu-gimu',80:'/shokenka/shokugyo-rinri-kaisetsu.html#senmon-noryoku-seijitsu',81:'/shokenka/shokugyo-rinri-kaisetsu.html#senmon-noryoku-seijitsu',82:'/shokenka/shokugyo-rinri-kaisetsu.html#senmon-noryoku-seijitsu',83:'/shokenka/rieki-sohan-insider-kaisetsu.html#rieki-sohan-toha',84:'/shokenka/rieki-sohan-insider-kaisetsu.html#rieki-sohan-toha',85:'/shokenka/rieki-sohan-insider-kaisetsu.html#rieki-sohan-toha',86:'/shokenka/rieki-sohan-insider-kaisetsu.html#insider-torihiki',87:'/shokenka/rieki-sohan-insider-kaisetsu.html#insider-torihiki',88:'/shokenka/rieki-sohan-insider-kaisetsu.html#insider-torihiki',89:'/shokenka/rieki-sohan-insider-kaisetsu.html#shuhi-gimu',90:'/shokenka/rieki-sohan-insider-kaisetsu.html#shuhi-gimu',91:'/shokenka/rieki-sohan-insider-kaisetsu.html#joho-shadan-front',92:'/shokenka/rieki-sohan-insider-kaisetsu.html#joho-shadan-front',93:'/shokenka/setsumei-sekinin-kaisetsu.html#setsumei-sekinin-toha',94:'/shokenka/setsumei-sekinin-kaisetsu.html#tekigosei-dantei',95:'/shokenka/setsumei-sekinin-kaisetsu.html#tekigosei-dantei',96:'/shokenka/setsumei-sekinin-kaisetsu.html#setsumei-sekinin-toha',97:'/shokenka/setsumei-sekinin-kaisetsu.html#compliance-taisei',98:'/shokenka/setsumei-sekinin-kaisetsu.html#compliance-taisei',99:'/shokenka/setsumei-sekinin-kaisetsu.html#fushyoji-kujo',100:'/shokenka/setsumei-sekinin-kaisetsu.html#fushyoji-kujo',101:'/shokenka/hansha-money-laundering-kaisetsu.html#hansha-taio',102:'/shokenka/hansha-money-laundering-kaisetsu.html#hansha-taio',103:'/shokenka/hansha-money-laundering-kaisetsu.html#money-laundering',104:'/shokenka/hansha-money-laundering-kaisetsu.html#money-laundering',105:'/shokenka/hansha-money-laundering-kaisetsu.html#money-laundering',106:'/shokenka/hansha-money-laundering-kaisetsu.html#zoshuwai-setsudai',107:'/shokenka/hansha-money-laundering-kaisetsu.html#zoshuwai-setsudai',108:'/shokenka/hansha-money-laundering-kaisetsu.html#keizoku-kyoiku-dilemma',109:'/shokenka/hansha-money-laundering-kaisetsu.html#keizoku-kyoiku-dilemma',110:'/shokenka/hansha-money-laundering-kaisetsu.html#keizoku-kyoiku-dilemma' } },
    'shokenka/words/102': { base: '', map: { 1:'/shokenka/shokenka-shikumi-kaisetsu.html#shokenka-toha',2:'/shokenka/shokenka-shikumi-kaisetsu.html#shokenka-toha',3:'/shokenka/shokenka-shikumi-kaisetsu.html#originator-arranger-spc',4:'/shokenka/shokenka-shikumi-kaisetsu.html#originator-arranger-spc',5:'/shokenka/shokenka-shikumi-kaisetsu.html#originator-arranger-spc',6:'/shokenka/shokenka-shikumi-kaisetsu.html#tosan-kakuri-true-sale',7:'/shokenka/shokenka-shikumi-kaisetsu.html#tosan-kakuri-true-sale',8:'/shokenka/shokenka-shikumi-kaisetsu.html#tosan-kakuri-true-sale',9:'/shokenka/shokenka-shikumi-kaisetsu.html#servicer-trustee-senmonka',10:'/shokenka/shokenka-shikumi-kaisetsu.html#servicer-trustee-senmonka',11:'/shokenka/shokenka-shikumi-kaisetsu.html#toshika-nagare',12:'/shokenka/shokenka-shikumi-kaisetsu.html#toshika-nagare',13:'/shokenka/shokenka-shikumi-kaisetsu.html#toshika-nagare',14:'/shokenka/shokenka-shikumi-kaisetsu.html#waterfall-yusen-retto',15:'/shokenka/shokenka-shikumi-kaisetsu.html#waterfall-yusen-retto',16:'/shokenka/shokenka-shikumi-kaisetsu.html#shin-yo-hokan-kakuzuke',17:'/shokenka/shokenka-shikumi-kaisetsu.html#shin-yo-hokan-kakuzuke',18:'/shokenka/shokenka-shikumi-kaisetsu.html#shin-yo-hokan-kakuzuke',19:'/shokenka/shokenka-shikumi-kaisetsu.html#servicer-trustee-senmonka',20:'/shokenka/shokenka-shikumi-kaisetsu.html#am-pm',21:'/shokenka/shokenka-shikumi-kaisetsu.html#am-pm',22:'/shokenka/shokenka-shikumi-kaisetsu.html#shokenka-toha',23:'/shokenka/shokenka-shikumi-kaisetsu.html#offbalance-nonrecourse',24:'/shokenka/shokenka-shikumi-kaisetsu.html#offbalance-nonrecourse',25:'/shokenka/shokenka-shikumi-kaisetsu.html#offbalance-nonrecourse',26:'/shokenka/shokenka-shikumi-kaisetsu.html#offbalance-nonrecourse',27:'/shokenka/shokenka-ruikei-kaisetsu.html#jreit-shibo',28:'/shokenka/shokenka-ruikei-kaisetsu.html#jreit-shibo',29:'/shokenka/shokenka-ruikei-kaisetsu.html#jreit-shibo',30:'/shokenka/shokenka-ruikei-kaisetsu.html#tmk-gktk',31:'/shokenka/shokenka-ruikei-kaisetsu.html#tmk-gktk',32:'/shokenka/shokenka-ruikei-kaisetsu.html#shintaku-juekiken',33:'/shokenka/shokenka-ruikei-kaisetsu.html#tokutei-kyodo',34:'/shokenka/shokenka-ruikei-kaisetsu.html#abs-cmbs-rmbs',35:'/shokenka/shokenka-ruikei-kaisetsu.html#abs-cmbs-rmbs',36:'/shokenka/shokenka-ruikei-kaisetsu.html#kaihatsu-leaseback',37:'/shokenka/shokenka-ruikei-kaisetsu.html#equity-debt',38:'/shokenka/shokenka-ruikei-kaisetsu.html#equity-debt',39:'/shokenka/shokenka-ruikei-kaisetsu.html#equity-debt',40:'/shokenka/shokenka-ruikei-kaisetsu.html#equity-debt',41:'/shokenka/shokenka-ruikei-kaisetsu.html#tokumei-open-closed',42:'/shokenka/shokenka-ruikei-kaisetsu.html#jreit-shibo',43:'/shokenka/shokenka-ruikei-kaisetsu.html#tokumei-open-closed',44:'/shokenka/shokenka-ruikei-kaisetsu.html#core-valueadded-opportunistic',45:'/shokenka/shokenka-ruikei-kaisetsu.html#core-valueadded-opportunistic',46:'/shokenka/shokenka-ruikei-kaisetsu.html#core-valueadded-opportunistic',47:'/shokenka/shokenka-ruikei-kaisetsu.html#kaihatsu-leaseback',48:'/shokenka/shokenka-ruikei-kaisetsu.html#abs-cmbs-rmbs',49:'/shokenka/shokenka-ruikei-kaisetsu.html#tokumei-open-closed',50:'/shokenka/shokenka-ruikei-kaisetsu.html#tokumei-open-closed',51:'/shokenka/shokenka-ruikei-kaisetsu.html#tmk-gktk',52:'/shokenka/shokenka-ruikei-kaisetsu.html#shintaku-juekiken',53:'/shokenka/shokenka-ruikei-kaisetsu.html#tokutei-kyodo',54:'/shokenka/shokenka-ruikei-kaisetsu.html#sogo-tokuka-reit',55:'/shokenka/shokenka-ruikei-kaisetsu.html#sogo-tokuka-reit',56:'/shokenka/shokenka-ruikei-kaisetsu.html#shintaku-juekiken',57:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#chokusetsu-kansetsu',58:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#chokusetsu-kansetsu',59:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#chokusetsu-kansetsu',60:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#shihon-tanki-shijo',61:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#shihon-tanki-shijo',62:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#hakko-ryutsu',63:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#ginko-yakuwari',64:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#ginko-yakuwari',65:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#shintaku-shoken-gaisha',66:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#shintaku-shoken-gaisha',67:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#hoken-toshi-shintaku',68:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#chukai-kessai-kakaku',69:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#chukai-kessai-kakaku',70:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#kinri-ryudosei-kashidashi',71:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#saiseki-kabushiki-shijo',72:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#saiseki-kabushiki-shijo',73:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#hoken-toshi-shintaku',74:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#kinri-ryudosei-kashidashi',75:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#kinri-ryudosei-kashidashi',76:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#ginko-yakuwari',77:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#hakko-ryutsu',78:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#shintaku-shoken-gaisha',79:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#shintaku-shoken-gaisha',80:'/shokenka/kinyu-shijo-kikan-kaisetsu.html#chukai-kessai-kakaku',81:'/shokenka/kikan-toshika-kaisetsu.html#kikan-toshika-toha',82:'/shokenka/kikan-toshika-kaisetsu.html#kikan-toshika-toha',83:'/shokenka/kikan-toshika-kaisetsu.html#kikan-toshika-toha',84:'/shokenka/kikan-toshika-kaisetsu.html#gpif-db-dc',85:'/shokenka/kikan-toshika-kaisetsu.html#gpif-db-dc',86:'/shokenka/kikan-toshika-kaisetsu.html#gpif-db-dc',87:'/shokenka/kikan-toshika-kaisetsu.html#nenkin-fudosan-alm',88:'/shokenka/kikan-toshika-kaisetsu.html#nenkin-fudosan-alm',89:'/shokenka/kikan-toshika-kaisetsu.html#swf',90:'/shokenka/kikan-toshika-kaisetsu.html#swf',91:'/shokenka/kikan-toshika-kaisetsu.html#hoken-ginko',92:'/shokenka/kikan-toshika-kaisetsu.html#hoken-ginko',93:'/shokenka/kikan-toshika-kaisetsu.html#hoken-ginko',94:'/shokenka/kikan-toshika-kaisetsu.html#kyosai-bunsan',95:'/shokenka/kikan-toshika-kaisetsu.html#kyosai-bunsan',96:'/shokenka/kikan-toshika-kaisetsu.html#kyosai-bunsan',97:'/shokenka/kikan-toshika-kaisetsu.html#alternative-jutakusha',98:'/shokenka/kikan-toshika-kaisetsu.html#alternative-jutakusha',99:'/shokenka/kikan-toshika-kaisetsu.html#alternative-jutakusha',100:'/shokenka/kikan-toshika-kaisetsu.html#benchmark-shibo-kaigai',101:'/shokenka/kikan-toshika-kaisetsu.html#benchmark-shibo-kaigai',102:'/shokenka/kikan-toshika-kaisetsu.html#benchmark-shibo-kaigai',103:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#beikoku-reit-haikei',104:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#beikoku-reit-haikei',105:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#beikoku-reit-haikei',106:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#jreit-tanjo-shibo',107:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#jreit-tanjo-shibo',108:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#jreit-tanjo-shibo',109:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#kibo-hikaku-ares-shisu',110:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#kibo-hikaku-ares-shisu',111:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#kibo-hikaku-ares-shisu',112:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#kakudai-yoin-lehman-seido',113:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#kakudai-yoin-lehman-seido',114:'/shokenka/rekishi-shijo-kibo-kaisetsu.html#kakudai-yoin-lehman-seido',115:'/shokenka/jreit-seido-kaisetsu.html#toshi-hojin-gaibu',116:'/shokenka/jreit-seido-kaisetsu.html#toshi-hojin-gaibu',117:'/shokenka/jreit-seido-kaisetsu.html#toshi-hojin-gaibu',118:'/shokenka/jreit-seido-kaisetsu.html#toshi-hojin-gaibu',119:'/shokenka/jreit-seido-kaisetsu.html#sokai-yakuinkai-shasai-shutoku',120:'/shokenka/jreit-seido-kaisetsu.html#sokai-yakuinkai-shasai-shutoku',121:'/shokenka/jreit-seido-kaisetsu.html#sokai-yakuinkai-shasai-shutoku',122:'/shokenka/jreit-seido-kaisetsu.html#sokai-yakuinkai-shasai-shutoku',123:'/shokenka/jreit-seido-kaisetsu.html#gappei-tob-sponsor',124:'/shokenka/jreit-seido-kaisetsu.html#gappei-tob-sponsor',125:'/shokenka/jreit-seido-kaisetsu.html#gappei-tob-sponsor',126:'/shokenka/jreit-seido-kaisetsu.html#gappei-tob-sponsor',127:'/shokenka/jreit-seido-kaisetsu.html#rieki-sohan-gaibu-dokan',128:'/shokenka/jreit-seido-kaisetsu.html#rieki-sohan-gaibu-dokan',129:'/shokenka/jreit-seido-kaisetsu.html#rieki-sohan-gaibu-dokan',130:'/shokenka/jreit-seido-kaisetsu.html#rieki-sohan-gaibu-dokan',131:'/shokenka/jreit-seido-kaisetsu.html#nav-shibo-reit-fund',132:'/shokenka/jreit-seido-kaisetsu.html#nav-shibo-reit-fund',133:'/shokenka/jreit-seido-kaisetsu.html#nav-shibo-reit-fund',134:'/shokenka/jreit-seido-kaisetsu.html#nav-shibo-reit-fund',135:'/shokenka/jreit-seido-kaisetsu.html#fund-deguchi-infra',136:'/shokenka/jreit-seido-kaisetsu.html#fund-deguchi-infra',137:'/shokenka/jreit-seido-kaisetsu.html#fund-deguchi-infra',138:'/shokenka/jreit-seido-kaisetsu.html#fund-deguchi-infra',139:'/shokenka/jreit-seido-kaisetsu.html#infra-risk-kaiji-zoshi',140:'/shokenka/jreit-seido-kaisetsu.html#infra-risk-kaiji-zoshi',141:'/shokenka/jreit-seido-kaisetsu.html#infra-risk-kaiji-zoshi',142:'/shokenka/jreit-seido-kaisetsu.html#infra-risk-kaiji-zoshi',143:'/shokenka/merit-risk-esg-kaisetsu.html#merit-sansha',144:'/shokenka/merit-risk-esg-kaisetsu.html#merit-sansha',145:'/shokenka/merit-risk-esg-kaisetsu.html#merit-sansha',146:'/shokenka/merit-risk-esg-kaisetsu.html#demerit-kakaku-risk',147:'/shokenka/merit-risk-esg-kaisetsu.html#demerit-kakaku-risk',148:'/shokenka/merit-risk-esg-kaisetsu.html#demerit-kakaku-risk',149:'/shokenka/merit-risk-esg-kaisetsu.html#akishitsu-kinri-ryudosei',150:'/shokenka/merit-risk-esg-kaisetsu.html#akishitsu-kinri-ryudosei',151:'/shokenka/merit-risk-esg-kaisetsu.html#akishitsu-kinri-ryudosei',152:'/shokenka/merit-risk-esg-kaisetsu.html#shinyo-rieki-saigai',153:'/shokenka/merit-risk-esg-kaisetsu.html#shinyo-rieki-saigai',154:'/shokenka/merit-risk-esg-kaisetsu.html#shinyo-rieki-saigai',155:'/shokenka/merit-risk-esg-kaisetsu.html#esg-pri-sekinin',156:'/shokenka/merit-risk-esg-kaisetsu.html#esg-pri-sekinin',157:'/shokenka/merit-risk-esg-kaisetsu.html#esg-pri-sekinin',158:'/shokenka/merit-risk-esg-kaisetsu.html#esg-fudosan-gresb-ninsho',159:'/shokenka/merit-risk-esg-kaisetsu.html#esg-fudosan-gresb-ninsho',160:'/shokenka/merit-risk-esg-kaisetsu.html#esg-fudosan-gresb-ninsho',161:'/shokenka/merit-risk-esg-kaisetsu.html#engagement-greenwash',162:'/shokenka/merit-risk-esg-kaisetsu.html#engagement-greenwash' } },
    'shokenka/words/103': { base: '', map: { 1:'/shokenka/am-pm-jitsumu-kaisetsu.html#am-pm-bm-yakuwari',2:'/shokenka/am-pm-jitsumu-kaisetsu.html#am-pm-bm-yakuwari',3:'/shokenka/am-pm-jitsumu-kaisetsu.html#am-pm-bm-yakuwari',4:'/shokenka/am-pm-jitsumu-kaisetsu.html#am-pm-chigai-shintaku',5:'/shokenka/am-pm-jitsumu-kaisetsu.html#am-pm-chigai-shintaku',6:'/shokenka/am-pm-jitsumu-kaisetsu.html#cash-management-waterfall',7:'/shokenka/am-pm-jitsumu-kaisetsu.html#cash-management-waterfall',8:'/shokenka/am-pm-jitsumu-kaisetsu.html#cash-management-waterfall',9:'/shokenka/am-pm-jitsumu-kaisetsu.html#reserve-cash-trap',10:'/shokenka/am-pm-jitsumu-kaisetsu.html#reserve-cash-trap',11:'/shokenka/am-pm-jitsumu-kaisetsu.html#reserve-cash-trap',12:'/shokenka/am-pm-jitsumu-kaisetsu.html#dscr-test',13:'/shokenka/am-pm-jitsumu-kaisetsu.html#dscr-test',14:'/shokenka/am-pm-jitsumu-kaisetsu.html#dscr-test',15:'/shokenka/am-pm-jitsumu-kaisetsu.html#ltv-covenants',16:'/shokenka/am-pm-jitsumu-kaisetsu.html#ltv-covenants',17:'/shokenka/am-pm-jitsumu-kaisetsu.html#ltv-covenants',18:'/shokenka/am-pm-jitsumu-kaisetsu.html#reporting-budget-rentroll',19:'/shokenka/am-pm-jitsumu-kaisetsu.html#reporting-budget-rentroll',20:'/shokenka/am-pm-jitsumu-kaisetsu.html#reporting-budget-rentroll',21:'/shokenka/am-pm-jitsumu-kaisetsu.html#reporting-budget-rentroll',22:'/shokenka/am-pm-jitsumu-kaisetsu.html#fee-rieki-sohan',23:'/shokenka/am-pm-jitsumu-kaisetsu.html#fee-rieki-sohan',24:'/shokenka/am-pm-jitsumu-kaisetsu.html#fee-rieki-sohan',25:'/shokenka/am-pm-jitsumu-kaisetsu.html#exit-valueup',26:'/shokenka/am-pm-jitsumu-kaisetsu.html#exit-valueup',27:'/shokenka/am-pm-jitsumu-kaisetsu.html#nonrecourse-haidan-jun-i',28:'/shokenka/am-pm-jitsumu-kaisetsu.html#nonrecourse-haidan-jun-i',29:'/shokenka/due-diligence-kaisetsu.html#dd-sankubun',30:'/shokenka/due-diligence-kaisetsu.html#dd-sankubun',31:'/shokenka/due-diligence-kaisetsu.html#dd-sankubun',32:'/shokenka/due-diligence-kaisetsu.html#keizaiteki-dd-toki-kyokai',33:'/shokenka/due-diligence-kaisetsu.html#keizaiteki-dd-toki-kyokai',34:'/shokenka/due-diligence-kaisetsu.html#keizaiteki-dd-toki-kyokai',35:'/shokenka/due-diligence-kaisetsu.html#kenchiku-kakunin-kison-futekikaku',36:'/shokenka/due-diligence-kaisetsu.html#kenchiku-kakunin-kison-futekikaku',37:'/shokenka/due-diligence-kaisetsu.html#er-toha-kosei',38:'/shokenka/due-diligence-kaisetsu.html#er-toha-kosei',39:'/shokenka/due-diligence-kaisetsu.html#kinkyu-shuzen-choki-keikaku',40:'/shokenka/due-diligence-kaisetsu.html#kinkyu-shuzen-choki-keikaku',41:'/shokenka/due-diligence-kaisetsu.html#shuzen-capex-taiyo-setsubi',42:'/shokenka/due-diligence-kaisetsu.html#shuzen-capex-taiyo-setsubi',43:'/shokenka/due-diligence-kaisetsu.html#shuzen-capex-taiyo-setsubi',44:'/shokenka/due-diligence-kaisetsu.html#pml-dojo-tenant',45:'/shokenka/due-diligence-kaisetsu.html#pml-dojo-tenant',46:'/shokenka/due-diligence-kaisetsu.html#pml-dojo-tenant',47:'/shokenka/due-diligence-kaisetsu.html#mondai-taio-hyomei-hosho',48:'/shokenka/due-diligence-kaisetsu.html#mondai-taio-hyomei-hosho',49:'/shokenka/due-diligence-kaisetsu.html#juyo-jiko-jissai',50:'/shokenka/due-diligence-kaisetsu.html#juyo-jiko-jissai',51:'/shokenka/due-diligence-kaisetsu.html#shuzen-rireki-yosoku-kikan',52:'/shokenka/due-diligence-kaisetsu.html#shuzen-rireki-yosoku-kikan',53:'/shokenka/kankyo-jishin-risk-kaisetsu.html#asbestos-pcb',54:'/shokenka/kankyo-jishin-risk-kaisetsu.html#asbestos-pcb',55:'/shokenka/kankyo-jishin-risk-kaisetsu.html#asbestos-pcb',56:'/shokenka/kankyo-jishin-risk-kaisetsu.html#dojou-osen',57:'/shokenka/kankyo-jishin-risk-kaisetsu.html#dojou-osen',58:'/shokenka/kankyo-jishin-risk-kaisetsu.html#chika-tank-chikasui',59:'/shokenka/kankyo-jishin-risk-kaisetsu.html#chika-tank-chikasui',60:'/shokenka/kankyo-jishin-risk-kaisetsu.html#kankyo-chosa-phase',61:'/shokenka/kankyo-jishin-risk-kaisetsu.html#kankyo-chosa-phase',62:'/shokenka/kankyo-jishin-risk-kaisetsu.html#kinrin-kouzui-ekijoka',63:'/shokenka/kankyo-jishin-risk-kaisetsu.html#kinrin-kouzui-ekijoka',64:'/shokenka/kankyo-jishin-risk-kaisetsu.html#kinrin-kouzui-ekijoka',65:'/shokenka/kankyo-jishin-risk-kaisetsu.html#pml',66:'/shokenka/kankyo-jishin-risk-kaisetsu.html#pml',67:'/shokenka/kankyo-jishin-risk-kaisetsu.html#pml',68:'/shokenka/kankyo-jishin-risk-kaisetsu.html#saichotatsu-taishin',69:'/shokenka/kankyo-jishin-risk-kaisetsu.html#saichotatsu-taishin',70:'/shokenka/kankyo-jishin-risk-kaisetsu.html#saichotatsu-taishin',71:'/shokenka/kankyo-jishin-risk-kaisetsu.html#hoken-kakaku-resilience',72:'/shokenka/kankyo-jishin-risk-kaisetsu.html#hoken-kakaku-resilience',73:'/shokenka/kankyo-jishin-risk-kaisetsu.html#hoken-kakaku-resilience',74:'/shokenka/kankyo-jishin-risk-kaisetsu.html#hoken-kakaku-resilience',75:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#chika-koji-rosenka',76:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#chika-koji-rosenka',77:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#chika-koji-rosenka',78:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#chika-koji-rosenka',79:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#chika-kankei-jissei',80:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#chika-kankei-jissei',81:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#kushitsuritsu-chinryo',82:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#kushitsuritsu-chinryo',83:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#kushitsuritsu-chinryo',84:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#cap-rate-yield-gap',85:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#cap-rate-yield-gap',86:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#cap-rate-yield-gap',87:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#office-jutaku',88:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#office-jutaku',89:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#butsuryu-shogyo',90:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#butsuryu-shogyo',91:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#hotel-revpar',92:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#hotel-revpar',93:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#bunsan-kyokyu',94:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#bunsan-kyokyu',95:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#tsubo-kyoekihi-shikikin',96:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#tsubo-kyoekihi-shikikin',97:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#tsubo-kyoekihi-shikikin',98:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#shisu-jinko-kinri',99:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#shisu-jinko-kinri',100:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#shisu-jinko-kinri',101:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#grade-tenant',102:'/shokenka/fudosan-shijo-shihyo-kaisetsu.html#grade-tenant',103:'/shokenka/shueki-kangen-kaisetsu.html#noi-egI-opex',104:'/shokenka/shueki-kangen-kaisetsu.html#noi-egI-opex',105:'/shokenka/shueki-kangen-kaisetsu.html#noi-egI-opex',106:'/shokenka/shueki-kangen-kaisetsu.html#ncf-capex',107:'/shokenka/shueki-kangen-kaisetsu.html#ncf-capex',108:'/shokenka/shueki-kangen-kaisetsu.html#ncf-capex',109:'/shokenka/shueki-kangen-kaisetsu.html#vacancy-baddebt-kyoekihi',110:'/shokenka/shueki-kangen-kaisetsu.html#vacancy-baddebt-kyoekihi',111:'/shokenka/shueki-kangen-kaisetsu.html#vacancy-baddebt-kyoekihi',112:'/shokenka/shueki-kangen-kaisetsu.html#direct-cap',113:'/shokenka/shueki-kangen-kaisetsu.html#direct-cap',114:'/shokenka/shueki-kangen-kaisetsu.html#direct-cap',115:'/shokenka/shueki-kangen-kaisetsu.html#direct-cap',116:'/shokenka/shueki-kangen-kaisetsu.html#dcf-discount-pv',117:'/shokenka/shueki-kangen-kaisetsu.html#dcf-discount-pv',118:'/shokenka/shueki-kangen-kaisetsu.html#reversion-terminal',119:'/shokenka/shueki-kangen-kaisetsu.html#reversion-terminal',120:'/shokenka/shueki-kangen-kaisetsu.html#reversion-terminal',121:'/shokenka/shueki-kangen-kaisetsu.html#dcf-discount-pv',122:'/shokenka/shueki-kangen-kaisetsu.html#holding-rent-market',123:'/shokenka/shueki-kangen-kaisetsu.html#holding-rent-market',124:'/shokenka/shueki-kangen-kaisetsu.html#holding-rent-market',125:'/shokenka/shueki-kangen-kaisetsu.html#method-selection',126:'/shokenka/shueki-kangen-kaisetsu.html#method-selection',127:'/shokenka/shueki-kangen-kaisetsu.html#irr-leverage-btcf',128:'/shokenka/shueki-kangen-kaisetsu.html#irr-leverage-btcf',129:'/shokenka/shueki-kangen-kaisetsu.html#irr-leverage-btcf',130:'/shokenka/shueki-kangen-kaisetsu.html#irr-leverage-btcf',131:'/shokenka/shueki-kangen-kaisetsu.html#oer-depreciation',132:'/shokenka/shueki-kangen-kaisetsu.html#oer-depreciation',133:'/shokenka/shueki-kangen-kaisetsu.html#sale-cost-sensitivity',134:'/shokenka/shueki-kangen-kaisetsu.html#sale-cost-sensitivity',135:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#genkaho-kihon',136:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#genkaho-kihon',137:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#genkaho-kihon',138:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#genkaho-baamen-torihiki',139:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#genkaho-baamen-torihiki',140:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#genkaho-baamen-torihiki',141:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#hijun-kakaku-kijun',142:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#hijun-kakaku-kijun',143:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#hijun-kakaku-kijun',144:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#gentei-tokutei-sanhoshiki',145:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#gentei-tokutei-sanhoshiki',146:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#gentei-tokutei-sanhoshiki',147:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#saiyuko-shiyo-hokokusho',148:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#saiyuko-shiyo-hokokusho',149:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#saiyuko-shiyo-hokokusho',150:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#tochi-zanryo-kaihatsu-satei',151:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#tochi-zanryo-kaihatsu-satei',152:'/shokenka/genkaho-torihiki-jirei-kaisetsu.html#tochi-zanryo-kaihatsu-satei',153:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#teiki-shakuchi',154:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#teiki-shakuchi',155:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#teiki-shakuchi',156:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#futsu-shakuchi-teiki-shakuya',157:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#futsu-shakuchi-teiki-shakuya',158:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#futsu-shakuchi-teiki-shakuya',159:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#teiki-shakuya-tetsuzuki-genjo',160:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#teiki-shakuya-tetsuzuki-genjo',161:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#teiki-shakuya-tetsuzuki-genjo',162:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#shikikin-hoshokin-shikibiki',163:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#shikikin-hoshokin-shikibiki',164:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#shikikin-hoshokin-shikibiki',165:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#reikin-koshinryo',166:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#reikin-koshinryo',167:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#master-lease-sublease',168:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#master-lease-sublease',169:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#master-lease-sublease',170:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#free-rent-chinryo-kaitei',171:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#free-rent-chinryo-kaitei',172:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#free-rent-chinryo-kaitei',173:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#chuto-kaiyaku-zosaku-shokei',174:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#chuto-kaiyaku-zosaku-shokei',175:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#chuto-kaiyaku-zosaku-shokei',176:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#tensha-kyoyo-taimou',177:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#tensha-kyoyo-taimou',178:'/shokenka/chintaishaku-jitsumu-kaisetsu.html#tensha-kyoyo-taimou',179:'/shokenka/pm-gyomu-kaisetsu.html#pm-leasing',180:'/shokenka/pm-gyomu-kaisetsu.html#pm-leasing',181:'/shokenka/pm-gyomu-kaisetsu.html#pm-tenant',182:'/shokenka/pm-gyomu-kaisetsu.html#pm-tenant',183:'/shokenka/pm-gyomu-kaisetsu.html#pm-bm',184:'/shokenka/pm-gyomu-kaisetsu.html#pm-bm',185:'/shokenka/pm-gyomu-kaisetsu.html#pm-hozen',186:'/shokenka/pm-gyomu-kaisetsu.html#pm-hozen',187:'/shokenka/pm-gyomu-kaisetsu.html#pm-houkoku',188:'/shokenka/pm-gyomu-kaisetsu.html#pm-houkoku',189:'/shokenka/pm-gyomu-kaisetsu.html#pm-kouji-energy',190:'/shokenka/pm-gyomu-kaisetsu.html#pm-kouji-energy',191:'/shokenka/pm-gyomu-kaisetsu.html#pm-bcp-sentei',192:'/shokenka/pm-gyomu-kaisetsu.html#pm-bcp-sentei',193:'/shokenka/pm-gyomu-kaisetsu.html#pm-keiyaku-claim',194:'/shokenka/pm-gyomu-kaisetsu.html#pm-keiyaku-claim',195:'/shokenka/sustainability-esg-kaisetsu.html#esg-kihon',196:'/shokenka/sustainability-esg-kaisetsu.html#esg-kihon',197:'/shokenka/sustainability-esg-kaisetsu.html#esg-kihon',198:'/shokenka/sustainability-esg-kaisetsu.html#esg-kihon',199:'/shokenka/sustainability-esg-kaisetsu.html#gresb',200:'/shokenka/sustainability-esg-kaisetsu.html#gresb',201:'/shokenka/sustainability-esg-kaisetsu.html#green-building',202:'/shokenka/sustainability-esg-kaisetsu.html#green-building',203:'/shokenka/sustainability-esg-kaisetsu.html#casbee-leed',204:'/shokenka/sustainability-esg-kaisetsu.html#casbee-leed',205:'/shokenka/sustainability-esg-kaisetsu.html#dbj-zeb',206:'/shokenka/sustainability-esg-kaisetsu.html#dbj-zeb',207:'/shokenka/sustainability-esg-kaisetsu.html#carbon-greenlease',208:'/shokenka/sustainability-esg-kaisetsu.html#carbon-greenlease',209:'/shokenka/fudosan-tech-kaisetsu.html#proptech-ai',210:'/shokenka/fudosan-tech-kaisetsu.html#proptech-ai',211:'/shokenka/fudosan-tech-kaisetsu.html#it-jusetsu',212:'/shokenka/fudosan-tech-kaisetsu.html#it-jusetsu',213:'/shokenka/fudosan-tech-kaisetsu.html#risk-bunrui',214:'/shokenka/fudosan-tech-kaisetsu.html#risk-bunrui',215:'/shokenka/fudosan-tech-kaisetsu.html#risk-bunrui',216:'/shokenka/fudosan-tech-kaisetsu.html#kinri-tenant',217:'/shokenka/fudosan-tech-kaisetsu.html#kinri-tenant',218:'/shokenka/fudosan-tech-kaisetsu.html#hourei-unei',219:'/shokenka/fudosan-tech-kaisetsu.html#hourei-unei',220:'/shokenka/fudosan-tech-kaisetsu.html#hourei-unei' } },
    'shokenka/words/104-houmu': { base: '', map: { 1:'/shokenka/spc-tosan-kakuri-kaisetsu.html#spc-to-tosan-kakuri',2:'/shokenka/spc-tosan-kakuri-kaisetsu.html#spc-to-tosan-kakuri',3:'/shokenka/spc-tosan-kakuri-kaisetsu.html#spc-to-tosan-kakuri',4:'/shokenka/spc-tosan-kakuri-kaisetsu.html#shinsei-joto',5:'/shokenka/spc-tosan-kakuri-kaisetsu.html#shinsei-joto',6:'/shokenka/spc-tosan-kakuri-kaisetsu.html#shinsei-joto-hitei',7:'/shokenka/spc-tosan-kakuri-kaisetsu.html#mokuteki-seigen',8:'/shokenka/spc-tosan-kakuri-kaisetsu.html#dokuritsu-torishimariyaku',9:'/shokenka/spc-tosan-kakuri-kaisetsu.html#dokuritsu-torishimariyaku',10:'/shokenka/spc-tosan-kakuri-kaisetsu.html#bunbetsu-kanri',11:'/shokenka/spc-tosan-kakuri-kaisetsu.html#mokuteki-seigen',12:'/shokenka/spc-tosan-kakuri-kaisetsu.html#non-recourse',13:'/shokenka/spc-tosan-kakuri-kaisetsu.html#non-recourse',14:'/shokenka/spc-tosan-kakuri-kaisetsu.html#toujou-jinbutsu',15:'/shokenka/spc-tosan-kakuri-kaisetsu.html#toujou-jinbutsu',16:'/shokenka/spc-tosan-kakuri-kaisetsu.html#bunbetsu-kanri',17:'/shokenka/spc-tosan-kakuri-kaisetsu.html#shinsei-joto-hitei',18:'/shokenka/spc-tosan-kakuri-kaisetsu.html#vehicle-sentaku',19:'/shokenka/spc-tosan-kakuri-kaisetsu.html#toujou-jinbutsu',20:'/shokenka/spc-tosan-kakuri-kaisetsu.html#vehicle-sentaku',21:'/shokenka/tmk-kaisetsu.html#tmk-toha',22:'/shokenka/tmk-kaisetsu.html#tmk-toha',23:'/shokenka/tmk-kaisetsu.html#tmk-toha',24:'/shokenka/tmk-kaisetsu.html#shisan-ryudoka-keikaku',25:'/shokenka/tmk-kaisetsu.html#shisan-ryudoka-keikaku',26:'/shokenka/tmk-kaisetsu.html#tokutei-shusshi',27:'/shokenka/tmk-kaisetsu.html#yusen-shusshi-shasai',28:'/shokenka/tmk-kaisetsu.html#yusen-shusshi-shasai',29:'/shokenka/tmk-kaisetsu.html#tokutei-kariire',30:'/shokenka/tmk-kaisetsu.html#tmk-kikan',31:'/shokenka/tmk-kaisetsu.html#tmk-kikan',32:'/shokenka/tmk-kaisetsu.html#gyomu-itaku',33:'/shokenka/tmk-kaisetsu.html#gyomu-itaku',34:'/shokenka/tmk-kaisetsu.html#tokutei-shusshi',35:'/shokenka/tmk-kaisetsu.html#tokutei-kariire',36:'/shokenka/tmk-kaisetsu.html#kusan-keikaku-henko',37:'/shokenka/tmk-kaisetsu.html#gktk-tsukaiwake',38:'/shokenka/tmk-kaisetsu.html#kusan-keikaku-henko',39:'/shokenka/tmk-kaisetsu.html#gktk-tsukaiwake',40:'/shokenka/tmk-kaisetsu.html#gktk-tsukaiwake',41:'/shokenka/toshi-hojin-kaisetsu.html#toshi-hojin-toha',42:'/shokenka/toshi-hojin-kaisetsu.html#toshi-hojin-toha',43:'/shokenka/toshi-hojin-kaisetsu.html#toshi-hojin-toha',44:'/shokenka/toshi-hojin-kaisetsu.html#kiyaku-kariire-bunpai',45:'/shokenka/toshi-hojin-kaisetsu.html#toshiguchi-toshihoujin-sai',46:'/shokenka/toshi-hojin-kaisetsu.html#toshiguchi-toshihoujin-sai',47:'/shokenka/toshi-hojin-kaisetsu.html#kikan-yakuin',48:'/shokenka/toshi-hojin-kaisetsu.html#kikan-yakuin',49:'/shokenka/toshi-hojin-kaisetsu.html#shisan-unyo-itaku',50:'/shokenka/toshi-hojin-kaisetsu.html#hokan-jimu',51:'/shokenka/toshi-hojin-kaisetsu.html#hokan-jimu',52:'/shokenka/toshi-hojin-kaisetsu.html#kikan-yakuin',53:'/shokenka/toshi-hojin-kaisetsu.html#toshiguchi-toshihoujin-sai',54:'/shokenka/toshi-hojin-kaisetsu.html#haraimodoshi-jojo',55:'/shokenka/toshi-hojin-kaisetsu.html#kiyaku-kariire-bunpai',56:'/shokenka/toshi-hojin-kaisetsu.html#kiyaku-kariire-bunpai',57:'/shokenka/toshi-hojin-kaisetsu.html#haraimodoshi-jojo',58:'/shokenka/toshi-hojin-kaisetsu.html#shutoku-kaisan-tmk',59:'/shokenka/toshi-hojin-kaisetsu.html#shutoku-kaisan-tmk',60:'/shokenka/toshi-hojin-kaisetsu.html#shutoku-kaisan-tmk',61:'/shokenka/toshi-hojin-kaisetsu.html#shisan-unyo-itaku',62:'/shokenka/toshi-hojin-kaisetsu.html#shisan-unyo-itaku',63:'/shokenka/gk-tk-kaisetsu.html#gk-tk-toha',64:'/shokenka/gk-tk-kaisetsu.html#gk-tk-toha',65:'/shokenka/gk-tk-kaisetsu.html#tokumei-kumiai-keiyaku',66:'/shokenka/gk-tk-kaisetsu.html#tokumei-kumiai-keiyaku',67:'/shokenka/gk-tk-kaisetsu.html#tokumei-kumiai-sekinin',68:'/shokenka/gk-tk-kaisetsu.html#tokumei-kumiai-sekinin',69:'/shokenka/gk-tk-kaisetsu.html#tokumei-kumiai-sekinin',70:'/shokenka/gk-tk-kaisetsu.html#minashi-yukashoken',71:'/shokenka/gk-tk-kaisetsu.html#minashi-yukashoken',72:'/shokenka/gk-tk-kaisetsu.html#nin-i-kumiai',73:'/shokenka/gk-tk-kaisetsu.html#nin-i-kumiai',74:'/shokenka/gk-tk-kaisetsu.html#nin-i-vs-tokumei',75:'/shokenka/gk-tk-kaisetsu.html#nin-i-vs-tokumei',76:'/shokenka/gk-tk-kaisetsu.html#llp-shibo',77:'/shokenka/gk-tk-kaisetsu.html#llp-shibo',78:'/shokenka/gk-tk-kaisetsu.html#churitsu-shain-shuryo',79:'/shokenka/gk-tk-kaisetsu.html#churitsu-shain-shuryo',80:'/shokenka/gk-tk-kaisetsu.html#churitsu-shain-shuryo',81:'/shokenka/shintaku-kaisetsu.html#shintaku-toha',82:'/shokenka/shintaku-kaisetsu.html#shintaku-toha',83:'/shokenka/shintaku-kaisetsu.html#dokuritsusei-juekiken',84:'/shokenka/shintaku-kaisetsu.html#dokuritsusei-juekiken',85:'/shokenka/shintaku-kaisetsu.html#juekiken-shokenka',86:'/shokenka/shintaku-kaisetsu.html#juekiken-shokenka',87:'/shokenka/shintaku-kaisetsu.html#chujitsu-zenkan',88:'/shokenka/shintaku-kaisetsu.html#chujitsu-zenkan',89:'/shokenka/shintaku-kaisetsu.html#bunbetsu-kanri-menkyo',90:'/shokenka/shintaku-kaisetsu.html#bunbetsu-kanri-menkyo',91:'/shokenka/shintaku-kaisetsu.html#shintaku-kaisha-shoken',92:'/shokenka/shintaku-kaisetsu.html#shintaku-kaisha-shoken',93:'/shokenka/shintaku-kaisetsu.html#jiko-shintaku-joto',94:'/shokenka/shintaku-kaisetsu.html#jiko-shintaku-joto',95:'/shokenka/shintaku-kaisetsu.html#shintaku-toki-tosan-kakuri',96:'/shokenka/shintaku-kaisetsu.html#shintaku-toki-tosan-kakuri',97:'/shokenka/kinshoho-kaisetsu.html#kinshoho-mokuteki-yukashoken',98:'/shokenka/kinshoho-kaisetsu.html#kinshoho-mokuteki-yukashoken',99:'/shokenka/kinshoho-kaisetsu.html#minashi-yukashoken',100:'/shokenka/kinshoho-kaisetsu.html#minashi-yukashoken',101:'/shokenka/kinshoho-kaisetsu.html#dai2shu-gyo',102:'/shokenka/kinshoho-kaisetsu.html#dai2shu-gyo',103:'/shokenka/kinshoho-kaisetsu.html#toshi-unyo-jogen',104:'/shokenka/kinshoho-kaisetsu.html#toshi-unyo-jogen',105:'/shokenka/kinshoho-kaisetsu.html#jiko-boshu-tokurei',106:'/shokenka/kinshoho-kaisetsu.html#jiko-boshu-tokurei',107:'/shokenka/kinshoho-kaisetsu.html#tekikaku-tokutei-toushika',108:'/shokenka/kinshoho-kaisetsu.html#tekikaku-tokutei-toushika',109:'/shokenka/kinshoho-kaisetsu.html#tekikaku-tokutei-toushika',110:'/shokenka/kinshoho-kaisetsu.html#tekigosei-setsumei-shomen',111:'/shokenka/kinshoho-kaisetsu.html#tekigosei-setsumei-shomen',112:'/shokenka/kinshoho-kaisetsu.html#tekigosei-setsumei-shomen',113:'/shokenka/kinshoho-kaisetsu.html#tekigosei-setsumei-shomen',114:'/shokenka/kinshoho-kaisetsu.html#kanyu-kinshi',115:'/shokenka/kinshoho-kaisetsu.html#kanyu-kinshi',116:'/shokenka/kinshoho-kaisetsu.html#kanyu-kinshi',117:'/shokenka/kinshoho-kaisetsu.html#kokoku-kisei',118:'/shokenka/kinshoho-kaisetsu.html#kokoku-kisei',119:'/shokenka/kinshoho-kaisetsu.html#insider',120:'/shokenka/kinshoho-kaisetsu.html#insider',121:'/shokenka/kinshoho-kaisetsu.html#kaisha-kankeisha-seisai',122:'/shokenka/kinshoho-kaisetsu.html#insider',123:'/shokenka/kinshoho-kaisetsu.html#kaisha-kankeisha-seisai',124:'/shokenka/kinshoho-kaisetsu.html#kaisha-kankeisha-seisai',125:'/shokenka/futokuhou-kaisetsu.html#futoku-jigyo-kyoka-kata',126:'/shokenka/futokuhou-kaisetsu.html#futoku-jigyo-kyoka-kata',127:'/shokenka/futokuhou-kaisetsu.html#futoku-jigyo-kyoka-kata',128:'/shokenka/futokuhou-kaisetsu.html#tokurei-jigyo',129:'/shokenka/futokuhou-kaisetsu.html#tokurei-jigyo',130:'/shokenka/futokuhou-kaisetsu.html#shokibo-futoku',131:'/shokenka/futokuhou-kaisetsu.html#shokibo-futoku',132:'/shokenka/futokuhou-kaisetsu.html#futoku-yakkan-shomen',133:'/shokenka/futokuhou-kaisetsu.html#futoku-yakkan-shomen',134:'/shokenka/futokuhou-kaisetsu.html#futoku-yakkan-shomen',135:'/shokenka/futokuhou-kaisetsu.html#cooling-off-hokoku',136:'/shokenka/futokuhou-kaisetsu.html#cooling-off-hokoku',137:'/shokenka/futokuhou-kaisetsu.html#takken-gyo-securitization',138:'/shokenka/futokuhou-kaisetsu.html#takken-gyo-securitization',139:'/shokenka/futokuhou-kaisetsu.html#jusetsu-37jomen',140:'/shokenka/futokuhou-kaisetsu.html#jusetsu-37jomen',141:'/shokenka/rieki-sohan-kaisetsu.html#rieki-sohan-toha',142:'/shokenka/rieki-sohan-kaisetsu.html#rieki-sohan-toha',143:'/shokenka/rieki-sohan-kaisetsu.html#zenkan-rigai',144:'/shokenka/rieki-sohan-kaisetsu.html#zenkan-rigai',145:'/shokenka/rieki-sohan-kaisetsu.html#rigai-tetsuzuki-jiko',146:'/shokenka/rieki-sohan-kaisetsu.html#rigai-tetsuzuki-jiko',147:'/shokenka/rieki-sohan-kaisetsu.html#bunbetsu-pipeline',148:'/shokenka/rieki-sohan-kaisetsu.html#bunbetsu-pipeline',149:'/shokenka/rieki-sohan-kaisetsu.html#hoshu-kanri',150:'/shokenka/rieki-sohan-kaisetsu.html#hoshu-kanri',151:'/shokenka/rieki-sohan-kaisetsu.html#joho-shadan-kaiji',152:'/shokenka/rieki-sohan-kaisetsu.html#joho-shadan-kaiji',153:'/shokenka/tosan-tanpo-kaisetsu.html#tosan-3shurui',154:'/shokenka/tosan-tanpo-kaisetsu.html#tosan-3shurui',155:'/shokenka/tosan-tanpo-kaisetsu.html#tosan-3shurui',156:'/shokenka/tosan-tanpo-kaisetsu.html#tosan-3shurui',157:'/shokenka/tosan-tanpo-kaisetsu.html#hinin-sousai',158:'/shokenka/tosan-tanpo-kaisetsu.html#hinin-sousai',159:'/shokenka/tosan-tanpo-kaisetsu.html#hinin-sousai',160:'/shokenka/tosan-tanpo-kaisetsu.html#hinin-sousai',161:'/shokenka/tosan-tanpo-kaisetsu.html#betsujo-teito',162:'/shokenka/tosan-tanpo-kaisetsu.html#betsujo-teito',163:'/shokenka/tosan-tanpo-kaisetsu.html#betsujo-teito',164:'/shokenka/tosan-tanpo-kaisetsu.html#shichi-joto-tanpo',165:'/shokenka/tosan-tanpo-kaisetsu.html#shichi-joto-tanpo',166:'/shokenka/tosan-tanpo-kaisetsu.html#shichi-joto-tanpo',167:'/shokenka/tosan-tanpo-kaisetsu.html#taiko-yoken',168:'/shokenka/tosan-tanpo-kaisetsu.html#taiko-yoken',169:'/shokenka/tosan-tanpo-kaisetsu.html#taiko-yoken',170:'/shokenka/tosan-tanpo-kaisetsu.html#taiko-yoken',171:'/shokenka/tosan-tanpo-kaisetsu.html#tanpo-jikko-kakuri',172:'/shokenka/tosan-tanpo-kaisetsu.html#tanpo-jikko-kakuri',173:'/shokenka/chintai-kenchiku-kaisetsu.html#futsuu-teiki-shakuya',174:'/shokenka/chintai-kenchiku-kaisetsu.html#futsuu-teiki-shakuya',175:'/shokenka/chintai-kenchiku-kaisetsu.html#shakuchiken',176:'/shokenka/chintai-kenchiku-kaisetsu.html#shakuchiken',177:'/shokenka/chintai-kenchiku-kaisetsu.html#taikou-shikikin',178:'/shokenka/chintai-kenchiku-kaisetsu.html#taikou-shikikin',179:'/shokenka/chintai-kenchiku-kaisetsu.html#master-lease-chinryo',180:'/shokenka/chintai-kenchiku-kaisetsu.html#master-lease-chinryo',181:'/shokenka/chintai-kenchiku-kaisetsu.html#kubun-shoyuu',182:'/shokenka/chintai-kenchiku-kaisetsu.html#kubun-shoyuu',183:'/shokenka/chintai-kenchiku-kaisetsu.html#kubun-shoyuu',184:'/shokenka/chintai-kenchiku-kaisetsu.html#youto-kenpei-youseki',185:'/shokenka/chintai-kenchiku-kaisetsu.html#youto-kenpei-youseki',186:'/shokenka/chintai-kenchiku-kaisetsu.html#youto-kenpei-youseki',187:'/shokenka/chintai-kenchiku-kaisetsu.html#bouka-kenchiku-kakunin',188:'/shokenka/chintai-kenchiku-kaisetsu.html#bouka-kenchiku-kakunin',189:'/shokenka/chintai-kenchiku-kaisetsu.html#kankyou-hourei',190:'/shokenka/chintai-kenchiku-kaisetsu.html#kankyou-hourei' } },
    'shokenka/words/104-kaikei-zeimu': { base: '', map: { 1:'/shokenka/shokenka-kaikei-kaisetsu.html#risk-economic-value',2:'/shokenka/shokenka-kaikei-kaisetsu.html#risk-ratio-5percent',3:'/shokenka/shokenka-kaikei-kaisetsu.html#risk-ratio-5percent',4:'/shokenka/shokenka-kaikei-kaisetsu.html#risk-ratio-5percent',5:'/shokenka/shokenka-kaikei-kaisetsu.html#continuing-involvement',6:'/shokenka/shokenka-kaikei-kaisetsu.html#continuing-involvement',7:'/shokenka/shokenka-kaikei-kaisetsu.html#buyback-guarantee',8:'/shokenka/shokenka-kaikei-kaisetsu.html#buyback-guarantee',9:'/shokenka/shokenka-kaikei-kaisetsu.html#sale-or-financing',10:'/shokenka/shokenka-kaikei-kaisetsu.html#sale-or-financing',11:'/shokenka/shokenka-kaikei-kaisetsu.html#sale-or-financing',12:'/shokenka/shokenka-kaikei-kaisetsu.html#risk-economic-value',13:'/shokenka/shokenka-kaikei-kaisetsu.html#nonrecourse-subordination',14:'/shokenka/shokenka-kaikei-kaisetsu.html#nonrecourse-subordination',15:'/shokenka/shokenka-kaikei-kaisetsu.html#nonrecourse-subordination',16:'/shokenka/shokenka-kaikei-kaisetsu.html#income-approach-noi',17:'/shokenka/shokenka-kaikei-kaisetsu.html#dcf-caprate',18:'/shokenka/shokenka-kaikei-kaisetsu.html#dcf-caprate',19:'/shokenka/shokenka-kaikei-kaisetsu.html#income-approach-noi',20:'/shokenka/shokenka-kaikei-kaisetsu.html#risk-economic-value',21:'/shokenka/spc-renketsu-kaisetsu.html#spc-kogaisha-hantei',22:'/shokenka/spc-renketsu-kaisetsu.html#spc-kogaisha-hantei',23:'/shokenka/spc-renketsu-kaisetsu.html#spc-kogaisha-hantei',24:'/shokenka/spc-renketsu-kaisetsu.html#kaizi-taisho-spc',25:'/shokenka/spc-renketsu-kaisetsu.html#kaizi-taisho-spc',26:'/shokenka/spc-renketsu-kaisetsu.html#kaizi-taisho-spc',27:'/shokenka/spc-renketsu-kaisetsu.html#naibu-torihiki-shokyo',28:'/shokenka/spc-renketsu-kaisetsu.html#naibu-torihiki-shokyo',29:'/shokenka/spc-renketsu-kaisetsu.html#mochibunho-kanren',30:'/shokenka/spc-renketsu-kaisetsu.html#mochibunho-kanren',31:'/shokenka/spc-renketsu-kaisetsu.html#chuki-kaiji-hosho',32:'/shokenka/spc-renketsu-kaisetsu.html#chuki-kaiji-hosho',33:'/shokenka/spc-renketsu-kaisetsu.html#offbalance-risk',34:'/shokenka/spc-renketsu-kaisetsu.html#offbalance-risk',35:'/shokenka/lease-genson-kaisetsu.html#finance-operating-lease',36:'/shokenka/lease-genson-kaisetsu.html#finance-operating-lease',37:'/shokenka/lease-genson-kaisetsu.html#shiyouken-sale-leaseback',38:'/shokenka/lease-genson-kaisetsu.html#shiyouken-sale-leaseback',39:'/shokenka/lease-genson-kaisetsu.html#genson-toha-chokou',40:'/shokenka/lease-genson-kaisetsu.html#genson-toha-chokou',41:'/shokenka/lease-genson-kaisetsu.html#genson-hantei-kaishu',42:'/shokenka/lease-genson-kaisetsu.html#genson-hantei-kaishu',43:'/shokenka/lease-genson-kaisetsu.html#shiyou-kachi-shokyaku',44:'/shokenka/lease-genson-kaisetsu.html#shiyou-kachi-shokyaku',45:'/shokenka/lease-genson-kaisetsu.html#shisan-jokyo-saimu',46:'/shokenka/lease-genson-kaisetsu.html#shisan-jokyo-saimu',47:'/shokenka/lease-genson-kaisetsu.html#shisan-jokyo-saimu',48:'/shokenka/lease-genson-kaisetsu.html#chintai-to-fudosan',49:'/shokenka/lease-genson-kaisetsu.html#chintai-to-fudosan',50:'/shokenka/lease-genson-kaisetsu.html#chintai-to-fudosan',51:'/shokenka/lease-genson-kaisetsu.html#jika-hyouka-teigaku',52:'/shokenka/lease-genson-kaisetsu.html#jika-hyouka-teigaku',53:'/shokenka/lease-genson-kaisetsu.html#tochi-shihonteki',54:'/shokenka/lease-genson-kaisetsu.html#tochi-shihonteki',55:'/shokenka/lease-genson-kaisetsu.html#daikibo-shuzen-hikiate',56:'/shokenka/lease-genson-kaisetsu.html#daikibo-shuzen-hikiate',57:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#bunpai-zentei-rieki-choka',58:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#bunpai-zentei-rieki-choka',59:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#shusshi-sogaku-kojo',60:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#shusshi-sogaku-kojo',61:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#bunpai-kano-gaku-zeikai',62:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#bunpai-kano-gaku-zeikai',63:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#ichiji-saichosei-tsumitatekin',64:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#ichiji-saichosei-tsumitatekin',65:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#tmk-tokutei-shisan',66:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#tmk-tokutei-shisan',67:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#yusen-shusshi-shasai-hikaku',68:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#yusen-shusshi-shasai-hikaku',69:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#ffo-nav',70:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#ffo-nav',71:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#kariire-ltv',72:'/shokenka/toshi-hojin-kaikei-kaisetsu.html#kariire-ltv',73:'/shokenka/dokan-sei-kaisetsu.html#dokan-sei-toha',74:'/shokenka/dokan-sei-kaisetsu.html#paythrough-passthrough',75:'/shokenka/dokan-sei-kaisetsu.html#paythrough-passthrough',76:'/shokenka/dokan-sei-kaisetsu.html#paythrough-passthrough',77:'/shokenka/dokan-sei-kaisetsu.html#dokan-sei-toha',78:'/shokenka/dokan-sei-kaisetsu.html#90percent-haito',79:'/shokenka/dokan-sei-kaisetsu.html#90percent-haito',80:'/shokenka/dokan-sei-kaisetsu.html#shihai-kokunai-jigyonendo',81:'/shokenka/dokan-sei-kaisetsu.html#shihai-kokunai-jigyonendo',82:'/shokenka/dokan-sei-kaisetsu.html#mitasanai-baai',83:'/shokenka/dokan-sei-kaisetsu.html#tmk-sonkin',84:'/shokenka/dokan-sei-kaisetsu.html#tmk-sonkin',85:'/shokenka/dokan-sei-kaisetsu.html#tmk-sonkin',86:'/shokenka/dokan-sei-kaisetsu.html#shihai-kokunai-jigyonendo',87:'/shokenka/dokan-sei-kaisetsu.html#mitasanai-baai',88:'/shokenka/dokan-sei-kaisetsu.html#ichiji-saii-toushika',89:'/shokenka/dokan-sei-kaisetsu.html#ichiji-saii-toushika',90:'/shokenka/dokan-sei-kaisetsu.html#mitasanai-baai',91:'/shokenka/vehicle-kazei-kaisetsu.html#tmk-toshi-hojin-dokan',92:'/shokenka/vehicle-kazei-kaisetsu.html#tmk-toshi-hojin-dokan',93:'/shokenka/vehicle-kazei-kaisetsu.html#jreit-bunpai-kojin',94:'/shokenka/vehicle-kazei-kaisetsu.html#jreit-bunpai-kojin',95:'/shokenka/vehicle-kazei-kaisetsu.html#jreit-bunpai-kojin',96:'/shokenka/vehicle-kazei-kaisetsu.html#gk-tk-kazei',97:'/shokenka/vehicle-kazei-kaisetsu.html#gk-tk-kazei',98:'/shokenka/vehicle-kazei-kaisetsu.html#gk-tk-kazei',99:'/shokenka/vehicle-kazei-kaisetsu.html#kumiai-passthrough',100:'/shokenka/vehicle-kazei-kaisetsu.html#kumiai-passthrough',101:'/shokenka/vehicle-kazei-kaisetsu.html#shintaku-kazei',102:'/shokenka/vehicle-kazei-kaisetsu.html#shintaku-kazei',103:'/shokenka/vehicle-kazei-kaisetsu.html#shintaku-kazei',104:'/shokenka/vehicle-kazei-kaisetsu.html#gensen-ukehai',105:'/shokenka/vehicle-kazei-kaisetsu.html#gensen-ukehai',106:'/shokenka/vehicle-kazei-kaisetsu.html#gensen-ukehai',107:'/shokenka/vehicle-kazei-kaisetsu.html#vehicle-hikaku',108:'/shokenka/vehicle-kazei-kaisetsu.html#vehicle-hikaku',109:'/shokenka/fudosan-zeikin-kaisetsu.html#fudosan-shutokuzei',110:'/shokenka/fudosan-zeikin-kaisetsu.html#fudosan-shutokuzei',111:'/shokenka/fudosan-zeikin-kaisetsu.html#fudosan-shutokuzei',112:'/shokenka/fudosan-zeikin-kaisetsu.html#toroku-menkyozei',113:'/shokenka/fudosan-zeikin-kaisetsu.html#toroku-menkyozei',114:'/shokenka/fudosan-zeikin-kaisetsu.html#toroku-menkyozei',115:'/shokenka/fudosan-zeikin-kaisetsu.html#kotei-shisanzei',116:'/shokenka/fudosan-zeikin-kaisetsu.html#kotei-shisanzei',117:'/shokenka/fudosan-zeikin-kaisetsu.html#toshi-keikakuzei',118:'/shokenka/fudosan-zeikin-kaisetsu.html#toshi-keikakuzei',119:'/shokenka/fudosan-zeikin-kaisetsu.html#toshi-keikakuzei',120:'/shokenka/fudosan-zeikin-kaisetsu.html#inshizei',121:'/shokenka/fudosan-zeikin-kaisetsu.html#inshizei',122:'/shokenka/fudosan-zeikin-kaisetsu.html#inshizei',123:'/shokenka/shohizei-kaisetsu.html#hikazei-hani',124:'/shokenka/shohizei-kaisetsu.html#hikazei-hani',125:'/shokenka/shohizei-kaisetsu.html#hikazei-hani',126:'/shokenka/shohizei-kaisetsu.html#shiire-kojo',127:'/shokenka/shohizei-kaisetsu.html#shiire-kojo',128:'/shokenka/shohizei-kaisetsu.html#shiire-kojo',129:'/shokenka/shohizei-kaisetsu.html#chosei-kotei-shisan',130:'/shokenka/shohizei-kaisetsu.html#chosei-kotei-shisan',131:'/shokenka/shohizei-kaisetsu.html#chosei-kotei-shisan',132:'/shokenka/shohizei-kaisetsu.html#kazei-jigyosha',133:'/shokenka/shohizei-kaisetsu.html#kazei-jigyosha',134:'/shokenka/shohizei-kaisetsu.html#kazei-jigyosha',135:'/shokenka/joto-shotoku-kaisetsu.html#joto-shotoku-kihon',136:'/shokenka/joto-shotoku-kaisetsu.html#joto-shotoku-kihon',137:'/shokenka/joto-shotoku-kaisetsu.html#hojin-joto-tochi-juka',138:'/shokenka/joto-shotoku-kaisetsu.html#hojin-joto-tochi-juka',139:'/shokenka/joto-shotoku-kaisetsu.html#kessonkin-kurikoshi',140:'/shokenka/joto-shotoku-kaisetsu.html#kessonkin-kurikoshi',141:'/shokenka/joto-shotoku-kaisetsu.html#kessonkin-kurikoshi',142:'/shokenka/joto-shotoku-kaisetsu.html#genka-shokyaku-kihon',143:'/shokenka/joto-shotoku-kaisetsu.html#genka-shokyaku-kihon',144:'/shokenka/joto-shotoku-kaisetsu.html#fuzoku-setsubi-kubun',145:'/shokenka/joto-shotoku-kaisetsu.html#fuzoku-setsubi-kubun',146:'/shokenka/joto-shotoku-kaisetsu.html#fuzoku-setsubi-kubun',147:'/shokenka/joto-shotoku-kaisetsu.html#asshuku-kicho-kaikae',148:'/shokenka/joto-shotoku-kaisetsu.html#asshuku-kicho-kaikae',149:'/shokenka/joto-shotoku-kaisetsu.html#asshuku-kicho-kaikae',150:'/shokenka/joto-shotoku-kaisetsu.html#gaikoku-toshika-gensen',151:'/shokenka/joto-shotoku-kaisetsu.html#gaikoku-toshika-gensen',152:'/shokenka/joto-shotoku-kaisetsu.html#gaikoku-toshika-gensen' } },
    'shokenka/words/105': { base: '', map: { 1:'/shokenka/nonrecourse-loan-kaisetsu.html#nonrecourse-toha',2:'/shokenka/nonrecourse-loan-kaisetsu.html#nonrecourse-toha',3:'/shokenka/nonrecourse-loan-kaisetsu.html#nonrecourse-toha',4:'/shokenka/nonrecourse-loan-kaisetsu.html#spv-structured-finance',5:'/shokenka/nonrecourse-loan-kaisetsu.html#spv-structured-finance',6:'/shokenka/nonrecourse-loan-kaisetsu.html#spv-structured-finance',7:'/shokenka/nonrecourse-loan-kaisetsu.html#tanpo-balloon-refinance',8:'/shokenka/nonrecourse-loan-kaisetsu.html#tanpo-balloon-refinance',9:'/shokenka/nonrecourse-loan-kaisetsu.html#tanpo-balloon-refinance',10:'/shokenka/nonrecourse-loan-kaisetsu.html#default-kinri-riyuu',11:'/shokenka/nonrecourse-loan-kaisetsu.html#default-kinri-riyuu',12:'/shokenka/nonrecourse-loan-kaisetsu.html#default-kinri-riyuu',13:'/shokenka/nonrecourse-loan-kaisetsu.html#covenants-kigen-rieki',14:'/shokenka/nonrecourse-loan-kaisetsu.html#covenants-kigen-rieki',15:'/shokenka/nonrecourse-loan-kaisetsu.html#yuushi-gaku-ltv',16:'/shokenka/nonrecourse-loan-kaisetsu.html#yuushi-gaku-ltv',17:'/shokenka/loan-shihyo-kaisetsu.html#ltv-keisan',18:'/shokenka/loan-shihyo-kaisetsu.html#ltv-keisan',19:'/shokenka/loan-shihyo-kaisetsu.html#dscr-debt-yield',20:'/shokenka/loan-shihyo-kaisetsu.html#dscr-debt-yield',21:'/shokenka/loan-shihyo-kaisetsu.html#dscr-debt-yield',22:'/shokenka/loan-shihyo-kaisetsu.html#dscr-debt-yield',23:'/shokenka/loan-shihyo-kaisetsu.html#sweep-trap',24:'/shokenka/loan-shihyo-kaisetsu.html#sweep-trap',25:'/shokenka/loan-shihyo-kaisetsu.html#sweep-trap',26:'/shokenka/loan-shihyo-kaisetsu.html#reserve-koza',27:'/shokenka/loan-shihyo-kaisetsu.html#reserve-koza',28:'/shokenka/loan-shihyo-kaisetsu.html#waterfall-junjo',29:'/shokenka/loan-shihyo-kaisetsu.html#waterfall-junjo',30:'/shokenka/loan-shihyo-kaisetsu.html#tranche-yusen-retsugo',31:'/shokenka/loan-shihyo-kaisetsu.html#tranche-yusen-retsugo',32:'/shokenka/loan-shihyo-kaisetsu.html#mezzanine-bridge',33:'/shokenka/loan-shihyo-kaisetsu.html#mezzanine-bridge',34:'/shokenka/loan-shihyo-kaisetsu.html#mezzanine-bridge',35:'/shokenka/shokenka-shohin-kaisetsu.html#cmbs-rmbs-abs-abcp',36:'/shokenka/shokenka-shohin-kaisetsu.html#cmbs-rmbs-abs-abcp',37:'/shokenka/shokenka-shohin-kaisetsu.html#cmbs-rmbs-abs-abcp',38:'/shokenka/shokenka-shohin-kaisetsu.html#cmbs-rmbs-abs-abcp',39:'/shokenka/shokenka-shohin-kaisetsu.html#shikumi-true-sale',40:'/shokenka/shokenka-shohin-kaisetsu.html#shikumi-true-sale',41:'/shokenka/shokenka-shohin-kaisetsu.html#shinyo-hokan',42:'/shokenka/shokenka-shohin-kaisetsu.html#shinyo-hokan',43:'/shokenka/shokenka-shohin-kaisetsu.html#shinyo-hokan',44:'/shokenka/shokenka-shohin-kaisetsu.html#servicer-passthrough',45:'/shokenka/shokenka-shohin-kaisetsu.html#servicer-passthrough',46:'/shokenka/shokenka-shohin-kaisetsu.html#risk-joho',47:'/shokenka/shokenka-shohin-kaisetsu.html#risk-joho',48:'/shokenka/shokenka-shohin-kaisetsu.html#risk-joho',49:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#chotatsu-shudan-zoshi',50:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#chotatsu-shudan-zoshi',51:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#po-daisansha-rights',52:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#po-daisansha-rights',53:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#po-daisansha-rights',54:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#toshihoujin-sai-kariire',55:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#toshihoujin-sai-kariire',56:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#toshihoujin-sai-kariire',57:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#ltv-kihakuka',58:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#ltv-kihakuka',59:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#zoushi-plus-discount',60:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#zoushi-plus-discount',61:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#refinance-rating-swap-nav',62:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#refinance-rating-swap-nav',63:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#refinance-rating-swap-nav',64:'/shokenka/jreit-shikin-chotatsu-kaisetsu.html#refinance-rating-swap-nav',65:'/shokenka/jreit-shihyo-kaisetsu.html#nav',66:'/shokenka/jreit-shihyo-kaisetsu.html#nav',67:'/shokenka/jreit-shihyo-kaisetsu.html#nav',68:'/shokenka/jreit-shihyo-kaisetsu.html#ffo-affo',69:'/shokenka/jreit-shihyo-kaisetsu.html#ffo-affo',70:'/shokenka/jreit-shihyo-kaisetsu.html#ffo-affo',71:'/shokenka/jreit-shihyo-kaisetsu.html#ffo-affo',72:'/shokenka/jreit-shihyo-kaisetsu.html#implied-cap',73:'/shokenka/jreit-shihyo-kaisetsu.html#implied-cap',74:'/shokenka/jreit-shihyo-kaisetsu.html#implied-cap',75:'/shokenka/jreit-shihyo-kaisetsu.html#dpu-90percent-fukumieki',76:'/shokenka/jreit-shihyo-kaisetsu.html#dpu-90percent-fukumieki',77:'/shokenka/jreit-shihyo-kaisetsu.html#dpu-90percent-fukumieki',78:'/shokenka/jreit-shihyo-kaisetsu.html#jika-sogaku-ffo-bairitsu',79:'/shokenka/jreit-shihyo-kaisetsu.html#jika-sogaku-ffo-bairitsu',80:'/shokenka/jreit-shihyo-kaisetsu.html#jika-sogaku-ffo-bairitsu',81:'/shokenka/portfolio-riron-kaisetsu.html#kitai-return',82:'/shokenka/portfolio-riron-kaisetsu.html#kitai-return',83:'/shokenka/portfolio-riron-kaisetsu.html#bunsan-hyojun-hensa',84:'/shokenka/portfolio-riron-kaisetsu.html#bunsan-hyojun-hensa',85:'/shokenka/portfolio-riron-kaisetsu.html#bunsan-hyojun-hensa',86:'/shokenka/portfolio-riron-kaisetsu.html#kyobunsan-sokan',87:'/shokenka/portfolio-riron-kaisetsu.html#kyobunsan-sokan',88:'/shokenka/portfolio-riron-kaisetsu.html#kyobunsan-sokan',89:'/shokenka/portfolio-riron-kaisetsu.html#portfolio-keisan',90:'/shokenka/portfolio-riron-kaisetsu.html#portfolio-keisan',91:'/shokenka/portfolio-riron-kaisetsu.html#portfolio-keisan',92:'/shokenka/portfolio-riron-kaisetsu.html#bunsan-toshi-koritsu',93:'/shokenka/portfolio-riron-kaisetsu.html#bunsan-toshi-koritsu',94:'/shokenka/portfolio-riron-kaisetsu.html#saiteki-bunri-cal',95:'/shokenka/portfolio-riron-kaisetsu.html#saiteki-bunri-cal',96:'/shokenka/portfolio-riron-kaisetsu.html#saiteki-bunri-cal',97:'/shokenka/portfolio-riron-kaisetsu.html#systematic-risk',98:'/shokenka/portfolio-riron-kaisetsu.html#systematic-risk',99:'/shokenka/capm-beta-kaisetsu.html#capm-koshiki',100:'/shokenka/capm-beta-kaisetsu.html#capm-koshiki',101:'/shokenka/capm-beta-kaisetsu.html#beta-toha',102:'/shokenka/capm-beta-kaisetsu.html#beta-toha',103:'/shokenka/capm-beta-kaisetsu.html#beta-toha',104:'/shokenka/capm-beta-kaisetsu.html#sml-cml',105:'/shokenka/capm-beta-kaisetsu.html#sml-cml',106:'/shokenka/capm-beta-kaisetsu.html#alpha-toha',107:'/shokenka/capm-beta-kaisetsu.html#alpha-toha',108:'/shokenka/capm-beta-kaisetsu.html#capm-zentei-genkai',109:'/shokenka/capm-beta-kaisetsu.html#capm-zentei-genkai',110:'/shokenka/capm-beta-kaisetsu.html#capm-zentei-genkai',111:'/shokenka/capm-beta-kaisetsu.html#capm-reit-beta-hyojun',112:'/shokenka/capm-beta-kaisetsu.html#capm-reit-beta-hyojun',113:'/shokenka/saiseki-rimawari-kaisetsu.html#kakaku-rimawari',114:'/shokenka/saiseki-rimawari-kaisetsu.html#kakaku-rimawari',115:'/shokenka/saiseki-rimawari-kaisetsu.html#kakaku-rimawari',116:'/shokenka/saiseki-rimawari-kaisetsu.html#ytm-coupon',117:'/shokenka/saiseki-rimawari-kaisetsu.html#ytm-coupon',118:'/shokenka/saiseki-rimawari-kaisetsu.html#spot-forward',119:'/shokenka/saiseki-rimawari-kaisetsu.html#spot-forward',120:'/shokenka/saiseki-rimawari-kaisetsu.html#spot-forward',121:'/shokenka/saiseki-rimawari-kaisetsu.html#yield-curve',122:'/shokenka/saiseki-rimawari-kaisetsu.html#yield-curve',123:'/shokenka/saiseki-rimawari-kaisetsu.html#duration',124:'/shokenka/saiseki-rimawari-kaisetsu.html#duration',125:'/shokenka/saiseki-rimawari-kaisetsu.html#duration',126:'/shokenka/saiseki-rimawari-kaisetsu.html#convexity-zanson',127:'/shokenka/saiseki-rimawari-kaisetsu.html#convexity-zanson',128:'/shokenka/saiseki-rimawari-kaisetsu.html#coupon-duration-spread',129:'/shokenka/saiseki-rimawari-kaisetsu.html#ytm-coupon',130:'/shokenka/saiseki-rimawari-kaisetsu.html#coupon-duration-spread',131:'/shokenka/kinri-genzai-kachi-kaisetsu.html#tanri-fukuri-shorai-kachi',132:'/shokenka/kinri-genzai-kachi-kaisetsu.html#tanri-fukuri-shorai-kachi',133:'/shokenka/kinri-genzai-kachi-kaisetsu.html#tanri-fukuri-shorai-kachi',134:'/shokenka/kinri-genzai-kachi-kaisetsu.html#genzai-kachi-waribiki',135:'/shokenka/kinri-genzai-kachi-kaisetsu.html#genzai-kachi-waribiki',136:'/shokenka/kinri-genzai-kachi-kaisetsu.html#nenkin-genka-eikyu',137:'/shokenka/kinri-genzai-kachi-kaisetsu.html#nenkin-genka-eikyu',138:'/shokenka/kinri-genzai-kachi-kaisetsu.html#nenkin-genka-eikyu',139:'/shokenka/kinri-genzai-kachi-kaisetsu.html#npv-toha',140:'/shokenka/kinri-genzai-kachi-kaisetsu.html#npv-toha',141:'/shokenka/kinri-genzai-kachi-kaisetsu.html#npv-toha',142:'/shokenka/kinri-genzai-kachi-kaisetsu.html#irr-toha',143:'/shokenka/kinri-genzai-kachi-kaisetsu.html#irr-toha',144:'/shokenka/kinri-genzai-kachi-kaisetsu.html#irr-toha',145:'/shokenka/kinri-genzai-kachi-kaisetsu.html#sharpe-johoritsu-72',146:'/shokenka/kinri-genzai-kachi-kaisetsu.html#sharpe-johoritsu-72',147:'/shokenka/kinri-genzai-kachi-kaisetsu.html#sharpe-johoritsu-72',148:'/shokenka/kinri-genzai-kachi-kaisetsu.html#sharpe-johoritsu-72',149:'/shokenka/haito-waribiki-kaisetsu.html#haito-waribiki-koshiki',150:'/shokenka/haito-waribiki-kaisetsu.html#haito-waribiki-koshiki',151:'/shokenka/haito-waribiki-kaisetsu.html#seichoritsu-zentei',152:'/shokenka/haito-waribiki-kaisetsu.html#seichoritsu-zentei',153:'/shokenka/haito-waribiki-kaisetsu.html#koyo-genkai-koyo',154:'/shokenka/haito-waribiki-kaisetsu.html#koyo-genkai-koyo',155:'/shokenka/haito-waribiki-kaisetsu.html#risk-kaihi-kakujitsusei',156:'/shokenka/haito-waribiki-kaisetsu.html#risk-kaihi-kakujitsusei',157:'/shokenka/haito-waribiki-kaisetsu.html#risk-kaihi-kakujitsusei',158:'/shokenka/haito-waribiki-kaisetsu.html#risk-kaihi-do-seiki-bunpu',159:'/shokenka/haito-waribiki-kaisetsu.html#risk-kaihi-do-seiki-bunpu',160:'/shokenka/haito-waribiki-kaisetsu.html#risk-kaihi-do-seiki-bunpu',161:'/shokenka/haito-waribiki-kaisetsu.html#tail-risk-kitai-koyo',162:'/shokenka/haito-waribiki-kaisetsu.html#tail-risk-kitai-koyo',163:'/shokenka/derivative-hedge-kaisetsu.html#derivative-futures-option',164:'/shokenka/derivative-hedge-kaisetsu.html#derivative-futures-option',165:'/shokenka/derivative-hedge-kaisetsu.html#derivative-futures-option',166:'/shokenka/derivative-hedge-kaisetsu.html#premium-swap-cap',167:'/shokenka/derivative-hedge-kaisetsu.html#premium-swap-cap',168:'/shokenka/derivative-hedge-kaisetsu.html#premium-swap-cap',169:'/shokenka/derivative-hedge-kaisetsu.html#hedge-tradeoff-cap',170:'/shokenka/derivative-hedge-kaisetsu.html#hedge-tradeoff-cap',171:'/shokenka/derivative-hedge-kaisetsu.html#hedge-tradeoff-cap',172:'/shokenka/derivative-hedge-kaisetsu.html#swap-example-margin-option-loss',173:'/shokenka/derivative-hedge-kaisetsu.html#swap-example-margin-option-loss',174:'/shokenka/derivative-hedge-kaisetsu.html#swap-example-margin-option-loss',175:'/shokenka/derivative-hedge-kaisetsu.html#counterparty-securitization',176:'/shokenka/derivative-hedge-kaisetsu.html#counterparty-securitization',177:'/shokenka/index-leverage-kaisetsu.html#reit-index-weighted-ajpi',178:'/shokenka/index-leverage-kaisetsu.html#reit-index-weighted-ajpi',179:'/shokenka/index-leverage-kaisetsu.html#reit-index-weighted-ajpi',180:'/shokenka/index-leverage-kaisetsu.html#smoothing-benchmark',181:'/shokenka/index-leverage-kaisetsu.html#smoothing-benchmark',182:'/shokenka/index-leverage-kaisetsu.html#leverage-reverse-example',183:'/shokenka/index-leverage-kaisetsu.html#leverage-reverse-example',184:'/shokenka/index-leverage-kaisetsu.html#leverage-reverse-example',185:'/shokenka/index-leverage-kaisetsu.html#ltv-dscr-wacc-example',186:'/shokenka/index-leverage-kaisetsu.html#ltv-dscr-wacc-example',187:'/shokenka/index-leverage-kaisetsu.html#ltv-dscr-wacc-example',188:'/shokenka/index-leverage-kaisetsu.html#capital-cost-tax-capm',189:'/shokenka/index-leverage-kaisetsu.html#capital-cost-tax-capm',190:'/shokenka/index-leverage-kaisetsu.html#capital-cost-tax-capm',191:'/shokenka/index-leverage-kaisetsu.html#wacc-npv-optimal',192:'/shokenka/index-leverage-kaisetsu.html#wacc-npv-optimal' } }
    /* shokenka-explain:end */
  };
  var stage = document.querySelector('.fc-stage');
  var flipBtn = document.getElementById('fc-flip');
  var fcCard = document.getElementById('fc-card');
  if (stage && flipBtn && fcCard) {
    var st2 = document.createElement('style');
    st2.textContent =
      /* 全画面は固定レイアウト：上=カード固定表示、下=コマンドバー固定。
         画面全体はスクロールせず、長いカード本文だけカード内でスクロールする */
      'html.fc-fs-lock,body.fc-fs-lock{overflow:hidden!important;overscroll-behavior:none}' +
      '.fc-stage.fc-pseudo-fs{position:fixed;top:0;left:0;right:0;bottom:0;height:100dvh;z-index:9999}' +
      '.fc-stage.fc-pseudo-fs,.fc-stage:fullscreen{display:flex!important;flex-direction:column;overflow:hidden;margin:0!important;' +
      'background:#fdfbf7;color:#26231f;padding:56px 12px 10px;box-sizing:border-box;max-width:none;touch-action:none;overscroll-behavior:none}' +
      '.fc-stage:fullscreen{height:100dvh}' +
      '@media (prefers-color-scheme:dark){.fc-stage.fc-pseudo-fs,.fc-stage:fullscreen{background:#211e1a;color:#f0ebe2}' +
      '.fc-stage.fc-pseudo-fs .fc-count,.fc-stage:fullscreen .fc-count{color:#b8b0a2}}' +
      '.fc-stage.fc-pseudo-fs .fc-topbar,.fc-stage:fullscreen .fc-topbar,' +
      '.fc-stage.fc-pseudo-fs .wbk-open,.fc-stage:fullscreen .wbk-open,' +
      '.fc-stage.fc-pseudo-fs .wbk-bulk,.fc-stage:fullscreen .wbk-bulk{display:none}' +
      '.fc-stage.fc-pseudo-fs .fc-card,.fc-stage:fullscreen .fc-card{order:1;flex:1 1 auto;min-height:0;margin:0;overflow:hidden;padding-left:52px;padding-right:52px}' +
      '.fc-stage.fc-pseudo-fs .fc-front,.fc-stage:fullscreen .fc-front,' +
      '.fc-stage.fc-pseudo-fs .fc-back,.fc-stage:fullscreen .fc-back{max-height:100%;overflow-y:auto;margin:auto 0;width:100%;touch-action:pan-y;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}' +
      '.fc-stage.fc-pseudo-fs .fc-progress,.fc-stage:fullscreen .fc-progress{order:2;flex:none}' +
      '.fc-stage.fc-pseudo-fs .fc-count,.fc-stage:fullscreen .fc-count{order:3;flex:none;margin:2px 0}' +
      '.fc-stage.fc-pseudo-fs .fc-nav,.fc-stage:fullscreen .fc-nav{order:5;flex:0 1 auto;overflow-y:auto;touch-action:pan-y;margin:10px 0 0;padding:6px 0;gap:20px}' +
      '.fc-stage.fc-pseudo-fs .fc-nav button,.fc-stage:fullscreen .fc-nav button{padding:15px 19px;font-size:1.05rem}' +
      '.fc-stage.fc-pseudo-fs .fc-done,.fc-stage:fullscreen .fc-done{order:6;flex:none}' +
      /* コマンドボタン配置（2026-12-07 運営方針）:
         1段目=「解説はこちら」（一段大きく）／
         2段目=まだ・答えを見る・覚えた／
         3段目=未習得のみ・シャッフル（どちらもチェックボックス）。
         全段中央揃え。自作単語帳への入れる／外すはカード右上の★切替ボタンで行う。
         カードを少し小さくし、ボタンスペースは約1.5倍に広げる */
      '.fc-stage .fc-nav{flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:12px;margin-top:10px}' +
      '.fc-nav-row{display:flex;gap:14px;align-items:center;flex-wrap:wrap;width:100%;box-sizing:border-box;justify-content:center}' +
      '.fc-stage .fc-nav button{padding:17px 20px;font-size:1.08rem;line-height:1.3}' +
      /* まだ=赤（覚えた=緑と対。固定背景＋白文字でダークモードでも沈まない） */
      '.fc-stage .fc-nav button#fc-still{background:#b03a3a;border-color:#b03a3a;color:#fff}' +
      '.fc-nav-row2 button{flex:1 1 0;max-width:170px;padding-left:6px;padding-right:6px;white-space:nowrap}' +
      '.fc-nav-row3 label{font-size:1.02rem;padding:9px 16px;border:1px solid #c9bde0;border-radius:999px;background:#fff;color:#26231f}' +
      /* 前へ・次へは通常表示でもカード左右の矢印（全画面と同じ置き方） */
      '.fc-card{padding-left:48px;padding-right:48px}' +
      '#fc-prev,#fc-next{position:absolute;top:50%;transform:translateY(-50%);z-index:5;width:40px;height:64px;border-radius:12px;font-size:0;background:#fff;border:1px solid #5b3a8e;color:#5b3a8e;cursor:pointer}' +
      '#fc-prev{left:6px}#fc-next{right:6px}' +
      '#fc-prev::after{content:"‹";font-size:1.8rem;line-height:1}' +
      '#fc-next::after{content:"›";font-size:1.8rem;line-height:1}' +
      '#fc-prev:disabled,#fc-next:disabled{opacity:.35;cursor:default}' +
      '.fc-nav-row label{display:inline-flex;gap:8px;align-items:center;cursor:pointer}' +
      '.fc-nav-row input[type="checkbox"]{width:24px;height:24px;accent-color:#5b3a8e;cursor:pointer}' +
      '.fc-explain{margin:0;text-align:center}' +
      '.fc-explain a.fc-explain-off{background:#e8e2f2;color:#7a6f92;pointer-events:none}' +
      '.fc-exit{display:none;position:fixed;top:12px;left:12px;z-index:10000;padding:10px 16px;border-radius:999px;border:1px solid #5b3a8e;background:#fff;color:#5b3a8e;font-weight:700;cursor:pointer}' +
      '.fc-stage.fc-pseudo-fs .fc-exit,.fc-stage:fullscreen .fc-exit{display:block}' +
      '.fc-explain a{display:inline-block;padding:16px 32px;border-radius:999px;background:#5b3a8e;line-height:1.3;color:#fff;font-weight:700;font-size:1.1rem;text-decoration:none;white-space:nowrap}';
    document.head.appendChild(st2);

    var fsBtn = document.createElement('button');
    fsBtn.type = 'button';
    fsBtn.id = 'fc-fullscreen';
    fsBtn.textContent = '⛶ 全画面';
    fsBtn.style.display = 'none';
    var prevBtn = document.createElement('button');
    prevBtn.type = 'button'; prevBtn.id = 'fc-prev'; prevBtn.textContent = '← 前へ';
    prevBtn.setAttribute('aria-label', '前のカード');
    var nextBtn = document.createElement('button');
    nextBtn.type = 'button'; nextBtn.id = 'fc-next'; nextBtn.textContent = '次へ →';
    nextBtn.setAttribute('aria-label', '次のカード');
    prevBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (window.pos > 0) { window.pos--; window.showCard(); }
    });
    nextBtn.addEventListener('click', function (e) {
      e.stopPropagation();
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
    var savedScrollY = null;
    function fsPaint() {
      /* 全画面の開始は上部バーのボタン、終了は左上の「元の画面に戻す」。
         下部コマンドには全画面ボタンを出さない */
      fsBtn.style.display = 'none';
      var lock = fsActive();
      document.documentElement.classList.toggle('fc-fs-lock', lock);
      document.body.classList.toggle('fc-fs-lock', lock);
      if (lock && savedScrollY === null) {
        savedScrollY = window.scrollY || 0;
        document.body.style.position = 'fixed';
        document.body.style.top = (-savedScrollY) + 'px';
        document.body.style.left = '0';
        document.body.style.right = '0';
        document.body.style.width = '100%';
      } else if (!lock && savedScrollY !== null) {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.left = '';
        document.body.style.right = '';
        document.body.style.width = '';
        window.scrollTo(0, savedScrollY);
        savedScrollY = null;
      }
    }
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
    explainA.textContent = '解説はこちら →'; explainA.target = '_blank'; explainA.rel = 'noopener';
    explainP.appendChild(explainA);

    /* コマンドボタンを3段に組み替える（通常表示・全画面とも同じ配置） */
    if (nav) {
      var stillBtn = document.getElementById('fc-still');
      var knownBtn = document.getElementById('fc-known');
      var unlearned = document.getElementById('fc-unlearned');
      var unlearnedLabel = unlearned ? unlearned.closest('label') : null;
      /* シャッフルはボタンからチェックボックスの切替式へ。
         チェックでシャッフル有効、外すと元の並びに戻る */
      var shuffleLabel = document.createElement('label');
      var shuffleCheck = document.createElement('input');
      shuffleCheck.type = 'checkbox';
      shuffleCheck.id = 'fc-shuffle-check';
      shuffleLabel.appendChild(shuffleCheck);
      shuffleLabel.appendChild(document.createTextNode(' シャッフル'));
      function applyShuffle() {
        var d = window.deck.slice();
        for (var i = d.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var t = d[i]; d[i] = d[j]; d[j] = t;
        }
        window.deck = d;
        window.pos = 0;
        window.showCard();
      }
      shuffleCheck.addEventListener('change', function () {
        if (shuffleCheck.checked) { applyShuffle(); }
        else if (typeof window.buildDeck === 'function') { window.buildDeck(); }
      });
      if (unlearned) {
        /* 未習得のみの切替でデッキが作り直されたら、シャッフル中は掛け直す */
        unlearned.addEventListener('change', function () {
          if (shuffleCheck.checked) applyShuffle();
        });
      }
      var oldShuffle = document.getElementById('fc-shuffle');
      if (oldShuffle) oldShuffle.remove();

      function row(cls) {
        var r = document.createElement('div');
        r.className = 'fc-nav-row ' + cls;
        return r;
      }
      var row1 = row('fc-nav-row1');
      row1.appendChild(explainP);
      /* 下段の「自作単語帳に入れる」ボタンは置かない（右上★が切替ボタン）。
         btn 自体は表示せず、状態保持用に外しておく */
      btn.remove();
      var row2 = row('fc-nav-row2');
      if (stillBtn) row2.appendChild(stillBtn);
      row2.appendChild(flipBtn);
      if (knownBtn) row2.appendChild(knownBtn);
      var row3 = row('fc-nav-row3');
      if (unlearnedLabel) row3.appendChild(unlearnedLabel);
      row3.appendChild(shuffleLabel);
      nav.appendChild(row1);
      nav.appendChild(row2);
      nav.appendChild(row3);
      nav.appendChild(fsBtn);
      fcCard.appendChild(prevBtn);
      fcCard.appendChild(nextBtn);
    } else {
      stage.appendChild(explainP);
    }

    function paintFlip() {
      var flippedNow = fcCard.classList.contains('flipped');
      flipBtn.textContent = flippedNow ? '表に戻る' : '答えを見る';
      var ex = EXPLAIN[setId];
      var c = window.deck[window.pos];
      var anchor = (ex && c && typeof c.no !== 'undefined') ? ex.map[c.no] : null;
      if (anchor) {
        explainA.href = anchor.charAt(0) === '/' ? anchor : ex.base + '#' + anchor;
        explainA.className = '';
        explainA.textContent = '解説はこちら →';
        explainP.style.display = '';
        explainA.removeAttribute('aria-disabled');
      } else {
        explainA.removeAttribute('href');
        explainA.className = 'fc-explain-off';
        explainA.textContent = '解説はこちら →';
        explainP.style.display = 'none';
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
      '.fc-card{min-height:260px;display:flex;flex-direction:column;justify-content:center;text-align:center;padding-top:56px}' +
      /* 表裏の文字色を統一（表 .fc-word の #5b3a8e に裏を合わせる。カード背景は白固定なのでダークモードでも沈まない） */
      '.fc-card .fc-meaning{color:#5b3a8e}' +
      '.fc-topbar{display:flex;flex-direction:column;gap:8px;margin:0 0 10px}' +
      '.fc-topbar-sub{display:flex;gap:8px;justify-content:flex-end}' +
      '.fc-fs-cta{display:block;width:100%;padding:16px 12px;border-radius:14px;border:2px solid #5b3a8e;background:#5b3a8e;color:#fff;cursor:pointer;text-align:center;box-shadow:0 4px 14px rgba(91,58,142,.28)}' +
      '.fc-fs-cta b{display:block;font-size:1.18rem;line-height:1.35}' +
      '.fc-fs-cta span{display:block;font-size:.88rem;font-weight:400;opacity:.92;margin-top:3px}' +
      '.fc-topbar-sub button,.fc-topbar-sub a{padding:8px 14px;border-radius:999px;border:1px solid #5b3a8e;background:#fff;color:#5b3a8e;cursor:pointer;font-size:.92rem;text-decoration:none;font-weight:700}' +
      /* 右上★は文字付きピル型「☆（自作単語帳に入れる）」で役割が分かる形に */
      '.fc-corner{position:absolute;z-index:5;border-radius:999px;border:1px solid #5b3a8e;background:#fff;color:#5b3a8e;font-size:.85rem;font-weight:700;cursor:pointer;line-height:1.2;padding:9px 14px;white-space:nowrap}' +
      '.fc-corner-bookmark{top:10px;right:10px}' +
      '.fc-corner-bookmark.on{background:#5b3a8e;color:#fff}' +
      '.fc-progress{height:8px;background:#e8e2f2;border-radius:999px;margin:14px 0 4px;overflow:hidden}' +
      '.fc-progress i{display:block;height:100%;background:#5b3a8e;border-radius:999px;transition:width .25s}' +
      '.fc-count{text-align:center}' +
      '.fc-mascot{right:auto;left:12px}';
    document.head.appendChild(st3);
    var topbar = document.createElement('div');
    topbar.className = 'fc-topbar';
    var tbFs = document.createElement('button'); tbFs.type='button'; tbFs.className='fc-fs-cta';
    tbFs.innerHTML = '<b>⛶ 全画面表示に切り替える</b><span>全画面表示がおすすめです。集中して勉強できます</span>';
    tbFs.addEventListener('click', function(){ fsBtn.click(); });
    var tbList = document.createElement('a');
    tbList.textContent = '一覧';
    tbList.href = location.pathname.replace(/\.html$/, '-list.html');
    var tbQuiz = document.createElement('button'); tbQuiz.type='button'; tbQuiz.textContent='テスト';
    tbQuiz.addEventListener('click', function(){
      var q = document.querySelector('[data-tab="quiz"]');
      if (q) { q.click(); q.scrollIntoView({behavior:'smooth'}); }
    });
    var tbSub = document.createElement('div'); tbSub.className='fc-topbar-sub';
    tbSub.appendChild(tbList); tbSub.appendChild(tbQuiz);
    topbar.appendChild(tbFs); topbar.appendChild(tbSub);
    stage.insertBefore(topbar, stage.firstChild);
    var bm = document.createElement('button');
    bm.type='button'; bm.className='fc-corner fc-corner-bookmark'; bm.id='fc-bookmark';
    bm.textContent = '☆（自作単語帳に入れる）';
    bm.setAttribute('aria-label','自作単語帳に入れる');
    bm.title = '自作単語帳に入れる';
    bm.setAttribute('aria-pressed','false');
    bm.addEventListener('click', function(e){ e.stopPropagation(); toggleMark(); });
    fcCard.appendChild(bm);
    var prog = document.createElement('div');
    prog.className='fc-progress'; prog.innerHTML='<i id="fc-progress-bar"></i>';
    var cntEl = document.getElementById('fc-count');
    cntEl.parentNode.insertBefore(prog, cntEl);
    function paintCorner(){
      var k = currentKey(); var st = load();
      var on = k !== null && st.marks.indexOf(k) >= 0;
      bm.textContent = on ? '★（自作単語帳から外す）' : '☆（自作単語帳に入れる）';
      bm.classList.toggle('on', on);
      bm.setAttribute('aria-pressed', on ? 'true' : 'false');
      bm.setAttribute('aria-label', on ? '自作単語帳に入っています。タップで外す' : '自作単語帳に入れる');
      bm.title = on ? '自作単語帳に入っています（タップで外す）' : '自作単語帳に入れる';
      var bar = document.getElementById('fc-progress-bar');
      if (bar && window.deck.length) bar.style.width = ((window.pos+1)/window.deck.length*100) + '%';
    }
    if (fcCount) new MutationObserver(paintCorner)
      .observe(fcCount, {childList:true, characterData:true, subtree:true});
    cornerPaint = paintCorner;
    paintCorner();

    /* 全画面時の配置：カードいっぱい・左右矢印・下部操作バー・枚数中央 */
    var st4 = document.createElement('style');
    st4.textContent =
      '.fc-stage.fc-pseudo-fs .fc-count,.fc-stage:fullscreen .fc-count{text-align:center;font-size:1.05rem}' +
      '.fc-stage.fc-pseudo-fs #fc-prev,.fc-stage:fullscreen #fc-prev{position:fixed;left:8px;top:50%;transform:translateY(-50%);z-index:10000;width:52px;height:76px;border-radius:14px;font-size:0;background:#fff}' +
      '.fc-stage.fc-pseudo-fs #fc-next,.fc-stage:fullscreen #fc-next{position:fixed;right:8px;top:50%;transform:translateY(-50%);z-index:10000;width:52px;height:76px;border-radius:14px;font-size:0;background:#fff}' +
      '.fc-stage.fc-pseudo-fs #fc-prev::after,.fc-stage:fullscreen #fc-prev::after{content:"‹";font-size:2rem}' +
      '.fc-stage.fc-pseudo-fs #fc-next::after,.fc-stage:fullscreen #fc-next::after{content:"›";font-size:2rem}' +
      '@media (max-width:560px){.fc-stage.fc-pseudo-fs #fc-prev,.fc-stage:fullscreen #fc-prev,.fc-stage.fc-pseudo-fs #fc-next,.fc-stage:fullscreen #fc-next{width:44px;height:64px}}' +
      /* 低い画面（横向き等）ではコマンドバーを詰めて全ボタンを見せる */
      '@media (max-height:520px){' +
      '.fc-stage.fc-pseudo-fs,.fc-stage:fullscreen{padding-top:50px}' +
      '.fc-stage.fc-pseudo-fs .fc-front .fc-meta:last-child,.fc-stage:fullscreen .fc-front .fc-meta:last-child{display:none}' +
      '.fc-stage.fc-pseudo-fs .fc-word,.fc-stage:fullscreen .fc-word{font-size:1.15rem;margin:8px 0 2px}' +
      '.fc-stage.fc-pseudo-fs .fc-count,.fc-stage:fullscreen .fc-count{font-size:.9rem}' +
      '.fc-stage.fc-pseudo-fs .fc-explain,.fc-stage:fullscreen .fc-explain{margin-top:2px}' +
      '.fc-stage.fc-pseudo-fs .fc-explain a,.fc-stage:fullscreen .fc-explain a{padding:8px 22px;font-size:.98rem}' +
      '.fc-stage.fc-pseudo-fs .fc-nav,.fc-stage:fullscreen .fc-nav{margin-top:4px;gap:6px}' +
      '.fc-stage.fc-pseudo-fs .fc-nav button,.fc-stage:fullscreen .fc-nav button{padding:6px 11px;font-size:.88rem}}';
    document.head.appendChild(st4);
    document.querySelectorAll('.fc-front .fc-meta').forEach(function (el) {
      if (el.textContent.indexOf('タップすると答え') >= 0)
        el.textContent = 'カードをタップすると答えが出ます。もう一度タップで表に戻ります';
    });
  }
})();
