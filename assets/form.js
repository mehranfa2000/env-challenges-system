// ============================================
// CONFIG — مقادیر Supabase خود را اینجا وارد کن
// ============================================
const SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';

// ============================================
// STATE
// ============================================
let D = {
  s1: {}, chs: [],
  coop: { q1: '', q2: '', q3: '', q4: '', q5: '' },
  ck1: false, ck2: false
};
let curStep = 1, chIdx = 0;
const PN = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
const toP = n => String(n).split('').map(d => PN[d] || d).join('');
const esc = s => String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const gv = id => (document.getElementById(id) || {}).value || '';
const ge = id => document.getElementById(id);

const DOMS = [
  'آلودگی هوا و انتشار آلاینده‌ها','مدیریت پساب و فاضلاب صنعتی',
  'مدیریت پسماندهای صنعتی و ویژه','مصرف و مدیریت منابع آب',
  'آلودگی خاک و منابع آب زیرزمینی','حفاظت از تنوع زیستی و زیستگاه‌ها',
  'مصرف انرژی و بهره‌وری انرژی','آلودگی صوتی و ارتعاشات',
  'پایش، اندازه‌گیری و هوشمندسازی','انتشار گازهای گلخانه‌ای',
  'آلودگی دریایی و ساحلی','سایر چالش‌های زیست‌محیطی'
];

const QS = [
  { id:'q1', txt:'آیا شرکت آمادگی استفاده از فناوری‌های نوین دارد؟', opts:['بله','خیر','نیازمند بررسی'] },
  { id:'q2', txt:'آیا شرکت آمادگی سرمایه‌گذاری فناورانه دارد؟', opts:['بله','خیر','در صورت توجیه اقتصادی'] },
  { id:'q3', txt:'آیا شرکت آمادگی همکاری با دانشگاه‌ها دارد؟', opts:['بله','خیر','نیازمند بررسی'] },
  { id:'q4', txt:'آیا شرکت آمادگی مشارکت در Reverse Pitch دارد؟', opts:['بله','خیر'] },
  { id:'q5', txt:'آیا شرکت امکان اجرای طرح پایلوت را فراهم می‌کند؟', opts:['بله','خیر','نیازمند بررسی'] }
];

// ============================================
// SUPABASE API
// ============================================
async function supabaseRequest(endpoint, method = 'GET', body = null, useService = false) {
  const headers = {
    'Content-Type': 'application/json',
    'apikey': SUPABASE_ANON_KEY,
    'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
  };
  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, options);
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'خطا در ارتباط با سرور');
  }
  return method === 'GET' ? res.json() : res;
}

async function insertCompany(data) {
  return supabaseRequest('companies', 'POST', data);
}

async function insertChallenges(challenges) {
  return supabaseRequest('challenges', 'POST', challenges);
}

// ============================================
// GENERATE REG ID
// ============================================
function genRegId() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const r = Math.floor(Math.random() * 90000) + 10000;
  return `ENV-${y}${m}${d}-${r}`;
}

// ============================================
// QUESTIONS
// ============================================
function buildQs() {
  ge('qWrap').innerHTML = QS.map((q, i) => `
    <div class="qcard">
      <div class="qtxt"><div class="qnum">${toP(i + 1)}</div><span>${q.txt}</span></div>
      <div class="choices" id="qo_${q.id}">
        ${q.opts.map(o => `<button class="cbtn${D.coop[q.id] === o ? ' sel' : ''}" onclick="pick('${q.id}','${o}',this)">${o}</button>`).join('')}
      </div>
      <div class="errmsg" id="e_${q.id}">⚠ لطفاً یک گزینه انتخاب کنید.</div>
    </div>`).join('');
}

function pick(qid, val, btn) {
  ge('qo_' + qid).querySelectorAll('.cbtn').forEach(b => b.classList.remove('sel'));
  btn.classList.add('sel');
  D.coop[qid] = val;
  const e = ge('e_' + qid);
  if (e) e.classList.remove('show');
}

// ============================================
// CHALLENGES
// ============================================
function addCh(data) {
  const cnt = ge('cCont').querySelectorAll('.ccard').length;
  if (cnt >= 10) return;
  chIdx++;
  const i = chIdx;
  const opts = DOMS.map(d => `<option${data && data.dom === d ? ' selected' : ''}>${d}</option>`).join('');
  const del = cnt > 0 ? `<button class="del-btn" onclick="delCh(${i})">✕</button>` : '';
  const lbl = cnt === 0 ? 'چالش شماره ۱ — مهم‌ترین اولویت' : `چالش شماره ${toP(cnt + 1)}`;
  const div = document.createElement('div');
  div.className = 'ccard'; div.id = 'cc' + i;
  div.innerHTML = `
    <div class="cc-top"><div class="cnum">${toP(cnt + 1)}</div><div class="cc-lbl">${lbl}</div>${del}</div>
    <div class="grid">
      <div class="fg full"><label class="fl">عنوان چالش <span class="req">*</span></label>
        <input id="ct${i}" type="text" placeholder="عنوان مختصر چالش" value="${data ? esc(data.title || '') : ''}">
        <div class="errmsg" id="ect${i}">⚠ عنوان الزامی است.</div></div>
      <div class="fg full"><label class="fl">حوزه زیست‌محیطی <span class="req">*</span></label>
        <select id="cd${i}"><option value="">انتخاب کنید...</option>${opts}</select>
        <div class="errmsg" id="ecd${i}">⚠ حوزه الزامی است.</div></div>
      <div class="fg full"><label class="fl">توضیح <span class="opt">اختیاری</span></label>
        <textarea id="cdc${i}" placeholder="توضیح مختصر...">${data ? esc(data.desc || '') : ''}</textarea></div>
    </div>`;
  ge('cCont').appendChild(div);
  updateChUI();
}

function delCh(i) {
  const c = ge('cc' + i);
  if (!c) return;
  c.style.cssText = 'opacity:0;transform:translateX(16px);transition:all .2s';
  setTimeout(() => { c.remove(); rebuildChs(); }, 220);
}

function rebuildChs() {
  const cards = Array.from(ge('cCont').querySelectorAll('.ccard'));
  const data = cards.map(c => {
    const i = c.id.replace('cc', '');
    return { title: gv('ct' + i), dom: gv('cd' + i), desc: gv('cdc' + i) };
  });
  ge('cCont').innerHTML = ''; chIdx = 0;
  data.forEach(d => addCh(d));
}

function updateChUI() {
  const cnt = ge('cCont').querySelectorAll('.ccard').length;
  ge('cCnt').textContent = toP(cnt);
  ge('addBtn').disabled = cnt >= 10;
  if (cnt > 0) ge('e_ch').classList.remove('show');
}

// ============================================
// COLLECT DATA
// ============================================
function collectS1() {
  D.s1 = {
    co: gv('f_co'), hld: gv('f_hld'), dom: gv('f_dom'), act: gv('f_act'),
    prv: gv('f_prv'), city: gv('f_city'), adr: gv('f_adr'), ceo: gv('f_ceo'),
    tn: gv('f_tn'), tt: gv('f_tt'), tp: gv('f_tp'), te: gv('f_te'),
    mn: gv('f_mn'), mt: gv('f_mt'), mp: gv('f_mp'), me: gv('f_me')
  };
}

function collectChs() {
  D.chs = Array.from(ge('cCont').querySelectorAll('.ccard')).map((c, idx) => {
    const i = c.id.replace('cc', '');
    return { priority: idx + 1, title: gv('ct' + i), dom: gv('cd' + i), desc: gv('cdc' + i) };
  });
}

// ============================================
// VALIDATION
// ============================================
const valPhone = p => /^09[0-9]{9}$/.test(p.replace(/\s/g, ''));
const valEmail = e => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function setErr(id, show) {
  const ei = ge('e_' + id);
  const fi = ge('f_' + id) || ge(id);
  if (ei) show ? ei.classList.add('show') : ei.classList.remove('show');
  if (fi) show ? fi.classList.add('err') : fi.classList.remove('err');
}

function valS1() {
  collectS1(); let ok = true;
  ['co','dom','act','prv','city','ceo','tn','tt','mn','mt'].forEach(k => {
    if (!D.s1[k]) { setErr(k, true); ok = false; } else setErr(k, false);
  });
  ['tp','mp'].forEach(k => {
    if (!valPhone(D.s1[k])) { setErr(k, true); ok = false; } else setErr(k, false);
  });
  if (!D.s1.te || !valEmail(D.s1.te)) { setErr('te', true); ok = false; } else setErr('te', false);
  if (D.s1.me && !valEmail(D.s1.me)) { setErr('me', true); ok = false; } else setErr('me', false);
  return ok;
}

function valS2() {
  collectChs();
  if (!D.chs.length) { ge('e_ch').classList.add('show'); return false; }
  let ok = true;
  Array.from(ge('cCont').querySelectorAll('.ccard')).forEach(c => {
    const i = c.id.replace('cc', '');
    const te = ge('ect' + i), de = ge('ecd' + i);
    const ti = ge('ct' + i), di = ge('cd' + i);
    if (!gv('ct' + i)) { te && te.classList.add('show'); ti && ti.classList.add('err'); ok = false; }
    else { te && te.classList.remove('show'); ti && ti.classList.remove('err'); }
    if (!gv('cd' + i)) { de && de.classList.add('show'); di && di.classList.add('err'); ok = false; }
    else { de && de.classList.remove('show'); di && di.classList.remove('err'); }
  });
  return ok;
}

function valS3() {
  let ok = true;
  QS.forEach(q => {
    if (!D.coop[q.id]) { const e = ge('e_' + q.id); if (e) e.classList.add('show'); ok = false; }
  });
  return ok;
}

// ============================================
// NAVIGATION
// ============================================
function next(step) {
  if (step === 1 && !valS1()) { scrollErr(); return; }
  if (step === 2 && !valS2()) { scrollErr(); return; }
  if (step === 3 && !valS3()) { scrollErr(); return; }
  if (step === 3) buildReview();
  showStep(step + 1);
}

function prev(step) { showStep(step - 1); }
function gotoStep(s) { if (s < curStep) showStep(s); }
function scrollErr() {
  const e = document.querySelector('.err,.errmsg.show');
  if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function showStep(s) {
  ['s1','s2','s3','s4','sOK'].forEach(id => ge(id).classList.add('hidden'));
  const map = { 1:'s1', 2:'s2', 3:'s3', 4:'s4', 5:'sOK' };
  if (map[s]) ge(map[s]).classList.remove('hidden');
  curStep = s;
  const pw = [0, 0, 33, 66, 100];
  const pb = [25, 25, 50, 75, 100];
  const lbl = ['','مرحله ۱ از ۴','مرحله ۲ از ۴','مرحله ۳ از ۴','مرحله ۴ از ۴'];
  if (s <= 4) {
    ge('progBox').style.display = '';
    ge('stepFill').style.width = pw[s] + '%';
    ge('pbar').style.width = pb[s] + '%';
    ge('ppct').textContent = lbl[s];
    for (let i = 1; i <= 4; i++) {
      const n = ge('n' + i), c = ge('c' + i);
      n.classList.remove('active','done');
      if (i === s) n.classList.add('active');
      else if (i < s) {
        n.classList.add('done');
        c.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
      }
    }
  } else ge('progBox').style.display = 'none';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================
// REVIEW
// ============================================
function buildReview() {
  collectS1(); collectChs();
  const d = D.s1;
  const rr = (l, v) => `<div class="rrow"><span class="rlbl">${l}:</span><span class="rval">${esc(v || '—')}</span></div>`;
  ge('rv1').innerHTML = rr('نام شرکت', d.co) + rr('هلدینگ', d.hld) + rr('حوزه فعالیت', d.dom) + rr('استان', d.prv) + rr('شهرستان', d.city) + rr('مدیرعامل', d.ceo);
  ge('rv2').innerHTML = '<b style="font-size:12px;color:#6b7280">نماینده فنی</b>' + rr('نام', d.tn) + rr('سمت', d.tt) + rr('تلفن', d.tp) + rr('ایمیل', d.te) + '<b style="font-size:12px;color:#6b7280">نماینده مدیریتی</b>' + rr('نام', d.mn) + rr('سمت', d.mt) + rr('تلفن', d.mp);
  ge('rv3').innerHTML = D.chs.length ? D.chs.map(c => `<div class="rch"><div class="rchnum">${toP(c.priority)}</div><div><div style="font-size:13px;font-weight:700">${esc(c.title)}</div><div style="font-size:11px;color:#10b981">${esc(c.dom)}</div>${c.desc ? `<div style="font-size:12px;color:#6b7280">${esc(c.desc)}</div>` : ''}</div></div>`).join('') : '<p style="color:#9ca3af;font-size:13px">ثبت نشده</p>';
  const QL = { q1: 'فناوری نوین', q2: 'سرمایه‌گذاری', q3: 'همکاری دانشگاه', q4: 'Reverse Pitch', q5: 'طرح پایلوت' };
  ge('rv4').innerHTML = Object.entries(QL).map(([k, l]) => `<div class="rrow"><span class="rlbl">${l}:</span><span class="rval" style="color:${D.coop[k]==='بله'?'#1a6b3c':D.coop[k]==='خیر'?'#ef4444':'#f59e0b'}">${D.coop[k] || '—'}</span></div>`).join('');
}

// ============================================
// CHECKBOXES
// ============================================
function toggleCk(id) {
  const el = ge(id);
  el.classList.toggle('on');
  D[id] = el.classList.contains('on');
  const e = ge('e_' + id);
  if (e) e.classList.remove('show');
}

// ============================================
// SUBMIT TO SUPABASE
// ============================================
async function submit() {
  let ok = true;
  ['ck1','ck2'].forEach(k => {
    if (!D[k]) {
      const e = ge('e_' + k);
      if (e) e.classList.add('show');
      ge(k).classList.add('berr');
      ok = false;
    }
  });
  if (!ok) return;

  showLoading('در حال ارسال اطلاعات به سامانه...');

  try {
    collectS1(); collectChs();
    const regId = genRegId();
    const d = D.s1;

    // Insert company
    const companyData = {
      reg_id: regId,
      company_name: d.co,
      holding_name: d.hld || null,
      industry_domain: d.dom,
      activity_type: d.act,
      province: d.prv,
      city: d.city,
      address: d.adr || null,
      ceo_name: d.ceo,
      tech_rep_name: d.tn,
      tech_rep_title: d.tt,
      tech_rep_phone: d.tp,
      tech_rep_email: d.te,
      mgmt_rep_name: d.mn,
      mgmt_rep_title: d.mt,
      mgmt_rep_phone: d.mp,
      mgmt_rep_email: d.me || null,
      q1_tech: D.coop.q1,
      q2_invest: D.coop.q2,
      q3_university: D.coop.q3,
      q4_pitch: D.coop.q4,
      q5_pilot: D.coop.q5,
      consent_accuracy: D.ck1,
      consent_public: D.ck2,
      status: 'pending'
    };

    // Get company ID
    const headers = {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      'Prefer': 'return=representation'
    };
    const compRes = await fetch(`${SUPABASE_URL}/rest/v1/companies`, {
      method: 'POST',
      headers,
      body: JSON.stringify(companyData)
    });

    if (!compRes.ok) {
      const err = await compRes.json();
      throw new Error(err.message || 'خطا در ذخیره اطلاعات شرکت');
    }

    const [company] = await compRes.json();

    // Insert challenges
    if (D.chs.length > 0) {
      const chData = D.chs.map(c => ({
        company_id: company.id,
        reg_id: regId,
        priority: c.priority,
        title: c.title,
        domain: c.dom,
        description: c.desc || null
      }));

      await fetch(`${SUPABASE_URL}/rest/v1/challenges`, {
        method: 'POST',
        headers,
        body: JSON.stringify(chData)
      });
    }

    hideLoading();
    ge('okCo').textContent = d.co;
    ge('okID').textContent = regId;
    showStep(5);

  } catch (err) {
    hideLoading();
    alert('❌ خطا در ارسال اطلاعات:\n' + err.message + '\n\nلطفاً اتصال اینترنت را بررسی کنید.');
  }
}

// ============================================
// LOADING
// ============================================
function showLoading(txt = 'در حال پردازش...') {
  ge('loadingTxt').textContent = txt;
  ge('loadingOverlay').classList.remove('hidden');
}

function hideLoading() {
  ge('loadingOverlay').classList.add('hidden');
}

// ============================================
// NEW FORM
// ============================================
function newForm() {
  if (!confirm('فرم جدید شروع شود؟')) return;
  location.reload();
}

// ============================================
// INIT
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  buildQs();
  addCh();
  document.querySelectorAll('#s1 input, #s1 select').forEach(el => {
    el.addEventListener('input', () => el.classList.remove('err'));
  });
});
