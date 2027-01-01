// ============================================
// CONFIG — همان مقادیر Supabase را وارد کن
// ============================================
const SUPA_URL = 'https://YOUR_PROJECT.supabase.co';
const SUPA_ANON = 'YOUR_ANON_KEY';
const SUPA_SERVICE = 'YOUR_SERVICE_ROLE_KEY'; // برای ادمین
const OPENAI_KEY = 'YOUR_OPENAI_API_KEY';     // کلید OpenAI
const ADMIN_PASS = 'admin1404';               // رمز ادمین — تغییر بده!

// ============================================
// STATE
// ============================================
let allData = [];
let filteredData = [];
let challenges = {};
let currentPage = 1;
const PAGE_SIZE = 10;
let selectedCompany = null;

// ============================================
// LOGIN
// ============================================
function doLogin() {
  const pass = document.getElementById('adminPass').value;
  if (pass === ADMIN_PASS) {
    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('adminPanel').classList.remove('hidden');
    loadData();
  } else {
    document.getElementById('loginErr').classList.add('show');
    document.getElementById('adminPass').classList.add('err');
  }
}

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && document.getElementById('loginPage').style.display !== 'none') doLogin();
});

function doLogout() {
  document.getElementById('loginPage').style.display = 'flex';
  document.getElementById('adminPanel').classList.add('hidden');
}

// ============================================
// SUPABASE FETCH
// ============================================
async function supa(endpoint, useService = false) {
  const key = useService ? SUPA_SERVICE : SUPA_ANON;
  const res = await fetch(`${SUPA_URL}/rest/v1/${endpoint}`, {
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json'
    }
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

async function supaUpdate(endpoint, data, useService = true) {
  const key = useService ? SUPA_SERVICE : SUPA_ANON;
  const res = await fetch(`${SUPA_URL}/rest/v1/${endpoint}`, {
    method: 'PATCH',
    headers: {
      'apikey': key,
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    },
    body: JSON.stringify(data)
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ============================================
// LOAD DATA
// ============================================
async function loadData() {
  try {
    document.getElementById('tableBody').innerHTML =
      '<tr><td colspan="8" style="text-align:center;padding:30px;color:#9ca3af">⏳ در حال بارگذاری...</td></tr>';

    const [companies, chs] = await Promise.all([
      supa('companies?select=*&order=submitted_at.desc', true),
      supa('challenges?select=*', true)
    ]);

    allData = companies;

    // Group challenges by reg_id
    challenges = {};
    chs.forEach(c => {
      if (!challenges[c.reg_id]) challenges[c.reg_id] = [];
      challenges[c.reg_id].push(c);
    });

    // Sort challenges by priority
    Object.values(challenges).forEach(arr => arr.sort((a, b) => a.priority - b.priority));

    updateStats();
    buildCharts();
    filterData();

  } catch (err) {
    document.getElementById('tableBody').innerHTML =
      `<tr><td colspan="8" style="text-align:center;padding:30px;color:#ef4444">❌ خطا: ${err.message}</td></tr>`;
  }
}

// ============================================
// STATS
// ============================================
function updateStats() {
  const total = allData.length;
  const totalChs = Object.values(challenges).reduce((s, a) => s + a.length, 0);
  const analyzed = allData.filter(c => c.status === 'analyzed').length;
  const pending = allData.filter(c => c.status === 'pending').length;
  document.getElementById('st1').textContent = toPersian(total);
  document.getElementById('st2').textContent = toPersian(totalChs);
  document.getElementById('st3').textContent = toPersian(analyzed);
  document.getElementById('st4').textContent = toPersian(pending);
}

const toPersian = n => String(n).split('').map(d => '۰۱۲۳۴۵۶۷۸۹'[d] || d).join('');

// ============================================
// CHARTS
// ============================================
function buildCharts() {
  buildChart('chartDomain', countBy(allData, 'industry_domain'));
  buildChart('chartProvince', countBy(allData, 'province'));
}

function countBy(arr, key) {
  const counts = {};
  arr.forEach(item => {
    const val = item[key] || 'نامشخص';
    counts[val] = (counts[val] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
}

function buildChart(containerId, data) {
  const container = document.getElementById(containerId);
  if (!data.length) { container.innerHTML = '<p style="color:#9ca3af;font-size:13px">داده‌ای وجود ندارد.</p>'; return; }
  const max = Math.max(...data.map(d => d[1]));
  container.innerHTML = data.map(([label, val]) => `
    <div class="bar-item">
      <div class="bar-label">${label.length > 18 ? label.slice(0, 18) + '...' : label}</div>
      <div class="bar-bg"><div class="bar-fill" style="width:${Math.round(val / max * 100)}%"></div></div>
      <div class="bar-val">${toPersian(val)}</div>
    </div>`).join('');
}

// ============================================
// FILTER & TABLE
// ============================================
function filterData() {
  const search = document.getElementById('searchInput').value.trim().toLowerCase();
  const domain = document.getElementById('filterDomain').value;
  const province = document.getElementById('filterProvince').value;
  const status = document.getElementById('filterStatus').value;

  filteredData = allData.filter(c => {
    if (search && !c.company_name?.toLowerCase().includes(search) && !c.reg_id?.toLowerCase().includes(search)) return false;
    if (domain && c.industry_domain !== domain) return false;
    if (province && c.province !== province) return false;
    if (status && c.status !== status) return false;
    return true;
  });

  currentPage = 1;
  renderTable();
  renderPagination();
}

function renderTable() {
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageData = filteredData.slice(start, start + PAGE_SIZE);

  if (!pageData.length) {
    document.getElementById('tableBody').innerHTML =
      '<tr><td colspan="8" style="text-align:center;padding:30px;color:#9ca3af">هیچ رکوردی یافت نشد.</td></tr>';
    return;
  }

  document.getElementById('tableBody').innerHTML = pageData.map(c => {
    const chCount = (challenges[c.reg_id] || []).length;
    const date = c.submitted_at ? new Date(c.submitted_at).toLocaleDateString('fa-IR') : '—';
    const badge = c.status === 'analyzed'
      ? '<span class="badge badge-analyzed">✅ تحلیل‌شده</span>'
      : '<span class="badge badge-pending">⏳ در انتظار</span>';
    return `<tr>
      <td style="font-family:monospace;font-size:12px">${c.reg_id || '—'}</td>
      <td style="font-weight:600">${esc(c.company_name || '—')}</td>
      <td style="font-size:12px">${esc(c.industry_domain || '—')}</td>
      <td>${esc(c.province || '—')}</td>
      <td style="text-align:center;font-weight:700;color:#1a6b3c">${toPersian(chCount)}</td>
      <td>${badge}</td>
      <td style="font-size:12px">${date}</td>
      <td><button class="btn btn-o btn-sm" onclick="showDetail('${c.reg_id}')">مشاهده</button></td>
    </tr>`;
  }).join('');
}

function renderPagination() {
  const total = Math.ceil(filteredData.length / PAGE_SIZE);
  if (total <= 1) { document.getElementById('pagination').innerHTML = ''; return; }
  let html = `<button class="pg-btn" onclick="goPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>&#8594;</button>`;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - currentPage) <= 2)
      html += `<button class="pg-btn${i === currentPage ? ' active' : ''}" onclick="goPage(${i})">${toPersian(i)}</button>`;
    else if (Math.abs(i - currentPage) === 3) html += '<span style="padding:0 4px">...</span>';
  }
  html += `<button class="pg-btn" onclick="goPage(${currentPage + 1})" ${currentPage === total ? 'disabled' : ''}>&#8592;</button>`;
  document.getElementById('pagination').innerHTML = html;
}

function goPage(p) {
  const total = Math.ceil(filteredData.length / PAGE_SIZE);
  if (p < 1 || p > total) return;
  currentPage = p;
  renderTable();
  renderPagination();
}

const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ============================================
// DETAIL MODAL
// ============================================
function showDetail(regId) {
  const c = allData.find(x => x.reg_id === regId);
  if (!c) return;
  selectedCompany = c;
  const chs = challenges[regId] || [];
  document.getElementById('modalTitle').textContent = c.company_name || 'جزئیات شرکت';

  const rr = (l, v) => `<div class="rrow"><span class="rlbl">${l}:</span><span class="rval">${esc(v || '—')}</span></div>`;

  document.getElementById('modalContent').innerHTML = `
    <div class="rsec"><div class="rtitle">🏭 اطلاعات شرکت</div>
      ${rr('شناسه ثبت', c.reg_id)}${rr('نام شرکت', c.company_name)}${rr('هلدینگ', c.holding_name)}
      ${rr('حوزه فعالیت', c.industry_domain)}${rr('نوع فعالیت', c.activity_type)}
      ${rr('استان', c.province)}${rr('شهرستان', c.city)}${rr('آدرس', c.address)}${rr('مدیرعامل', c.ceo_name)}
    </div>
    <div class="rsec"><div class="rtitle">👤 نمایندگان</div>
      <b style="font-size:12px;color:#6b7280">نماینده فنی</b>
      ${rr('نام', c.tech_rep_name)}${rr('سمت', c.tech_rep_title)}${rr('تلفن', c.tech_rep_phone)}${rr('ایمیل', c.tech_rep_email)}
      <b style="font-size:12px;color:#6b7280;display:block;margin-top:8px">نماینده مدیریتی</b>
      ${rr('نام', c.mgmt_rep_name)}${rr('سمت', c.mgmt_rep_title)}${rr('تلفن', c.mgmt_rep_phone)}
    </div>
    <div class="rsec"><div class="rtitle">📋 چالش‌های زیست‌محیطی (${toPersian(chs.length)} مورد)</div>
      ${chs.length ? chs.map(ch => `
        <div class="rch">
          <div class="rchnum">${toPersian(ch.priority)}</div>
          <div>
            <div style="font-size:13px;font-weight:700">${esc(ch.title)}</div>
            <div style="font-size:11px;color:#10b981;font-weight:600">${esc(ch.domain)}</div>
            ${ch.description ? `<div style="font-size:12px;color:#6b7280">${esc(ch.description)}</div>` : ''}
          </div>
        </div>`).join('') : '<p style="color:#9ca3af;font-size:13px">ثبت نشده</p>'}
    </div>
    <div class="rsec"><div class="rtitle">🤝 ظرفیت همکاری</div>
      ${rr('فناوری نوین', c.q1_tech)}${rr('سرمایه‌گذاری', c.q2_invest)}
      ${rr('همکاری دانشگاه', c.q3_university)}${rr('Reverse Pitch', c.q4_pitch)}${rr('طرح پایلوت', c.q5_pilot)}
    </div>`;

  // Show existing AI analysis
  if (c.ai_analysis) {
    document.getElementById('aiResult').textContent = c.ai_analysis;
  } else {
    document.getElementById('aiResult').innerHTML = '<div class="ai-loading">برای تحلیل هوش مصنوعی روی دکمه کلیک کنید.</div>';
  }

  document.getElementById('detailModal').classList.remove('hidden');
}

function closeModal(e) {
  if (!e || e.target.id === 'detailModal') {
    document.getElementById('detailModal').classList.add('hidden');
    selectedCompany = null;
  }
}

// ============================================
// AI ANALYSIS (OpenAI)
// ============================================
async function analyzeWithAI() {
  if (!selectedCompany) return;
  const c = selectedCompany;
  const chs = challenges[c.reg_id] || [];

  if (!OPENAI_KEY || OPENAI_KEY === 'YOUR_OPENAI_API_KEY') {
    document.getElementById('aiResult').textContent =
      '⚠ کلید OpenAI تنظیم نشده. مقدار OPENAI_KEY را در admin.js وارد کنید.';
    return;
  }

  document.getElementById('analyzeBtn').disabled = true;
  document.getElementById('aiResult').innerHTML = '<div class="ai-loading">⏳ هوش مصنوعی در حال تحلیل است...</div>';

  const prompt = `
تو یک متخصص ارشد محیط زیست صنعتی هستی. اطلاعات زیر مربوط به یک واحد صنعتی است که چالش‌های زیست‌محیطی خود را اعلام کرده:

شرکت: ${c.company_name}
حوزه فعالیت: ${c.industry_domain}
استان: ${c.province}

چالش‌های اعلام‌شده:
${chs.map((ch, i) => `${i + 1}. ${ch.title} (حوزه: ${ch.domain})${ch.description ? ' - ' + ch.description : ''}`).join('\n')}

ظرفیت همکاری:
- استفاده از فناوری نوین: ${c.q1_tech}
- سرمایه‌گذاری: ${c.q2_invest}  
- همکاری دانشگاه: ${c.q3_university}
- Reverse Pitch: ${c.q4_pitch}
- طرح پایلوت: ${c.q5_pilot}

لطفاً به فارسی تحلیل کن:
۱. اولویت‌بندی چالش‌ها از نظر اهمیت زیست‌محیطی
۲. ریشه احتمالی هر چالش
۳. فناوری‌ها و راهکارهای پیشنهادی (مختصر)
۴. ظرفیت‌های قابل‌توجه این شرکت برای همکاری
۵. توصیه برای دبیرخانه سازمان محیط زیست
`;

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 1000,
        temperature: 0.7
      })
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error?.message || 'خطا در OpenAI');
    }

    const data = await res.json();
    const analysis = data.choices[0].message.content;
    document.getElementById('aiResult').textContent = analysis;

    // Save to Supabase
    try {
      await supaUpdate(
        `companies?reg_id=eq.${selectedCompany.reg_id}`,
        { ai_analysis: analysis, ai_analyzed_at: new Date().toISOString(), status: 'analyzed' },
        true
      );
      // Update local data
      const idx = allData.findIndex(x => x.reg_id === selectedCompany.reg_id);
      if (idx !== -1) {
        allData[idx].ai_analysis = analysis;
        allData[idx].status = 'analyzed';
        selectedCompany = allData[idx];
      }
      updateStats();
      renderTable();
    } catch (saveErr) {
      console.warn('خطا در ذخیره تحلیل:', saveErr);
    }

  } catch (err) {
    document.getElementById('aiResult').textContent = '❌ خطا: ' + err.message;
  } finally {
    document.getElementById('analyzeBtn').disabled = false;
  }
}

// ============================================
// EXPORT
// ============================================
function expAllCSV() {
  const BOM = '\uFEFF';
  const rows = [['شناسه ثبت','نام شرکت','هلدینگ','حوزه فعالیت','نوع فعالیت','استان','شهرستان','مدیرعامل','نماینده فنی','تلفن فنی','ایمیل فنی','نماینده مدیریتی','تلفن مدیریتی','تعداد چالش','وضعیت','تاریخ ثبت']];
  allData.forEach(c => {
    rows.push([c.reg_id||'',c.company_name||'',c.holding_name||'',c.industry_domain||'',c.activity_type||'',c.province||'',c.city||'',c.ceo_name||'',c.tech_rep_name||'',c.tech_rep_phone||'',c.tech_rep_email||'',c.mgmt_rep_name||'',c.mgmt_rep_phone||'',(challenges[c.reg_id]||[]).length,c.status||'',c.submitted_at?new Date(c.submitted_at).toLocaleDateString('fa-IR'):'']);
  });
  const csv = BOM + rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n');
  dlFile(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `env_challenges_all_${Date.now()}.csv`);
}

function expSingleCSV() {
  if (!selectedCompany) return;
  const c = selectedCompany;
  const chs = challenges[c.reg_id] || [];
  const BOM = '\uFEFF';
  const rows = [
    ['بخش','فیلد','مقدار'],
    ['شرکت','شناسه ثبت',c.reg_id||''],
    ['شرکت','نام شرکت',c.company_name||''],
    ['شرکت','حوزه فعالیت',c.industry_domain||''],
    ['شرکت','استان',c.province||''],
    ['شرکت','شهرستان',c.city||''],
    ['نماینده فنی','نام',c.tech_rep_name||''],
    ['نماینده فنی','تلفن',c.tech_rep_phone||''],
    ['نماینده فنی','ایمیل',c.tech_rep_email||''],
    ['','',''],
    ['چالش‌ها','اولویت','عنوان','حوزه','توضیحات'],
    ...chs.map(ch => ['چالش', ch.priority, ch.title, ch.domain, ch.description||'']),
    ['','',''],
    ['تحلیل AI','',c.ai_analysis||'ندارد']
  ];
  const csv = BOM + rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n');
  dlFile(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${c.reg_id}.csv`);
}

function expSingleJSON() {
  if (!selectedCompany) return;
  const c = selectedCompany;
  const out = { company: c, challenges: challenges[c.reg_id] || [] };
  dlFile(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }), `${c.reg_id}.json`);
}

function dlFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
