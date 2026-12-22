'use strict';
/* ================= 有常 · 离线版 =================
   数据只存在这台手机的浏览器里（localStorage），不连任何服务器。
   回到能用 Claude 的地方后，导出备份文件，在有常里导入合并。 */
const KEY='ycl:v1';
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const pd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addD=(s,n)=>{const x=pd(s);x.setDate(x.getDate()+n);return ymd(x)};
const dDiff=(a,b)=>Math.round((Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8,10))-Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8,10)))/864e5);
const WD='日一二三四五六';
const dow=s=>pd(s).getDay();
const md=s=>(+s.slice(5,7))+'月'+(+s.slice(8,10))+'日';
const hm=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtA=(v,dp)=>{dp=dp??2;const s=(Math.round((+v||0)*10**dp)/10**dp).toFixed(dp);const [i,f]=s.split('.');return i.replace(/\B(?=(\d{3})+(?!\d))/g,"'")+(f?'.'+f:'')};
const opt=(v,n,sel)=>`<option value="${esc(v)}"${String(v)===String(sel)?' selected':''}>${esc(n)}</option>`;
const tmin=s=>{const m=/^(\d\d?):(\d\d)$/.exec(s||'');return m?+m[1]*60+ +m[2]:null};
const svgI=(p,sz,sw)=>`<svg width="${sz||18}" height="${sz||18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw||1.6}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
function dur(m){m=Math.max(0,Math.round(m));return m<60?m+' 分钟':Math.floor(m/60)+'h'+pad(m%60)}
function finParse(s){const n=parseFloat(String(s||'').replace(/[’'\s,]/g,'').replace('，','.'));return isFinite(n)?n:0}

/* ---------- 分类：和有常保持一致，回去后能原样合并 ---------- */
const QC=[
{k:'ib',n:'IB',subs:['Project','AI'],cat:'work'},
{k:'ai',n:'鼓捣AI',subs:[],cat:'ai'},
{k:'sport',n:'运动',subs:[],cat:'health'},
{k:'study',n:'学习',subs:['读书','建筑'],cat:'study'},
{k:'commute',n:'通勤',subs:['上班','下班','路上'],cat:'commute'},
{k:'kid',n:'亲子',subs:['陪玩','接送','哄睡'],cat:'kid'},
{k:'social',n:'社交',subs:['家人','朋友'],cat:'family'},
{k:'home',n:'家庭',subs:['烹饪','购物','收纳清洁','杂务'],cat:'family'},
{k:'care',n:'个人仪容',subs:['洗澡','如厕','收拾准备'],cat:'care'},
{k:'meal',n:'吃饭',subs:['早餐','午餐','晚餐','加餐'],cat:'meal'},
{k:'fun',n:'娱乐',subs:['影视','刷手机','游玩'],cat:'life'},
{k:'other',n:'其它',subs:[],cat:'life'}];
const QCN=Object.fromEntries(QC.map(q=>[q.k,q]));
const CATC={work:'--c-work',ai:'--c-ai',study:'--c-study',health:'--c-health',meal:'--c-meal',kid:'--c-kid',family:'--c-family',commute:'--c-commute',care:'--c-care',life:'--c-life'};
const qcc=k=>`var(${CATC[(QCN[k]||QCN.other).cat]||'--soft'})`;
const qLabel=(k,sub)=>(QCN[k]||{n:k}).n+(sub?' · '+sub:'');
const ML_SUB={'早餐':'b','午餐':'l','晚餐':'d','加餐':'k'};
const MLS=[['b','早餐'],['l','午餐'],['d','晚餐'],['k','宝宝']];
const FIN_DEF=[
 {k:'food',n:'餐饮',subs:['超市','亚洲超市','外出就餐','咖啡零食']},
 {k:'home',n:'居住',subs:['房租房贷','水电网','家居','维修']},
 {k:'move',n:'交通',subs:['公共交通','汽车油费','停车','车险保养']},
 {k:'baby',n:'宝宝',subs:['托儿所','衣物','玩具书','医疗']},
 {k:'health',n:'健康',subs:['保险','药房','看医生','健身']},
 {k:'shop',n:'购物',subs:['衣物','电子','网购']},
 {k:'learn',n:'学习',subs:['书','课程']},
 {k:'fun',n:'娱乐',subs:['门票活动','订阅']},
 {k:'trip',n:'旅行',subs:['酒店','飞机火车','打车','旅行就餐','门票','旅行购物']},
 {k:'gift',n:'人情',subs:['礼物','红包']},
 {k:'other',n:'其他',subs:[]}];
const FIN_ORD=['trip','food','baby','shop','move','fun','health','gift','learn','home','other'];
const FINN=Object.fromEntries(FIN_DEF.map(c=>[c.k,c]));
const finCat=k=>FINN[k]||FINN.other;
const FIN_CUR=['CNY','HKD','CHF','EUR'];
const NB0=[{k:'A',n:'建筑技术'},{k:'B',n:'建筑理论'},{k:'C',n:'泛读'},{k:'D',n:'育儿'},{k:'misc',n:'杂记'}];

/* ---------- 数据 ---------- */
function blank(){return {v:1,trips:{},fx:{date:'',src:'',rates:{}},books:[],recs:[],run:null,fin:[],meals:{},reading:[],jots:[],del:{recs:[],fin:[],reading:[],jots:[]},lastExport:0,seedAt:'',created:new Date().toISOString()}}
function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&x.v===1){const b=blank();return {...b,...x,del:{...b.del,...(x.del||{})}}}}catch(e){}return blank()}
let D=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){toast('没存上：'+e.message)}}
const finRate=c=>c==='CHF'?1:+((D.fx&&D.fx.rates&&D.fx.rates[c])||0);
const chfOf=x=>(+x.amt||0)*(+x.rate>0?+x.rate:finRate(x.cur||'CHF'));
const trCur=c=>({CNY:'¥',HKD:'HK$',EUR:'€',CHF:'CHF '})[c]||((c||'')+' ');
function mealsOf(d){const m=D.meals[d]||(D.meals[d]={b:'',l:'',d:'',k:''});return m}
function mlSlot(at){const m=at.getHours()*60+at.getMinutes();return m<630?'b':m<900?'l':m<1050?'k':'d'}
function markDel(kind,id){(D.del[kind]=D.del[kind]||[]).push(id)}

/* ---------- 界面状态 ---------- */
const S={tab:'today',date:today(),qOpen:'',trSel:'',trTab:'day',finM:today().slice(0,7),dlg:null,lastToday:today()};
try{S.tab=localStorage.getItem('ycl:tab')||'today';S.trTab=localStorage.getItem('ycl:trtab')||'day'}catch(_){}
let toastT=0;
function toast(m){const e=document.getElementById('toast');e.textContent=m;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{e.hidden=true},2600)}
function openDlg(html){const o=document.getElementById('ov');o.querySelector('.dlg').innerHTML=html;o.hidden=false;const f=o.querySelector('[data-focus]');if(f)setTimeout(()=>f.focus(),30)}
function closeDlg(){const o=document.getElementById('ov');o.hidden=true;o.querySelector('.dlg').innerHTML='';S.dlg=null}
function render(){const v=document.getElementById('view');const a=document.activeElement;const id=a&&a.id&&v.contains(a)?a.id:null;let ss=null;try{ss=id?a.selectionStart:null}catch(_){}
 const fn={today:vToday,trip:vTrip,fin:vFin,read:vRead,data:vData}[S.tab]||vToday;
 try{v.innerHTML=fn()}catch(e){console.error(e);v.innerHTML=`<p class="note bad">出错了：${esc(e.message)}</p>`}
 document.querySelectorAll('#bnav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
 document.getElementById('hs').innerHTML=hdrInfo();
 if(id){const e=document.getElementById(id);if(e){e.focus();if(ss!=null)try{e.setSelectionRange(ss,ss)}catch(_){}}}
 afterRender()}
function hdrInfo(){if(!D.run)return '';return `<span>${esc(qLabel(D.run.qk,D.run.sub))}</span><br><b id="hd-el">${dur((Date.now()-D.run.ts)/60000)}</b>`}
function afterRender(){if(S.tab==='trip'){const el=document.querySelector('.tr-dc.on');if(el&&el.parentNode&&S._scr!==S.trSel+S.trTab){S._scr=S.trSel+S.trTab;const p=el.parentNode;p.scrollLeft=Math.max(0,el.offsetLeft-p.clientWidth/2+el.clientWidth/2)}}}

/* ================= 今天：旅行亮点 + 快速记录 ================= */
function tripOn(d){return Object.values(D.trips).find(T=>T&&T.start<=d&&d<=T.end)||null}
function vToday(){const d=S.date,t=today();
 const rel=d===t?'今天':d===addD(t,-1)?'昨天':d===addD(t,1)?'明天':'';
 let h=`<div class="dn"><button type="button" class="btn sm" data-a="d-step" data-n="-1" aria-label="前一天">‹</button><button type="button" class="dn-t" data-a="d-today"><b>${md(d)} 周${WD[dow(d)]}</b><span>${rel||'回到今天'}</span></button><button type="button" class="btn sm" data-a="d-step" data-n="1" aria-label="后一天">›</button></div>`;
 const days=D.lastExport?Math.floor((Date.now()-D.lastExport)/864e5):null;const has=D.recs.length+D.fin.length+D.reading.length+D.jots.length;
 if(has&&(days===null||days>=3))h+=`<div class="warn"><span>${days===null?'还没导出过备份':days+' 天没导出备份了'}，数据只在这台手机里。</span><button type="button" class="btn sm" data-a="ex-share">导出</button></div>`;
 if(!Object.keys(D.trips).length&&!D.seedAt)h+=`<div class="warn"><span>还没导入旅行数据。</span><button type="button" class="btn sm" data-a="tab" data-t="data">去导入</button></div>`;
 const T=tripOn(d);if(T)h+=tripMini(T,d);
 if(D.run){const r=D.run;const st=new Date(r.ts);h+=`<div class="run" style="--cc:${qcc(r.qk)}"><div class="run-l"><small>进行中 · ${hm(st)} 开始</small><b>${esc(qLabel(r.qk,r.sub))}</b></div><div class="run-el" id="run-el">${dur((Date.now()-r.ts)/60000)}</div><input id="run-note" data-ch="run-note" value="${esc(r.note||'')}" placeholder="${r.qk==='meal'?'吃了什么 · 在哪里':'备注（可空）'}" autocomplete="off" enterkeyhint="done"><div class="acts"><button type="button" class="btn ghost sm" data-a="q-cancel">放弃</button><span class="sp"></span><button type="button" class="btn pri" data-a="q-end">结束</button></div></div>`}
 h+=`<div class="lab"><span>快速记录</span><span>点一下开始计时</span></div><div class="qg">`;
 for(const q of QC){h+=`<button type="button" class="qb${S.qOpen===q.k?' open':''}${D.run&&D.run.qk===q.k?' live':''}" style="--cc:${qcc(q.k)}" data-a="q-tap" data-k="${q.k}">${esc(q.n)}</button>`;
}
 h+=`</div>`;
 const q=QCN[S.qOpen];if(q&&q.subs.length)h+=`<div class="qs">${q.subs.map(s=>`<button type="button" class="chip" data-a="q-start" data-k="${q.k}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}<button type="button" class="chip" data-a="q-start" data-k="${q.k}" data-s="">只记「${esc(q.n)}」</button></div>`;
 h+=`<div class="acts"><button type="button" class="btn sm" data-a="r-new">＋ 补记一条</button><span class="sp"></span><button type="button" class="btn sm" data-a="f-new" data-d="${d}">＋ 记一笔</button></div>`;
 const L=D.recs.filter(r=>r.d===d).sort((a,b)=>(a.s||'').localeCompare(b.s||''));
 h+=`<div class="lab"><span>${d===t?'今天':md(d)}的记录</span><span>${L.length?L.length+' 条':''}</span></div>`;
 if(!L.length)h+='<p class="empty">还没有记录。</p>';else{h+='<div class="rl">'+L.map(r=>{const m=recMin(r);return `<div class="rr" role="button" tabindex="0" style="--cc:${qcc(r.qk)}" data-a="r-edit" data-id="${esc(r.id)}"><span class="t">${esc(r.s)}–${esc(r.e)}${r.eD?'<sup>+1</sup>':''}</span><span>${esc(qLabel(r.qk,r.sub))}${r.note?`<small>${esc(r.note)}</small>`:''}</span><span class="d">${dur(m)}</span></div>`}).join('')+'</div>';
  const by={};for(const r of L){const c=(QCN[r.qk]||QCN.other).cat;by[c]=(by[c]||0)+recMin(r)}
  h+=`<div class="sum">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c,m])=>`<span><i style="background:var(${CATC[c]||'--soft'})"></i>${esc((QC.find(q=>q.cat===c)||{}).n||c)} ${dur(m)}</span>`).join('')}</div>`}
 return h}
function recMin(r){const a=tmin(r.s),b=tmin(r.e);if(a==null||b==null)return 0;return b-a+(r.eD||b<a?1440:0)}
function tripMini(T,d){const H=trHotels(T),G=trLegs(T);const i=dDiff(T.start,d)+1;const rows=[];
 for(const h of H)if(h.out===d)rows.push([h.coT||'',`退房 <b>${esc(trHn(h))}</b>`]);
 for(const l of G){if(l.arrD&&l.arrD!==l.d&&l.arrD===d)rows.push([l.arr||'',`抵达 ${esc(l.to)} <span class="m">${esc(l.no||'')}</span>`]);if(l.d===d)rows.push([l.dep||'',`${esc(l.no||TRKN[l.kind]||'交通')} ${esc(trCity(l.from))} → ${esc(trCity(l.to))}${l.arr?` <span class="m">${esc(l.arr)} 到</span>`:''}`])}
 for(const h of H)if(h.in===d)rows.push([h.ciT||'',`入住 <b>${esc(trHn(h))}</b>`]);
 const N=H.find(h=>h.in<d&&d<h.out);if(N&&!rows.length)rows.push(['',`住 <b>${esc(trHn(N))}</b> <span class="m">第 ${dDiff(N.in,d)+1}/${dDiff(N.in,N.out)} 晚</span>`]);
 const it=((T.days&&T.days[d]&&T.days[d].it)||'').trim().split('\n').filter(Boolean).slice(0,3);
 const c=trDayCity(T,d);
 return `<div class="tm" role="button" tabindex="0" data-a="go-trip" data-d="${d}" style="--cc:${trCC(c[c.length-1]||'')}"><div class="tm-h"><b>${esc(T.name||'旅行')} · 第 ${i} 天</b><span>${c.map(esc).join(' → ')}</span></div>${rows.map(([t,x])=>`<div class="tm-r"><span class="t">${esc(t)}</span><span>${x}</span></div>`).join('')}${it.map(x=>`<div class="tm-r"><span class="t"></span><span class="m">${esc(x)}</span></div>`).join('')}</div>`}
function qStart(k,sub){const now=Date.now();if(D.run)qEnd(now,true);D.run={qk:k,sub:sub||'',ts:now,note:''};S.qOpen='';save();render();toast('开始：'+qLabel(k,sub))}
function qEnd(now,silent){const r=D.run;if(!r)return;now=now||Date.now();const a=new Date(r.ts),b=new Date(now);const m=Math.round((now-r.ts)/60000);D.run=null;
 if(m<1){save();if(!silent){render();toast('不到 1 分钟，没有记')}return}
 const q=QCN[r.qk]||QCN.other;const rec={id:uid(),d:ymd(a),s:hm(a),e:hm(b),eD:ymd(b)!==ymd(a)?ymd(b):'',qk:r.qk,cat:q.cat,sub:r.sub||'',note:(r.note||'').trim(),at:new Date().toISOString()};
 D.recs.push(rec);
 if(r.qk==='meal'&&rec.note){const k=ML_SUB[r.sub]||mlSlot(a);const M=mealsOf(rec.d);if(!M[k])M[k]=rec.note}
 save();if(!silent){render();toast(`已记 ${qLabel(r.qk,r.sub)} ${dur(m)}`)}}
function recDlg(r){const isNew=!r;const last=D.recs.filter(x=>x.d===S.date).sort((a,b)=>(a.e||'').localeCompare(b.e||'')).pop();const now=new Date();
 const x=r||{qk:'kid',sub:'',d:S.date,s:last?last.e:hm(new Date(now.getTime()-30*60000)),e:S.date===today()?hm(now):'',note:''};
 S.dlg={type:'rec',id:r?r.id:null,qk:x.qk,del:false};
 const q=QCN[x.qk]||QCN.other;
 openDlg(`<h2>${isNew?'补记一条':'修改记录'}</h2><p class="fl">类别</p><div class="chips">${QC.map(c=>`<button type="button" class="chip c${c.k===x.qk?' on':''}" style="--cc:${qcc(c.k)}" data-a="rd-q" data-k="${c.k}">${esc(c.n)}</button>`).join('')}</div>
<label class="f">小类<input id="rd-sub" list="rd-subs" value="${esc(x.sub)}" autocomplete="off"><datalist id="rd-subs">${q.subs.map(s=>opt(s,s)).join('')}</datalist></label>
<div class="g2"><label class="f">日期<input type="date" id="rd-d" value="${esc(x.d)}"></label><span></span></div>
<div class="g2"><label class="f">开始<input type="time" id="rd-s" value="${esc(x.s)}"></label><label class="f">结束<input type="time" id="rd-e" value="${esc(x.e)}"></label></div>
<label class="f">备注<input id="rd-note" value="${esc(x.note)}" autocomplete="off"></label>
<p class="note bad" id="dlg-err" role="alert"></p><div class="acts">${isNew?'':'<button type="button" class="btn ghost" data-a="rd-del">删除</button>'}<span class="sp"></span><button type="button" class="btn" data-a="dlg-close">取消</button><button type="button" class="btn pri" data-a="rd-save">保存</button></div>`)}
const V=id=>{const e=document.getElementById(id);return e?String(e.value||'').trim():''};
const dErr=m=>{const e=document.getElementById('dlg-err');if(e)e.textContent=m};
const okD=s=>/^\d{4}-\d\d-\d\d$/.test(s);
function recSave(){const dl=S.dlg;const d=V('rd-d'),s=V('rd-s'),e=V('rd-e');if(!okD(d))return dErr('请填日期');if(tmin(s)==null||tmin(e)==null)return dErr('请填开始和结束时间');
 const q=QCN[dl.qk]||QCN.other;const o={id:dl.id||uid(),d,s,e,eD:tmin(e)<tmin(s)?addD(d,1):'',qk:q.k,cat:q.cat,sub:V('rd-sub'),note:V('rd-note'),at:new Date().toISOString()};
 D.recs=[...D.recs.filter(z=>z.id!==o.id),o];if(q.k==='meal'&&o.note){const k=ML_SUB[o.sub];if(k){const M=mealsOf(d);if(!M[k])M[k]=o.note}}
 save();closeDlg();S.date=d;render();toast('已保存')}

/* ================= 旅行（与有常的旅行页同一套数据） ================= */
const TRK=[['fly','飞机'],['train','高铁火车'],['car','汽车打车'],['boat','船'],['cross','过关'],['tbd','待定']];
const TRKN=Object.fromEntries(TRK);
const TR_PL='M10.5 13.8 4 16v-1.8l6.5-4V5.6a1.5 1.5 0 0 1 3 0v4.6l6.5 4V16l-6.5-2.2v3.8l2 1.6v1.4L12 19.6l-3.5 1v-1.4l2-1.6z';
const TR_BED='M3.5 18.5v-11M3.5 14.5h17v4M20.5 14.5v-2.5a2.5 2.5 0 0 0-2.5-2.5h-7v5M7.2 12.2a1.6 1.6 0 1 0 0-.01';
const TR_OUT='M13.5 5.5h5v13h-5M10 8.5 6.5 12l3.5 3.5M6.5 12h9';
const TR_IN='M13.5 5.5h5v13h-5M8 8.5l3.5 3.5L8 15.5M3.5 12h8';
const TR_TRAIN='M7.5 4.5h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM5.5 10.5h13M8.5 13.5h.01M15.5 13.5h.01M8 16.5l-2 3M16 16.5l2 3';
const TR_CAR='M5 16.5v-4l2-5h10l2 5v4M4.5 16.5h15v2h-15zM5 12.5h14M8 14.5h.01M16 14.5h.01';
const TR_BOAT='M3.5 16.5l2 3h13l2-3zM12 4.5v9M12 5.5l5 7H12';
const TR_CROSS='M4.5 12h15M15.5 8l4 4-4 4M8.5 8l-4 4 4 4M12 4.5v15';
const TR_KI={fly:TR_PL,train:TR_TRAIN,car:TR_CAR,boat:TR_BOAT,cross:TR_CROSS,tbd:TR_CROSS};
const trMD=d=>(+d.slice(5,7))+'/'+(+d.slice(8));
const trChf=(amt,cur)=>(+amt||0)*finRate(cur||'CHF');
const trF0=v=>fmtA(v,0);
function trPrice(p,cur){if(!(+p>0))return '';cur=cur||'CHF';return cur==='CHF'?`CHF ${fmtA(+p)}`:`${trCur(cur)}${fmtA(+p,+p%1?2:0)} <small class="tr-chf">≈ CHF ${fmtA(trChf(p,cur))}</small>`}
const TR_CITY=[['日内瓦',/日内瓦|GVA|gen[eè]v/i],['上海',/上海|浦东|虹桥|PVG|SHA\b/i],['深圳',/深圳|宝安|蛇口|SZX/i],['三亚',/三亚|SYX/i],['香港',/香港|中环|HKG|hong ?kong/i],['北京',/北京|PEK|PKX/i],['广州',/广州|CAN\b/i],['洛桑',/洛桑|lausanne/i]];
function trCity(s){s=String(s||'').trim();if(!s)return '';for(const [c,re] of TR_CITY)if(re.test(s))return c;return s.split(/[\s·（(]/)[0].slice(0,4)}
const TR_CC={'深圳':'--c-ai','三亚':'--c-meal','香港':'--c-family','上海':'--c-work','日内瓦':'--acc','洛桑':'--acc','北京':'--c-kid','广州':'--c-study'};
function trCC(c){if(TR_CC[c])return `var(${TR_CC[c]})`;const P=['--c-kid','--c-study','--c-care','--c-commute','--sl'];let h=0;for(const ch of String(c))h=(h*31+ch.charCodeAt(0))%997;return `var(${P[h%P.length]})`}
function trHn(h){return h.sn||h.name||'酒店'}
function trList(){return Object.values(D.trips).filter(t=>t&&okD(t.start||'')&&okD(t.end||'')).sort((a,b)=>a.start<b.start?-1:1)}
function trPick(){const L=trList();if(!L.length)return null;const t=today();return L.find(x=>x.start<=t&&x.end>=t)||L.find(x=>x.start>t)||L[L.length-1]}
function trDays(T){const n=Math.max(0,dDiff(T.start,T.end));return [...Array(n+1)].map((_,i)=>addD(T.start,i))}
function trHotels(T){return (T.hotels||[]).filter(h=>h&&h.in&&h.out).sort((a,b)=>a.in<b.in?-1:a.in>b.in?1:0)}
function trLegs(T){return (T.legs||[]).filter(l=>l&&l.d).sort((a,b)=>(a.d+(a.dep||'99')).localeCompare(b.d+(b.dep||'99')))}
function trSel(T){const t=today();let s=S.trSel;if(!s||s<T.start||s>T.end)s=t>=T.start&&t<=T.end?t:T.start;return s}
function trSave(T,fn,q){const x=D.trips[T.id];if(!x)return;fn(x);x.updLite=new Date().toISOString();save();if(!q)render()}
function trDayCity(T,d){const G=trLegs(T).filter(l=>l.d===d);if(G.length){const a=trCity(G[0].from),b=trCity(G[G.length-1].to);return a&&b&&a!==b?[a,b]:[b||a]}
 const H=trHotels(T);const N=H.find(h=>h.in<=d&&d<h.out);if(N)return [trCity(N.city||N.name)];const A=trLegs(T).find(l=>l.arrD===d);if(A)return [trCity(A.to)];const C=H.find(h=>h.out===d);return C?[trCity(C.city||C.name)]:[]}
const TRC=[['stay','住宿'],['move','交通'],['taxi','市内交通'],['food','餐饮'],['fun','门票娱乐'],['shop','购物'],['other','其他']];
const TRCN=Object.fromEntries(TRC);
const TRCC={stay:'--c-kid',move:'--c-work',taxi:'--c-commute',food:'--c-meal',fun:'--c-ai',shop:'--c-family',other:'--soft'};
function trCatOf(x){if(x.cat==='trip')return ({'酒店':'stay','飞机火车':'move','打车':'taxi','旅行就餐':'food','门票':'fun','旅行购物':'shop'})[x.sub]||'other';return ({food:'food',move:'taxi',fun:'fun',shop:'shop',home:'stay',baby:'shop'})[x.cat]||'other'}
function trItems(T){return D.fin.filter(x=>x.d>=T.start&&x.d<=T.end)}
function trCosts(T){const by={};const add=(d,k,v,lab,src,id)=>{if(!(v>0))return;const r=by[d]||(by[d]={L:[]});r[k]=(r[k]||0)+v;r.L.push({k,v,lab,src,id})};
 for(const h of trHotels(T)){const p=+h.price;if(!(p>0))continue;const n=Math.max(1,dDiff(h.in,h.out));const v=trChf(p,h.cur)/n;for(let i=0;i<n;i++)add(addD(h.in,i),'stay',v,`${trHn(h)} · 第 ${i+1}/${n} 晚`,'bk',h.id)}
 for(const l of trLegs(T)){const p=+l.price;if(p>0)add(l.d,l.kind==='car'?'taxi':'move',trChf(p,l.cur),[l.no,trCity(l.from)+' → '+trCity(l.to),l.pnote].filter(Boolean).join(' · '),'bk',l.id)}
 for(const x of trItems(T))add(x.d,trCatOf(x),chfOf(x),[x.sub||finCat(x.cat).n,x.note].filter(Boolean).join(' · '),'fin',x.id);
 return by}
function trSum(by,k){let s=0;for(const d in by)if(k)s+=by[d][k]||0;else for(const [c] of TRC)s+=by[d][c]||0;return s}
const trRowSum=r=>r?TRC.reduce((a,[c])=>a+(r[c]||0),0):0;
function trFxNote(){const f=D.fx;return f&&f.date?`按 ${md(f.date)} ${esc(f.src||'参考汇率')}折成瑞郎`:'按「数据」页里的汇率折成瑞郎'}

function vTrip(){const T=trPick();
 if(!T)return `<h1 class="pg">旅行</h1><p class="empty">还没有旅行数据。到「数据」页导入从有常带出来的文件。</p><button type="button" class="btn" data-a="tab" data-t="data">去导入</button>`;
 const t=today(),n=dDiff(T.start,T.end)+1;const tab=['day','book','cost'].includes(S.trTab)?S.trTab:'day';
 const st=t<T.start?(dDiff(t,T.start)===1?'明天出发':`还有 ${dDiff(t,T.start)} 天出发`):t>T.end?'已结束':`第 ${dDiff(T.start,t)+1} 天`;
 const seg=`<nav class="tr-vw" aria-label="旅行视图">${[['day','每天'],['book','预订'],['cost','花费']].map(([k,nm])=>`<button type="button" class="${tab===k?'on':''}" data-a="tr-tab" data-t="${k}">${nm}</button>`).join('')}</nav>`;
 const hero=`<div class="tr-hero"><div class="tr-hn"><h2>${esc(T.name||'旅行')}</h2><span class="tr-st${t>=T.start&&t<=T.end?' on':''}">${st}</span></div><div class="tr-hl"><p class="tr-hs">${md(T.start)} – ${md(T.end)} · ${n} 天${T.who?' · '+esc(T.who):''}</p>${seg}</div></div>`;
 return hero+(tab==='book'?trBookTab(T):tab==='cost'?trCostTbl(T):trHome(T))}
function trHome(T){const D0=trDays(T),t=today(),sel=trSel(T),G=trLegs(T),H=trHotels(T);const by=trCosts(T);
 const strip=`<div class="tr-ds" role="tablist" aria-label="选择日期">${D0.map((d,i)=>{const it=(T.days&&T.days[d]&&T.days[d].it||'').trim();const mv=G.some(l=>l.d===d)||H.some(h=>h.in===d&&i>0);const c=trDayCity(T,d);
  return `<button type="button" role="tab" class="tr-dc${d===sel?' on':''}${d===t?' is-t':''}" style="--cc:${trCC(c[c.length-1]||'')}" data-a="tr-day" data-d="${d}" aria-selected="${d===sel}"><small>${i===0||d.endsWith('-01')?(+d.slice(5,7))+'月':'周'+WD[dow(d)]}</small><b>${+d.slice(8)}</b><i class="${mv?'mv':it?'it':''}" aria-hidden="true"></i></button>`}).join('')}</div>`;
 return strip+trDay(T,sel,by)}
function trEvents(T,d){const E=[];const H=trHotels(T),G=trLegs(T);const N=H.find(h=>h.in<d&&d<h.out);if(N)E.push({o:-1,k:'stay',h:N});
 for(const h of H)if(h.out===d)E.push({o:0,t:h.coT||'',k:'out',h});
 for(const l of G){if(l.arrD&&l.arrD!==l.d&&l.arrD===d)E.push({o:1,t:l.arr||'',k:'arr',l});if(l.d===d)E.push({o:1,t:l.dep||'99',k:'leg',l})}
 for(const h of H)if(h.in===d)E.push({o:2,t:h.ciT||'',k:'in',h});
 return E.sort((a,b)=>a.o-b.o||String(a.t).localeCompare(String(b.t)))}
function trAirBadge(l){const m=String(l.no||'').match(/^([A-Z0-9]{2})\s?\d/i);const c=m?m[1].toUpperCase():l.kind==='train'?'G':'';if(!c)return '';let h=0;for(const ch of c)h=(h*31+ch.charCodeAt(0))%997;const P=['--c-work','--c-ai','--c-kid','--acc','--c-care'];return `<span class="tr-ab" style="--cc:var(${P[h%P.length]})" aria-hidden="true">${esc(c)}</span>`}
function trPass(l,mini){const plus=l.arrD&&l.arrD!==l.d?dDiff(l.d,l.arrD):0;const sub=[l.air,l.cabin,l.plane,l.meal].filter(Boolean).map(esc).join(' · ');
 const det=[l.conf?'确认号 '+esc(l.conf):'',l.order?'订单 '+esc(l.order):'',l.seat?esc(l.seat):'',l.note?esc(l.note):''].filter(Boolean).join(' · ');
 return `<div class="tr-bp k-${esc(l.kind||'tbd')}" role="button" tabindex="0" data-a="tr-leg" data-id="${esc(l.id)}"><div class="tr-bh">${trAirBadge(l)}<b>${esc(l.no||TRKN[l.kind]||'交通')}</b>${sub?`<span class="tr-bs">${sub}</span>`:''}${mini?`<span class="tr-bd">${trMD(l.d)} 周${WD[dow(l.d)]}</span>`:''}</div>
<div class="tr-bm"><div class="tr-ba"><b>${esc(l.dep||'--:--')}</b><span class="tr-io">${esc(l.fc||trCity(l.from))}</span><small>${esc(l.from||'')}</small></div><div class="tr-bl"><span class="tr-bln"></span><span class="tr-bli">${svgI(TR_KI[l.kind]||TR_CROSS,16,1.5)}</span><small>${esc(l.dur||'')}</small></div><div class="tr-ba tr-r"><b>${esc(l.arr||'--:--')}${plus?`<sup>+${plus}</sup>`:''}</b><span class="tr-io">${esc(l.tc||trCity(l.to))}</span><small>${esc(l.to||'')}</small></div></div>
${det||+l.price>0?`<div class="tr-bf"><span>${det}</span>${+l.price>0?`<span class="tr-bpz">${trPrice(l.price,l.cur)}${l.pnote?` <small>${esc(l.pnote)}</small>`:''}</span>`:''}</div>`:''}</div>`}
function trHotelInfo(h){const L=[];if(h.room)L.push(['房型',esc(h.room)]);if(h.perks)L.push(['包含',esc(h.perks)]);if(h.conf)L.push(['确认号',esc(h.conf)]);if(h.order)L.push(['订单号',esc(h.order)]);
 if(h.addr)L.push(['地址',esc(h.addr)]);if(h.tel)L.push(['电话',`<a href="tel:${esc(h.tel.replace(/[^\d+]/g,''))}">${esc(h.tel)}</a>`]);if(h.pay)L.push(['付款',esc(h.pay)]);if(h.cancel)L.push(['取消',esc(h.cancel)]);if(h.note)L.push(['备注',esc(h.note)]);
 return L.length?`<dl class="tr-hi">${L.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`:''}
function trHotelCard(T,h){const n=dDiff(h.in,h.out);const c=trCity(h.city||h.name);
 return `<div class="tr-hc" role="button" tabindex="0" data-a="tr-hotel" data-id="${esc(h.id)}" style="--cc:${trCC(c)}"><div class="tr-hh"><div class="tr-hn2"><b>${esc(h.name||'酒店')}</b>${h.en?`<small>${esc(h.en)}</small>`:''}</div>${+h.price>0?`<span class="tr-hp">${trPrice(h.price,h.cur)}</span>`:''}</div>
<div class="tr-ht"><div><small>入住</small><b>${trMD(h.in)} 周${WD[dow(h.in)]}</b><span>${h.ciT?esc(h.ciT)+' 后':''}</span></div><div class="tr-hnn">${n} 晚</div><div class="tr-r"><small>退房</small><b>${trMD(h.out)} 周${WD[dow(h.out)]}</b><span>${h.coT?esc(h.coT)+' 前':''}</span></div></div>${trHotelInfo(h)}</div>`}
function finRow(x){const c=finCat(x.cat);return `<button type="button" class="fq-it" data-a="f-edit" data-id="${esc(x.id)}"><span>${esc(x.sub||c.n)}${x.note?`<small>${esc(x.note)}</small>`:''}</span><b>${x.cur==='CHF'?'CHF '+fmtA(x.amt):trCur(x.cur)+fmtA(x.amt)}${x.cur!=='CHF'?`<small>≈ CHF ${fmtA(chfOf(x))}</small>`:''}</b></button>`}
function trDay(T,d,by){const i=dDiff(T.start,d),n=dDiff(T.start,T.end)+1,t=today();const x=(T.days&&T.days[d])||{};const it=x.it||'';const M=mealsOf(d);const c=trDayCity(T,d);
 const rel=d===t?'今天':d===addD(t,1)?'明天':d===addD(t,-1)?'昨天':t<d?dDiff(t,d)+' 天后':'';
 const ev=trEvents(T,d).map(e=>{
  if(e.k==='stay')return `<div class="tr-ev tr-e-st"><span class="tr-et"></span><span class="tr-ei">${svgI(TR_BED,16,1.5)}</span><div class="tr-eb"><b>住 ${esc(trHn(e.h))}</b><small>第 ${dDiff(e.h.in,d)+1}/${dDiff(e.h.in,e.h.out)} 晚 · ${trMD(e.h.out)} 退房${e.h.coT?' '+esc(e.h.coT)+' 前':''}</small></div></div>`;
  if(e.k==='out')return `<div class="tr-ev"><span class="tr-et">${esc(e.h.coT||'')}<small>${e.h.coT?'前':''}</small></span><span class="tr-ei">${svgI(TR_OUT,16,1.5)}</span><div class="tr-eb"><b>退房 · ${esc(trHn(e.h))}</b><small>${esc(e.h.name)}</small></div></div>`;
  if(e.k==='arr')return `<div class="tr-ev"><span class="tr-et">${esc(e.l.arr||'')}</span><span class="tr-ei">${svgI(TR_PL,16,1.5)}</span><div class="tr-eb"><b>抵达 ${esc(e.l.to||'')}</b><small>${esc(e.l.no||'')}${e.l.no?' · ':''}${trMD(e.l.d)} ${esc(e.l.dep||'')} 从 ${esc(e.l.from||'')} 出发</small></div></div>`;
  if(e.k==='leg')return `<div class="tr-ev tr-e-lg"><span class="tr-et">${esc(e.l.dep||'')}</span><span class="tr-ei">${svgI(TR_KI[e.l.kind]||TR_CROSS,16,1.5)}</span><div class="tr-eb">${trPass(e.l)}</div></div>`;
  return `<div class="tr-ev tr-e-in"><span class="tr-et">${esc(e.h.ciT||'')}<small>${e.h.ciT?'后':''}</small></span><span class="tr-ei">${svgI(TR_IN,16,1.5)}</span><div class="tr-eb"><b>入住 · ${esc(e.h.name)}</b><small>${dDiff(e.h.in,e.h.out)} 晚 · ${trMD(e.h.out)} 退房${e.h.coT?' '+esc(e.h.coT)+' 前':''}${+e.h.price>0?' · '+trPrice(e.h.price,e.h.cur):''}</small>${trHotelInfo(e.h)}</div></div>`}).join('');
 const r=by[d]||{L:[]};const F=D.fin.filter(z=>z.d===d);const bk=r.L.filter(z=>z.src==='bk');const ft=trRowSum(r);
 const rows=Math.max(3,it.split('\n').length+1);
 return `<section class="tr-day" style="--cc:${trCC(c[c.length-1]||'')}"><div class="tr-dh"><button type="button" class="pbtn sm" data-a="tr-step" data-n="-1" aria-label="前一天"${i<=0?' disabled':''}>‹</button><div class="tr-dt"><div><b>${md(d)} 周${WD[dow(d)]}${rel?`<em>${rel}</em>`:''}</b><span>第 ${i+1} 天 / 共 ${n} 天${c.length?' · '+c.map(esc).join(' → '):''}</span></div></div><button type="button" class="pbtn sm" data-a="tr-step" data-n="1" aria-label="后一天"${i>=n-1?' disabled':''}>›</button></div>
${ev?`<div class="tr-evs">${ev}</div>`:''}
<div class="lab"><span>行程</span><span>一行一项，可以写时间</span></div>
<textarea id="tr-it-${d}" class="tr-it" data-ch="it" data-d="${d}" rows="${rows}" placeholder="10:00 深圳湾公园&#10;午饭 椰子鸡&#10;下午 欢乐港湾">${esc(it)}</textarea>
<div class="lab"><span>餐食</span><span>回去后合并进有常的饮食记录</span></div>
<div class="tr-ml">${MLS.map(([k,nm])=>`<label class="tr-mi"><span>${nm}</span><input id="tr-m-${k}-${d}" data-ch="meal" data-k="${k}" data-d="${d}" value="${esc(M[k]||'')}" placeholder="${k==='k'?'宝宝吃了什么':'吃了什么 · 在哪里'}" autocomplete="off" enterkeyhint="done"></label>`).join('')}</div>
<div class="lab"><span>花费</span><span>${ft?'CHF '+fmtA(ft):''}</span></div>
${bk.length?`<div class="tr-bkl">${bk.map(z=>`<div><i style="background:var(${TRCC[z.k]})"></i><span>${TRCN[z.k]} · ${esc(z.lab)}</span><b>CHF ${fmtA(z.v)}</b></div>`).join('')}</div>`:''}
${F.length?`<div class="fq-list">${F.map(finRow).join('')}</div>`:''}<button type="button" class="pbtn sm tr-add" data-a="f-new" data-d="${d}" data-cat="trip">＋ 记一笔</button></section>`}
function trCostTbl(T){const D0=trDays(T),t=today(),sel=trSel(T),by=trCosts(T);const tot=trSum(by);const cols=TRC;const mxr=Math.max(1,...D0.map(d=>trRowSum(by[d])));
 const cell=(v,k,lab)=>v>0?`<td class="tr-n" style="--tc:var(${TRCC[k]})" title="${esc(lab)}">${trF0(v)}</td>`:'<td class="tr-n tr-z">·</td>';
 const rows=D0.map(d=>{const r=by[d]||{L:[]};const s=trRowSum(r);return `<tr class="${d===t?'is-t':''}${d===sel?' on':''}" data-a="tr-go" data-d="${d}"><th scope="row"><b>${trMD(d)}</b> <small>${WD[dow(d)]}</small></th><td class="tr-n tr-s"><b>${s?trF0(s):'·'}</b><span class="tr-sb"><i style="width:${(s/mxr*100).toFixed(1)}%"></i></span></td>${cols.map(([k])=>cell(r[k]||0,k,r.L.filter(z=>z.k===k).map(z=>z.lab+' '+fmtA(z.v)).join('\n'))).join('')}</tr>`}).join('');
 const foot=`<tr><th scope="row">合计</th><td class="tr-n tr-s"><b>${trF0(tot)}</b></td>${cols.map(([k])=>`<td class="tr-n"><b>${trF0(trSum(by,k))}</b></td>`).join('')}</tr>`;
 const r=finRate(T.cur||'CNY');const bk=Object.values(by).reduce((a,x)=>a+x.L.filter(z=>z.src==='bk').reduce((b,z)=>b+z.v,0),0);
 return `<div class="tr-cs"><div><span class="tr-mu">总花费 · CHF</span><b>${trF0(tot)}</b><small>${T.cur&&T.cur!=='CHF'&&r>0?`≈ ${trCur(T.cur)}${trF0(tot/r)}`:''}</small></div><div><span class="tr-mu">预订（酒店 / 机票）</span><b>${trF0(bk)}</b></div><div><span class="tr-mu">路上记账</span><b>${trF0(tot-bk)}</b></div></div>
<div class="tr-stk" aria-hidden="true">${cols.map(([k])=>{const v=trSum(by,k);return v?`<i style="flex:${v.toFixed(2)};background:var(${TRCC[k]})"></i>`:''}).join('')}</div>
<div class="tr-tw"><table class="tr-tbl tr-ct"><thead><tr><th scope="col">日期</th><th scope="col" class="tr-n tr-s">合计</th>${cols.map(([k,n])=>`<th scope="col" class="tr-n" style="--tc:var(${TRCC[k]})">${({taxi:'市内',fun:'门票'})[k]||n}</th>`).join('')}</tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
<p class="note">单位瑞郎，${trFxNote()}。酒店按每晚分摊，机票算在出发那天。点一行看那天。</p>`}
function trBookTab(T){const G=trLegs(T),H=trHotels(T);
 return `<div class="tr-bk2"><section class="tr-sec"><div class="lab"><span>交通 · ${G.length} 段</span><button type="button" class="tr-ln" data-a="tr-leg-new">＋ 添加</button></div>${G.length?G.map(l=>trPass(l,true)).join(''):'<p class="empty">还没有交通。</p>'}</section>
<section class="tr-sec"><div class="lab"><span>住宿 · ${H.length} 段</span><button type="button" class="tr-ln" data-a="tr-hotel-new">＋ 添加</button></div>${H.length?H.map(h=>trHotelCard(T,h)).join(''):'<p class="empty">还没有住宿。</p>'}</section></div>`}
function trLegDlg(T,l){const x=l||{kind:'fly',d:trSel(T),cur:T.cur||'CNY'};const v=k=>esc(x[k]??'');S.dlg={type:'trleg',id:l?l.id:null,del:false};
 openDlg(`<h2>${l?'修改交通':'添加交通'}</h2><div class="g2"><label class="f">方式<select id="tl-kind">${TRK.map(([k,n])=>opt(k,n,x.kind||'tbd')).join('')}</select></label><label class="f">航班 / 车次<input id="tl-no" value="${v('no')}" autocomplete="off"></label></div>
<div class="g2"><label class="f">出发日期<input type="date" id="tl-d" value="${v('d')}"></label><label class="f">出发时间<input type="time" id="tl-dep" value="${v('dep')}"></label></div>
<div class="g2"><label class="f">出发地 · 航站楼<input id="tl-from" value="${v('from')}" autocomplete="off"></label><label class="f">代码<input id="tl-fc" value="${v('fc')}" maxlength="4" autocomplete="off"></label></div>
<div class="g2"><label class="f">到达日期（同一天可空）<input type="date" id="tl-arrD" value="${v('arrD')}"></label><label class="f">到达时间<input type="time" id="tl-arr" value="${v('arr')}"></label></div>
<div class="g2"><label class="f">到达地 · 航站楼<input id="tl-to" value="${v('to')}" autocomplete="off"></label><label class="f">代码<input id="tl-tc" value="${v('tc')}" maxlength="4" autocomplete="off"></label></div>
<div class="g2"><label class="f">座位 / 行李<input id="tl-seat" value="${v('seat')}" autocomplete="off"></label><label class="f">确认号 / 票号<input id="tl-conf" value="${v('conf')}" autocomplete="off"></label></div>
<div class="g2"><label class="f">价格（可空）<input id="tl-price" inputmode="decimal" value="${v('price')}" autocomplete="off"></label><label class="f">币种<select id="tl-cur">${FIN_CUR.map(c=>opt(c,c,x.cur||T.cur||'CNY')).join('')}</select></label></div>
<label class="f">备注<input id="tl-note" value="${v('note')}" autocomplete="off"></label>
<p class="note bad" id="dlg-err" role="alert"></p><div class="acts">${l?'<button type="button" class="btn ghost" data-a="tr-del">删除</button>':''}<span class="sp"></span><button type="button" class="btn" data-a="dlg-close">取消</button><button type="button" class="btn pri" data-a="tr-save">保存</button></div>`)}
function trHotelDlg(T,h){const H=trHotels(T);const last=H[H.length-1];const x=h||{in:last&&last.out<T.end?last.out:T.start,out:T.end,cur:T.cur||'CNY'};const v=k=>esc(x[k]??'');S.dlg={type:'trhotel',id:h?h.id:null,del:false};
 openDlg(`<h2>${h?'修改住宿':'添加住宿'}</h2><label class="f">酒店<input id="th-name" value="${v('name')}" autocomplete="off"></label>
<div class="g2"><label class="f">简称<input id="th-sn" value="${v('sn')}" autocomplete="off"></label><label class="f">城市<input id="th-city" value="${v('city')}" autocomplete="off"></label></div>
<div class="g2"><label class="f">入住<input type="date" id="th-in" value="${v('in')}"></label><label class="f">入住时间<input id="th-ciT" value="${v('ciT')}" placeholder="15:00" autocomplete="off"></label></div>
<div class="g2"><label class="f">退房<input type="date" id="th-out" value="${v('out')}"></label><label class="f">退房时间<input id="th-coT" value="${v('coT')}" placeholder="12:00" autocomplete="off"></label></div>
<label class="f">地址<input id="th-addr" value="${v('addr')}" autocomplete="off"></label>
<div class="g2"><label class="f">电话<input id="th-tel" value="${v('tel')}" inputmode="tel" autocomplete="off"></label><label class="f">确认号<input id="th-conf" value="${v('conf')}" autocomplete="off"></label></div>
<div class="g2"><label class="f">房费总价（可空）<input id="th-price" inputmode="decimal" value="${v('price')}" autocomplete="off"></label><label class="f">币种<select id="th-cur">${FIN_CUR.map(c=>opt(c,c,x.cur||T.cur||'CNY')).join('')}</select></label></div>
<label class="f">备注<input id="th-note" value="${v('note')}" autocomplete="off"></label>
<p class="note bad" id="dlg-err" role="alert"></p><div class="acts">${h?'<button type="button" class="btn ghost" data-a="tr-del">删除</button>':''}<span class="sp"></span><button type="button" class="btn" data-a="dlg-close">取消</button><button type="button" class="btn pri" data-a="tr-save">保存</button></div>`)}
function trDlgSave(){const dl=S.dlg;const T=trPick();if(!dl||!T)return;
 if(dl.type==='trleg'){const d=V('tl-d');if(!okD(d))return dErr('请填出发日期');let ad=V('tl-arrD');if(ad&&!okD(ad))ad='';if(ad===d)ad='';const p=finParse(V('tl-price'));const old=(T.legs||[]).find(z=>z.id===dl.id)||{};
  const o={...old,id:dl.id||uid(),kind:V('tl-kind')||'tbd',no:V('tl-no'),d,dep:V('tl-dep'),from:V('tl-from'),fc:V('tl-fc').toUpperCase(),arrD:ad,arr:V('tl-arr'),to:V('tl-to'),tc:V('tl-tc').toUpperCase(),seat:V('tl-seat'),conf:V('tl-conf'),price:p>0?p:'',cur:V('tl-cur')||T.cur,note:V('tl-note')};
  closeDlg();trSave(T,x=>{x.legs=[...(x.legs||[]).filter(z=>z.id!==o.id),o]});return toast('已保存')}
 if(dl.type==='trhotel'){const a=V('th-in'),b=V('th-out');if(!okD(a)||!okD(b))return dErr('请填入住和退房日期');if(b<=a)return dErr('退房要晚于入住');const p=finParse(V('th-price'));const old=(T.hotels||[]).find(z=>z.id===dl.id)||{};
  const o={...old,id:dl.id||uid(),name:V('th-name')||'酒店',sn:V('th-sn'),city:V('th-city'),in:a,out:b,ciT:V('th-ciT'),coT:V('th-coT'),addr:V('th-addr'),tel:V('th-tel'),conf:V('th-conf'),price:p>0?p:'',cur:V('th-cur')||T.cur,note:V('th-note')};
  closeDlg();trSave(T,x=>{x.hotels=[...(x.hotels||[]).filter(z=>z.id!==o.id),o]});return toast('已保存')}}
function trDlgDel(el){const dl=S.dlg;const T=trPick();if(!dl||!dl.id||!T)return;if(!dl.del){dl.del=true;el.textContent='确认删除';el.classList.remove('ghost');el.classList.add('danger');return}closeDlg();
 if(dl.type==='trleg')trSave(T,x=>{x.legs=(x.legs||[]).filter(z=>z.id!==dl.id)});if(dl.type==='trhotel')trSave(T,x=>{x.hotels=(x.hotels||[]).filter(z=>z.id!==dl.id)});toast('已删除')}

/* ================= 记账 ================= */
function ymAdd(m,n){const d=new Date(+m.slice(0,4),+m.slice(5,7)-1+n,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)}
function vFin(){const m=S.finM;const L=D.fin.filter(x=>x.d.slice(0,7)===m).sort((a,b)=>(b.d+(b.t||'')).localeCompare(a.d+(a.t||'')));const tot=L.reduce((a,x)=>a+chfOf(x),0);const r=finRate('CNY');
 let h=`<h1 class="pg">记账</h1><div class="mn"><button type="button" class="btn sm" data-a="fm" data-n="-1">‹</button><b>${+m.slice(0,4)}年${+m.slice(5,7)}月</b><button type="button" class="btn sm" data-a="fm" data-n="1">›</button></div>
<div class="fsum"><b>CHF ${fmtA(tot)}</b><small>${r>0?'≈ ¥'+fmtA(tot/r,0):''} · ${L.length} 笔</small></div><button type="button" class="btn pri wide" data-a="f-new" data-d="${today()}">＋ 记一笔</button>`;
 if(L.length){const by={};for(const x of L)by[x.cat]=(by[x.cat]||0)+chfOf(x);const R=Object.entries(by).sort((a,b)=>b[1]-a[1]);
  h+=`<div class="lab"><span>分类</span><span>CHF</span></div><div class="tr-cl">${R.map(([k,v])=>`<div><i style="background:var(--c-${({trip:'kid',food:'meal',baby:'family',shop:'family',move:'commute',fun:'ai',health:'health',learn:'study'})[k]||'life'})"></i><span>${esc(finCat(k).n)}</span><b>${fmtA(v)}</b><small>${Math.round(v/tot*100)}%</small></div>`).join('')}</div>`;
  let cur='';h+='<div class="lab"><span>明细</span><span></span></div>';
  for(const x of L){if(x.d!==cur){cur=x.d;const dt=L.filter(z=>z.d===cur).reduce((a,z)=>a+chfOf(z),0);h+=`<p class="fd-day"><span>${md(cur)} 周${WD[dow(cur)]}</span><span>CHF ${fmtA(dt)}</span></p>`}h+=finRow(x)}}
 else h+='<p class="empty">这个月还没有记账。</p>';
 h+=`<p class="note">外币按记账时的汇率折成瑞郎，汇率在「数据」页里。</p>`;return h}
function finDlg(o){o=o||{};const x=o.id?D.fin.find(z=>z.id===o.id):null;const now=new Date();
 const st=S.dlg&&S.dlg.type==='fin'&&S.dlg.keep?S.dlg:{type:'fin',id:x?x.id:null,cat:x?x.cat:(o.cat||'trip'),sub:x?x.sub:'',cur:x?x.cur:(o.cur||'CNY'),amt:x?String(x.amt):'',d:x?x.d:(o.d||today()),t:x?(x.t||''):(o.d&&o.d!==today()?'':hm(now)),note:x?(x.note||''):'',del:false};
 st.keep=false;S.dlg=st;const c=finCat(st.cat);
 openDlg(`<h2>${x?'修改这一笔':'记一笔'}</h2><div class="amt"><input id="fd-amt" data-ch="fd-amt" inputmode="decimal" value="${esc(st.amt)}" placeholder="0" autocomplete="off" data-focus></div>
<div class="chips" style="margin-top:8px">${FIN_CUR.map(k=>`<button type="button" class="chip${st.cur===k?' on':''}" data-a="fd-cur" data-k="${k}">${k}</button>`).join('')}</div><p class="cv" id="fd-cv">${fdCv(st)}</p>
<p class="fl">类别</p><div class="chips">${FIN_ORD.map(k=>`<button type="button" class="chip${st.cat===k?' on':''}" data-a="fd-cat" data-k="${k}">${esc(finCat(k).n)}</button>`).join('')}</div>
${c.subs.length?`<p class="fl">小类</p><div class="chips">${c.subs.map(s=>`<button type="button" class="chip${st.sub===s?' on':''}" data-a="fd-sub" data-k="${esc(s)}">${esc(s)}</button>`).join('')}</div>`:''}
<div class="g2"><label class="f">日期<input type="date" id="fd-d" value="${esc(st.d)}"></label><label class="f">时间（可空）<input type="time" id="fd-t" value="${esc(st.t)}"></label></div>
<label class="f">备注<input id="fd-note" value="${esc(st.note)}" placeholder="在哪里 · 买了什么" autocomplete="off"></label>
<p class="note bad" id="dlg-err" role="alert"></p><div class="acts">${x?'<button type="button" class="btn ghost" data-a="fd-del">删除</button>':''}<span class="sp"></span><button type="button" class="btn" data-a="dlg-close">取消</button><button type="button" class="btn pri" data-a="fd-save">保存</button></div>`)}
function fdCv(st){const a=finParse(st.amt);if(!(a>0))return st.cur==='CHF'?'':`1 ${st.cur} = ${finRate(st.cur)?fmtA(finRate(st.cur),4):'?'} CHF`;if(st.cur==='CHF')return '';const r=finRate(st.cur);return r?`≈ CHF ${fmtA(a*r)} · 1 ${st.cur} = ${fmtA(r,4)} CHF`:'这个币种还没有汇率，到「数据」页填一下'}
function fdKeep(){const st=S.dlg;if(!st||st.type!=='fin')return;st.amt=V('fd-amt');st.d=V('fd-d')||st.d;st.t=V('fd-t');st.note=V('fd-note');st.keep=true}
function fdSave(){const st=S.dlg;fdKeep();const a=finParse(st.amt);if(!(a>0))return dErr('请填金额');if(!okD(st.d))return dErr('请填日期');
 const old=st.id?D.fin.find(z=>z.id===st.id):null;const it={...(old||{}),id:st.id||uid(),d:st.d,t:st.t,amt:Math.round(a*100)/100,cur:st.cur,cat:st.cat,sub:st.sub,note:st.note,at:new Date().toISOString()};
 if(st.cur!=='CHF'){const r=finRate(st.cur);if(!old||old.cur!==st.cur||!old.rate)it.rate=r?+r.toFixed(6):0}else delete it.rate;
 D.fin=[...D.fin.filter(z=>z.id!==it.id),it];save();closeDlg();render();toast(`已记 ${trCur(it.cur)}${fmtA(it.amt)}${it.cur!=='CHF'?' ≈ CHF '+fmtA(chfOf(it)):''}`)}

/* ================= 读书 ================= */
function vRead(){const L=[...D.reading.map(x=>({...x,_k:'r'})),...D.jots.map(x=>({...x,_k:'j'}))].sort((a,b)=>(b.d+(b.at||'')).localeCompare(a.d+(a.at||'')));
 let h=`<h1 class="pg">读书</h1><div class="acts" style="margin-top:0"><button type="button" class="btn pri" data-a="rr-new">＋ 读书记录</button><button type="button" class="btn" data-a="jt-new">＋ 笔记</button></div>
<p class="note">书在 Readify 里读或听，这里记读了哪本、哪几章、多久，还有思维导图或笔记。回去后合并进有常的读书记录和笔记本。</p>`;
 if(!L.length)return h+'<p class="empty">还没有记录。</p>';let cur='';
 for(const x of L){if(x.d!==cur){cur=x.d;h+=`<div class="lab"><span>${md(cur)} 周${WD[dow(cur)]}</span><span></span></div>`}
  if(x._k==='r')h+=`<div class="ri" role="button" tabindex="0" data-a="rr-edit" data-id="${esc(x.id)}"><b>《${esc(x.item||'')}》${x.min?` <span class="tg">${dur(x.min)}</span>`:''}</b>${(x.chs||[]).length||x.note?`<small>${esc([...(x.chs||[]),x.note].filter(Boolean).join('\n'))}</small>`:''}</div>`;
  else{const nb=NB0.find(n=>n.k===x.nb);h+=`<div class="ri" role="button" tabindex="0" data-a="jt-edit" data-id="${esc(x.id)}"><b><span class="tg">${esc(nb?nb.n:'杂记')}</span>${esc(x.title||'笔记')}</b><small>${esc(x.t||'')}</small></div>`}}
 return h}
function bookOpts(sel){const B=D.books.slice().sort((a,b)=>(a.name||'').localeCompare(b.name||'','zh'));return B.map(b=>opt(b.name,b.name,sel)).join('')}
function rrDlg(x){S.dlg={type:'rr',id:x?x.id:null,del:false};const v=x||{d:today(),item:'',min:'',chs:[],note:''};const inList=D.books.some(b=>b.name===v.item);
 openDlg(`<h2>${x?'修改读书记录':'读书记录'}</h2><label class="f">书<select id="rr-book" data-ch="rr-book"><option value="">选一本…</option>${bookOpts(inList?v.item:'')}<option value="__other"${v.item&&!inList?' selected':''}>其他（自己填）</option></select></label>
<label class="f" id="rr-ow"${v.item&&!inList?'':' hidden'}>书名<input id="rr-other" value="${esc(inList?'':v.item)}" autocomplete="off"></label>
<div class="g2"><label class="f">日期<input type="date" id="rr-d" value="${esc(v.d)}"></label><label class="f">分钟<input id="rr-min" inputmode="numeric" value="${esc(v.min||'')}" autocomplete="off"></label></div>
<label class="f">章节（一行一章）<textarea id="rr-chs" rows="3">${esc((v.chs||[]).join('\n'))}</textarea></label>
<label class="f">备注<input id="rr-note" value="${esc(v.note||'')}" autocomplete="off"></label>
<p class="note bad" id="dlg-err" role="alert"></p><div class="acts">${x?'<button type="button" class="btn ghost" data-a="rr-del">删除</button>':''}<span class="sp"></span><button type="button" class="btn" data-a="dlg-close">取消</button><button type="button" class="btn pri" data-a="rr-save">保存</button></div>`)}
function rrSave(){const dl=S.dlg;const b=V('rr-book');const item=b==='__other'?V('rr-other'):b;if(!item)return dErr('请选书或填书名');const d=V('rr-d');if(!okD(d))return dErr('请填日期');
 const o={...(D.reading.find(z=>z.id===dl.id)||{}),id:dl.id||uid(),d,item,min:Math.max(0,parseInt(V('rr-min'),10)||0),chs:V('rr-chs').split('\n').map(s=>s.trim()).filter(Boolean),note:V('rr-note'),at:new Date().toISOString()};
 D.reading=[...D.reading.filter(z=>z.id!==o.id),o];if(!D.books.some(z=>z.name===item))D.books.push({id:'l'+uid(),name:item,local:true});save();closeDlg();render();toast('已保存')}
function jtDlg(x){const v=x||{d:today(),nb:'C',title:'',t:''};S.dlg={type:'jt',id:x?x.id:null,nb:v.nb||'C',del:false};
 openDlg(`<h2>${x?'修改笔记':'笔记'}</h2><p class="fl">笔记本</p><div class="chips">${NB0.map(n=>`<button type="button" class="chip${S.dlg.nb===n.k?' on':''}" data-a="jt-nb" data-k="${n.k}">${esc(n.n)}</button>`).join('')}</div>
<label class="f">标题<input id="jt-title" value="${esc(v.title)}" placeholder="如：《焦虑的一代》思维导图" autocomplete="off"></label>
<label class="f">内容<textarea id="jt-t" rows="10">${esc(v.t)}</textarea></label>
<div class="g2"><label class="f">日期<input type="date" id="jt-d" value="${esc(v.d)}"></label><span></span></div>
<p class="note bad" id="dlg-err" role="alert"></p><div class="acts">${x?'<button type="button" class="btn ghost" data-a="jt-del">删除</button>':''}<span class="sp"></span><button type="button" class="btn" data-a="dlg-close">取消</button><button type="button" class="btn pri" data-a="jt-save">保存</button></div>`)}
function jtSave(){const dl=S.dlg;const t=V('jt-t'),title=V('jt-title');if(!t&&!title)return dErr('写点内容');const d=V('jt-d');if(!okD(d))return dErr('请填日期');
 const o={...(D.jots.find(z=>z.id===dl.id)||{}),id:dl.id||uid(),d,nb:dl.nb||'C',title,t,at:new Date().toISOString()};D.jots=[...D.jots.filter(z=>z.id!==o.id),o];save();closeDlg();render();toast('已保存')}

/* ================= 数据：导入 / 导出 / 汇率 ================= */
function vData(){const sw=!!(navigator.serviceWorker&&navigator.serviceWorker.controller);const days=D.lastExport?Math.floor((Date.now()-D.lastExport)/864e5):null;const T=trPick();
 const fx=D.fx||{rates:{}};
 return `<h1 class="pg">数据</h1>
<div class="lab"><span>状态</span><span></span></div><dl class="kv"><dt>离线可用</dt><dd>${sw?'<span class="ok">已就绪，没网也能打开</span>':'<span class="bad">还没就绪：联网时打开一次，再刷新一下</span>'}</dd>
<dt>数据保护</dt><dd id="persist">检查中…</dd><dt>旅行</dt><dd>${T?esc(T.name)+' · '+md(T.start)+'–'+md(T.end):'还没导入'}</dd>
<dt>记录</dt><dd>${D.recs.length} 条时间 · ${D.fin.length} 笔账 · ${D.reading.length} 条读书 · ${D.jots.length} 条笔记</dd>
<dt>上次导出</dt><dd>${D.lastExport?new Date(D.lastExport).toLocaleString('zh-CN',{hour12:false})+(days>=3?' <span class="bad">（'+days+' 天前）</span>':''):'<span class="bad">还没导出过</span>'}</dd></dl>
<div class="lab"><span>导出备份</span><span>隔几天导出一次</span></div>
<div class="stack"><button type="button" class="btn pri" data-a="ex-share">分享备份文件（微信 / 邮件 / 存到文件）</button><button type="button" class="btn" data-a="ex-dl">下载备份文件</button><button type="button" class="btn" data-a="ex-copy">复制全部数据（文字）</button></div>
<p class="note">数据只存在这台手机的浏览器里：卸载这个 app、清除 Chrome 的网站数据，都会把它删掉。导出的文件就是全部数据，回去后在有常里导入，或者发给我合并。</p>
<div class="lab"><span>导入</span><span></span></div>
<label class="btn" style="display:flex;align-items:center;justify-content:center">选择文件导入<input type="file" id="imp" data-ch="imp" accept=".json,.txt,application/json,text/plain" hidden></label>
<p class="note">导入从有常带出来的旅行文件，会加进来，不会覆盖已有记录；导入自己导出的备份文件，会用备份替换现在的数据（会先问你）。</p>
<div class="lab"><span>汇率</span><span>1 单位外币 = ? CHF</span></div>
${['CNY','HKD','EUR'].map(c=>`<label class="f">${c}<input id="fx-${c}" data-ch="fx" data-k="${c}" inputmode="decimal" value="${esc(fx.rates&&fx.rates[c]||'')}" autocomplete="off"></label>`).join('')}
<p class="note">${fx.date?`来自 ${md(fx.date)} ${esc(fx.src||'')}`:''}。改了以后，新记的账按新汇率；已经记过的保持原来的汇率。</p>
<div class="lab"><span>其他</span><span></span></div><button type="button" class="btn ghost" data-a="wipe">清空这台手机上的所有数据</button>
<p class="note">有常 · 离线版 v1。不连任何服务器，不需要 Claude。</p>`}
function exportObj(){return {app:'youchang-lite',v:1,exportedAt:new Date().toISOString(),data:D}}
function exText(){D.lastExport=Date.now();save();return JSON.stringify(exportObj())}
async function exShare(){const txt=exText();const name=`youchang-lite-${today()}.txt`;let f=null;try{f=new File([txt],name,{type:'text/plain'})}catch(_){}
 if(f&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'有常离线版备份'});toast('已交出备份');render();return}catch(e){if(e&&e.name==='AbortError'){render();return}}}
 exDownload(txt)}
function exDownload(txt){txt=txt||exText();try{const b=new Blob([txt],{type:'application/json'});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=`youchang-lite-${today()}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);toast('已保存到「下载」')}catch(e){toast('导不出文件：'+e.message)}render()}
async function exCopy(){const txt=exText();try{await navigator.clipboard.writeText(txt);toast('已复制，可以粘贴到微信「文件传输助手」')}catch(e){toast('复制失败：'+e.message)}render()}
function importText(txt){let o;try{o=JSON.parse(txt)}catch(e){return toast('这个文件读不出来')}
 if(o&&o.app==='youchang-lite'&&o.data&&o.data.v===1){S.dlg={type:'restore',data:o.data};openDlg(`<h2>用这个备份替换现在的数据？</h2><p>备份时间：${esc(new Date(o.exportedAt).toLocaleString('zh-CN',{hour12:false}))}</p><p class="note">备份里有 ${o.data.recs.length} 条时间、${o.data.fin.length} 笔账、${o.data.reading.length} 条读书、${o.data.jots.length} 条笔记。现在手机上的数据会被替换。</p><div class="acts"><span class="sp"></span><button type="button" class="btn" data-a="dlg-close">取消</button><button type="button" class="btn danger" data-a="restore">替换</button></div>`);return}
 if(o&&o.app==='youchang-seed'){let nT=0;for(const [id,T] of Object.entries(o.trips||{})){const L=D.trips[id];if(!L){D.trips[id]=T;nT++;continue}
   const days={...(T.days||{})};for(const [d,v] of Object.entries(L.days||{}))if(v&&v.it)days[d]={...(days[d]||{}),it:v.it};D.trips[id]={...T,days,updLite:L.updLite||''};nT++}
  if(o.fx&&o.fx.rates&&(!D.fx||!D.fx.date||(o.fx.date||'')>=D.fx.date))D.fx=o.fx;
  for(const b of o.books||[])if(b&&b.name&&!D.books.some(z=>z.name===b.name))D.books.push(b);
  for(const [d,m] of Object.entries(o.meals||{})){const M=mealsOf(d);for(const k of ['b','l','d','k'])if(!M[k]&&m[k])M[k]=m[k]}
  D.seedAt=o.exportedAt||new Date().toISOString();save();render();return toast(`已导入：${nT} 次旅行、${(o.books||[]).length} 本书、汇率`)}
 toast('不是有常的数据文件')}
async function persistCheck(){const e=document.getElementById('persist');try{if(!navigator.storage||!navigator.storage.persisted){if(e)e.textContent='这个浏览器不支持';return}let p=await navigator.storage.persisted();if(!p&&navigator.storage.persist)p=await navigator.storage.persist();const est=navigator.storage.estimate?await navigator.storage.estimate():null;
  if(e)e.innerHTML=(p?'<span class="ok">已申请长期保存</span>':'<span class="bad">浏览器没答应长期保存，更要记得导出</span>')+(est?` · 已用 ${Math.max(1,Math.round((est.usage||0)/1024))} KB`:'')}catch(_){if(e)e.textContent='—'}}

/* ================= 事件 ================= */
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;const T=trPick();
 switch(a){
 case 'tab':S.tab=el.dataset.t;try{localStorage.setItem('ycl:tab',S.tab)}catch(_){}render();window.scrollTo(0,0);if(S.tab==='data')persistCheck();return;
 case 'd-step':S.date=addD(S.date,+el.dataset.n);return render();
 case 'd-today':S.date=today();return render();
 case 'q-tap':{const q=QCN[el.dataset.k];if(!q)return;if(D.run&&D.run.qk===q.k&&!q.subs.length)return toast('正在计时，点「结束」停止');if(!q.subs.length)return qStart(q.k,'');S.qOpen=S.qOpen===q.k?'':q.k;return render()}
 case 'q-start':return qStart(el.dataset.k,el.dataset.s||'');
 case 'q-end':return qEnd();
 case 'q-cancel':{if(!D.run)return;if(!el.dataset.sure){el.dataset.sure='1';el.textContent='确认放弃';el.classList.add('danger');return}D.run=null;save();render();return toast('已放弃这次计时')}
 case 'r-new':return recDlg(null);
 case 'r-edit':return recDlg(D.recs.find(r=>r.id===el.dataset.id));
 case 'rd-q':{const dl=S.dlg;dl.qk=el.dataset.k;document.querySelectorAll('[data-a="rd-q"]').forEach(b=>b.classList.toggle('on',b.dataset.k===dl.qk));const q=QCN[dl.qk];const dlst=document.getElementById('rd-subs');if(dlst)dlst.innerHTML=q.subs.map(s=>opt(s,s)).join('');return}
 case 'rd-save':return recSave();
 case 'rd-del':{const dl=S.dlg;if(!dl.del){dl.del=true;el.textContent='确认删除';el.classList.remove('ghost');el.classList.add('danger');return}D.recs=D.recs.filter(r=>r.id!==dl.id);markDel('recs',dl.id);save();closeDlg();render();return toast('已删除')}
 case 'dlg-close':return closeDlg();
 case 'go-trip':S.tab='trip';S.trTab='day';S.trSel=el.dataset.d;render();return window.scrollTo(0,0);
 case 'tr-tab':S.trTab=el.dataset.t;try{localStorage.setItem('ycl:trtab',S.trTab)}catch(_){}render();return window.scrollTo(0,0);
 case 'tr-day':S.trSel=el.dataset.d;return render();
 case 'tr-go':S.trSel=el.dataset.d;S.trTab='day';render();return window.scrollTo(0,0);
 case 'tr-step':{if(!T)return;const s=addD(trSel(T),+el.dataset.n);if(s>=T.start&&s<=T.end){S.trSel=s;render()}return}
 case 'tr-leg-new':return T&&trLegDlg(T,null);
 case 'tr-leg':return T&&trLegDlg(T,(T.legs||[]).find(z=>z.id===el.dataset.id));
 case 'tr-hotel-new':return T&&trHotelDlg(T,null);
 case 'tr-hotel':{if(e.target.closest('a'))return;return T&&trHotelDlg(T,(T.hotels||[]).find(z=>z.id===el.dataset.id))}
 case 'tr-save':return trDlgSave();
 case 'tr-del':return trDlgDel(el);
 case 'f-new':return finDlg({d:el.dataset.d||today(),cat:el.dataset.cat||(tripOn(el.dataset.d||today())?'trip':'food'),cur:tripOn(el.dataset.d||today())?((tripOn(el.dataset.d||today())||{}).cur||'CNY'):'CHF'});
 case 'f-edit':return finDlg({id:el.dataset.id});
 case 'fd-cur':fdKeep();S.dlg.cur=el.dataset.k;return finDlg();
 case 'fd-cat':fdKeep();if(S.dlg.cat!==el.dataset.k){S.dlg.cat=el.dataset.k;S.dlg.sub=''}return finDlg();
 case 'fd-sub':fdKeep();S.dlg.sub=S.dlg.sub===el.dataset.k?'':el.dataset.k;return finDlg();
 case 'fd-save':return fdSave();
 case 'fd-del':{const dl=S.dlg;if(!dl.del){dl.del=true;el.textContent='确认删除';el.classList.remove('ghost');el.classList.add('danger');return}D.fin=D.fin.filter(z=>z.id!==dl.id);markDel('fin',dl.id);save();closeDlg();render();return toast('已删除')}
 case 'fm':S.finM=ymAdd(S.finM,+el.dataset.n);return render();
 case 'rr-new':return rrDlg(null);
 case 'rr-edit':return rrDlg(D.reading.find(z=>z.id===el.dataset.id));
 case 'rr-save':return rrSave();
 case 'rr-del':{const dl=S.dlg;if(!dl.del){dl.del=true;el.textContent='确认删除';el.classList.remove('ghost');el.classList.add('danger');return}D.reading=D.reading.filter(z=>z.id!==dl.id);markDel('reading',dl.id);save();closeDlg();render();return toast('已删除')}
 case 'jt-new':return jtDlg(null);
 case 'jt-edit':return jtDlg(D.jots.find(z=>z.id===el.dataset.id));
 case 'jt-nb':S.dlg.nb=el.dataset.k;document.querySelectorAll('[data-a="jt-nb"]').forEach(b=>b.classList.toggle('on',b.dataset.k===S.dlg.nb));return;
 case 'jt-save':return jtSave();
 case 'jt-del':{const dl=S.dlg;if(!dl.del){dl.del=true;el.textContent='确认删除';el.classList.remove('ghost');el.classList.add('danger');return}D.jots=D.jots.filter(z=>z.id!==dl.id);markDel('jots',dl.id);save();closeDlg();render();return toast('已删除')}
 case 'ex-share':return exShare();
 case 'ex-dl':return exDownload();
 case 'ex-copy':return exCopy();
 case 'restore':{const dl=S.dlg;if(!dl||!dl.data)return;D={...blank(),...dl.data};save();closeDlg();render();return toast('已用备份替换')}
 case 'wipe':{if(!el.dataset.sure){el.dataset.sure='1';el.textContent='再点一次：真的清空（先导出备份！）';el.classList.add('danger');return}D=blank();save();render();return toast('已清空')}
 }});
document.getElementById('ov').addEventListener('click',e=>{if(e.target.id==='ov')closeDlg()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.getElementById('ov').hidden)closeDlg();if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[role="button"][data-a]')){e.preventDefault();e.target.click()}});
let chT=0;
function commit(el,quiet){const k=el.dataset.ch;const T=trPick();
 if(k==='it'&&T){const d=el.dataset.d,v=el.value.replace(/\s+$/,'');const cur=(T.days&&T.days[d]&&T.days[d].it)||'';if(cur===v)return;trSave(T,x=>{x.days=x.days||{};x.days[d]={...(x.days[d]||{}),it:v}},quiet)}
 if(k==='meal'){const d=el.dataset.d,M=mealsOf(d),v=el.value.trim();if((M[el.dataset.k]||'')===v)return;M[el.dataset.k]=v;save()}
 if(k==='run-note'&&D.run){D.run.note=el.value;save()}}
document.addEventListener('input',e=>{const el=e.target;if(!el.dataset)return;const k=el.dataset.ch;
 if(k==='fd-amt'){const st=S.dlg;if(st){st.amt=el.value;const o=document.getElementById('fd-cv');if(o)o.textContent=fdCv(st)}return}
 if(k==='it'){const n=Math.max(3,el.value.split('\n').length+1);if(el.rows!==n)el.rows=n}
 if(k==='it'||k==='meal'||k==='run-note'){clearTimeout(chT);chT=setTimeout(()=>{if(el.isConnected)commit(el,true)},800)}});
document.addEventListener('change',e=>{const el=e.target;if(!el.dataset)return;const k=el.dataset.ch;
 if(k==='it'||k==='meal'||k==='run-note'){clearTimeout(chT);return commit(el,k!=='it')}
 if(k==='rr-book'){const w=document.getElementById('rr-ow');if(w)w.hidden=el.value!=='__other';return}
 if(k==='fx'){const v=finParse(el.value);D.fx=D.fx||{rates:{}};D.fx.rates=D.fx.rates||{};if(v>0){D.fx.rates[el.dataset.k]=v;D.fx.src='手动填写';D.fx.date=today()}save();return toast('汇率已更新')}
 if(k==='imp'){const f=el.files&&el.files[0];if(!f)return;const r=new FileReader();r.onload=()=>importText(String(r.result||''));r.readAsText(f);el.value=''}});
setInterval(()=>{if(!D.run)return;const m=dur((Date.now()-D.run.ts)/60000);const a=document.getElementById('run-el');if(a&&a.textContent!==m)a.textContent=m;const b=document.getElementById('hd-el');if(b&&b.textContent!==m)b.textContent=m},5000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;D=load();const t=today();if(S.lastToday!==t){if(S.date===S.lastToday)S.date=t;S.lastToday=t}if(document.getElementById('ov').hidden)render()});
window.addEventListener('storage',e=>{if(e.key===KEY){D=load();if(document.getElementById('ov').hidden)render()}});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').then(()=>{if(S.tab==='data')setTimeout(render,800)}).catch(e=>console.warn('sw',e));
document.getElementById('bnav').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(!b)return;S.tab=b.dataset.tab;try{localStorage.setItem('ycl:tab',S.tab)}catch(_){}render();window.scrollTo(0,0);if(S.tab==='data')persistCheck()});
render();if(S.tab==='data')persistCheck();
if(navigator.storage&&navigator.storage.persisted)navigator.storage.persisted().then(p=>{if(!p&&navigator.storage.persist)navigator.storage.persist()}).catch(()=>{});
