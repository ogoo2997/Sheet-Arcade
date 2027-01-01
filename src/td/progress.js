// Plan entries identify a specific step on a particular sheet. Never store live
// object references or executable commands in localStorage.
const fixed=(x,d=2)=>Number(x.toFixed(d));
const amount=n=>n>=1e7?n.toExponential(2):n.toLocaleString('en-US');
const percent=n=>fixed(n*100,1)+'%';
const slabName=s=>(s.modern?'':'舊')+word(s.alias+'模組',s.name);
const slabTitle=r=>slabName(Forge.slabs[r.slab])+(Forge.slabs[r.slab].modern?'':' '+rank(r.rank));
const fundsLabel=()=>word('預算','金幣');
const towerAction=t=>t.type<8?word('同級併件','同級合成'):Forge.cost(t)?word('複合升級','複合寶石升階'):word('已完成','已滿級');
const nextTower=t=>({...t,level:t.level+1});
function towerStats(t){
 const s=TD.effective(g,t);
 let haste=0;
 for(const other of g.towers){
  if(sameCell(other,t.x,t.y))continue;
  const a=TD.effective(g,other);
  if(a.aura>haste&&(other.x-t.x)**2+(other.y-t.y)**2<=a.auraRange**2)haste=a.aura
 }
 return {...s,speedBuff:haste,delay:s.delay/(1+haste)}
}
const slateCount=()=>g.rocks.filter(r=>r.slab!=null).length;
function slabNumbers(t){
 const p=Forge.pulse(t,waveView());
 const damage=p.maxDamage>p.damage?p.damage+'–'+p.maxDamage:p.damage;
 const target=p.air||!p.modern?word('陸空','地空'):word('陸運','對地');
 const mode=!p.modern?word('區域','脈衝'):p.splash?word('批量','噴濺'):word('單件','單體');
 return target+mode+' '+damage+' / '+fixed(p.delay,3)+' 秒 · '+fixed(p.radius)+' 格'
}
function slabSkill(t){
 const s=Forge.slabs[t.slab];
 if(!isPlay())return s.modern?'':slabEffect(s,t.rank);
 return s.modern?Forge.description(t,waveView()):slabEffect(s,t.rank)+' · '+s.desc
}
function slabEffect(s,r,t){
 const i=Forge.slabs.indexOf(s);
 if(s.modern)return slabNumbers(t||{slab:i,rank:r,kills:0});
 const effect=word(['效率','產量','移速','阻力','保價','空運','半徑','回流','效率','產量','移速','阻力'][i],s.effect);
 return effect+' '+(s.negative?'−':'+')+percent(s.values[r-1])+'　·　'+s.ranges[r-1]+' 格'
}
function rockDetail(t){
 const s=Forge.slabs[t.slab];
 const label=s?slabTitle(t):word('封存格','石牆');
 const head='<div class="rockblock">'+(s?stamp(s):icon('dots',22))+'<b>'+label+'</b></div>';
 const info=s?'<p class="intro"><span id="slateStats">'+slabNumbers(t)+'</span><br>'+word('已處理','擊退')+' <b id="tkills">'+(t.kills||0)+'</b></p>':
 '<p class="intro">'+word('封存格可以免費清除。模組只在每批選樣時製作。','石牆可免費拆除。石板只能在每波五選一時製作。')+'</p>';
 const pairs=s?Forge.fusionOptions(g,t).length:0;
 return head+info+(s&&(isPlay()||!s.modern)?'<div id="slateSkill" class="effectText">'+slabSkill(t)+'</div>':'')+
 (s?btn(pairs?'link:from:'+key(t.x,t.y):'lab:fusion','branch',word('模組配對','石板二次合成')+(pairs?' ('+pairs+')':''),pairs?'wideBtn primary':'wideBtn enhance'):'')+
 btn('lab:slab','batch',word('本批加工','石板配方'),'wideBtn enhance')+
 btn('remove','wipe','拆除'+label,'wideBtn',disabled(!canEdit()))
}
function towerKey(t){return ['t',key(t.x,t.y),t.type,t.level+(t.mastery||0)].join('.')}
// Keep old pins valid only for the original purchase. A stale button must
// never advance the next stage and charge its (usually higher) price.
const evolutionKey=t=>['e',key(t.x,t.y),t.type].join('.')+(t.evolved?'.'+Number(t.evolved):'');
const nextForm=t=>({...t,evolved:t.evolved?2:true});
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
 }else if(kind==='e'){
  const t=target=g.towers.find(p=>key(p.x,p.y)===i);
  if(!t||evolutionKey(t)!==id||!Forge.evoCost(t))return;
  title=pos(t)+' '+titleOf(nextForm(t));price=Forge.evoCost(t);run=()=>evolutionKey(t)===id&&Forge.evolve(g,t)
 }else if(kind==='t'){
  const t=target=g.towers.find(p=>key(p.x,p.y)===i);
  if(!t||towerKey(t)!==id)return;
  title=pos(t)+' '+tag(nextTower(t));price=Forge.cost(t);run=()=>Forge.improve(g,t)
 }
 if(!price)return;
 const unit=fundsLabel(),need=Math.max(0,price-g.cash);
 const locked=!canEdit()?word('待整備','整備時開放'):kind==='q'&&!qualityAllowed()?word('取樣前','放置前'):'';
 return {id,kind,title,price,run,target,unit,need,locked}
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
 '<div class="labRow"><b>'+stamp({alias:'品',code:'品',color:'#815289'})+word('品管','品質')+' '+q+'</b><div>'+trackSteps(q,TD.maxQuality)+'Ⅲ 以上 <strong>'+high(q)+'</strong>'+(q<TD.maxQuality?' → '+high(q+1):'')+'</div>'+projectButtons('q.'+q)+'</div>'
}
function towerPage(){
 const tList=g.towers.filter(t=>t.type>=8);
 if(tList.includes(selection)){tList.splice(tList.indexOf(selection),1);tList.unshift(selection)}
 const rows=tList.map(t=>{
  const s=towerStats(t),up=nextTower(t),next=Forge.cost(t)?towerStats(up):null;
  const diff=(k,d)=>fixed(s[k],d)+(next&&fixed(s[k],d)!==fixed(next[k],d)?' → <strong>'+fixed(next[k],d)+'</strong>':'');
  return '<div class="labRow towerRow '+(selection===t?'current':'')+'"><b>'+jewel(t.type,24,t.evolved)+'<span>'+tag(t)+'<small>'+pos(t)+(next?'　→ '+rank(up.level)+(up.mastery?' +'+up.mastery:''):'')+'</small></span></b><div>'+
   word('處理','傷害')+' '+diff('damage')+'　'+word('半徑','射程')+' '+diff('range')+'<small>間隔 '+diff('delay',3)+' 秒'+(s.poison?'　'+word('持續','毒傷')+' '+diff('poison')+' / 秒':'')+'</small></div>'+
   projectButtons(towerKey(t),'升階')+'</div>'+evolutionRow(t)
 }).join('');
 return headline(word('複合品項','複合寶石升階與進化'),word('合成後可加工','合成後可進化')+'　·　最高 Ⅵ')+
 (rows||'<p class="labHint">'+word('完成指定品種及等級的配方，便可在此升階。','合出複合寶石後，可在此用金幣升階。')+'</p>')+
 btn('lab:gems','branch',word('查看分級配方','查看寶石配方')+'　C','wideBtn enhance')
}
function slabUpgrades(){
 const stones=g.rocks.filter(Forge.engraved);
 const rows=stones.map(t=>{
  const pairs=Forge.fusionOptions(g,t).length,skill=slabSkill(t);
  return '<div class="labRow towerRow '+(selection===t?'current':'')+'"><b>'+stamp(Forge.slabs[t.slab])+'<span>'+slabTitle(t)+'<small>'+pos(t)+'　'+word('已處理','擊退')+' '+(t.kills||0)+'</small></span></b><div>'+slabNumbers(t)+(skill?'<small>'+skill+'</small>':'')+'</div>'+
   (pairs&&canEdit()?btn('link:from:'+key(t.x,t.y),'','配對 '+pairs,'primary'):btn('lab:locate:'+key(t.x,t.y),'','定位'))+'</div>'
 }).join('');
 return headline(word('模組配對','石板二次合成'),word('以現有模組配對','指定兩座石板合成，保留擊退數'))+rows+
 btn('lab:fusion','branch',word('查看模組配對','查看石板二次合成')+'　J','wideBtn enhance')
}
function upgrades(){
 const towers=g.towers.some(t=>t.type>=8)?towerPage()+researchPage():researchPage()+towerPage();
 return Forge.engraved(selection)?slabUpgrades()+towers:towers+slabUpgrades()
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
 const level=t?t.level:3,base=t&&t.type<8;
 let total=0;
 const levels=arr(6,i=>{
  const v={type:8,...t,level:i+1};
  const cost=i?Forge.cost({...v,level:i}):0;
  if(i>=level)total+=cost;
  const value=t?towerStats(v):null;
  const stats=t?[value.damage,fixed(value.range),fixed(value.delay,3)]:[];
  const expense=base?[i+1<=level?'–':2**(i+1-level)+' 顆 '+rank(level)]:[cost||'–',total||'–',i+1===level?(t?'目前':'起點'):i+1<level?'–':eta(total)];
  return row([rank(v.level),...stats,...expense],progress(i+1,level))
 }).join('');
 const towerTitle=t?pos(t)+'　'+tag(t):word('複合品項','複合寶石')+'　Ⅲ → Ⅵ';
 const detail=t?[word('處理量','傷害'),word('半徑','射程'),'間隔／秒']:[];
 const tower=headline(towerTitle,base?'同種同級，含目前這一顆':'升滿尚需 '+amount(total)+' '+fundsLabel()+word('（另計加工）','（不含進化）'))+
 head(['階級',...detail,...(base?['所需總數']:['本階費用','累計尚需','預計備足'])],levels);
 let evolution='';
 if(t&&!base){
  const stage=Number(t.evolved||0);
  let due=0;
  const steps=Forge.evoPrices[t.type].map((cost,i)=>{
   const target={...t,evolved:i?2:true};
   if(i>=stage)due+=cost;
   return row([titleOf(target),cost,due||'–',i<stage?'已完成':eta(due)],progress(i+1,stage))
  }).join('');
  evolution=headline(word('進階加工','進化費用'),'尚需 '+amount(due)+' '+fundsLabel())+
   head([word('品項','進化名稱'),'本次費用','累計尚需','預計備足'],steps)+evolutionRow(t)
 }
 let remaining=0;
 const research=Forge.research.map((r,i)=>{
  const cost=r.costs.slice(g.research[i]).reduce((a,b)=>a+b,0);remaining+=cost;
  return row([word(r.alias,r.name),...r.values.map((v,j)=>'+'+percent(v)+' · '+(j<g.research[i]?'完成':r.costs[j])),cost,eta(cost)])
 }).join('');
 let price=0;
 const odds=arr(TD.maxQuality+1,quality=>{
  const cost=quality?TD.qualityCost({quality:quality-1}):0;
  if(quality>g.quality)price+=cost;
  return row([quality,...TD.odds({quality}).map(x=>x+'%'),cost||'–',price||'–'],progress(quality,g.quality))
 }).join('');
 const study=headline(word('整體效率','全局研究'),'全部升滿尚需 '+amount(remaining)+' '+fundsLabel())+
  head(['項目','Ⅰ · 費用','Ⅱ · 費用','Ⅲ · 費用','尚需','預計備足'],research);
 return '<p class="labHint">'+(t?'已含目前的區域及研究加成。':'在地圖選取'+word('成品','已建寶石')+'可查看各階數值。')+' 金幣逐列獨立試算，假設從下一'+waveLabel()+'開始全數完成、沒有其他支出或合成。</p>'+
 tower+evolution+study+headline(word('品管機率','寶石品質機率'),'升滿尚需 '+price+' '+fundsLabel())+head(['等級','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','本級費用','累計尚需'],odds)
}
function goalsPage(){
 let credits=g.cash;
 let n=g.wave+1;
 const rows=g.goals.map((id,i)=>{
  const p=project(id);
  credits-=p.price;
  while(credits<0&&n<=g.wave+40){
   const w=TD.intel(g,n);credits+=w.totalBounty+w.bonus;n++
  }
  const after=n-1-g.wave;
  const eta=after?'預計 '+two(n-1)+word(' 批',' 波')+'結束後':'已備足';
  return '<div class="labRow goalRow"><b>'+two(i+1)+'　'+p.title+'</b><div>'+p.price+' '+p.unit+'　'+eta+'<small>依序執行後餘 '+amount(credits)+' '+p.unit+'</small></div>'+projectButtons(id,'執行')+'</div>'
 }).join('');
 return headline('追蹤清單　'+g.goals.length+' / 3','每項均需手動執行')+
  (rows||'<p class="labHint">在研究、品質、升階或進化項目按「追蹤」，就能估算還要累積多久的收入。最多追蹤三筆，每格一筆。</p>')+
  '<p class="labNote">依清單順序，假設從下一'+word('批','波')+'起全部'+word('完成且無異常','擊退且無漏怪')+'、沒有其他支出。'+(g.phase==='running'?'本次進行中的剩餘收入未計入。':'')+'按「已追蹤」可取消，資源不會被預扣。</p>'
}
const waveLabel=()=>word('批','波');
function intelPage(n){
 const w=TD.intel(g,n),from=1+Math.floor((n-1)/10)*10;
 const windowData=arr(10,i=>TD.intel(g,from+i)),max=Math.max(...windowData.map(a=>a.hp));
 const bars=windowData.map(a=>{
  const title=two(a.n)+waveLabel()+'　'+word('總量','總血盾')+' '+amount(a.hp);
  return btn('lab:wave:'+a.n,'','<span>'+(a.air?word('空','飛'):'')+(a.boss?word('專','王'):'')+'</span><i style="height:'+Math.max(3,Math.round(41*a.hp/max))+'px"></i>'+two(a.n),
   (a.air?'sky ':a.boss?'chief ':'')+(a.n===n?'here':''),'aria-pressed="'+(a.n===n)+'" title="'+title+'" aria-label="'+title+'"')
 }).join('');
 const block=word(['第一階段','第二階段','延伸批次'][n<=20?0:n<=40?1:2],w.chapter);
 const destination=block+'　'+two(n)+' '+waveLabel()+'　'+(w.air?word('空運','飛行'):word('陸運','地面'))+(w.boss?'　·　'+word('含專車',w.boss):'');
 const step=(num,ic,name,attr='')=>btn('lab:wave:'+num,ic,name,'',attr);
 const pager='<div class="wavePicker"><strong>'+destination+'</strong><div>'+step(waveView(),'','目前')+step(Math.max(1,from-10),'left','10',disabled(from===1))+step(from+10,'','10 ›')+'</div></div>';
 const cell=(name,val)=>'<span>'+name+'<b>'+val+'</b></span>';
 const details=cell(word('總件數','敵人數'),w.count)+cell(word('總處理量','總血量含盾'),amount(w.hp))+cell('基準間隔',w.interval.toFixed(2)+' 秒')+cell(word('全數完成','全滅收入'),'+'+(w.totalBounty+w.bonus))+cell(word('異常總額','全漏扣血'),w.leak);
 const labels=[word('類別','敵人'),'數量',word('單件','生命'),word('保價','護盾'),word('防護','護甲 / 減傷'),word('恢復','回血')+'/秒',word('抗性','抗緩'),'格/秒',word('扣額','扣血'),word('單價','賞金')];
 const groups=w.groups.map(a=>{
  const name='<span class="kind k'+a.type+'"><i></i>'+unitName(a.type)+'</span>'+(isPlay()?'<small>'+a.trait+'</small>':'');
  const protection=a.armor?word('',fixed(TD.armorPoints(a.armor))+' / ')+percent(a.armor):'–';
  return '<tr>'+[name,a.count,amount(a.hp),a.shield?amount(a.shield):'–',protection,a.regen||'–',a.resist?percent(a.resist):'–',a.speed,a.leak,a.bounty].map(v=>'<td>'+v+'</td>').join('')+'</tr>'
 }).join('');
 return pager+'<div class="waveChart">'+bars+'</div><div class="waveTotals">'+details+'</div>'+
 '<div class="intelScroll"><table class="intelTable"><thead><tr>'+labels.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+groups+'</tbody></table></div>'+
 '<p class="labNote">'+word('柱高代表各批總量。點選柱形切換批次。','柱高代表各波的生命與護盾總量。點選直條查看該波。')+' 收入含 '+w.totalBounty+' + '+w.bonus+' '+word('獎金，異常會扣除該件收入與 2 點獎金。','獎金。漏怪會失去該敵人的賞金，另少 2 金幣。隨機獲得的金幣不列入預估。')+'</p>'
}
function eliteBox(){
 popup(word('第二階段完成','守住精英 40 波！'),'<p>'+TD.maps[g.map].name+'　·　'+word('可用額度','基地生命')+' '+g.lives+' / '+g.maxLives+'　·　'+fundsLabel()+' '+g.cash+'</p><p>現有配置已保留，第 41 '+waveLabel()+'起進入'+word('延伸批次','無盡模式')+'。</p><div class="endactions">'+btn('log','chart','查看紀錄')+btn('close','tick','繼續','primary')+'</div>')
}
function evolutionRow(t){
 const next=TD.nextEvolution(t),form=next||TD.evolution(t);
 if(!form)return '';
 const target=next?nextForm(t):t;
 const caption=target.evolved===2?word('二次加工','二次進化'):word('進階加工','進化');
 const stage=Number(target.evolved)+' / '+Forge.evoPrices[t.type].length;
 const effect=word('保留目前等級與累計處理量。',form.desc);
 const tools=next?projectButtons(evolutionKey(t),caption):'<span class="labMax">已完成</span>';
 return '<div class="labRow evoRow"><b>'+jewel(t.type,21,target.evolved)+'<span>'+titleOf(target)+'<small>'+caption+'　'+stage+'</small></span></b><div>'+effect+'</div>'+tools+'</div>'
}
let labPage='up',labWave=1,catalogType=-1,skillType=-1,routeLayer='both';
function openLab(page,message='',preserve=false){
 const old=dialog.open&&dialog.classList.contains('lab');
 if(!old||page!==labPage)labWave=waveView();
 labPage=page;
 const top=old&&preserve?$('labBody').scrollTop:0;
 const activeAction=preserve?document.activeElement?.dataset.action:'';
 const pages={up:word('研發','強化'),gems:word('分級配方','寶石合成'),slab:word('本批加工','石板配方'),skills:word('品種','技能'),intel:word('預報','波次'),map:word('動線','地圖'),budget:'試算',list:'追蹤 '+g.goals.length+'/3'};
 const chosen=page==='fusion'?'slab':page;
 const tabs=Object.entries(pages).map(([id,title])=>btn('lab:'+id,'',title,id===chosen?'selected':'','aria-pressed="'+(id===chosen)+'"')).join('');
 const title=word('研發中心','升級規劃')+'<span>'+TD.maps[g.map].name+'</span>';
 const wallet='<div class="labWallet"><span>'+fundsLabel()+' <b>'+amount(g.cash)+'</b></span></div>';
 const body=({up:upgrades,gems:gemsPage,slab:slabPage,fusion:fusionPage,skills:skillPage,map:routePage,intel:()=>intelPage(labWave),budget:budgetPage,list:goalsPage})[page]();
 const guide={fusion:word('另一格轉為封存，不會占用本批名額。','另一格保留為石牆，不會用掉本波保留機會。'),skills:word('點選格號查看已保留的項目。','點選格號可查看已建寶石，進化後仍能繼續升階。'),map:'距離按相鄰兩格間的一步計算。',up:word('點選進階加工可保留等級並提升效率。','進化保留等級和擊退數，完成後仍可升階。')};
 const footer=message||guide[page]||(!canEdit()?'目前僅供查閱，整備時可調整。':page==='intel'?'每 5 '+waveLabel()+'含'+word('專車。','首領。'):page==='slab'?word('限本批五筆，製作後會完成本批。','製作石板會用掉本波的保留機會。'):page==='gems'?'指定合成位置後，再確認要消耗的材料。':'追蹤只記錄目標，不自動執行。');
 const content='<div class="labHeader">'+tabs+wallet+'</div><div id="labBody">'+body+'</div><div class="labFoot"><span role="status">'+footer+'</span>'+btn('close','','返回'+word('工作表','地圖'))+'</div>';
 if(old)dialog.querySelector('section').innerHTML=content;
 else popup(title,content,'lab');
 const buttons=[...dialog.querySelectorAll('section button:not(:disabled)')];
 const focus=buttons.find(b=>b.dataset.action===activeAction)||dialog.querySelector('.labHeader .selected');
 focus?.focus({preventScroll:true});$('labBody').scrollTop=top
}
function labAction([action,id]){
 if(action==='evo'){
  const t=g.towers.find(t=>key(t.x,t.y)===+id);
  if(!t||t.type<8)return;
  inspect(t);return openLab('up')
 }
 if(action==='skill'&&TD.types[+id]){
  skillType=+id;return openLab('skills')
 }
 if(action==='recipe'&&Number.isInteger(+id)&&TD.types[+id]){
  catalogType=+id;return openLab('gems')
 }
 if(action==='route'&&['ground','air','both'].includes(id)){
  routeLayer=id;return openLab('map','',true)
 }
 if(action==='leg'&&Number.isInteger(+id)&&legs[+id]){
  dialog.close();markedLeg=-1;goLeg(+id);return
 }
 if(['up','gems','slab','fusion','skills','map','intel','budget','list'].includes(action)){
  if(action==='gems')catalogType=-1;
  if(action==='skills')skillType=-1;
  return openLab(action)
 }
 if(action==='wave'){
  const n=Number(id);if(Number.isSafeInteger(n)&&n>0&&n<1000000)labWave=n;
  return openLab('intel','',true)
 }
 if(action==='locate'||action==='locateGem'){
  const r=action==='locate'?g.rocks.find(p=>p.slab!=null&&key(p.x,p.y)===+id):g.towers.find(p=>key(p.x,p.y)===+id);
  if(!r)return;
  dialog.close();inspect(r);return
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
 if(action!=='buy'||!p||p.locked||p.need)return;
 const before=snapshot();
 if(!p.run())return;
 g.memo=before;
 refresh();openLab(labPage,p.title+'　已完成　−'+p.price+' '+p.unit,true)
}
