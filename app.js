/* NEXUS 企业运营中台 — 交互逻辑（纯前端原型，数据为本地确定性生成） */
(function(){
'use strict';

/* ---------------- utils ---------------- */
const $ = id => document.getElementById(id);
const qsa = (s, r) => Array.prototype.slice.call((typeof r==='string'?document.querySelector(r):(r||document)).querySelectorAll(s));
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic = (n, z) => '<svg width="'+(z||16)+'" height="'+(z||16)+'"><use href="#i-'+n+'"/></svg>';
const nf = n => Math.round(n).toLocaleString('zh-CN');
const money = n => '¥ ' + nf(n);
const wan = n => (n/10000).toFixed(1);
const pad = n => String(n).padStart(2,'0');
const NOW = new Date();
const dstr = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const tstr = d => dstr(d)+' '+pad(d.getHours())+':'+pad(d.getMinutes());
const ago = (n,h) => { const d=new Date(NOW); d.setDate(d.getDate()-n); d.setHours(h||(9+(n*3)%9), (n*7)%60, 0, 0); return d; };

/* ---------------- constants ---------------- */
const NAV = [
  {g:'工作空间', items:[
    {id:'dash', label:'总览驾驶舱', icon:'grid', perm:'dash'},
    {id:'approval', label:'审批中心', icon:'check-circle', perm:'approval', badge:'pending'},
    {id:'ledger', label:'业务台账', icon:'table', perm:'ledger'}]},
  {g:'管理与配置', items:[
    {id:'team', label:'团队与权限', icon:'users', perm:'team'},
    {id:'audit', label:'审计日志', icon:'history', perm:'audit'},
    {id:'settings', label:'偏好设置', icon:'settings', perm:'settings'}]}
];
const VIEWS = {dash:'总览驾驶舱',approval:'审批中心',ledger:'业务台账',team:'团队与权限',audit:'审计日志',settings:'偏好设置'};
const PERMS = ['查看驾驶舱','查看审批','执行审批','查看台账','编辑台账','导出数据','管理团队','查看审计'];
const ROLES = [
  {id:'admin', name:'超级管理员', short:'超管', color:'#6366f1', people:1, desc:'拥有全部模块与操作权限，可管理角色、审计与系统配置。', p:[1,1,1,1,1,1,1,1]},
  {id:'manager', name:'部门经理', short:'经理', color:'#0ea5e9', people:3, desc:'查看本部门驾驶舱与台账，处理下属提交的审批申请。', p:[1,1,1,1,1,1,0,0]},
  {id:'finance', name:'财务专员', short:'财务', color:'#f59e0b', people:2, desc:'负责金额复核、台账导出与回款核对，不参与团队管理。', p:[1,1,1,1,0,1,0,1]},
  {id:'staff', name:'普通员工', short:'员工', color:'#10b981', people:4, desc:'仅可查看驾驶概览、提交申请和查看自己相关的记录。', p:[1,1,0,1,0,0,0,0]}
];
const DEPTS = ['华东大区','华北大区','华南大区','西南大区','海外事业部'];
const CHANNELS = ['直销','渠道代理','线上商城','战略合作','老客续约'];
const CH_COLORS = ['var(--brand)','var(--cyan)','var(--teal)','var(--amber)','var(--pink)'];
const PEOPLE = ['陈亦舟','林知夏','周予安','沈墨','许清和','苏念','江砚','陆星野','温言','顾行舟'];
const CUSTOMERS = ['远景科技','恒越集团','星海数科','中汇实业','启明网络','蓝川智能','云枢信息','嘉禾医疗','拓维物流','安泰能源','知行教育','澜图文化','卓远电子','锦程建筑','博联金融','禾木生物','天工智造','南屿传媒','正衡咨询','辰光零售'];
const PROJECTS = ['企业版年度授权','数据中台建设','运维服务年费','定制化开发','云资源扩容','安全合规咨询','BI 分析平台','系统集成实施','信创迁移改造','智能客服升级'];
const AP_TYPES = ['费用报销','采购申请','请假申请','合同审批','用章申请','差旅申请'];
const AP_TITLES = ['Q4 客户拜访差旅报销','研发测试服务器采购','年度团建费用申请','华东区渠道合同签署','数据平台二期采购','秋季招聘预算申请','客户现场支持差旅','办公设备更新申请','品牌合作协议用章','云资源续费申请'];
const ORDER_ST = ['执行中','待启动','已交付','已验收','已暂停'];
const LOG_ACTS = ['通过审批','驳回申请','新增合同','导出数据','修改权限','登录系统','更新记录','提交申请'];
const REASONS = ['业务拓展需要，已附报价单与预算说明。','按季度计划执行，相关材料见附件。','客户要求提前交付，需加急处理。','常规流程续签，条款与上一周期一致。','补充上期未覆盖的实施范围，金额在预算内。'];

/* ---------------- state ---------------- */
const PREF_KEY = 'nexus-pref-v1';
let pref = {theme:'light', compact:false, anim:true, collapsed:false, pageSize:8};
try{ Object.assign(pref, JSON.parse(localStorage.getItem(PREF_KEY)||'{}')); }catch(e){}
const savePref = () => { try{ localStorage.setItem(PREF_KEY, JSON.stringify(pref)); }catch(e){} };
let S = {
  view:'dash', role:'admin',
  ap:{q:'',st:'all',type:'',sort:'date',dir:'desc',page:1},
  ld:{q:'',status:'',dept:'',sort:'date',dir:'desc',page:1,sel:new Set()},
  au:{q:'',type:'',page:1},
  trend:7, matrixRole:'admin'
};
let D = null;

/* ---------------- API（真实持久化后端） ---------------- */
async function api(path, method, body){
  const opt={method:method||'GET',headers:{}};
  if(body!==undefined){ opt.headers['Content-Type']='application/json'; opt.body=JSON.stringify(body); }
  const r=await fetch(path,opt);
  if(!r.ok) throw new Error('HTTP '+r.status);
  return r.json();
}
async function mutate(path,method,body,msg,type){
  await api(path,method,body); await reload(); renderAll(); if(msg) toast(msg,type);
}
async function reload(){ D=await api('/api/bootstrap'); derive(); }
/* 图表数据全部由数据库里的订单派生，不写死种子 */
function derive(){
  const ch={}, dp={}, t30=[], t12=[], m30={}, m12={};
  CHANNELS.forEach((c,i)=>ch[c]={name:c,value:0,color:CH_COLORS[i]});
  DEPTS.forEach(d=>dp[d]={name:d,value:0});
  for(let i=29;i>=0;i--){
    const d=new Date(NOW); d.setDate(d.getDate()-i);
    const it={label:pad(d.getMonth()+1)+'-'+pad(d.getDate()),key:dstr(d),rev:0,orders:0};
    t30.push(it); m30[it.key]=it;
  }
  for(let i=11;i>=0;i--){
    const d=new Date(NOW.getFullYear(),NOW.getMonth()-i,1);
    const it={label:(d.getMonth()+1)+'月',key:d.getFullYear()+'-'+pad(d.getMonth()+1),rev:0,orders:0};
    t12.push(it); m12[it.key]=it;
  }
  D.orders.forEach(o=>{
    const p=String(o.date).split('-'), dt=new Date(+p[0],+p[1]-1,+p[2]);
    const k30=dstr(dt), k12=dt.getFullYear()+'-'+pad(dt.getMonth()+1);
    if(m30[k30]){m30[k30].rev+=o.amount;m30[k30].orders++;}
    if(m12[k12]){m12[k12].rev+=o.amount;m12[k12].orders++;}
    if(ch[o.channel]) ch[o.channel].value+=o.amount;
    if(dp[o.dept]) dp[o.dept].value+=Math.round(o.amount/10000);
  });
  D.trend30=t30; D.trend12=t12;
  D.channels=CHANNELS.map(c=>ch[c]); D.depts=DEPTS.map(d=>dp[d]);
}

/* ---------------- data（种子已迁移到后端 server.py） ---------------- */
/* ---------------- shell ---------------- */
const PERM_ALIAS={dash:'查看驾驶舱',approval:'查看审批',ledger:'查看台账',team:'管理团队',audit:'查看审计',settings:'查看驾驶舱'};
function can(p){ const r=ROLES.find(x=>x.id===S.role); return !!r.p[PERMS.indexOf(PERM_ALIAS[p]||p)]; }
function role(){ return ROLES.find(x=>x.id===S.role); }
function renderNav(){
  let h='';
  NAV.forEach(g=>{
    const items=g.items.filter(it=>can(it.perm));
    if(!items.length) return;
    h+='<div class="nav-label">'+g.g+'</div>';
    items.forEach(it=>{
      const c = it.badge==='pending' ? D.approvals.filter(a=>a.status==='pending').length : 0;
      h+='<button class="nav-item '+(S.view===it.id?'on':'')+'" data-go="'+it.id+'">'+ic(it.icon,17)+'<span>'+it.label+'</span>'+(c?'<span class="count">'+c+'</span>':'')+'</button>';
    });
  });
  $('nav').innerHTML=h;
  qsa('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
}
function renderRoleSelect(){
  $('roleSelect').innerHTML=ROLES.map(r=>'<option value="'+r.id+'"'+(r.id===S.role?' selected':'')+'>'+r.name+'</option>').join('');
  const r=role();
  $('sideRole').textContent=r.name; $('sideAvatar').textContent='陈'; $('topAvatar').textContent='陈';
}
function setRole(id){
  S.role=id; renderRoleSelect(); renderNav();
  if(!can(VIEW_PERM[S.view])) go('dash');
  renderAll();
  $('approvalNotice').textContent = id==='admin'
    ? '当前为超级管理员视角，可处理全部审批。切换角色后可见范围与操作权限会同步变化。'
    : '当前为'+role().name+'视角：菜单、可见数据与可执行操作已按角色权限收敛。';
  toast('已切换为「'+role().name+'」视角','info');
}
const VIEW_PERM={dash:'查看驾驶舱',approval:'查看审批',ledger:'查看台账',team:'管理团队',audit:'查看审计',settings:'查看驾驶舱'};
function go(v){
  if(!VIEWS[v]||!can(VIEW_PERM[v])){ toast('当前角色无权访问该模块','err'); return; }
  S.view=v;
  qsa('.view').forEach(x=>x.classList.toggle('on', x.id==='v-'+v));
  $('crumb').textContent=VIEWS[v];
  renderNav();
  $('content').scrollTop=0;
  document.body.classList.remove('mobile-nav');
  if(v==='approval') renderApprovals();
  if(v==='ledger') renderLedger();
  if(v==='team') renderTeam();
  if(v==='audit') renderAudit();
  if(v==='settings') renderSettings();
  if(v==='dash') renderDash();
}
function setTheme(t){
  pref.theme=t; savePref(); document.body.dataset.theme=t;
  $('themeBtn').innerHTML=ic(t==='dark'?'sun':'moon',17);
  drawTrend(); drawDonut(); renderKpis();
}
function applyPref(){
  document.body.dataset.theme=pref.theme;
  $('themeBtn').innerHTML=ic(pref.theme==='dark'?'sun':'moon',17);
  document.body.classList.toggle('compact',pref.compact);
  document.body.classList.toggle('no-anim',!pref.anim);
  document.body.classList.toggle('collapsed',pref.collapsed);
  $('collapseBtn').innerHTML=ic(pref.collapsed?'chev-right':'chev-left',16)+'<span>'+(pref.collapsed?'展开侧栏':'收起侧栏')+'</span>';
}

/* ---------------- charts ---------------- */
function spark(vals,color){
  const w=106,h=44,mx=Math.max.apply(null,vals),mn=Math.min.apply(null,vals),rg=(mx-mn)||1;
  const pts=vals.map((v,i)=>[i/(vals.length-1)*w, h-4-((v-mn)/rg)*(h-12)]);
  const line=pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  return '<svg class="spark" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none"><polyline points="'+line+'" fill="none" stroke="'+color+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'+
    '<polygon points="0,'+h+' '+line+' '+w+','+h+'" fill="'+color+'" opacity=".09"/></svg>';
}
function drawTrend(){
  const range=S.trend;
  const src = range===12 ? D.trend12 : (range===30 ? D.trend30 : D.trend30.slice(-7));
  const W=620,H=224,l=48,r=14,t=12,b=28, iw=W-l-r, ih=H-t-b;
  const maxR=Math.max.apply(null,src.map(d=>d.rev)), maxO=Math.max.apply(null,src.map(d=>d.orders));
  const step=iw/src.length, bw=Math.max(3,Math.min(15,step*.42));
  let h='<svg class="chart-svg" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" style="height:224px">';
  h+='<defs><linearGradient id="areaG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--brand)" stop-opacity=".26"/><stop offset="100%" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs>';
  for(let i=0;i<=4;i++){
    const y=t+ih/4*i;
    h+='<line class="grid-l" x1="'+l+'" y1="'+y+'" x2="'+(W-r)+'" y2="'+y+'"/>';
    h+='<text class="axis-t" x="'+(l-8)+'" y="'+(y+3)+'" text-anchor="end">'+nf(maxR/10000*(4-i)/4)+'</text>';
  }
  src.forEach((d,i)=>{
    const x=l+step*i+step/2, bh=(d.orders/maxO)*ih*.62, y=t+ih-bh;
    h+='<rect x="'+(x-bw/2).toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+bh.toFixed(1)+'" rx="2.5" fill="var(--cyan)" opacity=".28"/>';
  });
  const pts=src.map((d,i)=>[l+step*i+step/2, t+ih-(d.rev/maxR)*ih*.88]);
  const line=pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  h+='<polygon points="'+l+','+(t+ih)+' '+line+' '+(W-r)+','+(t+ih)+'" fill="url(#areaG)"/>';
  h+='<polyline points="'+line+'" fill="none" stroke="var(--brand)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
  pts.forEach((p,i)=>{ if(src.length<=12||i%Math.ceil(src.length/8)===0) h+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="3" fill="var(--surface)" stroke="var(--brand)" stroke-width="2"/>'; });
  const every=Math.ceil(src.length/7);
  src.forEach((d,i)=>{ if(i%every===0||i===src.length-1){ const x=l+step*i+step/2; h+='<text class="axis-t" x="'+x.toFixed(1)+'" y="'+(H-6)+'" text-anchor="middle">'+d.label+'</text>'; } });
  src.forEach((d,i)=>{ h+='<rect class="hit" data-i="'+i+'" x="'+(l+step*i).toFixed(1)+'" y="'+t+'" width="'+step.toFixed(1)+'" height="'+ih+'" fill="transparent" style="cursor:crosshair"/>'; });
  h+='</svg>';
  $('trendChart').innerHTML='<div class="chart-tip" id="trendTip"></div>'+h;
  const tip=$('trendTip');
  qsa('.hit',$('trendChart')).forEach(el=>{
    el.onmousemove=ev=>{
      const d=src[+el.dataset.i], box=$('trendChart').getBoundingClientRect();
      const sx=box.width/W, sy=box.height/H;
      tip.style.left=((+el.getAttribute('x')+step/2)*sx)+'px';
      tip.style.top=((t+ih-(d.rev/maxR)*ih*.88)*sy)+'px';
      tip.innerHTML=esc(d.label)+' · 营收 '+wan(d.rev)+' 万 · 订单 '+d.orders+' 笔';
      tip.classList.add('show');
    };
    el.onmouseleave=()=>tip.classList.remove('show');
  });
}
function drawDonut(){
  const data=D.channels, total=data.reduce((s,x)=>s+x.value,0), C=2*Math.PI*58;
  let off=0,h='<svg width="160" height="160" viewBox="0 0 160 160">';
  h+='<circle cx="80" cy="80" r="58" fill="none" stroke="var(--surface-3)" stroke-width="19"/>';
  data.forEach(d=>{
    const len=d.value/total*C;
    h+='<circle cx="80" cy="80" r="58" fill="none" stroke="'+d.color+'" stroke-width="19" stroke-linecap="butt" stroke-dasharray="'+len.toFixed(2)+' '+(C-len).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'" transform="rotate(-90 80 80)"><title>'+esc(d.name)+' '+wan(d.value)+' 万</title></circle>';
    off+=len;
  });
  h+='<text x="80" y="75" text-anchor="middle" fill="var(--text-3)" font-size="10">合同总额</text>';
  h+='<text x="80" y="94" text-anchor="middle" fill="var(--text)" font-size="17" font-weight="700">'+wan(total)+' 万</text></svg>';
  $('donut').innerHTML=h;
  $('donutLegend').innerHTML=data.map(d=>'<div class="dl-row"><i style="background:'+d.color+'"></i><span>'+d.name+'</span><b>'+Math.round(d.value/total*100)+'%</b></div>').join('');
}
function hbars(el,rows,colorFn){
  const mx=Math.max.apply(null,rows.map(r=>r.value))||1;
  el.innerHTML=rows.map((r,i)=>'<div class="hbar"><span class="t" title="'+esc(r.label)+'">'+esc(r.label)+'</span>'+
    '<span class="track"><i style="width:'+(r.value/mx*100).toFixed(1)+'%;background:'+(typeof colorFn==='function'?colorFn(r,i):colorFn)+'"></i></span>'+
    '<span class="v">'+esc(r.val)+'</span></div>').join('');
}

/* ---------------- dashboard ---------------- */
function renderKpis(){
  const pending=D.approvals.filter(a=>a.status==='pending').length;
  const ym=dstr(NOW).slice(0,7);
  const month=D.orders.filter(o=>String(o.date).slice(0,7)===ym);
  const total=month.reduce((s,o)=>s+o.amount,0)||D.orders.slice(0,20).reduce((s,o)=>s+o.amount,0);
  const cards=[
    {l:'本月合同额',v:'¥ '+wan(total)+' 万',ic:'wallet',d:'+12.8%',up:true,sp:[22,28,25,34,31,39,36,44],c:'var(--brand)'},
    {l:'待处理审批',v:pending,ic:'check-circle',d:'较昨日 +3',up:false,sp:[9,11,10,13,12,14,13,pending],c:'var(--amber)'},
    {l:'活跃客户',v:nf(1284),ic:'users',d:'+6.4%',up:true,sp:[30,32,31,36,38,40,42,46],c:'var(--cyan)'},
    {l:'目标达成率',v:'87.6%',ic:'activity',d:'+4.2%',up:true,sp:[52,55,58,61,60,68,74,80],c:'var(--green)'}
  ];
  $('kpis').innerHTML=cards.map((c,i)=>'<div class="card kpi" style="animation:fade .4s '+(i*60)+'ms both">'+
    '<div class="kpi-top"><span class="kpi-label">'+c.l+'</span><span class="kpi-ico" style="color:'+c.c+';background:color-mix(in srgb,'+c.c+' 12%,transparent)">'+ic(c.ic,15)+'</span></div>'+
    '<div class="kpi-num tnum">'+c.v+'</div><div class="kpi-foot"><span class="delta '+(c.up?'':'down')+'">'+(c.up?'▲':'▼')+' '+c.d+'</span><span>较上期</span></div>'+
    spark(c.sp,c.c)+'</div>').join('');
  $('hs1').textContent='¥ '+wan(total)+' 万';
  $('hs2').textContent=nf(1284);
  $('hs3').textContent='87.6%';
}
function renderDash(){
  const hour=NOW.getHours();
  $('heroTitle').textContent=(hour<11?'早上好':hour<18?'下午好':'晚上好')+'，陈亦舟';
  $('heroSub').textContent='今天是 '+NOW.getFullYear()+' 年 '+(NOW.getMonth()+1)+' 月 '+NOW.getDate()+' 日 · 系统运行正常，'+D.approvals.filter(a=>a.status==='pending').length+' 项审批等待处理';
  renderKpis(); drawTrend(); drawDonut();
  const pend=D.approvals.filter(a=>a.status==='pending').slice(0,4);
  $('dashApprovals').innerHTML=pend.length?pend.map(a=>'<div class="tl-item" data-ap="'+a.id+'" style="cursor:pointer">'+
    '<div class="tl-ico" style="color:var(--amber);background:color-mix(in srgb,var(--amber) 13%,transparent)">'+ic('file',14)+'</div>'+
    '<div class="tl-main"><b>'+esc(a.title)+'</b><p>'+esc(a.applicant)+' · '+esc(a.type)+' · '+money(a.amount)+'</p></div>'+
    '<span class="tag warn"><i></i>待审批</span></div>').join(''):'<div class="empty">暂无待审批事项</div>';
  qsa('[data-ap]',$('dashApprovals')).forEach(el=>el.onclick=()=>openApproval(el.dataset.ap));
  hbars($('deptBars'), D.depts.map(d=>({label:d.name,value:d.value,val:nf(d.value)})), (r,i)=>CH_COLORS[i%5]);
  $('dashTimeline').innerHTML=D.logs.slice(0,6).map(l=>'<div class="tl-item"><div class="tl-ico">'+ic(l.act.indexOf('审批')>=0||l.act.indexOf('驳回')>=0?'check-circle':(l.act.indexOf('导出')>=0?'download':'activity'),14)+'</div>'+
    '<div class="tl-main"><b>'+esc(l.actor)+' · '+esc(l.act)+'</b><p>'+esc(l.target)+' · '+esc(l.ip)+'</p></div><span class="tl-time">'+esc(l.time.slice(5))+'</span></div>').join('');
  const hs=[{l:'API 可用性',v:'99.98%',p:99.98,c:'var(--green)'},{l:'平均响应',v:'86 ms',p:88,c:'var(--brand)'},
    {l:'数据同步',v:'2 分钟前',p:96,c:'var(--cyan)'},{l:'任务队列',v:'0 待处理',p:100,c:'var(--teal)'}];
  $('health').innerHTML=hs.map(x=>'<div style="margin-bottom:14px"><div class="row" style="justify-content:space-between;margin-bottom:6px"><span style="font-size:12px;color:var(--text-2)">'+x.l+'</span><b class="tnum" style="font-size:12.5px">'+x.v+'</b></div>'+
    '<div class="track"><i style="width:'+x.p+'%;background:'+x.c+'"></i></div></div>').join('')+
    '<div class="notice" style="margin:4px 0 0">'+ic('shield',15)+'<span>所有服务节点运行正常，最近一次巡检于今日 01:00 完成。</span></div>';
}

/* ---------------- approvals ---------------- */
function tagOf(st){ return {pending:'<span class="tag warn"><i></i>待审批</span>',approved:'<span class="tag ok"><i></i>已通过</span>',rejected:'<span class="tag err"><i></i>已驳回</span>'}[st]; }
function apFiltered(){
  const q=S.ap.q.trim().toLowerCase();
  let a=D.approvals.filter(x=>(S.ap.st==='all'||x.status===S.ap.st)&&(!S.ap.type||x.type===S.ap.type)&&
    (!q||(x.title+x.id+x.applicant+x.type).toLowerCase().includes(q)));
  const k=S.ap.sort, dir=S.ap.dir==='asc'?1:-1;
  a.sort((x,y)=>(k==='amount'?x.amount-y.amount:x.ts-y.ts)*dir);
  return a;
}
function renderApprovals(){
  const a=apFiltered(), ps=pref.pageSize, pages=Math.max(1,Math.ceil(a.length/ps));
  S.ap.page=Math.min(S.ap.page,pages);
  const rows=a.slice((S.ap.page-1)*ps,S.ap.page*ps);
  $('apBody').innerHTML=rows.length?rows.map(x=>'<tr data-ap="'+x.id+'" style="cursor:pointer">'+
    '<td class="mono" style="color:var(--text-3);font-size:11.5px">'+x.id+'</td>'+
    '<td class="nm">'+esc(x.title)+(x.urgency?' <span class="tag err" style="margin-left:4px"><i></i>加急</span>':'')+'<div class="sub">'+esc(x.dept)+'</div></td>'+
    '<td><span class="tag mute">'+esc(x.type)+'</span></td><td>'+esc(x.applicant)+'</td>'+
    '<td class="mono tnum">'+money(x.amount)+'</td><td class="mono" style="font-size:11.5px">'+esc(x.date)+'</td>'+
    '<td>'+tagOf(x.status)+'</td><td>'+ic('chev-right',14)+'</td></tr>').join(''):
    '<tr><td colspan="8"><div class="empty">'+ic('search',34)+'没有符合条件的申请</div></td></tr>';
  qsa('[data-ap]',$('apBody')).forEach(tr=>tr.onclick=()=>openApproval(tr.dataset.ap));
  $('apCount').textContent='共 '+a.length+' 条申请';
  pager('apPager','apPagerInfo',a.length,S.ap.page,pages,n=>{S.ap.page=n;renderApprovals();});
}
function openApproval(id){
  const a=D.approvals.find(x=>x.id===id); if(!a) return;
  $('drawerHead').innerHTML='<div style="flex:1"><div class="row" style="gap:7px;margin-bottom:5px"><span class="tag brand">'+esc(a.type)+'</span>'+tagOf(a.status)+'</div>'+
    '<h3>'+esc(a.title)+'</h3><span class="muted mono" style="font-size:11.5px">'+a.id+'</span></div><button class="icon-btn" data-close>'+ic('close',17)+'</button>';
  const st=a.status;
  const steps=[
    {t:'提交申请',s:a.applicant+' · '+a.date,d:'done'},
    {t:'部门经理审批',s:st==='pending'?'等待处理':'已完成',d:st==='pending'?'cur':(st==='rejected'?'rej':'done')},
    {t:'财务复核',s:st==='approved'?'已完成':'—',d:st==='approved'?'done':''},
    {t:'流程结束',s:st==='approved'?'归档完成':(st==='rejected'?'已驳回':'—'),d:st==='approved'?'done':''}
  ];
  $('drawerBody').innerHTML=
    '<div class="kv"><label>申请人</label><div>'+esc(a.applicant)+' · '+esc(a.dept)+'</div></div>'+
    '<div class="kv"><label>申请金额</label><div style="font-size:17px;font-weight:700" class="tnum">'+money(a.amount)+'</div></div>'+
    '<div class="kv"><label>提交时间</label><div class="mono">'+esc(a.date)+'</div></div>'+
    '<div class="kv"><label>申请事由</label><div style="color:var(--text-2);line-height:1.7">'+esc(a.reason)+'</div></div>'+
    '<div class="kv"><label>附件</label><div>'+(a.files?a.files+' 个文件 · <span style="color:var(--brand)">报价单.pdf</span>、<span style="color:var(--brand)">预算明细.xlsx</span>':'无附件')+'</div></div>'+
    '<div class="divider"></div><div style="font-size:12.5px;font-weight:600;margin-bottom:12px">审批流程</div>'+
    '<div class="steps">'+steps.map(s=>'<div class="step '+s.d+'"><span class="step-dot">'+(s.d==='done'?'✓':(s.d==='rej'?'×':(s.d==='cur'?'•':'')))+'</span><div><b>'+s.t+'</b><span>'+s.s+'</span></div></div>').join('')+'</div>';
  const ok=st==='pending'&&can('执行审批');
  $('drawerFoot').innerHTML='<button class="btn" data-close>关闭</button>'+
    (st==='pending'?'<button class="btn danger" id="btnReject" '+(ok?'':'disabled')+'>'+ic('x',15)+'驳回</button>'+
      '<button class="btn primary" id="btnApprove" '+(ok?'':'disabled')+'>'+ic('check',15)+'通过</button>':
      '<span class="muted" style="align-self:center;font-size:11.5px">该申请已处理完毕</span>')+
    (!ok&&st==='pending'?'<span class="muted" style="align-self:center;font-size:11px">当前角色无审批权限</span>':'');
  const decide=async pass=>{ closeOverlay();
    try{ await mutate('/api/approvals/'+a.id+'/decision','POST',{decision:pass?'approved':'rejected',actor:'陈亦舟'},
      (pass?'已通过':'已驳回')+'「'+a.title+'」',pass?'ok':'err'); }
    catch(e){ toast('操作失败：'+e.message,'err'); } };
  if(ok){ $('btnApprove').onclick=()=>decide(true); $('btnReject').onclick=()=>decide(false); }
  showOverlay('ovDrawer');
}

/* ---------------- ledger ---------------- */
function ldFiltered(){
  const q=S.ld.q.trim().toLowerCase();
  let a=D.orders.filter(x=>(!S.ld.status||x.status===S.ld.status)&&(!S.ld.dept||x.dept===S.ld.dept)&&
    (!q||(x.id+x.customer+x.project+x.owner).toLowerCase().includes(q)));
  const k=S.ld.sort, dir=S.ld.dir==='asc'?1:-1;
  a.sort((x,y)=>(k==='amount'?x.amount-y.amount:k==='id'?x.id.localeCompare(y.id):x.ts-y.ts)*dir);
  return a;
}
function renderLedger(){
  const a=ldFiltered(), ps=pref.pageSize, pages=Math.max(1,Math.ceil(a.length/ps));
  S.ld.page=Math.min(S.ld.page,pages);
  const rows=a.slice((S.ld.page-1)*ps,S.ld.page*ps);
  const sum=a.reduce((s,x)=>s+x.amount,0);
  $('ledgerStats').innerHTML='<div><b>'+a.length+'</b>筛选结果</div><div><b>¥ '+wan(sum)+' 万</b>合同总额</div>'+
    '<div><b>'+new Set(a.map(x=>x.customer)).size+'</b>涉及客户</div><div><b>'+a.filter(x=>x.status==='执行中').length+'</b>执行中</div>';
  $('ldBody').innerHTML=rows.length?rows.map(x=>'<tr data-ld="'+x.id+'">'+
    '<td><span class="ck '+(S.ld.sel.has(x.id)?'on':'')+'" data-ck="'+x.id+'"></span></td>'+
    '<td class="mono" style="color:var(--brand);font-size:11.5px;font-weight:600">'+x.id+'</td>'+
    '<td class="nm">'+esc(x.customer)+'<div class="sub">'+esc(x.project)+'</div></td>'+
    '<td>'+esc(x.dept)+'</td><td class="mono tnum">'+money(x.amount)+'</td><td>'+esc(x.owner)+'</td>'+
    '<td class="mono" style="font-size:11.5px">'+esc(x.date)+'</td>'+
    '<td><span class="tag '+(x.status==='执行中'?'info':x.status==='已验收'||x.status==='已交付'?'ok':x.status==='已暂停'?'err':'mute')+'"><i></i>'+x.status+'</span></td></tr>').join(''):
    '<tr><td colspan="8"><div class="empty">'+ic('search',34)+'没有匹配的记录</div></td></tr>';
  qsa('[data-ld]',$('ldBody')).forEach(tr=>tr.onclick=e=>{ if(e.target.dataset.ck) return; openOrder(tr.dataset.ld); });
  qsa('[data-ck]',$('ldBody')).forEach(c=>c.onclick=e=>{ e.stopPropagation(); const id=c.dataset.ck;
    S.ld.sel.has(id)?S.ld.sel.delete(id):S.ld.sel.add(id); renderLedger(); });
  $('ldAll').classList.toggle('on', rows.length>0&&rows.every(x=>S.ld.sel.has(x.id)));
  const n=S.ld.sel.size;
  $('bulkBar').style.display=n?'flex':'none';
  $('bulkBar').innerHTML=n?'<span class="tag brand"><i></i>已选 '+n+' 项</span><button class="btn sm" id="bulkExport">'+ic('download',13)+'导出所选</button>'+
    '<button class="btn sm" id="bulkDone">'+ic('check',13)+'标记已交付</button><button class="btn sm ghost" id="bulkClear">取消选择</button>':'';
  if(n){
    $('bulkExport').onclick=()=>exportCSV(D.orders.filter(x=>S.ld.sel.has(x.id)),'所选订单');
    $('bulkDone').onclick=async()=>{ const ids=Array.from(S.ld.sel); S.ld.sel.clear();
      await mutate('/api/orders/bulk','POST',{ids:ids,status:'已交付'},'已标记 '+n+' 条记录为已交付'); };
    $('bulkClear').onclick=()=>{S.ld.sel.clear();renderLedger();};
  }
  pager('ldPager','ldPagerInfo',a.length,S.ld.page,pages,n=>{S.ld.page=n;renderLedger();});
  qsa('thead th.sortable',$('v-ledger')).forEach(th=>{th.classList.toggle('sorted',th.dataset.sort===S.ld.sort);
    th.querySelector('.arw').textContent=th.dataset.sort===S.ld.sort?(S.ld.dir==='asc'?'↑':'↓'):'↕';});
}
function openOrder(id){
  const x=D.orders.find(o=>o.id===id); if(!x) return;
  $('drawerHead').innerHTML='<div style="flex:1"><div class="row" style="gap:7px;margin-bottom:5px"><span class="tag brand">业务台账</span><span class="tag mute">'+esc(x.channel)+'</span></div>'+
    '<h3>'+esc(x.customer)+'</h3><span class="muted mono" style="font-size:11.5px">'+x.id+'</span></div><button class="icon-btn" data-close>'+ic('close',17)+'</button>';
  $('drawerBody').innerHTML='<div style="font-size:22px;font-weight:700;letter-spacing:-.6px;margin-bottom:16px" class="tnum">'+money(x.amount)+'</div>'+
    '<div class="kv"><label>项目</label><div>'+esc(x.project)+'</div></div>'+
    '<div class="kv"><label>归属部门</label><div>'+esc(x.dept)+'</div></div>'+
    '<div class="kv"><label>负责人</label><div>'+esc(x.owner)+'</div></div>'+
    '<div class="kv"><label>签约日期</label><div class="mono">'+esc(x.date)+'</div></div>'+
    '<div class="kv"><label>当前状态</label><div><span class="tag info"><i></i>'+esc(x.status)+'</span></div></div>'+
    '<div class="divider"></div><div style="font-size:12.5px;font-weight:600;margin-bottom:12px">履约节点</div>'+
    '<div class="steps">'+['合同签订','首付款到账','实施交付','验收归档'].map((s,i)=>{
      const done=i<=(x.status==='已验收'?3:x.status==='已交付'?2:x.status==='执行中'?1:0);
      return '<div class="step '+(done?'done':'')+'"><span class="step-dot">'+(done?'✓':'')+'</span><div><b>'+s+'</b><span>'+(done?'已完成':'待进行')+'</span></div></div>';}).join('')+'</div>';
  $('drawerFoot').innerHTML='<button class="btn" data-close>关闭</button>'+(can('编辑台账')?'<button class="btn primary" id="editOrder">'+ic('edit',15)+'更新状态</button>':'');
  if(can('编辑台账')) $('editOrder').onclick=async()=>{ const st=ORDER_ST[(ORDER_ST.indexOf(x.status)+1)%ORDER_ST.length];
    closeOverlay(); await mutate('/api/orders/'+x.id,'PATCH',{status:st},x.id+' 状态更新为「'+st+'」','info'); };
  showOverlay('ovDrawer');
}

/* ---------------- team ---------------- */
function renderTeam(){
  $('roleCards').innerHTML=ROLES.map(r=>'<div class="card role-card '+(S.matrixRole===r.id?'on':'')+'" data-role="'+r.id+'">'+
    '<div class="r-top"><div class="role-badge" style="background:'+r.color+'">'+r.short[0]+'</div><div><h4>'+r.name+'</h4><div class="r-sub">'+r.people+' 名成员 · '+r.p.filter(Boolean).length+' 项权限</div></div></div>'+
    '<p>'+esc(r.desc)+'</p></div>').join('');
  qsa('[data-role]',$('roleCards')).forEach(c=>c.onclick=()=>{S.matrixRole=c.dataset.role;renderTeam();});
  const cur=ROLES.find(r=>r.id===S.matrixRole);
  $('matrixTitle').textContent='权限矩阵 · '+cur.name;
  $('matrix').innerHTML='<thead><tr><th>权限项</th>'+ROLES.map(r=>'<th>'+r.name+'</th>').join('')+'</tr></thead><tbody>'+
    PERMS.map((p,i)=>'<tr><td>'+p+'</td>'+ROLES.map(r=>'<td style="color:'+(r.p[i]?'var(--green)':'var(--text-3)')+'">'+(r.p[i]?ic('check',15):'—')+'</td>').join('')+'</tr>').join('')+'</tbody>';
  $('memberCount').textContent=D.members.length+' 人';
  $('members').innerHTML=D.members.map(m=>{const r=ROLES.find(x=>x.id===m.role);
    return '<div class="tl-item"><div class="avatar" style="background:'+r.color+'">'+m.initial+'</div>'+
    '<div class="tl-main"><b>'+esc(m.name)+'</b><p>'+esc(m.dept)+'</p></div>'+
    '<span class="tag '+(m.status==='在职'?'ok':'warn')+'"><i></i>'+m.status+'</span>'+
    '<span class="tag mute" style="margin-left:6px">'+r.name+'</span></div>';}).join('');
}

/* ---------------- audit ---------------- */
function renderAudit(){
  const q=S.au.q.trim().toLowerCase();
  const a=D.logs.filter(l=>(!S.au.type||l.act===S.au.type)&&(!q||(l.actor+l.target+l.act).toLowerCase().includes(q)));
  const ps=pref.pageSize, pages=Math.max(1,Math.ceil(a.length/ps));
  S.au.page=Math.min(S.au.page,pages);
  const rows=a.slice((S.au.page-1)*ps,S.au.page*ps);
  const today=dstr(NOW);
  $('auditStats').innerHTML='<div><b>'+D.logs.length+'</b>日志总数</div><div><b>'+D.logs.filter(l=>l.time.slice(0,10)===today).length+'</b>今日操作</div>'+
    '<div><b>'+D.logs.filter(l=>l.act.indexOf('审批')>=0||l.act.indexOf('驳回')>=0).length+'</b>审批动作</div>'+
    '<div><b>'+D.logs.filter(l=>l.act==='导出数据').length+'</b>导出操作</div>';
  $('auditList').innerHTML=rows.length?rows.map(l=>'<div class="tl-item">'+
    '<div class="tl-ico" style="color:'+(l.act.indexOf('驳回')>=0?'var(--red)':l.act.indexOf('导出')>=0?'var(--cyan)':'var(--brand)')+'">'+ic('activity',14)+'</div>'+
    '<div class="tl-main"><b>'+esc(l.actor)+' · '+esc(l.act)+'</b><p>对象 '+esc(l.target)+' · 来源 '+esc(l.ip)+' · '+l.id+'</p></div>'+
    '<span class="tl-time">'+esc(l.time)+'</span></div>').join(''):'<div class="empty">没有匹配的日志</div>';
  $('auCount').textContent='共 '+a.length+' 条记录';
  pager('auPager','auPagerInfo',a.length,S.au.page,pages,n=>{S.au.page=n;renderAudit();});
}

/* ---------------- settings ---------------- */
function renderSettings(){
  const rows=[
    {k:'theme',t:'深色主题',s:'在低光环境下使用深色界面',on:pref.theme==='dark'},
    {k:'compact',t:'紧凑密度',s:'缩小表格行高与间距，一屏显示更多数据',on:pref.compact},
    {k:'anim',t:'界面动效',s:'入场动画、悬停过渡与提示动效',on:pref.anim},
    {k:'collapsed',t:'侧栏默认折叠',s:'以图标模式展示左侧导航',on:pref.collapsed}
  ];
  $('settingsList').innerHTML=rows.map(r=>'<div class="set-row"><div><b>'+r.t+'</b><span>'+r.s+'</span></div>'+
    '<div class="switch '+(r.on?'on':'')+'" data-set="'+r.k+'"></div></div>').join('')+
    '<div class="set-row"><div><b>每页条数</b><span>表格与日志分页大小</span></div><select class="select" id="setPage">'+
    [6,8,12,20].map(n=>'<option value="'+n+'"'+(n===pref.pageSize?' selected':'')+'>'+n+' 条 / 页</option>').join('')+'</select></div>';
  qsa('[data-set]').forEach(el=>el.onclick=()=>{
    const k=el.dataset.set;
    if(k==='theme') setTheme(pref.theme==='dark'?'light':'dark');
    else { pref[k]=!pref[k]; savePref(); applyPref(); }
    renderSettings(); toast('偏好已保存','info');
  });
  $('setPage').onchange=e=>{pref.pageSize=+e.target.value;savePref();renderAll();toast('分页大小已更新','info');};
}

/* ---------------- overlays / toast / palette / export ---------------- */
function showOverlay(id){ $(id).classList.add('show'); qsa('[data-close]').forEach(b=>b.onclick=closeOverlay); document.body.style.overflow='hidden'; }
function closeOverlay(){ qsa('.overlay').forEach(o=>o.classList.remove('show')); document.body.style.overflow=''; }
function toast(msg,type){
  const el=document.createElement('div'); el.className='toast '+(type==='err'?'err':type==='info'?'info':'');
  el.innerHTML=ic(type==='err'?'alert':type==='info'?'zap':'check',16)+'<span>'+esc(msg)+'</span>';
  $('toasts').appendChild(el);
  setTimeout(()=>{el.style.opacity='0';el.style.transform='translateX(20px)';setTimeout(()=>el.remove(),260);},2800);
}
function pager(btnId,infoId,total,page,pages,cb){
  $(infoId).textContent='共 '+total+' 条 · 第 '+page+' / '+pages+' 页';
  let h='<button class="pg" data-p="'+(page-1)+'" '+(page<=1?'disabled':'')+'>'+ic('chev-left',13)+'</button>';
  const st=Math.max(1,Math.min(page-2,pages-4)), en=Math.min(pages,st+4);
  for(let i=st;i<=en;i++) h+='<button class="pg '+(i===page?'on':'')+'" data-p="'+i+'">'+i+'</button>';
  h+='<button class="pg" data-p="'+(page+1)+'" '+(page>=pages?'disabled':'')+'>'+ic('chev-right',13)+'</button>';
  $(btnId).innerHTML=h;
  qsa('[data-p]',$(btnId)).forEach(b=>b.onclick=()=>{ if(!b.disabled) cb(+b.dataset.p); });
}
async function addLog(act,target){
  try{ await api('/api/logs','POST',{act:act,target:target}); await reload(); }
  catch(e){ toast('日志写入失败：'+e.message,'err'); }
}
async function exportCSV(rows,label){
  if(!rows.length){toast('没有可导出的数据','err');return;}
  const head=['订单号','客户','项目','部门','金额','负责人','签约日期','状态','渠道'];
  const cell=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  const csv='\uFEFF'+[head].concat(rows.map(x=>[x.id,x.customer,x.project,x.dept,x.amount,x.owner,x.date,x.status,x.channel]))
    .map(r=>r.map(cell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download='NEXUS_'+label+'_'+dstr(NOW)+'.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  await addLog('导出数据',label+' '+rows.length+' 条');
  toast('已导出 '+rows.length+' 条记录'); renderAudit();
}
function modal(title,body,foot){
  $('modalHead').innerHTML='<h3>'+esc(title)+'</h3><button class="icon-btn" data-close>'+ic('close',17)+'</button>';
  $('modalBody').innerHTML=body; $('modalFoot').innerHTML=foot; showOverlay('ovModal');
}
function formModal(kind){
  const isOrder=kind==='order';
  const body='<div class="field" id="f1"><label>'+(isOrder?'客户名称':'申请标题')+'</label><input class="input" id="fTitle" placeholder="'+(isOrder?'例如：远景科技':'例如：Q4 差旅报销')+'"><div class="err">此项不能为空</div></div>'+
    '<div class="field" id="f2"><label>金额（元）</label><input class="input" id="fAmount" type="number" placeholder="例如：128000"><div class="err">请输入大于 0 的金额</div></div>'+
    '<div class="grid g2" style="gap:0 12px"><div class="field"><label>'+(isOrder?'归属部门':'申请类型')+'</label><select class="select" id="fA">'+
      (isOrder?DEPTS:AP_TYPES).map(x=>'<option>'+x+'</option>').join('')+'</select></div>'+
    '<div class="field"><label>'+(isOrder?'项目':'申请人')+'</label>'+(isOrder?'<select class="select" id="fB">'+PROJECTS.map(x=>'<option>'+x+'</option>').join('')+'</select>':'<input class="input" id="fB" value="陈亦舟">')+'</div></div>'+
    (isOrder?'<div class="field"><label>状态</label><select class="select" id="fC">'+ORDER_ST.map(x=>'<option>'+x+'</option>').join('')+'</select></div>':
      '<div class="field"><label>申请事由</label><input class="input" id="fC" placeholder="简要说明用途"></div>');
  modal(isOrder?'新增合同记录':'新建申请',body,'<button class="btn" data-close>取消</button><button class="btn primary" id="fSubmit">'+ic('check',15)+'提交</button>');
  $('fSubmit').onclick=async()=>{
    const t=$('fTitle').value.trim(), am=+$('fAmount').value;
    $('f1').classList.toggle('invalid',!t); $('f2').classList.toggle('invalid',!(am>0));
    if(!t||!(am>0)) return;
    closeOverlay();
    try{
      if(isOrder){
        await mutate('/api/orders','POST',{customer:t,amount:am,dept:$('fA').value,
          project:$('fB').value,status:$('fC').value},'合同记录已新增'); go('ledger');
      }else{
        await mutate('/api/approvals','POST',{title:t,amount:am,type:$('fA').value,
          applicant:$('fB').value||'陈亦舟',reason:$('fC').value||'待补充说明'},'申请已提交，等待审批'); go('approval');
      }
    }catch(e){ toast('提交失败：'+e.message,'err'); }
  };
}
function paletteItems(){
  const arr=[];
  Object.keys(VIEWS).forEach(v=>{ if(can(VIEW_PERM[v])) arr.push({g:'页面',t:'前往 · '+VIEWS[v],i:'grid',f:()=>go(v),k:'G'}); });
  arr.push({g:'操作',t:'新建申请',i:'plus',f:()=>formModal('approval'),k:'N'});
  arr.push({g:'操作',t:'新增合同记录',i:'table',f:()=>formModal('order'),k:'N'});
  arr.push({g:'操作',t:'导出业务台账',i:'download',f:()=>exportCSV(ldFiltered(),'业务台账'),k:'E'});
  arr.push({g:'操作',t:'切换深浅主题',i:'moon',f:()=>setTheme(pref.theme==='dark'?'light':'dark'),k:'T'});
  arr.push({g:'操作',t:'重置演示数据',i:'refresh',f:resetDemo,k:''});
  D.approvals.filter(a=>a.status==='pending').slice(0,6).forEach(a=>arr.push({g:'待审批',t:a.id+' · '+a.title,i:'check-circle',f:()=>openApproval(a.id),k:''}));
  D.orders.slice(0,5).forEach(o=>arr.push({g:'台账',t:o.id+' · '+o.customer,i:'file',f:()=>openOrder(o.id),k:''}));
  return arr;
}
let palCur=0, palShown=[];
function renderPal(q){
  q=(q||'').trim().toLowerCase();
  const all=paletteItems();
  palShown=all.filter(x=>!q||(x.t+x.g).toLowerCase().includes(q)).slice(0,12);
  palCur=0;
  let h='',last='';
  palShown.forEach((x,i)=>{ if(x.g!==last){h+='<div class="pal-group">'+x.g+'</div>';last=x.g;}
    h+='<div class="pal-item '+(i===0?'cur':'')+'" data-pi="'+i+'">'+ic(x.i,15)+'<span>'+esc(x.t)+'</span>'+(x.k?'<kbd>'+x.k+'</kbd>':'')+'</div>'; });
  $('palList').innerHTML=h||'<div class="empty" style="padding:26px">没有匹配结果</div>';
  qsa('[data-pi]').forEach(el=>el.onclick=()=>runPal(+el.dataset.pi));
}
function runPal(i){
  const x=palShown[i]; if(!x) return;
  closeOverlay(); setTimeout(x.f,180);
}
function openPal(){ $('palInput').value=''; renderPal(''); showOverlay('ovPalette'); setTimeout(()=>$('palInput').focus(),60);
  qsa('[data-close]').forEach(b=>b.onclick=closeOverlay); }
async function resetDemo(){ S.ld.sel.clear(); S.ap.page=S.ld.page=S.au.page=1;
  await mutate('/api/reset','POST',{},'演示数据已重置','info'); }

/* ---------------- boot ---------------- */
function renderAll(){
  renderNav();
  renderDash(); renderApprovals(); renderLedger(); renderTeam(); renderAudit();
}
function bind(){
  $('themeBtn').onclick=()=>setTheme(pref.theme==='dark'?'light':'dark');
  $('collapseBtn').onclick=()=>{pref.collapsed=!pref.collapsed;savePref();applyPref();};
  $('roleSelect').onchange=e=>setRole(e.target.value);
  $('cmdTrigger').onclick=openPal;
  $('bellBtn').onclick=e=>{e.stopPropagation();$('notif').classList.toggle('show');};
  document.addEventListener('click',e=>{ if(!e.target.closest('#bellBtn')&&!e.target.closest('#notif')) $('notif').classList.remove('show'); });
  $('mobileMenu').onclick=()=>document.body.classList.toggle('mobile-nav');
  $('heroBtn').onclick=()=>go('approval');
  $('newApproval').onclick=()=>formModal('approval');
  $('newOrder').onclick=()=>formModal('order');
  $('approvalExport').onclick=async()=>{
    const cell=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
    const rows=apFiltered().map(a=>[a.id,a.title,a.type,a.applicant,a.dept,a.amount,a.date,a.status]);
    const csv='\uFEFF'+[['编号','标题','类型','申请人','部门','金额','提交时间','状态']].concat(rows).map(r=>r.map(cell).join(',')).join('\r\n');
    const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const el=document.createElement('a');el.href=u;el.download='NEXUS_审批清单_'+dstr(NOW)+'.csv';el.click();
    setTimeout(()=>URL.revokeObjectURL(u),1000);
    await addLog('导出数据','审批清单 '+rows.length+' 条'); toast('已导出 '+rows.length+' 条审批'); renderAudit();
  };
  $('ledgerExport').onclick=()=>exportCSV(ldFiltered(),'业务台账');
  $('auditExport').onclick=()=>{
    const cell=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
    const csv='\uFEFF'+[['编号','操作人','动作','对象','时间','IP']].concat(D.logs.map(l=>[l.id,l.actor,l.act,l.target,l.time,l.ip])).map(r=>r.map(cell).join(',')).join('\r\n');
    const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const el=document.createElement('a');el.href=u;el.download='NEXUS_审计日志_'+dstr(NOW)+'.csv';el.click();
    setTimeout(()=>URL.revokeObjectURL(u),1000); toast('审计日志已导出');
  };
  $('resetDemo').onclick=resetDemo;
  $('ldReset').onclick=()=>{S.ld={q:'',status:'',dept:'',sort:'date',dir:'desc',page:1,sel:new Set()};
    $('ldQ').value='';$('ldStatus').value='';$('ldDept').value='';renderLedger();toast('筛选条件已重置','info');};
  $('ldAll').onclick=()=>{const rows=ldFiltered().slice((S.ld.page-1)*pref.pageSize,S.ld.page*pref.pageSize);
    const all=rows.every(x=>S.ld.sel.has(x.id)); rows.forEach(x=>all?S.ld.sel.delete(x.id):S.ld.sel.add(x.id)); renderLedger();};
  $('apQ').oninput=e=>{S.ap.q=e.target.value;S.ap.page=1;renderApprovals();};
  $('ldQ').oninput=e=>{S.ld.q=e.target.value;S.ld.page=1;renderLedger();};
  $('auQ').oninput=e=>{S.au.q=e.target.value;S.au.page=1;renderAudit();};
  $('apType').onchange=e=>{S.ap.type=e.target.value;S.ap.page=1;renderApprovals();};
  $('ldStatus').onchange=e=>{S.ld.status=e.target.value;S.ld.page=1;renderLedger();};
  $('ldDept').onchange=e=>{S.ld.dept=e.target.value;S.ld.page=1;renderLedger();};
  $('auType').onchange=e=>{S.au.type=e.target.value;S.au.page=1;renderAudit();};
  qsa('#apSeg button').forEach(b=>b.onclick=()=>{S.ap.st=b.dataset.st;S.ap.page=1;
    qsa('#apSeg button').forEach(x=>x.classList.toggle('on',x===b));renderApprovals();});
  qsa('#trendSeg button').forEach(b=>b.onclick=()=>{S.trend=+b.dataset.range;
    qsa('#trendSeg button').forEach(x=>x.classList.toggle('on',x===b));drawTrend();});
  qsa('thead th.sortable','#v-approval').forEach(th=>th.onclick=()=>{
    S.ap.sort=th.dataset.sort; S.ap.dir=S.ap.dir==='desc'?'asc':'desc'; renderApprovals();
    qsa('thead th.sortable','#v-approval').forEach(x=>{x.classList.toggle('sorted',x===th);x.querySelector('.arw').textContent=x===th?(S.ap.dir==='asc'?'↑':'↓'):'↕';});
  });
  qsa('#v-ledger thead th.sortable').forEach(th=>th.onclick=()=>{
    S.ld.sort=th.dataset.sort; S.ld.dir=S.ld.dir==='desc'?'asc':'desc'; renderLedger();
  });
  $('palInput').oninput=e=>renderPal(e.target.value);
  $('palInput').onkeydown=e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault(); palCur=(palCur+(e.key==='ArrowDown'?1:-1)+palShown.length)%palShown.length;
      qsa('[data-pi]').forEach((el,i)=>el.classList.toggle('cur',i===palCur));
      qsa('[data-pi]')[palCur].scrollIntoView({block:'nearest'});
    } else if(e.key==='Enter'){ runPal(palCur); }
  };
  qsa('.overlay').forEach(o=>o.onclick=e=>{if(e.target===o)closeOverlay();});
  document.onkeydown=e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openPal();return;}
    if(e.key==='Escape'){closeOverlay();$('notif').classList.remove('show');return;}
    if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)){
      e.preventDefault(); const id={approval:'apQ',ledger:'ldQ',audit:'auQ'}[S.view]; if(id)$(id).focus(); else openPal();
    }
  };
  window.addEventListener('resize',()=>{ $('mobileMenu').style.display=window.innerWidth<=900?'grid':'none'; });
}
async function init(){
  try{ await reload(); }
  catch(e){
    $('content').innerHTML='<div class="card"><div class="empty">'+ic('alert',34)+
      '<div style="font-size:14px;color:var(--text);margin-bottom:8px">无法连接后端服务</div>'+
      '<div>请在项目目录运行 <b>python server.py</b> 后刷新本页</div>'+
      '<div style="margin-top:8px">'+esc(e.message)+'</div></div></div>';
    return;
  }
  applyPref(); renderRoleSelect();
  $('apType').innerHTML+=' '+AP_TYPES.map(x=>'<option>'+x+'</option>').join('');
  $('ldStatus').innerHTML+=' '+ORDER_ST.map(x=>'<option>'+x+'</option>').join('');
  $('ldDept').innerHTML+=' '+DEPTS.map(x=>'<option>'+x+'</option>').join('');
  $('auType').innerHTML+=' '+LOG_ACTS.map(x=>'<option>'+x+'</option>').join('');
  $('notif').innerHTML='<div class="pop-head">通知 · 3 条未读</div>'+
    [{t:'3 项审批等待处理',s:'审批中心 · 刚刚'},{t:'华东大区合同额达成季度目标',s:'业务台账 · 2 小时前'},{t:'系统巡检完成，一切正常',s:'运维通知 · 今日 01:00'}]
    .map(x=>'<div class="pop-item"><i></i><div><b>'+x.t+'</b><span>'+x.s+'</span></div></div>').join('')+
    '<div style="padding:10px 14px"><button class="btn sm" style="width:100%" id="notifGo">前往审批中心</button></div>';
  $('notifGo').onclick=()=>{$('notif').classList.remove('show');go('approval');};
  bind();
  $('mobileMenu').style.display=window.innerWidth<=900?'grid':'none';
  renderAll();
  if(pref.theme==='dark') $('themeBtn').innerHTML=ic('sun',17);
}
init();
})();
