// assignment_history 共通ロジック（店舗・役職など属性を問わず使い回せる）

async function loadAssignmentHistory(sb){
  const {data} = await sb.from('assignment_history').select('*');
  return data || [];
}

function valueAsOf(history, studentId, attribute, dateStr){
  const rows = history.filter(function(h){
    return h.student_id===studentId && h.attribute===attribute && h.effective_from<=dateStr;
  });
  if(!rows.length) return null;
  rows.sort(function(a,b){return a.effective_from<b.effective_from?1:-1;});
  return rows[0].value;
}

function monthToDate(monthStr){
  return monthStr + '-01';
}

async function saveAssignmentChange(sb, studentId, attribute, value, effectiveFrom, note){
  await sb.from('assignment_history').insert({
    student_id: studentId, attribute: attribute, value: value,
    effective_from: effectiveFrom, note: note || null
  });
  const today = new Date().toISOString().slice(0,10);
  if(effectiveFrom <= today){
    const field = attribute;
    await sb.from('students').update({[field]: value}).eq('id', studentId);
  }
}

function futureChangesOf(history, studentId, attribute){
  const today = new Date().toISOString().slice(0,10);
  return history.filter(function(h){
    return h.student_id===studentId && h.attribute===attribute && h.effective_from>today;
  }).sort(function(a,b){return a.effective_from<b.effective_from?-1:1;});
}

/* =====================================================================
   全画面共通の上のメニュー（全画面がこのファイルを読み込んでいるので、ここに置く）
   項目・名前・並び順を変えるときは、下の MENU だけを直せば全画面が変わる
   ===================================================================== */
(function(){
const MENU=[
  {id:'dashboard',  icon:'🏠',name:'ホーム',          url:'index.html'},
  {id:'sales',      icon:'📊',name:'数値管理',        url:'sales.html'},
  {id:'evaluation', icon:'⭐',name:'人事評価',        url:'evaluation.html'},
  {id:'meeting',    icon:'📝',name:'会議報告',        url:'meeting.html'},
  {id:'interview',  icon:'💬',name:'面談',            url:'interview.html',openFrom:'2027-01-01',early:['代表','管理者','マネージャー','店長','チーフ']},
  {id:'appointment',icon:'📅',name:'次回予約管理',    url:'next-reservation.html'},
  {id:'task',       icon:'✅',name:'タスク管理',      url:'task.html'},
  {id:'curriculum', icon:'📋',name:'カリキュラム進捗',url:'index.html?page=curriculum'},
  {id:'schedule',   icon:'📆',name:'年間スケジュール',url:'schedule.html'},
  {id:'staff',      icon:'👥',name:'人材マスター',    url:'index.html?page=staff',roles:['代表','管理者','店長','チーフ']}
];
/* openFrom がある項目は、その日（日本時間）になるまで early の役職にだけ出す。
   全員にすぐ出すときは、その項目の openFrom と early を消すだけでよい */
/* 数値管理の仲間の画面。メニューのすぐ下にもう1段出す */
const SALES_PAGES=[['sales.html','📊 月ごとの数値'],['trends.html','📈 年間推移']];
/* どの画面で、どの項目を光らせるか */
const PAGE_ITEM={'sales.html':'sales','trends.html':'sales','import.html':'sales','evaluation.html':'evaluation','meeting.html':'meeting','interview.html':'interview',
  'next-reservation.html':'appointment','task.html':'task','schedule.html':'schedule'};

const file=location.pathname.split('/').pop()||'index.html';
const isHome=file==='index.html'||file==='index';
const page=file.includes('.')?file:file+'.html';

const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);   /* 日本時間の今日 */
function canSee(item,position){
  if(item.openFrom&&today<item.openFrom&&!item.early.includes(position||''))return false;
  return !item.roles||item.roles.includes(position||'');
}
function savedPosition(id){
  try{const c=JSON.parse(localStorage.getItem('nav_me')||'null');return c&&c.id===id?c.position:null;}catch(e){return null;}
}
function savePosition(id,position){try{localStorage.setItem('nav_me',JSON.stringify({id:id,position:position}));}catch(e){}}

/* 横に長いとき、光っている項目が見える位置まで送る */
function showActive(bar){
  const a=bar.querySelector('.active');
  if(a)bar.scrollLeft=Math.max(0,a.offsetLeft-bar.offsetLeft-(bar.clientWidth-a.offsetWidth)/2);
}

function addStyle(){
  const st=document.createElement('style');
  st.textContent='.gnav{background:white;border-bottom:2px solid #e8d5b0;padding:0 16px;display:flex;overflow-x:auto;-webkit-overflow-scrolling:touch;}'
    +'.gnav button{flex:none;font-family:"Noto Sans JP",sans-serif;font-size:13px;font-weight:500;padding:12px 18px;border:none;background:none;color:#7a6a58;cursor:pointer;white-space:nowrap;border-bottom:3px solid transparent;margin-bottom:-2px;}'
    +'.gnav button.active{color:#c9a96e;border-bottom-color:#c9a96e;font-weight:700;}'
    +'.gnav.sub{background:#fdfaf6;border-bottom-width:1px;}.gnav.sub button{font-size:12px;padding:8px 14px;}'
    +'@media print{.gnav{display:none !important;}}';
  document.head.appendChild(st);
}
function menuButton(item,active){
  const b=document.createElement('button');
  b.textContent=item.icon+' '+item.name;
  if(active)b.className='active';
  b.onclick=function(){if(!active||page==='trends.html'||page==='import.html')location.href=item.url;};
  return b;
}

/* ===== ホーム以外の画面 ===== */
function setupPage(){
  const top=document.querySelector('.top-bar');
  if(!top)return;
  addStyle();
  /* もとからある画面ごとのメニューは外して、共通のメニューに入れ替える */
  const next=top.nextElementSibling;
  if(next&&(next.classList.contains('nav-bar')||next.querySelector(':scope > button[onclick*="index.html"]')))next.remove();
  const back=top.querySelector('.back-link');
  if(back)back.style.visibility='hidden';
  const bar=document.createElement('div');bar.className='gnav';
  top.after(bar);
  if(PAGE_ITEM[page]==='sales'){
    const sub=document.createElement('div');sub.className='gnav sub';
    SALES_PAGES.concat(page==='import.html'?[['import.html','📥 CSV取り込み']]:[]).forEach(function(p){
      const b=document.createElement('button');b.textContent=p[1];
      if(p[0]===page)b.className='active';else b.onclick=function(){location.href=p[0];};
      sub.appendChild(b);
    });
    bar.after(sub);
  }
  const id=localStorage.getItem('logged_in_id');
  const draw=function(position){
    bar.innerHTML='';
    MENU.forEach(function(m){
      const active=PAGE_ITEM[page]===m.id;
      if(!id&&m.id!=='dashboard'&&!active)return;   /* ログインしていないときは、ホームと今の画面だけ */
      if(canSee(m,position))bar.appendChild(menuButton(m,active));
    });
    showActive(bar);
  };
  const cached=id?savedPosition(id):null;
  let shown=cached;
  draw(cached);
  const redraw=window.setMenuPosition=function(position){   /* 役職が分かった画面からも呼べる */
    savePosition(id,position);
    if(position!==shown){shown=position;draw(position);}
  };
  if(!id||typeof supabase==='undefined'||typeof SUPABASE_URL==='undefined')return;
  /* 鍵の変数名は画面によって違う */
  const key=typeof SUPABASE_ANON!=='undefined'?SUPABASE_ANON:(typeof SUPABASE_KEY!=='undefined'?SUPABASE_KEY:null);
  if(!key)return;
  /* 役職が変わっていることがあるので、毎回たしかめて違えば描き直す */
  supabase.createClient(SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false,storageKey:'nav'}})
    .from('students').select('position').eq('id',id).maybeSingle().then(function(r){
      if(r.error||!r.data)return;
      redraw(r.data.position);
    },function(){});
}

/* ===== ホーム（index.html）。ページを切り替えるボタンをそのまま使い、並びと項目だけそろえる ===== */
function setupHome(){
  const bar=document.getElementById('nav-tabs');
  if(!bar||typeof applyAuth!=='function')return;
  const OLD={dashboard:'tab-dashboard',curriculum:'tab-curriculum',staff:'tab-staff',appointment:'tab-reservation',sales:'tab-sales',task:'tab-task',meeting:'tab-meeting'};
  MENU.forEach(function(m){
    let b=OLD[m.id]?document.getElementById(OLD[m.id]):null;
    if(!b){
      b=document.createElement('button');b.className='nav-tab';
      b.onclick=function(){location.href=m.url;};
    }
    b.textContent=m.icon+' '+m.name;
    if(m.openFrom){b.dataset.menu=m.id;b.style.display='none';}   /* 役職が分かってから出す */
    bar.appendChild(b);
  });
  /* ホームのカードも同じ並び・同じ名前にする */
  if(typeof FUNC_LIST!=='undefined'){
    const at=function(f){const i=MENU.findIndex(function(m){return m.id===f.id;});return i===-1?99:i;};
    MENU.forEach(function(m){   /* あとから増えた項目（面談）のカードを足す */
      if(m.id!=='dashboard'&&!FUNC_LIST.some(function(f){return f.id===m.id;}))FUNC_LIST.push({id:m.id,icon:m.icon,name:m.name,desc:'',minRole:null,url:m.url});
    });
    FUNC_LIST.sort(function(a,b){return at(a)-at(b);});
    FUNC_LIST.forEach(function(f){const m=MENU.find(function(x){return x.id===f.id;});if(m){f.name=m.name;f.icon=m.icon;}});
  }
  /* まだ出さない項目は、ホームのカードにも出さない */
  if(typeof FUNC_LIST!=='undefined'&&typeof renderDashboard==='function'){
    const cards=FUNC_LIST.slice(),drawHome=window.renderDashboard;
    window.renderDashboard=function(){
      const shown=cards.filter(function(f){
        const m=MENU.find(function(x){return x.id===f.id;});
        return !m||!m.openFrom||canSee(m,ME?ME.position:null);
      });
      FUNC_LIST.splice.apply(FUNC_LIST,[0,FUNC_LIST.length].concat(shown));
      drawHome.apply(this,arguments);
    };
  }
  /* ほかの画面のメニューから「カリキュラム進捗」「人材マスター」を押して来たとき、その画面を開く */
  let want=new URLSearchParams(location.search).get('page');
  const openWanted=function(){
    const w=want;want=null;
    if(!w)return;
    history.replaceState(null,'',location.pathname);
    if(!ME||!document.getElementById('page-'+w))return;
    if(w==='staff'&&!canEditStaff())return;
    showPage(w);
    showActive(bar);
  };
  const original=window.applyAuth;
  window.applyAuth=function(){
    original.apply(this,arguments);
    /* 会議報告は、ログインしていれば誰でも開ける（ホームのカードと同じ） */
    const meeting=document.getElementById('tab-meeting');
    if(meeting)meeting.style.display=ME?'':'none';
    MENU.forEach(function(m){
      const b=m.openFrom?bar.querySelector('[data-menu="'+m.id+'"]'):null;
      if(b)b.style.display=canSee(m,ME?ME.position:null)?'':'none';
    });
    if(ME)savePosition(ME.id,ME.position);
    if(want)setTimeout(openWanted,0);
    /* 開いた直後はどの項目も光っていないので、ホームを光らせる */
    if(!document.querySelector('.nav-tab.active')){const h=document.getElementById('tab-dashboard');if(h)h.classList.add('active');}
  };
  /* 読み込みが先に終わっていたときは、ここで描き直す */
  if(document.getElementById('loading').style.display==='none'){window.applyAuth();renderDashboard();}
}
if(isHome)document.addEventListener('DOMContentLoaded',setupHome);
else document.addEventListener('DOMContentLoaded',setupPage);
})();
