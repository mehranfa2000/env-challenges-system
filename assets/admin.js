// ====================================================
// ⚠️ این مقادیر را با کلیدهای خودت جایگزین کن
// ====================================================
const SUPA_URL     = 'https://YOUR_PROJECT_ID.supabase.co';
const SUPA_ANON    = 'YOUR_ANON_KEY_HERE';
const SUPA_SERVICE = 'YOUR_SERVICE_ROLE_KEY_HERE';
const OPENAI_KEY   = 'YOUR_OPENAI_KEY_HERE';
const ADMIN_PASS   = 'admin1404';   // ← این را عوض کن!

// ====================================================
// STATE
// ====================================================
let allData=[], filteredData=[], challengesMap={}, selectedCo=null;
let currentPage=1;
const PAGE_SIZE=10;
const PN='۰۱۲۳۴۵۶۷۸۹';
const toP=n=>String(n).split('').map(d=>PN[d]||d).join('');
const esc=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const ge=id=>document.getElementById(id);

// ====================================================
// LOGIN / LOGOUT
// ====================================================
function doLogin(){
  const p=ge('adminPass').value;
  if(p===ADMIN_PASS){
    ge('loginPage').style.display='none';
    ge('adminPanel').classList.remove('hidden');
    loadData();
  }else{
    ge('loginErr').classList.add('show');
    ge('adminPass').style.borderColor='#ef4444';
  }
}
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&ge('loginPage').style.display!=='none') doLogin();
});
function doLogout(){
  ge('loginPage').style.display='flex';
  ge('adminPanel').classList.add('hidden');
}

// ====================================================
// FETCH FROM SUPABASE
// ====================================================
async function supaGET(endpoint){
  const res=await fetch(`${SUPA_URL}/rest/v1/${endpoint}`,{
    headers:{'apikey':SUPA_SERVICE,'Authorization':`Bearer ${SUPA_SERVICE}`}
  });
  if(!res.ok) throw new Error(await res.text());
  return res.json();
}

async function supaPATCH(endpoint,data){
  const res=await fetch(`${SUPA_URL}/rest/v1/${endpoint}`,{
    method:'PATCH',
    headers:{'apikey':SUPA_SERVICE,'Authorization':`Bearer ${SUPA_SERVICE}`,'Content-Type':'application/json','Prefer':'return=representation'},
    body:JSON.stringify(data)
  });
  if(!res.ok) throw new Error(await res.text());
  return res.json();
}

// ====================================================
// LOAD ALL DATA
// ====================================================
async function loadData(){
  ge('tableBody').innerHTML='<tr><td colspan="8" style="text-align:center;padding:30px;color:#9ca3af">⏳ در حال بارگذاری...</td></tr>';
  try{
    const [companies,chs]=await Promise.all([
      supaGET('companies?select=*&order=submitted_at.desc'),
      supaGET('challenges?select=*')
    ]);
    allData=companies;
    challengesMap={};
    chs.forEach(c=>{
      if(!challengesMap[c.reg_id]) challengesMap[c.reg_id]=[];
      challengesMap[c.reg_id].push(c);
    });
    Object.values(challengesMap).forEach(arr=>arr.sort((a,b)=>a.priority-b.priority));
    updateStats();
    buildCharts();
    filterData();
  }catch(err){
    ge('tableBody').innerHTML=`<tr><td colspan="8" style="text-align:center;padding:30px;color:#ef4444">❌ ${err.message}</td></tr>`;
  }
}

// ====================================================
// STATS
// ====================================================
function updateStats(){
  const total=allData.length;
  const totalChs=Object.values(challengesMap).reduce((s,a)=>s+a.length,0);
  const analyzed=allData.filter(c=>c.status==='analyzed').length;
  const pending=allData.filter(c=>c.status==='pending').length;
  ge('st1').textContent=toP(total);
  ge('st2').textContent=toP(totalChs);
  ge('st3').textContent=toP(analyzed);
  ge('st4').textContent=toP(pending);
}

// ====================================================
// CHARTS
// ====================================================
function buildCharts(){
  buildBar('chartDomain',countBy(allData,'industry_domain'));
  buildBar('chartProvince',countBy(allData,'province'));
}

function countBy(arr,key){
  const c={};
  arr.forEach(item=>{const v=item[key]||'نامشخص';c[v]=(c[v]||0)+1;});
  return Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,7);
}

function buildBar(id,data){
  const el=ge(id);
  if(!data.length){el.innerHTML='<p style="color:#9ca3af;font-size:13px">داده‌ای وجود ندارد</p>';return;}
  const max=Math.max(...data.map(d=>d[1]));
  el.innerHTML=data.map(([lbl,val])=>`
    <div class="bar-item">
      <div class="bar-label">${lbl.length>18?lbl.slice(0,18)+'...':lbl}</div>
      <div class="bar-bg"><div class="bar-fill" style="width:${Math.round(val/max*100)}%"></div></div>
      <div class="bar-val">${toP(val)}</div>
    </div>`).join('');
}

// ====================================================
// FILTER & TABLE
// ====================================================
function filterData(){
  const search=ge('searchInput').value.trim().toLowerCase();
  const domain=ge('filterDomain').value;
  const status=ge('filterStatus').value;
  filteredData=allData.filter(c=>{
    if(search&&!c.company_name?.toLowerCase().includes(search)&&!c.reg_id?.toLowerCase().includes(search)) return false;
    if(domain&&c.industry_domain!==domain) return false;
    if(status&&c.status!==status) return false;
    return true;
  });
  currentPage=1;
  renderTable();
  renderPag();
}

function renderTable(){
  const start=(currentPage-1)*PAGE_SIZE;
  const page=filteredData.slice(start,start+PAGE_SIZE);
  if(!page.length){ge('tableBody').innerHTML='<tr><td colspan="8" style="text-align:center;padding:30px;color:#9ca3af">هیچ رکوردی یافت نشد.</td></tr>';return;}
  ge('tableBody').innerHTML=page.map(c=>{
    const cnt=(challengesMap[c.reg_id]||[]).length;
    const date=c.submitted_at?new Date(c.submitted_at).toLocaleDateString('fa-IR'):'—';
    const badge=c.status==='analyzed'?'<span class="badge badge-analyzed">✅ تحلیل‌شده</span>':'<span class="badge badge-pending">⏳ در انتظار</span>';
    return `<tr>
      <td style="font-family:monospace;font-size:11px">${esc(c.reg_id||'—')}</td>
      <td style="font-weight:600">${esc(c.company_name||'—')}</td>
      <td style="font-size:12px">${esc(c.industry_domain||'—')}</td>
      <td>${esc(c.province||'—')}</td>
      <td style="text-align:center;font-weight:700;color:#1a6b3c">${toP(cnt)}</td>
      <td>${badge}</td>
      <td style="font-size:12px">${date}</td>
      <td><button class="btn btn-o btn-sm" onclick="showDetail('${c.reg_id}')">مشاهده</button></td>
    </tr>`;
  }).join('');
}

function renderPag(){
  const total=Math.ceil(filteredData.length/PAGE_SIZE);
  if(total<=1){ge('pagination').innerHTML='';return;}
  let html=`<button class="pg-btn" onclick="goPage(${currentPage-1})" ${currentPage===1?'disabled':''}>&#8594;</button>`;
  for(let i=1;i<=total;i++){
    if(i===1||i===total||Math.abs(i-currentPage)<=1)
      html+=`<button class="pg-btn${i===currentPage?' active':''}" onclick="goPage(${i})">${toP(i)}</button>`;
    else if(Math.abs(i-currentPage)===2) html+='<span style="padding:0 4px">...</span>';
  }
  html+=`<button class="pg-btn" onclick="goPage(${currentPage+1})" ${currentPage===total?'disabled':''}>&#8592;</button>`;
  ge('pagination').innerHTML=html;
}

function goPage(p){
  const total=Math.ceil(filteredData.length/PAGE_SIZE);
  if(p<1||p>total) return;
  currentPage=p; renderTable(); renderPag();
}

// ====================================================
// DETAIL MODAL
// ====================================================
function showDetail(regId){
  const c=allData.find(x=>x.reg_id===regId); if(!c) return;
  selectedCo=c;
  const chs=challengesMap[regId]||[];
  ge('modalTitle').textContent=c.company_name||'جزئیات شرکت';
  const rr=(l,v)=>`<div class="rrow"><span class="rlbl">${l}:</span><span class="rval">${esc(v||'—')}</span></div>`;
  ge('modalContent').innerHTML=`
    <div class="rsec"><div class="rtitle">🏭 اطلاعات شرکت</div>
      ${rr('شناسه ثبت',c.reg_id)}${rr('نام شرکت',c.company_name)}${rr('هلدینگ',c.holding_name)}
      ${rr('حوزه فعالیت',c.industry_domain)}${rr('استان',c.province)}${rr('شهرستان',c.city)}${rr('مدیرعامل',c.ceo_name)}
    </div>
    <div class="rsec"><div class="rtitle">👤 نمایندگان</div>
      <div style="font-size:11px;font-weight:700;color:#6b7280;margin-bottom:6px">نماینده فنی</div>
      ${rr('نام',c.tech_rep_name)}${rr('سمت',c.tech_rep_title)}${rr('تلفن',c.tech_rep_phone)}${rr('ایمیل',c.tech_rep_email)}
      <div style="font-size:11px;font-weight:700;color:#6b7280;margin:10px 0 6px">نماینده مدیریتی</div>
      ${rr('نام',c.mgmt_rep_name)}${rr('سمت',c.mgmt_rep_title)}${rr('تلفن',c.mgmt_rep_phone)}
    </div>
    <div class="rsec"><div class="rtitle">📋 چالش‌ها (${toP(chs.length)} مورد)</div>
      ${chs.length?chs.map(ch=>`<div class="rch"><div class="rchnum">${toP(ch.priority)}</div><div>
        <div style="font-size:13px;font-weight:700">${esc(ch.title)}</div>
        <div style="font-size:11px;color:#10b981">${esc(ch.domain)}</div>
        ${ch.description?`<div style="font-size:12px;color:#6b7280">${esc(ch.description)}</div>`:''}
      </div></div>`).join(''):'<p style="color:#9ca3af;font-size:13px">ثبت نشده</p>'}
    </div>
    <div class="rsec"><div class="rtitle">🤝 ظرفیت همکاری</div>
      ${rr('فناوری نوین',c.q1_tech)}${rr('سرمایه‌گذاری',c.q2_invest)}
      ${rr('همکاری دانشگاه',c.q3_university)}${rr('Reverse Pitch',c.q4_pitch)}${rr('طرح پایلوت',c.q5_pilot)}
    </div>`;
  ge('aiResult').textContent=c.ai_analysis||'برای تحلیل هوش مصنوعی روی دکمه کلیک کنید.';
  ge('detailModal').classList.remove('hidden');
}

function closeModal(e){
  if(!e||e.target.id==='detailModal'){ge('detailModal').classList.add('hidden');selectedCo=null;}
}

// ====================================================
// AI ANALYSIS
// ====================================================
async function analyzeAI(){
  if(!selectedCo) return;
  const c=selectedCo;
  const chs=challengesMap[c.reg_id]||[];

  if(!OPENAI_KEY||OPENAI_KEY==='YOUR_OPENAI_KEY_HERE'){
    ge('aiResult').textContent='⚠ کلید OpenAI تنظیم نشده. مقدار OPENAI_KEY را در admin.js وارد کنید.';
    return;
  }

  ge('analyzeBtn').disabled=true;
  ge('aiResult').textContent='⏳ هوش مصنوعی در حال تحلیل است...';

  const prompt=`
تو یک متخصص ارشد محیط زیست صنعتی ایران هستی. اطلاعات این واحد صنعتی را بررسی و تحلیل کن:

شرکت: ${c.company_name}
حوزه: ${c.industry_domain}
استان: ${c.province}

چالش‌های اعلام‌شده:
${chs.map((ch,i)=>`${i+1}. ${ch.title} | حوزه: ${ch.domain}${ch.description?' | توضیح: '+ch.description:''}`).join('\n')}

ظرفیت همکاری:
فناوری نوین: ${c.q1_tech} | سرمایه‌گذاری: ${c.q2_invest} | دانشگاه: ${c.q3_university} | Reverse Pitch: ${c.q4_pitch} | پایلوت: ${c.q5_pilot}

به فارسی روان تحلیل کن:
۱. اولویت‌بندی چالش‌ها از نظر اهمیت زیست‌محیطی
۲. ریشه احتمالی هر چالش
۳. فناوری‌ها و راهکارهای پیشنهادی (مختصر)
۴. ظرفیت‌های همکاری این شرکت
۵. توصیه به دبیرخانه سازمان محیط زیست
`;

  try{
    const res=await fetch('https://api.openai.com/v1/chat/completions',{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':`Bearer ${OPENAI_KEY}`},
      body:JSON.stringify({model:'gpt-4o-mini',messages:[{role:'user',content:prompt}],max_tokens:1200,temperature:0.7})
    });
    if(!res.ok){const err=await res.json();throw new Error(err.error?.message||'خطا در OpenAI');}
    const data=await res.json();
    const analysis=data.choices[0].message.content;
    ge('aiResult').textContent=analysis;

    // Save to Supabase
    try{
      await supaPATCH(`companies?reg_id=eq.${c.reg_id}`,{ai_analysis:analysis,ai_analyzed_at:new Date().toISOString(),status:'analyzed'});
      const idx=allData.findIndex(x=>x.reg_id===c.reg_id);
      if(idx!==-1){allData[idx].ai_analysis=analysis;allData[idx].status='analyzed';selectedCo=allData[idx];}
      updateStats(); renderTable();
    }catch(saveErr){console.warn('خطا در ذخیره:',saveErr);}

  }catch(err){
    ge('aiResult').textContent='❌ خطا: '+err.message;
  }finally{
    ge('analyzeBtn').disabled=false;
  }
}

// ====================================================
// EXPORT
// ====================================================
function expAllCSV(){
  const BOM='\uFEFF';
  const rows=[['شناسه','نام شرکت','هلدینگ','حوزه','نوع فعالیت','استان','شهرستان','مدیرعامل','نماینده فنی','تلفن فنی','ایمیل فنی','نماینده مدیریتی','تلفن مدیریتی','تعداد چالش','وضعیت','تاریخ']];
  allData.forEach(c=>{
    rows.push([c.reg_id||'',c.company_name||'',c.holding_name||'',c.industry_domain||'',c.activity_type||'',c.province||'',c.city||'',c.ceo_name||'',c.tech_rep_name||'',c.tech_rep_phone||'',c.tech_rep_email||'',c.mgmt_rep_name||'',c.mgmt_rep_phone||'',(challengesMap[c.reg_id]||[]).length,c.status||'',c.submitted_at?new Date(c.submitted_at).toLocaleDateString('fa-IR'):'']);
  });
  dlFile(new Blob([BOM+rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}),`env_all_${Date.now()}.csv`);
}

function expAllJSON(){
  const out=allData.map(c=>({company:c,challenges:challengesMap[c.reg_id]||[]}));
  dlFile(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}),`env_all_${Date.now()}.json`);
}

function expSingleCSV(){
  if(!selectedCo) return;
  const c=selectedCo, chs=challengesMap[c.reg_id]||[];
  const BOM='\uFEFF';
  const rows=[['بخش','فیلد','مقدار'],['شرکت','شناسه',c.reg_id||''],['شرکت','نام',c.company_name||''],['شرکت','حوزه',c.industry_domain||''],['شرکت','استان',c.province||''],['','',''],['چالش‌ها','اولویت','عنوان','حوزه','توضیحات'],...chs.map(ch=>['چالش',ch.priority,ch.title,ch.domain,ch.description||'']),['','',''],['تحلیل AI','',c.ai_analysis||'ندارد']];
  dlFile(new Blob([BOM+rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}),`${c.reg_id}.csv`);
}

function expSingleJSON(){
  if(!selectedCo) return;
  dlFile(new Blob([JSON.stringify({company:selectedCo,challenges:challengesMap[selectedCo.reg_id]||[]},null,2)],{type:'application/json'}),`${selectedCo.reg_id}.json`);
}

function dlFile(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}
