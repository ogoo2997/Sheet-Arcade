// Plan entries identify a specific step on a particular sheet. Never store live
// object references or executable commands in localStorage.
const fixed=(x,d=2)=>Number(x.toFixed(d));
const amount=n=>n>=1e7?n.toExponential(2):n.toLocaleString('en-US');
const percent=n=>fixed(n*100,1)+'%';
const slabName=s=>word(s.alias+'模組',s.name+'石板');
const slabTitle=r=>slabName(Forge.slabs[r.slab])+' '+rank(r.rank);
const fundsLabel=()=>word('預算','金幣'),shardLabel=()=>word('餘料','碎片');
const towerAction=t=>!Forge.cost(t)?word('已完成','精煉已滿'):t.level<5?word('提升規格','寶石升階'):word('精加工','寶石精煉');
const nextTower=t=>t.level<5?{...t,level:t.level+1}:{...t,mastery:(t.mastery||0)+1};
function towerStats(t){
 const s=TD.effective(g,t);
 let haste=0;
 for(const other of g.towers){
  if(sameCell(other,t.x,t.y))continue;
  const a=TD.stats(other.type,other.level);
  if(a.aura>haste&&(other.x-t.x)**2+(other.y-t.y)**2<=a.auraRange**2)haste=a.aura
 }
 return {...s,delay:s.delay/(1+haste)}
}
function slabEffect(s,r){
 const i=Forge.slabs.indexOf(s),name=word(['效率','產量','移速','阻力'][i],['攻速','傷害及毒傷','移速','護甲'][i]);
 return name+' '+(i<2?'+':'−')+percent(s.values[r-1])+'　·　'+s.ranges[r-1]+' 格'
}
function rockDetail(t){
 const s=Forge.slabs[t.slab];
 const label=s?slabTitle(t):word('封存格','石牆');
 const info=s?slabEffect(s,t.rank)+'。'+word('作用區域已標出。','同款石板重疊取最高效果。'):word('使用餘料加工，保留封存狀態。空白封存格可以免費拆除。','消耗碎片刻製石板，保留阻擋效果。未刻製的石牆可以免費拆除。');
 return '<div class="rockblock">'+(s?stamp(s):icon('dots',22))+'<b>'+label+'</b></div><p class="intro">'+info+'</p>'+
 btn('lab:slab','batch',s?word('模組管理','管理石板'):word('材料加工','刻製石板'),'primary wideBtn')+
 (s?'':btn('remove','wipe',word('解除封存','拆除石牆'),'wideBtn',disabled(!canEdit())))
}
function towerKey(t){return ['t',key(t.x,t.y),t.type,t.level+(t.mastery||0)].join('.')}
function rockKey(r,i){return ['s',key(r.x,r.y),i,r.rank||0].join('.')}
function project(id){
 if(typeof id!=='string'||id.length>22)return;
 const [kind,a,b]=id.split('.'),i=Number(a);
 let title,price,run,target=null;
 if(kind==='r'){
  const r=Forge.research[i],n=g.research[i];
  if(!Number.isInteger(i)||!r||id!=='r.'+i+'.'+n)return;
  title=word(r.alias,r.name)+' '+rank(n+1);price=r.costs[n];run=()=>Forge.study(g,i)
 }else if(kind==='q'&&id==='q.'+g.quality){
  title=word('品管','品質')+' '+(g.quality+1);price=TD.qualityCost(g);run=()=>qualityAllowed()&&TD.quality(g)
 }else if(kind==='t'){
  const t=target=g.towers.find(p=>key(p.x,p.y)===i);
  if(!t||towerKey(t)!==id)return;
  title=pos(t)+' '+tag(nextTower(t));price=Forge.cost(t);run=()=>Forge.improve(g,t)
 }else if(kind==='s'){
  const r=target=g.rocks.find(p=>key(p.x,p.y)===i),j=Number(b),s=Forge.slabs[j];
  if(!r||!Number.isInteger(j)||!s||rockKey(r,j)!==id||(r.slab!=null&&r.slab!==j))return;
  title=pos(r)+' '+slabName(s)+' '+rank((r.rank||0)+1);
  price=s.costs[r.rank||0];run=()=>Forge.engrave(g,r,j)
 }
 if(!price)return;
 const material=kind==='s',unit=material?shardLabel():fundsLabel();
 const need=Math.max(0,price-(material?g.shards:g.cash));
 const locked=!canEdit()?word('待整備','整備時開放'):kind==='q'&&!qualityAllowed()?word('取樣前','放置前'):'';
 return {id,kind,title,price,run,target,material,unit,need,locked}
}
function cleanGoals(){
 const seen=new Set();
 g.goals=(Array.isArray(g.goals)?g.goals:[]).filter(id=>{
  const p=project(id);if(!p)return false;
  const idKey=p.target||id;if(seen.has(idKey))return false;
  seen.add(idKey);return true
 }).slice(0,3)
}
const goalBalance=p=>p.need?'差 '+p.need+' '+p.unit:p.locked||'可執行';
function goalSummary(){
 if(!g.goals.length)return '';
 const p=project(g.goals[0]),state=goalBalance(p);
 return btn('lab:list','flag','<span>'+p.title+'</span><b id="goalBalance">'+state+'</b>','goalBar')
}
function projectButtons(id,label='升級'){
 const p=project(id);if(!p)return '<span class="labMax">已滿級</span>';
 const pin=g.goals.includes(id);
 const state=p.need?'差 '+p.need:p.locked;
 return '<div class="labActions">'+btn('lab:pin:'+id,'',pin?'已追蹤':'追蹤',pin?'pinned':'','aria-pressed="'+pin+'" '+disabled(!canEdit()))+
 btn('lab:buy:'+id,'',(state||label)+' · '+p.price,state?'locked':'primary',disabled(!!state)+' title="需要 '+p.price+' '+p.unit+'"')+'</div>'
}
function stamp(s){
 return '<span class="stamp" style="--ink:'+s.color+'">'+word(s.alias[0],s.code)+'</span>'
}
function trackSteps(current,max){
 return '<span class="labSteps" aria-label="等級 '+current+' / '+max+'">'+arr(max,i=>'<i class="'+(i<current?'lit':'')+'"></i>').join('')+'</span>'
}
function headline(name,sub=''){
 return '<div class="labHeading"><strong>'+name+'</strong><span>'+sub+'</span></div>'
}
function researchPage(){
 const items=Forge.research.map((r,i)=>{
  const l=g.research[i];
  const description=word(['單次處理量','作業速度','涵蓋半徑'][i],['攻擊與毒傷','攻擊速度','射程'][i]);
  return '<div class="labRow"><b>'+stamp(r)+word(r.alias,r.name)+'</b><div>'+trackSteps(l,3)+description+' <strong>+'+percent(r.values[l-1]||0)+'</strong>'+(l<3?' → '+percent(r.values[l]):'')+'</div>'+projectButtons('r.'+i+'.'+l,'研究')+'</div>'
 }).join('');
 const q=g.quality;
 const high=n=>TD.odds({quality:n}).slice(2).reduce((a,b)=>a+b,0)+'%';
 return headline(word('整體效率','全局研究'),word('適用本區所有成品','本局所有寶石同步強化'))+items+
 '<div class="labRow"><b>'+stamp({alias:'品',code:'品',color:'#815289'})+word('品管','品質')+' '+q+'</b><div>'+trackSteps(q,5)+'Ⅲ 以上 <strong>'+high(q)+'</strong>'+(q<5?' → '+high(q+1):'')+'</div>'+projectButtons('q.'+q)+'</div>'
}
function towerPage(){
 const tList=g.towers.slice();
 if(tList.includes(selection)){tList.splice(tList.indexOf(selection),1);tList.unshift(selection)}
 const rows=tList.map(t=>{
  const s=towerStats(t),up=nextTower(t),next=Forge.cost(t)?towerStats(up):null;
  const diff=(k,d)=>fixed(s[k],d)+(next?' → <strong>'+fixed(next[k],d)+'</strong>':'');
  return '<div class="labRow towerRow '+(selection===t?'current':'')+'"><b>'+jewel(t.type,24)+'<span>'+tag(t)+'<small>'+pos(t)+(next?'　→ '+rank(up.level)+(up.mastery?' +'+up.mastery:''):'')+'</small></span></b><div>'+
   word('處理','傷害')+' '+diff('damage')+'　'+word('半徑','射程')+' '+diff('range')+'<small>間隔 '+diff('delay',3)+' 秒'+(s.poison?'　'+word('持續','毒傷')+' '+diff('poison')+' / 秒':'')+'</small></div>'+
   projectButtons(towerKey(t),t.level===5?word('加工','精煉'):'升階')+'</div>'
 }).join('');
 return headline(word('個別規格','單塔強化'),word('Ⅴ 級後另有三階加工','Ⅴ 級後另有三階精煉'))+
 (rows||'<p class="labHint">'+word('保留一筆樣品後，就能在這裡提升規格。','保留第一顆寶石後，就能在此升階或精煉。')+'</p>')+
 '<p class="labNote">'+word('每階加工增產 20%、效率 +5%、涵蓋 +0.25 格。','每階精煉傷害與毒傷 +20%、攻速 +5%、射程 +0.25 格。')+' 數值已含區域加成。</p>'
}
function upgrades(){
 const towerSelected=g.towers.includes(selection);
 return towerSelected?towerPage()+researchPage():researchPage()+towerPage()
}
function slabPage(){
 const wall=g.rocks.includes(selection)?selection:null,stones=g.rocks.filter(r=>r.slab!=null);
 const all=wall?.slab==null;
 const options=Forge.slabs.map((s,i)=>{
  if(!all&&wall.slab!==i)return '';
  const l=wall?.rank||0;
  const tiers=s.values.map((v,k)=>'<span class="'+(k===l?'next':k<l?'unlocked':'')+'"><b>'+rank(k+1)+'</b> '+percent(v)+' · '+s.ranges[k]+' 格<small>'+s.costs[k]+' '+shardLabel()+'</small></span>').join('');
  const desc=word(['區域內提升效率','區域內提升處理量','降低經過的移速','降低經過的阻力'][i],s.desc);
  return '<div class="slabOption"><div class="slabTop">'+stamp(s)+'<span><b>'+slabName(s)+(l?' '+rank(l):'')+'</b><small>'+desc+'</small></span>'+
   (wall?projectButtons(rockKey(wall,i),l?'升級':word('加工','刻製')):'')+'</div><div class="tierList">'+tiers+'</div></div>'
 }).join('');
 const intro=wall?headline(pos(wall)+'　'+(all?word('封存格','石牆'):slabTitle(wall)),word('加工後維持封存','刻製不會改變路徑')):
 '<p class="labHint">'+word('先在表格點選一格「封」，再按 B 加工。','先選地圖上任一石牆，再按 B 刻製。')+' '+word('每批完成後餘料 +1，無異常 +1，專車批次再 +2。','每波通過 +1 碎片，無漏 +1，首領波再 +2。')+'</p>';
 const reclaim=all?'':'<div class="salvage"><span>回收後還原為'+word('封存格','石牆')+'，返還 '+Forge.refund(wall)+' '+shardLabel()+'。</span>'+btn('lab:confirm','undo','回收','',disabled(!canEdit()))+'</div>';
 const list=stones.map(r=>btn('lab:locate:'+key(r.x,r.y),'',stamp(Forge.slabs[r.slab])+pos(r)+'　'+slabTitle(r),r===wall?'pinned':'')).join('');
 return intro+'<div class="slabList '+(all?'':'single')+'">'+options+'</div>'+reclaim+
 '<div class="labNote">'+word('同類模組取最高值，空運也適用。回收可取回累計餘料的一半，無條件捨去。','同類效果重疊取最高值，寒霜與破甲也影響飛行敵人。回收返還累計碎片的一半，無條件捨去。')+'</div>'+
 (list?headline(word('已加工','已刻製')+'　'+stones.length,'點選庫位查看')+'<div class="slabIndex">'+list+'</div>':'')
}
// Forecast only. Derive costs and odds through the same functions used at checkout.
function budgetPage(){
 const t=g.towers.includes(selection)?selection:null;
 const head=(cols,rows)=>'<div class="intelScroll"><table class="intelTable costTable"><thead><tr>'+cols.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
 const row=(cells,cl='')=>'<tr class="'+cl+'">'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>';
 const progress=(l,stage)=>l===stage?'here':l<stage?'past':'';
 const eta=cost=>{
  if(!cost)return '已完成';
  let need=cost-g.cash;
  if(need<=0)return '已備足';
  for(let n=g.wave+1;n<=g.wave+60;n++){
   const w=TD.intel(g,n);need-=w.totalBounty+w.bonus;
   if(need<=0)return two(n)+' '+waveLabel()+'後'
  }
  return '超過 60 '+waveLabel()
 };
 const level=t?t.level+(t.mastery||0):1;
 let total=0;
 const levels=arr(8,i=>{
  const v={...t,level:Math.min(5,i+1),mastery:Math.max(0,i-4)};
  const cost=i?Forge.cost({level:Math.min(i,5),mastery:Math.max(0,i-5)}):0;
  if(i>=level)total+=cost;
  const value=t?towerStats(v):null;
  const stats=t?[value.damage,fixed(value.range),fixed(value.delay,3)]:[];
  return row([rank(v.level)+(v.mastery?' +'+v.mastery:''),...stats,cost||'–',total||'–',i+1===level?(t?'目前':'起點'):i+1<level?'–':eta(total)],progress(i+1,level))
 }).join('');
 const towerTitle=t?pos(t)+'　'+tag(t):word('個別規格','單塔升階與精煉');
 const detail=t?[word('處理量','傷害'),word('半徑','射程'),'間隔／秒']:[];
 const tower=headline(towerTitle,'升滿尚需 '+amount(total)+' '+fundsLabel())+head(['階級',...detail,'本階費用','累計尚需','預計備足'],levels);
 let remaining=0;
 const research=Forge.research.map((r,i)=>{
  const cost=r.costs.slice(g.research[i]).reduce((a,b)=>a+b,0);remaining+=cost;
  return row([word(r.alias,r.name),...r.values.map((v,j)=>'+'+percent(v)+' · '+(j<g.research[i]?'完成':r.costs[j])),cost,eta(cost)])
 }).join('');
 let price=0;
 const odds=arr(6,quality=>{
  const cost=quality?TD.qualityCost({quality:quality-1}):0;
  if(quality>g.quality)price+=cost;
  return row([quality,...TD.odds({quality}).map(x=>x+'%'),cost||'–',price||'–'],progress(quality,g.quality))
 }).join('');
 const study=headline(word('整體效率','全局研究'),'全部升滿尚需 '+amount(remaining)+' '+fundsLabel())+
  head(['項目','Ⅰ · 費用','Ⅱ · 費用','Ⅲ · 費用','尚需','預計備足'],research);
 return '<p class="labHint">'+(t?'已含目前的區域及研究加成。':'在地圖選取'+word('成品','已建寶石')+'可查看各階數值。')+' 每列單獨估算，假設從下一'+waveLabel()+'開始全數完成、沒有其他支出或合成。</p>'+
 tower+study+headline(word('品管機率','寶石品質機率'),'升滿尚需 '+price+' '+fundsLabel())+head(['等級','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','本級費用','累計尚需'],odds)
}
function goalsPage(){
 const credits={cash:g.cash,shards:g.shards};
 let n=g.wave+1;
 const rows=g.goals.map((id,i)=>{
  const p=project(id),k=p.material?'shards':'cash';
  credits[k]-=p.price;
  while(credits[k]<0&&n<=g.wave+40){
   const w=TD.intel(g,n);credits.cash+=w.totalBounty+w.bonus;credits.shards+=Forge.yieldFor(n);n++
  }
  const after=n-1-g.wave;
  const eta=after?'預計 '+two(n-1)+word(' 批',' 波')+'結束後':'已備足';
  return '<div class="labRow goalRow"><b>'+two(i+1)+'　'+p.title+'</b><div>'+p.price+' '+p.unit+'　'+eta+'<small>依序執行後餘 '+amount(credits[k])+' '+p.unit+'</small></div>'+projectButtons(id,'執行')+'</div>'
 }).join('');
 return headline('追蹤清單　'+g.goals.length+' / 3','每項均需手動執行')+
  (rows||'<p class="labHint">在研發或加工項目按「追蹤」，就能估算還要累積多久的收入。最多追蹤三筆，每格一筆。</p>')+
  '<p class="labNote">依清單順序，假設從下一'+word('批','波')+'起全部'+word('完成且無異常','擊退且無漏怪')+'、沒有其他支出。'+(g.phase==='running'?'本次進行中的剩餘收入未計入。':'')+'按「已追蹤」可取消，資源不會被預扣。</p>'
}
const waveLabel=()=>word('批','波');
function intelPage(n){
 const w=TD.intel(g,n),from=1+Math.floor((n-1)/10)*10;
 const windowData=arr(10,i=>TD.intel(g,from+i)),max=Math.max(...windowData.map(a=>a.hp));
 const bars=windowData.map(a=>{
  const title=two(a.n)+waveLabel()+'　'+word('總量','總血盾')+' '+amount(a.hp);
  return btn('lab:wave:'+a.n,'','<span>'+ (a.boss?word('專','王'):a.air?word('空','飛'):'')+'</span><i style="height:'+Math.max(3,Math.round(41*a.hp/max))+'px"></i>'+two(a.n),
   (a.air?'sky ':a.boss?'chief ':'')+(a.n===n?'here':''),'aria-pressed="'+(a.n===n)+'" title="'+title+'" aria-label="'+title+'"')
 }).join('');
 const block=word(['第一階段','第二階段','延伸批次'][n<=20?0:n<=40?1:2],w.chapter);
 const destination=block+'　'+two(n)+' '+waveLabel()+'　'+(w.air?word('空運','飛行'):word('陸運','地面'))+(w.boss?'　·　'+word('含專車',w.boss):'');
 const step=(num,ic,name,attr='')=>btn('lab:wave:'+num,ic,name,'',attr);
 const pager='<div class="wavePicker"><strong>'+destination+'</strong><div>'+step(waveView(),'','目前')+step(Math.max(1,from-10),'left','10',disabled(from===1))+step(from+10,'','10 ›')+'</div></div>';
 const cell=(name,val)=>'<span>'+name+'<b>'+val+'</b></span>';
 const details=cell(word('總件數','敵人數'),w.count)+cell(word('總處理量','總血量含盾'),amount(w.hp))+cell('基準間隔',w.interval.toFixed(2)+' 秒')+cell(word('全數完成','全滅收入'),'+'+(w.totalBounty+w.bonus))+cell(word('餘料','碎片'),'+'+Forge.yieldFor(n));
 const labels=[word('類別','敵人'),'數量',word('單件','生命'),word('保價','護盾'),word('防護','護甲'),word('恢復','回血')+'/秒',word('抗性','抗緩'),'格/秒',word('扣額','扣血'),word('單價','賞金')];
 const groups=w.groups.map(a=>{
  const name='<span class="kind k'+a.type+'"><i></i>'+unitName(a.type)+'</span>'+(isPlay()?'<small>'+a.trait+'</small>':'');
  return '<tr>'+[name,a.count,amount(a.hp),a.shield?amount(a.shield):'–',a.armor?percent(a.armor):'–',a.regen||'–',a.resist?percent(a.resist):'–',a.speed,a.leak,a.bounty].map(v=>'<td>'+v+'</td>').join('')+'</tr>'
 }).join('');
 return pager+'<div class="waveChart">'+bars+'</div><div class="waveTotals">'+details+'</div>'+
 '<div class="intelScroll"><table class="intelTable"><thead><tr>'+labels.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+groups+'</tbody></table></div>'+
 '<p class="labNote">'+word('柱高代表各批總量。點選柱形切換批次。','柱高代表各波的生命與護盾總量。點選直條查看該波。')+' 收入含 '+w.totalBounty+' + '+w.bonus+' '+word('獎金，異常會扣除該件收入與 2 點獎金。','獎金。漏怪會失去該敵人的賞金，另少 2 金幣與 1 碎片。')+'</p>'
}
function eliteBox(){
 popup(word('第二階段完成','守住精英 40 波！'),'<p>'+TD.maps[g.map].name+'　·　'+word('可用額度','基地生命')+' '+g.lives+' / '+g.maxLives+'　·　'+shardLabel()+' +'+g.shardGain+'</p><p>現有配置已保留，第 41 '+waveLabel()+'起進入'+word('延伸批次','無盡模式')+'。</p><div class="endactions">'+btn('log','chart','查看紀錄')+btn('close','tick','繼續','primary')+'</div>')
}
let labPage='up',labWave=1;
function openLab(page,message='',preserve=false){
 const old=dialog.open&&dialog.classList.contains('lab');
 if(!old||page!==labPage)labWave=waveView();
 labPage=page;
 const top=old&&preserve?$('labBody').scrollTop:0;
 const activeAction=preserve?document.activeElement?.dataset.action:'';
 const pages={up:word('研發升級','強化規劃'),slab:word('材料加工','石板工坊'),intel:word('批次預報','波次情報'),budget:'費用試算',list:'追蹤 '+g.goals.length+'/3'};
 const tabs=Object.entries(pages).map(([id,title])=>btn('lab:'+id,'',title,id===page?'selected':'','aria-pressed="'+(id===page)+'"')).join('');
 const title=word('研發中心','升級規劃')+'<span>'+TD.maps[g.map].name+'</span>';
 const wallet='<div class="labWallet"><span>'+fundsLabel()+' <b>'+amount(g.cash)+'</b></span><span>'+shardLabel()+' <b>'+g.shards+'</b></span></div>';
 const body=page==='up'?upgrades():page==='slab'?slabPage():page==='intel'?intelPage(labWave):page==='budget'?budgetPage():goalsPage();
 const footer=message||(!canEdit()?'目前僅供查閱，整備時可調整。':page==='intel'?'每 5 '+waveLabel()+'含'+word('專車。','首領。'):page==='slab'?word('請自行指定加工格位。','點石牆再按 B，可指定刻製位置。'):'追蹤只記錄目標，不自動執行。');
 const content='<div class="labHeader">'+tabs+wallet+'</div><div id="labBody">'+body+'</div><div class="labFoot"><span role="status">'+footer+'</span>'+btn('close','','返回'+word('工作表','地圖'))+'</div>';
 if(old)dialog.querySelector('section').innerHTML=content;
 else popup(title,content,'lab');
 const buttons=[...dialog.querySelectorAll('section button:not(:disabled)')];
 const focus=buttons.find(b=>b.dataset.action===activeAction)||dialog.querySelector('.labHeader .selected');
 focus?.focus({preventScroll:true});$('labBody').scrollTop=top
}
function labAction([action,id]){
 if(['up','slab','intel','budget','list'].includes(action))return openLab(action);
 if(action==='wave'){
  const n=Number(id);if(Number.isSafeInteger(n)&&n>0&&n<1000000)labWave=n;
  return openLab('intel','',true)
 }
 if(action==='locate'){
  const r=g.rocks.find(p=>p.slab!=null&&key(p.x,p.y)===+id);
  if(!r)return;
  inspect(r);return openLab('slab')
 }
 if(action==='confirm'&&canEdit()&&g.rocks.includes(selection)&&selection.slab!=null){
  return popup('回收確認','<p>'+pos(selection)+'　'+slabTitle(selection)+' 將還原為'+word('封存格','石牆')+'，取回 '+Forge.refund(selection)+' '+shardLabel()+'。確定回收嗎？</p><div class="endactions">'+btn('lab:slab','','取消')+btn('lab:salvage','undo','確認回收','primary')+'</div>')
 }
 if(!canEdit())return openLab(labPage,'目前僅供查閱，整備時可調整。',true);
 const p=project(id);
 if(action==='pin'&&p){
  let msg='已取消追蹤';
  if(g.goals.includes(id))g.goals=g.goals.filter(x=>x!==id);
  else{
   if(p.target)g.goals=g.goals.filter(x=>project(x).target!==p.target);
   if(g.goals.length>=3)return openLab(labPage,'已追蹤三項，先到追蹤清單取消其中一項。',true);
   g.goals.push(id);msg='已追蹤　'+p.title
  }
  refresh();return openLab(labPage,msg,true)
 }
 const salvage=action==='salvage'&&g.rocks.includes(selection)&&selection.slab!=null;
 if(!salvage&&!(action==='buy'&&p&&!p.locked&&!p.need))return;
 const before=snapshot();
 const msg=salvage?'回收完成　'+shardLabel()+' +'+Forge.refund(selection):p.title+'　已完成　−'+p.price+' '+p.unit;
 if(!(salvage?Forge.salvage(g,selection):p.run()))return;
 g.memo=before;
 refresh();openLab(labPage,msg,!salvage)
}
