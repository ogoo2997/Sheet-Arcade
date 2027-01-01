const $=id=>document.getElementById(id),$$=q=>[...document.querySelectorAll(q)],arr=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const set=(id,html)=>{const el=$(id);if(el&&el._html!==html){el.innerHTML=html;el._html=html}};
const put=(id,value)=>{const el=$(id);if(el&&el.textContent!==String(value))el.textContent=value};
const letter=x=>(x>=26?letter(Math.floor(x/26)-1):'')+String.fromCharCode(65+x%26),coord=(x,y)=>letter(x)+(y+3),two=n=>String(n).padStart(2,'0'),key=(x,y)=>y*TD.W+x;
const btn=(action,ic,label,cl='',attr='')=>'<button class="'+cl+'" data-action="'+action+'" '+attr+'>'+(ic?icon(ic):'')+label+'</button>';
const divider='<div class="divider"></div>';
const STORE='dispatch.stones.wide.v2';
function fresh(map,difficulty=1){return Object.assign(TD.create(map,difficulty),{records:[],income:0})}
// The old catalogue indexed separate III/V recipes. A watch belongs to the
// resulting species. Migrate undo and retry checkpoints alongside each sheet.
function migrateWatch(z){
 if(!z||typeof z!=='object')return;
 if(/^r\.(0|[1-9]\d?)$/.test(z.watch)){
  const id=Number(z.watch.slice(2));
  const type=id<16?8+id%8:id<26?16+(id-16)%5:-1;
  const entry=TD.recipes.findIndex(r=>r.type===type);
  if(entry<0)delete z.watch;
  else z.watch='r.'+entry
 }
}
function loadBook(){
 const book={recipeSet:1,current:Route.order[0],sheets:TD.maps.map((_,i)=>fresh(i)),best:TD.maps.map(()=>0),settings:{speed:1,style:0,flow:true}};
 try{
   const v=JSON.parse(localStorage.getItem(STORE));
   if(v&&Array.isArray(v.sheets)){
    book.sheets.forEach((_,i)=>{
      const z=v.sheets[i];
      if(z&&z.map===i&&Number.isInteger(z.wave)&&['lost','ready','running','win','build','pick'].includes(z.phase)&&Number.isFinite(z.cash)&&Array.isArray(z.records)&&Array.isArray(z.enemies)&&Array.isArray(z.towers)&&validSheet(z)){
        if(!v.recipeSet)[z,z.memo,z.prePick,z.retry].forEach(migrateWatch);
        book.sheets[i]=z
      }
    });
    if(Array.isArray(v.best))book.best=book.sheets.map((_,i)=>Number(v.best[i])||0);
    // Only redirect untouched older workbooks. Once the new sheet
    // exists, even an explicitly selected blank sheet remains selected.
    const used=book.sheets.some((s,i)=>book.best[i]||s.wave||s.draft.length||s.draws.length||
      s.towers.length||s.rocks.length||s.quality||s.watch||s.goals?.length||s.difficulty!==1);
    if((v.sheets[book.current]||used)&&Route.order.includes(v.current))book.current=v.current;
    const p=v.settings||{};
    if([1,2,3].includes(p.speed))book.settings.speed=p.speed;
    if(p.style===1)book.settings.style=1;
    book.settings.flow=p.flow!==false
   }
 }catch{}
 return book
}
const book=loadBook(),opts=book.settings,dialog=$('dialog');
let g=book.sheets[book.current],paused=g.phase==='running',cover=false,tab='常用',style=opts.style,selection=null,hover=null,focusCell=null,effects=[],zoom=100;
let walk=null;
let toastId,saved=null,dirty=false,lastWrite=0,lag=0,lastFrame=0,meterTime=0;
let sleeping=true,frameId=null;
function validSheet(z){
 if(!Array.isArray(z.draft)||!Array.isArray(z.rocks)||!Array.isArray(z.draws)||!Number.isInteger(z.quality)||z.quality<0||z.quality>TD.maxQuality)return false;
 if(!z.towers.concat(z.draft).every(t=>Number.isInteger(t.type)&&TD.types[t.type]&&Number.isInteger(t.level)&&t.level>=1&&t.level<=6))return false;
 const path=Route.find(z);if(!path)return false;
 z.path=path;Forge.init(z);return true
}
const sameCell=(t,x,y)=>!!t&&t.x===x&&t.y===y;
const lookup=(list,x,y)=>list.find(t=>sameCell(t,x,y));
const towerAt=(x,y)=>lookup(g.towers,x,y);
const anyAt=(x,y)=>lookup(g.draft,x,y)||towerAt(x,y)||lookup(g.rocks,x,y);
const stopAt=(x,y)=>TD.maps[g.map].stops.findIndex(([a,b])=>a===x&&b===y);
const active=()=>!sleeping&&g.phase==='running'&&!paused&&!cover&&!dialog.open;
const isPlay=()=>style===2,deep=()=>style===1;
const word=(a,b)=>isPlay()?b:a;
const towerName=i=>deep()?'規格 '+two(i+1):TD.types[i].name;
const unitName=i=>isPlay()?TD.units[i].title:TD.units[i].name;
const canEdit=()=>['build','pick','ready'].includes(g.phase);
const waveView=()=>canEdit()?g.wave+1:g.wave;
const canUndo=()=>canEdit()&&(g.memo||g.draft.length>0);
const isDraft=t=>g.draft.includes(t);
const currentPath=()=>TD.air(waveView(),g)?TD.maps[g.map].path:g.path;
const descOf=i=>isPlay()?TD.types[i].desc:labels[i];
const traitOf=t=>isPlay()?TD.evolution(t)?.desc||descOf(t.type):descOf(t.type);
const qualityAllowed=()=>g.phase==='build'&&!g.draft.length&&!g.draws.length;
const pos=t=>coord(t.x,t.y);

function toast(text,time=2300){
 clearTimeout(toastId);$('toast').classList.toggle('vis',!!text);put('toast',text);
 if(text)toastId=setTimeout(()=>toast(''),time)
}
function save(){
 let ok=true;try{localStorage.setItem(STORE,JSON.stringify(book))}catch{ok=false}
 if(ok!==saved){saved=ok;set('saveState',icon(ok?'cloud':'save')+(ok?'已儲存至本機':'僅此視窗'))}
 lastWrite=performance.now();dirty=false
}
function snapshot(){
 const {memo,records,retry,prePick,...current}=g;
 return JSON.parse(JSON.stringify(current))
}
function restore(state,records){
 g=book.sheets[g.map]={...state,records};Forge.init(g);
 paused=false;lag=0;effects=[];resetPointer();refresh()
}
function undo(){
 if(!canUndo())return;
 if(g.memo){
  const previous=g.memo;
  if(previous.phase==='ready'&&g.prePick)previous.prePick=g.prePick;
  restore(previous,g.records);toast('已復原上一步');return
 }
 if(TD.undo(g)){resetPointer();refresh();toast('已收回最後一格，重新放置會保留原來的品種與等級。')}
}
function resetPointer(){selection=hover=focusCell=null}
function inspect(t){
 selection=t;focusCell={x:t.x,y:t.y};hover=null;
 refresh(false);ensureVisible(t);document.querySelector('aside').scrollTop=0
}
function focusDraft(n){if(g.draft[n])inspect(g.draft[n])}
function cellClick(x,y){
 if(g.phase==='lost'||g.phase==='win')return resultBox();
 const t=anyAt(x,y);
 if(t){if(t===selection){resetPointer();refresh(false)}else inspect(t);return}
 const stop=stopAt(x,y);
 if(stop>=0)return goLeg(Math.min(stop,TD.maps[g.map].stops.length-2));
 if(g.phase!=='build'){
  resetPointer();refresh(false);
  if(g.phase==='pick')toast(word('請選取一筆樣品保留、合成或加工。','請選擇保留、合成或製作石板。'));
  return
 }
 if(!TD.place(g,x,y))return toast('無法連通全部必經點，這格未放置。');
 delete g.memo;resetPointer();focusCell={x,y};refresh();
 if(g.phase==='pick')toast(word('5 筆取樣完成，請自行選樣。','已抽滿 5 顆，可保留、合成或製作石板。'),1650)
}
function commitGem(option=null){
 const t=selection;
 if(!canEdit()||!t)return;
 const before=snapshot(),picking=option?option.parts.some(isDraft):isDraft(t);
 const success=option?TD.combine(g,t,option):TD.keep(g,t);
 if(!success)return toast('目前的材料無法執行這項操作。');
 if(picking)g.prePick=before;
 g.memo=before;resetPointer();refresh();
 const out=towerAt(t.x,t.y);
 toast((option?'已合成 ':'已保留 ')+tag(out)+'　·　'+pos(out),1750)
}
function removeItem(){
 if(!canEdit()||!selection)return;
 const before=snapshot();
 if(!TD.remove(g,selection.x,selection.y))return;
 g.memo=before;resetPointer();refresh();toast('已拆除，動線已重新計算。',1200)
}
function removeConfirm(){
 if(!canEdit()||!selection)return;
 const isSlate=selection.slab!=null;
 if(g.phase==='ready'&&g.towers.length+slateCount()===1&&(isSlate||g.towers.includes(selection)))return toast('開始前至少要保留一件成品。');
 if(isSlate)return popup('拆除確認','<p>要拆除 '+pos(selection)+' 的'+slabTitle(selection)+' 嗎？移除後格位會清空，材料不會退回。</p><div class="endactions">'+btn('close','','取消')+btn('removeYes','wipe','拆除','primary')+'</div>');
 if(g.rocks.includes(selection))return removeItem();
 if(g.towers.includes(selection)){
  popup('拆除確認','<p>要移除 '+pos(selection)+' 的'+towerName(selection.type)+'並清空格位嗎？拆除不會退還材料。</p><div class="endactions">'+btn('close','','取消')+btn('removeYes','wipe','拆除','primary')+'</div>')
 }
}
function changeTarget(){
 if(!selection||!g.towers.includes(selection))return;
 selection.target=(selection.target+1)%3;refresh()
}
function reroll(){
 if(g.phase!=='pick')return;
 if(TD.reroll(g)){delete g.memo;resetPointer();refresh();toast('已重新抽樣，5 個落點維持原位。')}
 else toast('餘額不足。')
}
function upgradeQuality(){
 if(!qualityAllowed()||!TD.quality(g))return;
 delete g.memo;resetPointer();refresh();toast('品管升至 '+g.quality+' 級，本批起適用。')
}
function batch(){
 if(cover||dialog.open)return;
 if(g.phase==='lost'||g.phase==='win')return resultBox();
 if(g.phase==='build')return toast('本批還有 '+(5-g.draft.length)+' 格尚未放置。');
 if(g.phase==='pick')return toast('請選擇保留、合成或製作石板。');
 if(g.phase==='running'){paused=!paused;lag=0}
 else{
  const before=g.prePick||snapshot();
  if(!TD.start(g))return toast('尚未完成配置。');
  delete g.memo;delete g.prePick;g.retry=before;
  g.income=0;paused=false;effects=[];lag=0;resetPointer()
 }
 refresh()
}
function finishWave(){
 const ended=['lost','win'].includes(g.phase);
 g.records.push({n:g.wave,k:g.roundKills,l:g.roundLeaks,b:g.bonus,gain:g.income,slates:slateCount(),life:g.lives,money:g.cash});
 if(g.phase!=='lost'){book.best[g.map]=Math.max(book.best[g.map],g.wave);delete g.retry}
 resetPointer();paused=false;lag=0;
 if(!ended)toast('第 '+two(g.wave)+word(' 批',' 波')+'完成　收入 +'+(g.income+g.bonus)+'　·　'+word('餘額 ','金幣 ')+g.cash,2600);
 refresh();if(ended)resultBox();else if(g.wave===40)eliteBox()
}
function retryWave(){
 if(g.phase!=='lost'||!g.retry)return;
 restore(g.retry,g.records.slice(0,-1));toast('已回到本批選樣階段，可按復原收回落點。')
}
function switchMap(i){
 if(!book.sheets[i])return;
 if(cover)toggleCover(false);
 if(i===g.map)return;
 resetView();book.current=i;g=book.sheets[i];paused=g.phase==='running';effects=[];lag=0;resetPointer();refresh()
}
function resetSheet(d){
 resetView();g=book.sheets[book.current]=fresh(book.current,d);
 effects=[];paused=false;lag=0;resetPointer();tab='常用';refresh();toast('已重設　'+TD.maps[g.map].name)
}

function setStyle(i){
 if(cover)return;
 style=i;if(i!==2)opts.style=i;
 hover=null;effects=[];refresh()
}
function toggleCover(to=!cover){
 if(dialog.open)dialog.close();
 if(cover===to)return;
 toast('');cover=to;lag=0;hover=null;effects=[];if(g.phase==='running')paused=true;
 tab='常用';$('report').hidden=!to;$('workspace').hidden=to;
 if(to){style=opts.style;Report.show($('report'));$('report').querySelector('.rep')?.focus({preventScroll:true})}
 else{$('report').replaceChildren();$('board').focus({preventScroll:true})}
 refresh()
}
function refresh(store=true){
 walk=null;
 document.body.dataset.mode=cover?'report':['lite','num','td'][style];
 if(!cover){cleanGoals();if(g.watch&&!craftSpec(g.watch))delete g.watch}
 if(store)save();
 chromeUI();syncZoom();
 if(cover){reportUpdate();return}
 renderGrid();renderSide();meters();formula();resizeBoard();paint()
}
function fx(event){
 if(event.kind==='kill'||event.kind==='bonus')g.income+=event.value;
 if(event.kind==='skill'&&!isPlay())return;
 if(!deep()&&effects.length<150)effects.push({...event,age:0,duration:event.kind==='shot'?.19:event.kind==='pulse'?.32:.53})
}
function frame(now){
 if(sleeping)return;
 const elapsed=Math.min(.15,(now-lastFrame)/1000||0);lastFrame=now;
 if(!cover&&!dialog.open&&!document.hidden){
   if(active()){
    lag+=elapsed*opts.speed;
    while(lag>=1/60&&g.phase==='running'){
     TD.step(g,1/60,fx);lag-=1/60;dirty=true;
     if(g.phase!=='running'){finishWave();break}
    }
    if(now-meterTime>90){meters();updateSide();meterTime=now}
   }
   if(walk)advanceWalk(elapsed);
   if(effects.length||active()){
    for(const e of effects)e.age+=elapsed;
    effects=effects.filter(e=>e.age<e.duration);
    if(!deep()||now-lastPaint>95||!active())paint()
   }
   if(dirty&&now-lastWrite>1800)save()
 }
 frameId=requestAnimationFrame(frame)
}
