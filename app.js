(function () {
  'use strict';

  var state = {
    tab: 'templates',
    view: 'list',
    tplId: null,
    guideId: null,
    values: {},
    q: '',
    cat: 'all',
    calc: { wage: '', years: '', months: '', commission: '', exclComm: false, reason: 'resign' }
  };

  var view = document.getElementById('view');
  var tabsEl = document.getElementById('tabs');
  var checkedEl = document.getElementById('checked-date');
  if (checkedEl) checkedEl.textContent = CHECKED;

  /* ---------- helpers ---------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }


  function prettyUrl(url) {
    var s = String(url || '');
    try { s = decodeURI(s); } catch (e) {}
    return s;
  }

  function hostOf(url) {
    return String(url || '').replace(/^https?:\/\//, '').split('/')[0];
  }

  function entityOf(url) {
    var h = hostOf(url);
    return (typeof ENTITY !== 'undefined' && ENTITY[h]) ? ENTITY[h] : h;
  }

  function openExt(url) {
    if (!url) return;
    try {
      var w = window.open(url, '_blank');
      if (!w) window.location.href = url;
    } catch (e) { window.location.href = url; }
  }

  function flash(msg) {
    var el = document.getElementById('flash');
    if (!el) {
      el = document.createElement('div');
      el.id = 'flash';
      el.className = 'flash';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('on'); }, 1800);
  }

  function copyLink(url) {
    var done = function () { flash('تم نسخ الرابط الرسمي'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(function () { fallbackCopy(url, done); });
    } else {
      fallbackCopy(url, done);
    }
  }

  function srcBlock(source, label) {
    if (!source || !source.url) return '';
    return '<div class="srcbox">' +
      '<div class="srcbox-label">' + esc(label || 'المصدر الرسمي') + '</div>' +
      '<div class="srcbox-entity">' + esc(entityOf(source.url)) + '</div>' +
      (source.title ? '<div class="srcbox-title">' + esc(source.title) + '</div>' : '') +
      '<div class="srcbox-url" dir="ltr">' + esc(prettyUrl(source.url)) + '</div>' +
      '<div class="srcbox-actions">' +
        '<button class="srcbtn" type="button" data-open="' + esc(source.url) + '">فتح الرابط الرسمي ↗</button>' +
        '<button class="srcbtn ghost" type="button" data-copy="' + esc(source.url) + '">نسخ الرابط</button>' +
      '</div></div>';
  }

  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[ؤئ]/g, 'ء')
      .toLowerCase()
      .trim();
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function fmtDate(iso) {
    if (!iso) return '…………………';
    var p = String(iso).split('-');
    if (p.length !== 3) return iso;
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  function getTemplate(id) { for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id === id) return TEMPLATES[i]; return null; }
  function getGuide(id) { for (var i = 0; i < GUIDES.length; i++) if (GUIDES[i].id === id) return GUIDES[i]; return null; }

  function loadDraft(id) { try { var r = localStorage.getItem('wathaiq:draft:' + id); return r ? JSON.parse(r) : {}; } catch (e) { return {}; } }
  function saveDraft(id, v) { try { localStorage.setItem('wathaiq:draft:' + id, JSON.stringify(v)); } catch (e) {} }

  function getFavs() { try { var r = localStorage.getItem('wathaiq:favs'); return r ? JSON.parse(r) : []; } catch (e) { return []; } }
  function setFavs(a) { try { localStorage.setItem('wathaiq:favs', JSON.stringify(a)); } catch (e) {} }
  function isFav(key) { return getFavs().indexOf(key) > -1; }
  function toggleFav(key) {
    var a = getFavs(), i = a.indexOf(key);
    if (i > -1) a.splice(i, 1); else a.push(key);
    setFavs(a);
    return a.indexOf(key) > -1;
  }

  function catLabel(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i].label;
    return '';
  }

  function matches(hay, q) {
    if (!q) return true;
    return norm(hay).indexOf(norm(q)) > -1;
  }


  /* ---------- storage: signature + checklists ---------- */

  function getSign() { try { return localStorage.getItem('wathaiq:sign') || ''; } catch (e) { return ''; } }
  function setSign(d) { try { localStorage.setItem('wathaiq:sign', d); } catch (e) {} }
  function clearSign() { try { localStorage.removeItem('wathaiq:sign'); } catch (e) {} }

  function checkItems(g) {
    var items = [];
    (g.docs || []).forEach(function (d, i) { items.push({ k: 'd' + i, t: d, tag: 'مستند' }); });
    (g.steps || []).forEach(function (s, i) { items.push({ k: 's' + i, t: s, tag: 'خطوة' }); });
    return items;
  }
  function getChecks(id) { try { var r = localStorage.getItem('wathaiq:check:' + id); return r ? JSON.parse(r) : {}; } catch (e) { return {}; } }
  function setChecks(id, o) { try { localStorage.setItem('wathaiq:check:' + id, JSON.stringify(o)); } catch (e) {} }
  function checkProgress(id) {
    var g = getGuide(id);
    if (!g) return { done: 0, total: 0 };
    var items = checkItems(g), c = getChecks(id), done = 0;
    items.forEach(function (it) { if (c[it.k]) done++; });
    return { done: done, total: items.length };
  }

  /* ---------- money ---------- */

  function money(n) {
    var v = Math.round(n * 100) / 100;
    return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function months2(n) { return (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }); }

  /* ---------- end of service calculator ---------- */

  var LAW_SRC = 'https://www.hrsd.gov.sa/sites/default/files/2017-05/%D9%86%D8%B8%D8%A7%D9%85%20%D8%A7%D9%84%D8%B9%D9%85%D9%84_3.pdf';

  function calcResult() {
    var c = state.calc;
    var wage = parseFloat(c.wage);
    var y = parseInt(c.years || '0', 10);
    var m = parseInt(c.months || '0', 10);
    if (isNaN(y)) y = 0;
    if (isNaN(m)) m = 0;
    var comm = parseFloat(c.commission || '0');
    if (!isFinite(comm) || comm < 0) comm = 0;
    var out = { ready: false, msg: '', total: 0, steps: [], rule: '', warn: '' };
    if (!isFinite(wage) || wage <= 0) { out.msg = 'أدخل آخر راتب شهري أكبر من صفر.'; return out; }
    if (y < 0 || m < 0 || (y * 12 + m) <= 0) { out.msg = 'أدخل مدة الخدمة (سنوات أو أشهر).'; return out; }
    if (m > 11) { m = 11; }
    if (c.exclComm && comm >= wage) { out.msg = 'العمولات المستثناة يجب أن تكون أقل من آخر أجر شهري.'; return out; }
    var months = y * 12 + m;
    var years = months / 12;
    var basis = wage;
    var first5 = Math.min(years, 5);
    var after5 = Math.max(0, years - 5);
    var baseMonths = first5 * 0.5 + after5;
    out.steps.push('مدة الخدمة: ' + y + ' سنة و ' + m + ' شهر = ' + months + ' شهراً.');
    if (comm > 0 && c.exclComm) {
      basis = Math.round((wage - comm) * 100) / 100;
      out.steps.push('استثناء العمولات بالاتفاق: ' + money(wage) + ' − ' + money(comm) + ' = ' + money(basis) + ' ريال أساساً للحساب (المادة 86).');
    } else if (comm > 0) {
      out.steps.push('الأجر الأساسي للحساب ' + money(wage) + ' ريال، والعمولات داخلة فيه لعدم وجود اتفاق على استثنائها (المادة 86).');
    }
    var base = basis * baseMonths;
    out.steps.push('الخمس سنوات الأولى: ' + months2(first5) + ' سنة × نصف شهر = ' + months2(first5 * 0.5) + ' شهر أجر (المادة 84).');
    if (after5 > 0) out.steps.push('السنوات التالية: ' + months2(after5) + ' سنة × شهر كامل = ' + months2(after5) + ' شهر أجر (المادة 84).');
    out.steps.push('مجموع أشهر الأجر: ' + months2(baseMonths) + ' × ' + money(basis) + ' = ' + money(base) + ' ريال.');
    var total = base;
    if (c.reason === 'art80') {
      total = 0;
      out.steps.push('فسخ من صاحب العمل وفق المادة 80: لا مكافأة (المادة 80).');
      out.warn = 'المادة 80 تجيز لصاحب العمل الفسخ دون مكافأة في حالات محددة (الاعتداء، الإخلال الجوهري بالالتزامات، التزوير، الغياب الطويل، إفشاء الأسرار، وغيرها) وبشرط إتاحة الفرصة للعامل لإبداء أسباب معارضته. النتيجة هنا صفر، وتقدير انطباق الحالة على المادة يعود للجهة المختصة.';
      out.rule = 'القواعد من نظام العمل السعودي، المادة 80 (الفسخ دون مكافأة).';
    } else if (c.reason === 'force' || c.reason === 'woman') {
      out.steps.push(c.reason === 'force'
        ? 'ترك العمل بسبب قوة قاهرة خارجة عن الإرادة: المكافأة كاملة (المادة 87).'
        : 'استقالة العاملة خلال ستة أشهر من تاريخ عقد الزواج أو ثلاثة أشهر من تاريخ الوضع: المكافأة كاملة (المادة 87).');
      out.steps.push('المكافأة = ' + money(base) + ' ريال (كاملة).');
      out.rule = 'القواعد من نظام العمل السعودي، المادتان 84 و87 (استثناء من المادة 85).';
    } else if (c.reason === 'resign') {
      var scale = 1, scaleText = '';
      if (months < 24) {
        total = 0; scale = 0; scaleText = 'لا استحقاق';
        out.warn = 'المادة 85 تشترط خدمة لا تقل عن سنتين متتاليتين للاستحقاق عند الاستقالة، فلا مكافأة في هذه الحالة.';
      } else if (years <= 5) {
        scale = 1 / 3; total = base / 3; scaleText = 'الثلث';
      } else if (years < 10) {
        scale = 2 / 3; total = base * 2 / 3; scaleText = 'الثلثان';
      } else {
        scale = 1; total = base; scaleText = 'كاملة';
      }
      if (months >= 24) {
        out.steps.push('الاستقالة: يستحق ' + scaleText + ' المكافأة (المادة 85).');
        out.steps.push(money(base) + ' × ' + (scale === 1 ? '1' : (scale === 1 / 3 ? '1/3' : '2/3')) + ' = ' + money(total) + ' ريال.');
      }
      out.rule = 'القواعد من نظام العمل السعودي، المادتان 84 و85 (الاستقالة).';
    } else {
      out.rule = 'القواعد من نظام العمل السعودي، المادة 84 (انتهاء العلاقة من صاحب العمل أو انتهاء العقد: المكافأة كاملة).';
      out.steps.push('انتهاء العلاقة ليس استقالة، فتُستحق المكافأة كاملة عن المدة (المادة 84).');
    }
    out.ready = true;
    out.total = Math.round(total * 100) / 100;
    out.base = Math.round(base * 100) / 100;
    out.months = months;
    return out;
  }

  function calcOutHTML() {
    var r = calcResult();
    if (!r.ready) {
      return '<div class="calc-card empty-calc"><p>' + esc(r.msg) + '</p><p class="calc-hint">الحاسبة تعمل بدون إنترنت، وكل شيء يبقى على جهازك.</p></div>';
    }
    var h = '<div class="calc-card">';
    h += '<div class="calc-total"><span class="calc-label">المكافأة الإجمالية التقديرية</span><strong>' + money(r.total) + ' <small>ريال</small></strong></div>';
    if (r.warn) h += '<div class="note-box warn calc-warn">' + esc(r.warn) + '</div>';
    h += '<ol class="calc-steps">';
    r.steps.forEach(function (line) { h += '<li>' + esc(line) + '</li>'; });
    h += '</ol>';
    h += '<div class="calc-rule"><strong>' + esc(r.rule) + '</strong><a href="' + LAW_SRC + '" target="_blank" rel="noopener">نص نظام العمل من وزارة الموارد البشرية ↗</a></div>';
    h += '<p class="calc-note">أساس الحساب آخر أجر شهري فعلي، وتُستثنى العمولات والنسب المتغيرة إذا اتفق الطرفان على ذلك (المادة 86). الاستقالة على القاعدة العامة في المادة 85، ويُستثنى منها قوة القاهرة واستقالة العاملة في حالتي الزواج والوضع (المادة 87)، والفسخ وفق المادة 80 لا مكافأة فيه. النتيجة تقديرية للاستئناس فقط، والرقم الملزم يصدر من الجهة المختصة.</p>';
    return h + '</div>';
  }

  function renderCalc() {
    var c = state.calc;
    var h = '<div class="section-heading"><div><span class="eyebrow muted-eyebrow">حاسبة نظامية</span><h2>حاسبة مكافأة نهاية الخدمة</h2><p>تقدير وفق نظام العمل السعودي، مع خطوات الحساب ظاهرة.</p></div></div>';
    h += '<section class="group calc-form"><div class="fields">';
    h += '<label class="field" for="c-wage"><span class="lab">آخر راتب شهري فعلي (ريال) *</span><input id="c-wage" data-calc="wage" type="number" inputmode="decimal" min="0" step="0.01" placeholder="مثال: 8000" value="' + esc(c.wage) + '"></label>';
    h += '<div class="calc-dur">';
    h += '<label class="field" for="c-years"><span class="lab">سنوات الخدمة</span><input id="c-years" data-calc="years" type="number" inputmode="numeric" min="0" max="60" step="1" placeholder="0" value="' + esc(c.years) + '"></label>';
    h += '<label class="field" for="c-months"><span class="lab">شهور إضافية</span><input id="c-months" data-calc="months" type="number" inputmode="numeric" min="0" max="11" step="1" placeholder="0" value="' + esc(c.months) + '"></label>';
    h += '</div></div>';
    h += '<label class="field" for="c-comm"><span class="lab">عمولات أو نسب مبيعات ضمن الأجر (اختياري)</span><input id="c-comm" data-calc="commission" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" value="' + esc(c.commission) + '"></label>';
    h += '<label class="calc-chk"><input type="checkbox" data-calc-excl="1"' + (c.exclComm ? ' checked' : '') + '><span>يوجد اتفاق على استثنائها من حساب المكافأة (المادة 86)</span></label>';
    h += '<div class="calc-reasons"><span class="lab">سبب انتهاء العلاقة</span><div class="seg">';
    [['resign', 'استقالة'], ['force', 'قوة قاهرة'], ['woman', 'استقالة العاملة (زواج/وضع)'], ['employer', 'إنهاء من صاحب العمل'], ['expiry', 'انتهاء العقد'], ['art80', 'فسخ وفق المادة 80']].forEach(function (r) {
      h += '<button class="seg-btn' + (c.reason === r[0] ? ' on' : '') + '" type="button" data-calc-reason="' + r[0] + '">' + r[1] + '</button>';
    });
    h += '</div></div></section>';
    h += '<div id="calc-out">' + calcOutHTML() + '</div>';
    view.innerHTML = h;
  }

  /* ---------- checklist + signature markup ---------- */

  function checklistHTML(g) {
    var items = checkItems(g), c = getChecks(g.id), done = 0;
    items.forEach(function (it) { if (c[it.k]) done++; });
    var h = '<section class="checklist"><div class="chk-head"><h3>شيك ليست المعاملة</h3><span class="chk-count" id="chk-count">' + done + '/' + items.length + '</span></div>';
    h += '<p class="chk-note">علّم ما أنجزته، ويُحفظ على جهازك ويعود كما هو عند فتح المعاملة مرة أخرى.</p><ul class="chk-list">';
    items.forEach(function (it) {
      h += '<li><label class="chk-item' + (c[it.k] ? ' done' : '') + '"><input type="checkbox" data-check="' + it.k + '"' + (c[it.k] ? ' checked' : '') + '><span class="chk-tag">' + it.tag + '</span><span class="chk-text">' + esc(it.t) + '</span></label></li>';
    });
    h += '</ul><button class="btn ghost chk-reset" type="button" data-check-reset="' + g.id + '">تصفير القائمة</button></section>';
    return h;
  }

  function signatureHTML() {
    var s = getSign();
    var h = '<section class="group sig-group"><h2>توقيعك (اختياري)</h2>';
    if (s) {
      h += '<div class="sig-saved"><img src="' + s + '" alt="توقيعك المحفوظ"><div class="sig-actions">' +
        '<button class="btn ghost" type="button" data-sig-redraw="1">إعادة الرسم</button>' +
        '<button class="btn ghost" type="button" data-sig-clear="1">مسح</button></div>' +
        '<p class="sig-hint">يظهر توقيعك أعلى اسمك في الخطاب، وفي الطباعة وتصدير PDF.</p></div>';
    } else {
      h += '<p class="sig-hint">ارسم توقيعك بإصبعك إن أردت ظهوره على الخطاب. بدون رسم لا يظهر أي توقيع.</p>' +
        '<canvas id="sigpad" class="sigpad" aria-label="مساحة التوقيع"></canvas>' +
        '<p class="sig-msg" id="sig-msg"></p>' +
        '<div class="sig-actions"><button class="btn primary" type="button" data-sig-save="1">حفظ التوقيع</button>' +
        '<button class="btn ghost" type="button" data-sig-clearpad="1">مسح</button></div>';
    }
    return h + '</section>';
  }

  function initSigPad() {
    var c = document.getElementById('sigpad');
    if (!c || !c.getContext) return;
    var dpr = window.devicePixelRatio || 1;
    var rect = c.getBoundingClientRect();
    var w = Math.max(240, Math.round(rect.width || 300));
    var hgt = 150;
    c.width = Math.round(w * dpr);
    c.height = Math.round(hgt * dpr);
    c.style.height = hgt + 'px';
    var ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#102b25';
    var drawing = false, last = null;
    function pos(e) { var r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    c.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      drawing = true;
      last = pos(e);
      c.dataset.ink = '1';
      if (c.setPointerCapture && e.pointerId != null) { try { c.setPointerCapture(e.pointerId); } catch (err) {} }
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(last.x + 0.2, last.y); ctx.stroke();
    });
    c.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      e.preventDefault();
      var p = pos(e);
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      last = p;
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) {
      c.addEventListener(t, function () { drawing = false; });
    });
    c._clear = function () { ctx.clearRect(0, 0, c.width, c.height); delete c.dataset.ink; };
  }

  /* ---------- list views ---------- */

  function searchBar(ph) {
    return '<div class="search"><input id="q" type="search" inputmode="search" placeholder="' + esc(ph) + '" value="' + esc(state.q) + '" autocomplete="off">' +
      (state.q ? '<button class="qclear" type="button" data-qclear="1" aria-label="مسح">×</button>' : '') + '</div>';
  }

  function catChips() {
    var h = '<div class="chips">';
    h += '<button class="chip-btn' + (state.cat === 'all' ? ' on' : '') + '" type="button" data-cat="all">الكل</button>';
    CATEGORIES.forEach(function (c) {
      h += '<button class="chip-btn' + (state.cat === c.id ? ' on' : '') + '" type="button" data-cat="' + c.id + '">' + esc(c.label) + '</button>';
    });
    return h + '</div>';
  }

  function tplCard(t) {
    var key = 't:' + t.id;
    return '<div class="card tpl">' +
      '<button class="fav' + (isFav(key) ? ' on' : '') + '" type="button" data-fav="' + key + '" aria-label="المفضلة">' + (isFav(key) ? '★' : '☆') + '</button>' +
      '<button class="card-hit" type="button" data-tpl="' + t.id + '">' +
      '<span class="chip">' + esc(catLabel(t.cat)) + '</span>' +
      '<span class="card-title">' + esc(t.title) + '</span>' +
      '<span class="card-blurb">' + esc(t.blurb) + '</span>' +
      '</button></div>';
  }

  function guideCard(g) {
    var key = 'g:' + g.id;
    return '<div class="card tpl">' +
      '<button class="fav' + (isFav(key) ? ' on' : '') + '" type="button" data-fav="' + key + '" aria-label="المفضلة">' + (isFav(key) ? '★' : '☆') + '</button>' +
      '<button class="card-hit" type="button" data-guide="' + g.id + '">' +
      '<span class="chip">' + esc(g.cat) + '</span>' +
      '<span class="card-title">' + esc(g.title) + '</span>' +
      '<span class="card-blurb">' + esc(g.summary.length > 105 ? g.summary.slice(0, 105) + '…' : g.summary) + '</span>' +
      (function () { var pr = checkProgress(g.id); return pr.done ? '<span class="chk-badge">✓ ' + pr.done + '/' + pr.total + '</span>' : ''; })() +
      '<span class="card-src">المصدر: ' + esc(hostOf(g.source && g.source.url)) + '</span>' +
      '</button></div>';
  }

  function dashboardIntro(kind) {
    var favCount = getFavs().length;
    var isGuides = kind === 'guides';
    var title = isGuides ? 'أنجز معاملاتك بخطوات أوضح' : 'كل مستنداتك الرسمية في مكان واحد';
    var desc = isGuides ? 'دليل مبسّط للخدمات والمتطلبات، مع روابط الجهات الرسمية.' : 'اختر النموذج المناسب، أدخل بياناتك، ثم جهّز خطابك بصيغة PDF خلال دقائق.';
    var total = isGuides ? GUIDES.length : TEMPLATES.length;
    var unit = isGuides ? 'دليل معاملة' : 'نموذج جاهز';
    return '<section class="welcome"><div class="welcome-copy"><span class="eyebrow"><i></i> منصة خطابي الرقمية</span>' +
      '<h2>' + title + '</h2><p>' + desc + '</p><div class="welcome-points"><span>✓ استخدام مجاني</span><span>✓ حفظ تلقائي</span><span>✓ بدون إنشاء حساب</span></div><p class="welcome-indep">خطابي تطبيق مستقل وليس تابعاً لأي جهة حكومية ولا يمثلها.</p></div>' +
      '<div class="welcome-art" aria-hidden="true"><div class="art-orbit orbit-one"></div><div class="art-orbit orbit-two"></div><div class="art-doc"><b>خ</b><i></i><i></i><i></i><span>PDF</span></div><div class="art-check">✓</div></div></section>' +
      '<section class="stats-row" aria-label="ملخص المحتوى"><div class="stat-card"><span class="stat-icon">▤</span><div><strong>' + total + '</strong><small>' + unit + '</small></div></div>' +
      '<div class="stat-card"><span class="stat-icon">☆</span><div><strong>' + favCount + '</strong><small>عنصر في المفضلة</small></div></div>' +
      '<div class="stat-card"><span class="stat-icon">⌂</span><div><strong>100%</strong><small>حفظ محلي للبيانات</small></div></div></section>';
  }

  function renderTemplates() {
    var list = TEMPLATES.filter(function (t) {
      if (state.cat !== 'all' && t.cat !== state.cat) return false;
      return matches(t.title + ' ' + t.blurb + ' ' + catLabel(t.cat), state.q);
    });
    var h = dashboardIntro('templates');
    h += '<div class="section-heading"><div><span class="eyebrow muted-eyebrow">مكتبة المستندات</span><h2>ابحث عن النموذج المناسب</h2><p>تصفّح النماذج حسب احتياجك أو ابحث بالاسم.</p></div></div>';
    h += searchBar('ابحث في النماذج… مثال: إجازة، شكوى، إقرار');
    h += catChips();
    h += '<div class="count">' + list.length + ' نموذج' + (state.q ? ' مطابق' : '') + '</div>';
    h += '<div class="grid">';
    list.forEach(function (t) { h += tplCard(t); });
    h += '</div>';
    if (!list.length) h += '<div class="empty">لا يوجد نموذج بهذا الاسم. جرّب كلمة أخرى أو اختر «الكل».</div>';
    view.innerHTML = h;
  }

  function renderGuides() {
    var list = GUIDES.filter(function (g) { return matches(g.title + ' ' + g.summary + ' ' + g.cat, state.q); });
    var h = dashboardIntro('guides');
    h += '<div class="section-heading"><div><span class="eyebrow muted-eyebrow">المعرفة والإجراءات</span><h2>استكشف دليل المعاملات</h2><p>ابحث عن الخدمة ومتطلباتها ومصدرها الرسمي.</p></div></div>';
    h += searchBar('ابحث في المعاملات… مثال: إقامة، إيجار، سجل');
    h += '<div class="count">' + list.length + ' معاملة' + (state.q ? ' مطابقة' : '') + '</div>';
    h += '<div class="grid">';
    list.forEach(function (g) { h += guideCard(g); });
    h += '</div>';
    if (!list.length) h += '<div class="empty">لا توجد معاملة مطابقة. جرّب كلمة أخرى.</div>';

    if (!state.q) {
      h += '<div class="note-box">كل معلومة هنا من صفحة رسمية، وآخر مراجعة ' + esc(CHECKED) + '. الرسوم والشروط تتغير، فراجع المصدر قبل التقديم.</div>';
      h += '<h2 class="sect">معاملات قيد التحقق</h2>';
      h += '<p class="lead">مصادرها الرسمية لم تُقرأ آلياً بعد، فلم نكتب لها رسوماً أو خطوات. الرابط الرسمي فقط.</p>';
      h += '<div class="pending">';
      PENDING_GUIDES.forEach(function (p) {
        h += '<div class="pitem"><div><strong>' + esc(p.title) + '</strong><span class="pnote">' + esc(p.note) + '</span>' +
          '<span class="purl" dir="ltr">' + esc(p.url) + '</span></div>' +
          '<div class="pacts"><button class="srcbtn small" type="button" data-open="' + esc(p.url) + '">فتح ↗</button>' +
          '<button class="srcbtn small ghost" type="button" data-copy="' + esc(p.url) + '">نسخ</button></div></div>';
      });
      h += '</div>';
    }
    view.innerHTML = h;
  }


  function renderSources() {
    var h = '<div class="section-heading"><div><span class="eyebrow muted-eyebrow">الشفافية</span><h2>المصادر الرسمية</h2>' +
      '<p>كل معلومة حكومية في خطابي ملخّصة من صفحة رسمية، وهذه هي الجهات وصفحاتها كما هي.</p></div></div>';
    h += '<div class="indep-card"><strong>خطابي تطبيق مستقل.</strong> ليس تابعاً لأي جهة حكومية ولا يمثلها، ولا يصدر عنه أي مستند رسمي. ' +
      'الرسوم والخطوات والأحكام ملخّصة من الصفحات الرسمية المذكورة هنا، وقد تتغير؛ المرجع النهائي هو الجهة الرسمية.</div>';
    h += '<div class="srclist">';
    SOURCES.forEach(function (s) {
      h += '<div class="srccard"><div class="srccard-head"><strong>' + esc(s.name) + '</strong><span class="srchost" dir="ltr">' + esc(s.host) + '</span></div>' +
        '<p class="srcnote">' + esc(s.note) + '</p>';
      s.urls.forEach(function (u) {
        h += '<div class="srcrow"><div class="srcrow-url" dir="ltr">' + esc(u.u) + '</div>' +
          '<div class="srcrow-acts"><button class="srcbtn small" type="button" data-open="' + esc(u.u) + '">فتح ↗</button>' +
          '<button class="srcbtn small ghost" type="button" data-copy="' + esc(u.u) + '">نسخ</button></div></div>';
      });
      h += '</div>';
    });
    h += '</div>';
    h += '<div class="note-box">آخر مراجعة للروابط: ' + esc(CHECKED) + '. لو وجدت رابطاً لا يفتح، راسلنا على mkprimestudio@gmail.com ونصلحه.</div>';
    view.innerHTML = h;
  }

  function renderFavs() {
    var favs = getFavs();
    var tpls = favs.filter(function (k) { return k.indexOf('t:') === 0; }).map(function (k) { return getTemplate(k.slice(2)); }).filter(Boolean);
    var gds = favs.filter(function (k) { return k.indexOf('g:') === 0; }).map(function (k) { return getGuide(k.slice(2)); }).filter(Boolean);
    var h = '<div class="section-heading fav-heading"><div><span class="eyebrow muted-eyebrow">محتواك المحفوظ</span><h2>المفضلة</h2><p>النماذج والمعاملات التي حفظتها للوصول السريع.</p></div></div>';
    if (!tpls.length && !gds.length) {
      h = '<div class="empty big">اضغط ☆ على أي نموذج أو معاملة ليظهر هنا، ويبقى محفوظاً على جهازك.</div>';
    } else {
      if (tpls.length) { h += '<h2 class="sect">النماذج</h2><div class="grid">'; tpls.forEach(function (t) { h += tplCard(t); }); h += '</div>'; }
      if (gds.length) { h += '<h2 class="sect">المعاملات</h2><div class="grid">'; gds.forEach(function (g) { h += guideCard(g); }); h += '</div>'; }
    }
    view.innerHTML = h;
  }

  /* ---------- form ---------- */

  function fieldHTML(f, val) {
    var v = val == null ? '' : val;
    var req = f.req ? ' *' : '';
    var id = 'f-' + f.k;
    var input;
    if (f.type === 'textarea') {
      input = '<textarea id="' + id + '" data-k="' + f.k + '" rows="3" placeholder="' + esc(f.ph || '') + '">' + esc(v) + '</textarea>';
    } else {
      input = '<input id="' + id + '" data-k="' + f.k + '" type="' + (f.type || 'text') + '" value="' + esc(v) + '" placeholder="' + esc(f.ph || '') + '"' +
        (f.type === 'tel' ? ' inputmode="tel"' : '') + (f.type === 'number' ? ' inputmode="numeric"' : '') + '>';
    }
    return '<label class="field" for="' + id + '"><span class="lab">' + esc(f.label) + req + '</span>' + input + '</label>';
  }

  function renderForm(tpl) {
    var v = state.values;
    if (!v.date) v.date = todayISO();
    var h = '';
    h += '<div class="crumb"><button class="back" type="button" data-back="1">→ رجوع</button><span>' + esc(tpl.title) + '</span>' +
      '<button class="mini" type="button" data-fav="t:' + tpl.id + '">' + (isFav('t:' + tpl.id) ? '★ محفوظ' : '☆ حفظ') + '</button></div>';
    if (tpl.note) h += '<div class="note-box">' + esc(tpl.note) + '</div>';

    h += '<section class="group"><h2>بياناتك</h2><div class="fields">';
    COMMON_FIELDS.forEach(function (f) { h += fieldHTML(f, v[f.k]); });
    h += '</div></section>';

    h += '<section class="group"><h2>الجهة</h2><div class="fields">';
    h += fieldHTML({ k: 'toName', label: tpl.toLabel, ph: 'اسم الجهة أو الشخص', req: true }, v.toName);
    h += fieldHTML({ k: 'toDept', label: 'الإدارة أو القسم (اختياري)', ph: 'مثال: إدارة الموارد البشرية' }, v.toDept);
    h += '</div></section>';

    if (tpl.fields && tpl.fields.length) {
      h += '<section class="group"><h2>بيانات الخطاب</h2><div class="fields">';
      tpl.fields.forEach(function (f) { h += fieldHTML(f, v[f.k]); });
      h += '</div></section>';
    }

    h += signatureHTML();
    h += '<div class="actions"><button class="btn primary" type="button" data-preview="1">معاينة الخطاب</button>' +
      '<button class="btn ghost" type="button" data-clear="1">مسح البيانات</button></div>';
    view.innerHTML = h;
    initSigPad();
  }

  /* ---------- letter ---------- */

  function fill(text, v) {
    var out = String(text || '');
    out = out.replace(/\{\{sourceText\}\}/g, v.source ? ' (' + esc(v.source) + ')' : '');
    out = out.replace(/\{\{commitmentText\}\}/g, v.commitment ? 'وأتعهد بـ' + esc(v.commitment) + '.' : '');
    out = out.replace(/\{\{noticeText\}\}/g, v.notice ? 'وأستطيع البدء ' + esc(v.notice) + '.' : '');
    out = out.replace(/\{\{purposeText\}\}/g, v.purpose ? 'وذلك لغرض ' + esc(v.purpose) + '.' : '');
    out = out.replace(/\{\{prefText\}\}/g, v.pref ? 'الوقت المفضل: ' + esc(v.pref) + '.' : '');
    out = out.replace(/\{\{pointsText\}\}/g, v.points ? 'ومن أبرز ما أتمنى ذكره: ' + esc(v.points) + '.' : '');
    out = out.replace(/\{\{reasonText\}\}/g, v.reason ? '، والسبب ' + esc(v.reason) : '');
    out = out.replace(/\{\{askText\}\}/g, v.ask ? 'وما أطلبه: ' + esc(v.ask) + '.' : '');
    out = out.replace(/\{\{(\w+)\}\}/g, function (m, k) {
      var val = v[k];
      if (val == null || String(val).trim() === '') return '…………………';
      if (k === 'date' || k === 'lastday' || k === 'from' || k === 'to' || k === 'until' || k === 'refdate' || k === 'duedate' || k === 'enddate' || k === 'handover' || k === 'date_out' || k === 'start' || k === 'expiry') return fmtDate(val);
      return esc(val);
    });
    return out;
  }

  function subjectText(tpl, v) {
    return String(tpl.subject || tpl.title).replace(/\{\{(\w+)\}\}/g, function (m, k) {
      var val = v[k];
      return (val == null || String(val).trim() === '') ? '…………………' : esc(val);
    });
  }

  function letterHTML(tpl, v) {
    var bodyParas = fill(tpl.body, v).split('\n').map(function (p) {
      return p.trim() ? '<p>' + p + '</p>' : '';
    }).join('');

    var h = '<div class="sheet" id="sheet">';
    h += '<div class="sheet-top"><span>التاريخ: ' + fmtDate(v.date) + '</span><span>الرقم: …………</span></div>';
    h += '<div class="sheet-to"><strong>إلى:</strong> ' + (v.toName ? esc(v.toName) : '…………………') +
      (v.toDept ? '<br><span class="soft">عناية:</span> ' + esc(v.toDept) : '') + '</div>';
    h += '<div class="sheet-subject"><strong>الموضوع:</strong> ' + subjectText(tpl, v) + '</div>';
    h += '<p class="sheet-greet">السلام عليكم ورحمة الله وبركاته،</p>';
    h += '<div class="sheet-body">' + bodyParas + '</div>';
    h += '<p class="sheet-close">وتفضلوا بقبول وافر الاحترام والتقدير.</p>';
    h += '<div class="sheet-sign">';
    var sig = getSign();
    if (sig) h += '<div class="sign-img-wrap"><img class="sign-img" src="' + sig + '" alt="التوقيع"></div>';
    h += '<div><span class="soft">الاسم:</span> ' + (v.name ? esc(v.name) : '…………………') + '</div>';
    h += '<div><span class="soft">الهوية / الإقامة:</span> ' + (v.id ? esc(v.id) : '…………………') + '</div>';
    if (v.phone) h += '<div><span class="soft">الجوال:</span> ' + esc(v.phone) + '</div>';
    if (v.city) h += '<div><span class="soft">المدينة:</span> ' + esc(v.city) + '</div>';
    if (!sig) h += '<div class="sign-line">التوقيع: ..........................</div>';
    h += '</div></div>';
    return h;
  }

  function plainText(tpl, v) {
    var tmp = document.createElement('div');
    tmp.innerHTML = letterHTML(tpl, v);
    return tmp.innerText;
  }

  function renderPreview(tpl) {
    var missing = [];
    COMMON_FIELDS.forEach(function (f) { if (f.req && !state.values[f.k]) missing.push(f.label); });
    if (!state.values.toName) missing.push(tpl.toLabel);
    (tpl.fields || []).forEach(function (f) { if (f.req && !state.values[f.k]) missing.push(f.label); });

    var h = '<div class="crumb"><button class="back" type="button" data-edit="1">→ تعديل</button><span>معاينة</span>' +
      '<button class="mini" type="button" data-copy="1">نسخ النص</button></div>';
    if (missing.length) h += '<div class="note-box warn">حقول فاضية وستظهر نقاط في الخطاب: ' + esc(missing.join('، ')) + '</div>';
    h += '<div class="paper-wrap">' + letterHTML(tpl, state.values) + '</div>';
    h += '<div class="actions sticky-actions">' +
      '<button class="btn primary" type="button" data-pdf="1">تحميل PDF</button>' +
      '<button class="btn" type="button" data-print="1">طباعة</button></div>';
    view.innerHTML = h;
    window.scrollTo(0, 0);
  }

  /* ---------- guide ---------- */

  function renderGuide(g) {
    var h = '<div class="crumb"><button class="back" type="button" data-back="1">→ رجوع</button><span>' + esc(g.cat) + '</span>' +
      '<button class="mini" type="button" data-fav="g:' + g.id + '">' + (isFav('g:' + g.id) ? '★ محفوظ' : '☆ حفظ') + '</button></div>';
    h += '<article class="gdetail">';
    h += '<h2 class="gtitle">' + esc(g.title) + '</h2>';
    h += '<p class="gsum">' + esc(g.summary) + '</p>';
    h += srcBlock(g.source, 'المصدر الرسمي لهذه المعاملة — اضغط لعرض الصفحة الرسمية');
    if (g.facts && g.facts.length) {
      h += '<div class="facts">';
      g.facts.forEach(function (f) { h += '<div class="fact"><span class="fk">' + esc(f[0]) + '</span><span class="fv">' + esc(f[1]) + '</span></div>'; });
      h += '</div>';
    }
    if (g.docs && g.docs.length) {
      h += '<h3>المستندات والبيانات</h3><ul class="list">';
      g.docs.forEach(function (d) { h += '<li>' + esc(d) + '</li>'; });
      h += '</ul>';
    }
    if (g.steps && g.steps.length) {
      h += '<h3>الخطوات</h3><ol class="steps">';
      g.steps.forEach(function (s) { h += '<li>' + esc(s) + '</li>'; });
      h += '</ol>';
    }
    if (g.conditions && g.conditions.length) {
      h += '<h3>شروط وملاحظات</h3><ul class="list">';
      g.conditions.forEach(function (c) { h += '<li>' + esc(c) + '</li>'; });
      h += '</ul>';
    }
    h += checklistHTML(g);
    h += '<div class="src"><span class="soft">كل ما في هذه الصفحة ملخّص من المصدر الرسمي المذكور في أعلاها، وآخر مراجعة ' + esc(CHECKED) + '. الرسوم والخطوات قد تتغير، والمرجع النهائي هو الجهة الرسمية.</span></div>';
    h += '</article>';
    view.innerHTML = h;
    window.scrollTo(0, 0);
  }

  /* ---------- PDF ---------- */

  function setBusy(btn, busy, label) {
    if (!btn) return;
    btn.disabled = busy;
    if (busy) { btn.dataset.label = btn.textContent; btn.textContent = label || 'جاري التحضير…'; }
    else if (btn.dataset.label) { btn.textContent = btn.dataset.label; }
  }

  function downloadPDF(btn, tpl) {
    var sheet = document.getElementById('sheet');
    if (!sheet || !window.html2canvas) return;
    setBusy(btn, true, 'جاري تحضير الملف…');
    html2canvas(sheet, { scale: 2, backgroundColor: '#ffffff', useCORS: true, windowWidth: sheet.scrollWidth }).then(function (canvas) {
      var PDF = window.jspdf.jsPDF;
      var pdf = new PDF('p', 'mm', 'a4');
      var pw = 210, ph = 297;
      var imgW = pw, imgH = canvas.height * pw / canvas.width;
      var img = canvas.toDataURL('image/jpeg', 0.95);
      if (imgH <= ph) {
        pdf.addImage(img, 'JPEG', 0, 0, imgW, imgH);
      } else {
        var pages = Math.ceil(imgH / ph);
        for (var i = 0; i < pages; i++) { if (i > 0) pdf.addPage(); pdf.addImage(img, 'JPEG', 0, -i * ph, imgW, imgH); }
      }
      pdf.save('khatab-' + tpl.id + '.pdf');
    }).catch(function () { window.print(); }).then(function () { setBusy(btn, false); });
  }

  function fallbackCopy(txt, done) {
    var ta = document.createElement('textarea');
    ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    document.body.removeChild(ta);
  }

  /* ---------- events ---------- */

  function collect() {
    var els = view.querySelectorAll('[data-k]');
    for (var i = 0; i < els.length; i++) state.values[els[i].getAttribute('data-k')] = els[i].value;
  }

  function renderList() {
    if (state.tab === 'templates') renderTemplates();
    else if (state.tab === 'guides') renderGuides();
    else if (state.tab === 'calc') renderCalc();
    else if (state.tab === 'sources') renderSources();
    else renderFavs();
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('button, a') : null;
    if (!t) return;

    if (t.dataset.open) {
      ev.preventDefault();
      openExt(t.dataset.open);
      return;
    }
    if (t.dataset.copy) {
      ev.preventDefault();
      copyLink(t.dataset.copy);
      return;
    }
    if (t.dataset.fav) {
      ev.preventDefault();
      var on = toggleFav(t.dataset.fav);
      t.classList.toggle('on', on);
      t.textContent = t.classList.contains('mini') ? (on ? '★ محفوظ' : '☆ حفظ') : (on ? '★' : '☆');
      if (state.tab === 'favs' && state.view === 'list') renderFavs();
      return;
    }
    if (t.dataset.tpl) {
      state.tplId = t.dataset.tpl; state.values = loadDraft(state.tplId);
      state.view = 'form'; renderForm(getTemplate(state.tplId)); window.scrollTo(0, 0); return;
    }
    if (t.dataset.guide) {
      state.guideId = t.dataset.guide; state.view = 'guide';
      renderGuide(getGuide(state.guideId)); return;
    }
    if (t.dataset.cat) {
      state.cat = t.dataset.cat; renderTemplates(); return;
    }
    if (t.dataset.qclear) {
      state.q = ''; renderList(); return;
    }
    if (t.dataset.tab) {
      state.tab = t.dataset.tab; state.view = 'list'; state.q = ''; state.cat = 'all';
      var btns = tabsEl.querySelectorAll('.tab');
      for (var i = 0; i < btns.length; i++) { btns[i].classList.toggle('is-on', btns[i] === t); if (btns[i] === t) btns[i].setAttribute('aria-current', 'page'); else btns[i].removeAttribute('aria-current'); }
      renderList(); window.scrollTo(0, 0); return;
    }
    if (t.dataset.back) {
      state.view = 'list'; renderList(); window.scrollTo(0, 0); return;
    }
    if (t.dataset.edit) {
      collect(); state.view = 'form'; renderForm(getTemplate(state.tplId)); window.scrollTo(0, 0); return;
    }
    if (t.dataset.preview) {
      collect(); saveDraft(state.tplId, state.values); state.view = 'preview';
      renderPreview(getTemplate(state.tplId)); return;
    }
    if (t.dataset.clear) {
      state.values = {}; saveDraft(state.tplId, {}); renderForm(getTemplate(state.tplId)); return;
    }
    if (t.dataset.sigSave) {
      var pad = document.getElementById('sigpad');
      var msg = document.getElementById('sig-msg');
      if (!pad) return;
      if (pad.dataset.ink !== '1') { if (msg) msg.textContent = 'ارسم توقيعك أولاً، أو اتركه فارغاً.'; return; }
      setSign(pad.toDataURL('image/png'));
      renderForm(getTemplate(state.tplId));
      return;
    }
    if (t.dataset.sigClearpad) {
      var pad2 = document.getElementById('sigpad');
      if (pad2 && pad2._clear) pad2._clear();
      var msg2 = document.getElementById('sig-msg');
      if (msg2) msg2.textContent = '';
      return;
    }
    if (t.dataset.sigClear || t.dataset.sigRedraw) {
      clearSign();
      renderForm(getTemplate(state.tplId));
      return;
    }
    if (t.dataset.checkReset) {
      setChecks(t.dataset.checkReset, {});
      renderGuide(getGuide(t.dataset.checkReset));
      return;
    }
    if (t.dataset.calcReason) {
      state.calc.reason = t.dataset.calcReason;
      var segs = view.querySelectorAll('.seg-btn');
      for (var si = 0; si < segs.length; si++) segs[si].classList.toggle('on', segs[si] === t);
      var co = document.getElementById('calc-out');
      if (co) co.innerHTML = calcOutHTML();
      return;
    }
    if (t.dataset.print) { window.print(); return; }
    if (t.dataset.pdf) { downloadPDF(t, getTemplate(state.tplId)); return; }
    if (t.dataset.copy) {
      var txt = plainText(getTemplate(state.tplId), state.values);
      var done = function () { t.textContent = 'تم النسخ ✓'; setTimeout(function () { t.textContent = 'نسخ النص'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(function () { fallbackCopy(txt, done); });
      else fallbackCopy(txt, done);
      return;
    }
  });

  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (el && el.getAttribute && el.getAttribute('data-calc-excl')) {
      state.calc.exclComm = !!el.checked;
      var co1 = document.getElementById('calc-out');
      if (co1) co1.innerHTML = calcOutHTML();
      return;
    }
    var k = el && el.getAttribute && el.getAttribute('data-check');
    if (!k || !state.guideId) return;
    var store = getChecks(state.guideId);
    if (el.checked) store[k] = 1; else delete store[k];
    setChecks(state.guideId, store);
    var li = el.closest('label');
    if (li) li.classList.toggle('done', !!el.checked);
    var g = getGuide(state.guideId);
    var items = g ? checkItems(g) : [];
    var done = 0;
    items.forEach(function (it) { if (store[it.k]) done++; });
    var cnt = document.getElementById('chk-count');
    if (cnt) cnt.textContent = done + '/' + items.length;
  });

  document.addEventListener('input', function (ev) {
    var el = ev.target;
    if (el.id === 'q') {
      state.q = el.value;
      var pos = el.selectionStart;
      renderList();
      var nq = document.getElementById('q');
      if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} }
      return;
    }
    var ck = el.getAttribute && el.getAttribute('data-calc');
    if (ck) {
      state.calc[ck] = el.value;
      var out = document.getElementById('calc-out');
      if (out) out.innerHTML = calcOutHTML();
      return;
    }
    var k = el.getAttribute && el.getAttribute('data-k');
    if (k) { state.values[k] = el.value; saveDraft(state.tplId, state.values); }
  });

  renderTemplates();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
