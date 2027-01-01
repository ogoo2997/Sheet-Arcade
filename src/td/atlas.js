// The catalogue, preview and final confirmation use the same engine data.
function atlasTab(action,label,on){
 return btn(action,'',label,on?'on':'','aria-pressed="'+on+'"')
}
function recipeToolbar(){
 const rows=TD.recipes.map(({type})=>atlasTab('lab:recipe:'+type,towerName(type),catalogType===type));
 return '<div class="atlasTabs recipes">'+atlasTab('lab:gems','全部 '+TD.recipes.length,catalogType<0)+rows.join('')+
 (catalogType>=0?btn('lab:skill:'+catalogType,'',word('查規格','看技能'),'drill'):'')+'</div>'+
 (catalogType>=0&&catalogType<8?headline('材料用途　·　'+towerName(catalogType),'僅顯示使用此材料的複合配方'):'')
}
// Keep the engine's original indices even when some older pairs are hidden.
const legacyPairs=()=>Forge.legacyFusions.filter(p=>g.rocks.some(r=>p.needs.includes(r.slab)));
function plateTabs(fused){
 return '<div class="atlasTabs">'+atlasTab('lab:slab',word('本批加工','當波製作')+' '+Forge.patterns.length,!fused)+
 atlasTab('lab:fusion',word('模組配對','二次合成')+' '+(Forge.fusions.length+legacyPairs().length),fused)+'</div>'
}
function fusionPage(){
 const legacy=legacyPairs();
 const row=spec=>{
  const {needs,slab}=spec,result=Forge.slabs[slab];
  const i=result.modern?Forge.fusions.indexOf(spec):Forge.fusions.length+Forge.legacyFusions.indexOf(spec);
  const counts=needs.map(n=>g.rocks.filter(r=>r.slab===n).length);
  const materials=needs.map((n,j)=>{
   const s=Forge.slabs[n];
   return '<span class="'+(counts[j]?'owned':'')+'">'+stamp(s)+slabName(s)+' × '+counts[j]+'</span>'
  }).join(' + ');
  const enough=counts.every(n=>n>0),preview={slab,rank:1,kills:0};
  const skill=result.modern?slabSkill(preview):word(result.alias,result.desc);
  return '<div class="pairRow"><b>'+stamp(result)+slabName(result)+'</b><div><div class="pairNeeds">'+materials+'</div>'+
   (result.modern?'<small>'+slabNumbers(preview)+'</small>':'')+(skill?'<small>'+skill+'</small>':'')+'</div>'+
   btn('link:pick:'+i,'',!enough?'材料不足':canEdit()?'選擇保留格':'僅供查閱',enough?'primary':'',disabled(!enough||!canEdit()))+'</div>'
 };
 const built=g.rocks.filter(r=>Forge.slabs[r.slab]?.fused||(r.slab>=8&&r.slab<12));
 return plateTabs(true)+'<p class="labHint">使用兩座指定的'+word('模組','石板')+'。先選成品保留格，兩格的'+word('處理量','擊退數')+'相加，另一格變回'+word('封存格','石牆')+'。確認前可查看合成後的數值。</p>'+
 headline(word('模組配對','二次合成'),word('數量為目前持有量','材料數為目前持有量 · 預覽以本波零擊退計算'))+Forge.fusions.map(row).join('')+
 (legacy.length?headline('舊版配對','限舊版互配，等級取平均後無條件進位')+legacy.map(row).join(''):'')+
 (built.length?headline('已完成',built.length+' 個')+'<div class="slabIndex">'+built.map(r=>btn('lab:locate:'+key(r.x,r.y),'',stamp(Forge.slabs[r.slab])+pos(r)+'　'+slabTitle(r))).join('')+'</div>':'')
}
function fuseAction(action,id,k){
 if(!canEdit())return;
 const at=n=>g.rocks.find(r=>key(r.x,r.y)===+n&&Forge.engraved(r));
 const list=(title,tip,rows)=>popup(title,'<div class="atlasTabs">'+btn('lab:fusion','left','返回配對表')+'</div><p class="labHint">'+tip+'</p><div class="pairChoices">'+rows.join('')+'</div>','wide labSelect');
 if(action==='pick'){
  const spec=Forge.fusions.concat(Forge.legacyFusions)[+id];if(!spec)return;
  const matches=g.rocks.filter(r=>spec.needs.includes(r.slab)&&Forge.fusionOptions(g,r).length);
  if(!matches.length)return openLab('fusion');
  return list('選擇保留格','成品「'+slabName(Forge.slabs[spec.slab])+'」會留在你指定的位置。下一步再選另一格。',matches.map(r=>
   btn('link:from:'+key(r.x,r.y),'',stamp(Forge.slabs[r.slab])+'<strong>'+pos(r)+'</strong>'+slabTitle(r)+' · '+word('已處理','擊退')+' '+(r.kills||0)+'<em>保留此格 ›</em>')))
 }
 const r=at(id);if(!r)return;
 const options=Forge.fusionOptions(g,r);
 if(action==='from'){
  if(!options.length)return openLab('fusion');
  return list('確認合成　·　保留 '+pos(r),slabTitle(r)+' 將留在 '+pos(r)+' 進行合成。下方選定的材料格會變回普通'+word('封存格','石牆')+'。',options.map(o=>{
   const t=o.parts[1],s=Forge.slabs[o.slab],preview={...o,kills:(r.kills||0)+(t.kills||0)},skill=slabSkill(preview);
   return btn('link:commit:'+id+':'+key(t.x,t.y),'',stamp(s)+'<span><b>'+slabTitle(o)+'　·　'+word('合計處理','合計擊退')+' '+preview.kills+'</b><small>'+slabNumbers(preview)+'</small>'+(skill?'<small>'+skill+'</small>':'')+'<small>消耗 '+pos(t)+'　'+slabTitle(t)+'</small></span><em>確認合成</em>')
  }))
 }
 if(action!=='commit')return;
 const t=at(k),offer=options.find(o=>o.parts[1]===t);
 if(!offer)return;
 const before=snapshot();
 if(!Forge.fuse(g,r,offer))return;
 g.memo=before;dialog.close();resetPointer();refresh();inspect(r);
 toast(pos(r)+'　'+slabTitle(r)+'　·　'+pos(t)+word(' 已封存',' 已回復石牆'))
}
function skillPage(){
 const specific=skillType>=0, rows=TD.types.map((v,i)=>{
  if(specific&&skillType!==i)return '';
  const owned=g.towers.filter(t=>t.type===i);
  const evo=v.evolution;
  const links=owned.map(t=>btn((evo?'lab:evo:':'lab:locateGem:')+key(t.x,t.y),'',pos(t)+' '+rank(t.level)+(t.evolved?'　'+Number(t.evolved)+'/'+Forge.evoPrices[i].length:''))).join('');
  const spec=TD.recipes.find(r=>r.type===i);
  const formula=isPlay()&&spec?'<small class="skillFormula">'+recipeCode(spec)+'</small>':'';
  const stages=[evo,v.second].filter(Boolean).map((form,k)=>{
   const stage=k?2:true,price=Forge.evoPrices[i][k];
   const caption=word(k?'二次加工':'進階加工',k?'二次進化':'進化');
   return '<div class="skillNext"><b>'+jewel(i,24,stage)+'<span>'+titleOf({type:i,evolved:stage})+
    '<small>'+caption+' · '+price+' '+fundsLabel()+'</small></span></b><div>'+word('保留原等級與處理量，提升作業效果。',form.desc)+'</div></div>'
  }).join('');
  const details='<div class="skillBase"><b>'+jewel(i,24)+'<span>'+(isPlay()&&!spec?gemLetters[i]+'　':'')+towerName(i)+formula+'</span></b><div>'+word(descOf(i),v.skill)+'</div></div>'+stages;
  const recipe=btn('lab:recipe:'+i,'',evo?'查配方':'查用途','drill');
  return '<article class="skillItem"><div>'+details+'</div><div class="skillLinks">'+recipe+links+'</div></article>'
 });
 const note=word('複合品項可直接加工。金色列依次顯示每次加工的費用。','配方合出 Ⅲ 階塔後即可進化。金色列依次顯示各次進化的費用與技能。');
 return '<div class="atlasTabs">'+(specific?btn('lab:skills','left',word('所有品種','全部技能')):'')+'<span>'+note+'</span></div>'+
 (specific?rows[skillType]:headline(word('基本品種','基礎寶石'),'8 種')+rows.slice(0,8).join('')+headline(word('複合品種','特殊寶石與進化'),(TD.types.length-8)+' 種')+TD.recipes.map(r=>rows[r.type]).join(''))
}
function routePage(){
 const info=Route.inspect(g),m=TD.maps[g.map];
 if(!info.valid)return '<p class="labHint">目前的路徑無法通過全部節點，請重新檢查地圖。</p>';
 const unit=12,dx=TD.W*unit,dy=TD.H*unit,c=n=>n*unit+unit/2;
 const last=m.stops.length-1,marker=i=>i===0?'入':i===last?'出':String(i);
 const pinColor=i=>i===0?'#167553':i===last?'#b95317':'#234562';
 const cells=(list,color)=>list.map(t=>'<rect x="'+(c(t.x)-5)+'" y="'+(c(t.y)-5)+'" width="10" height="10" rx="1" fill="'+color+'"/>').join('');
 const line=(path,attrs)=>'<polyline points="'+path.map(([x,y])=>c(x)+','+c(y)).join(' ')+'" fill="none" stroke-linejoin="round" '+attrs+'/>';
 const ground=routeLayer!=='air',air=routeLayer!=='ground';
 // Keep the overlay unambiguous where the two routes cross, diverge or
 // run in opposite directions. A shared straight stretch needs only one arrow.
 const blocked=new Set(),heading=new Map();
 const reserve=(x,y,pin=false)=>{
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)
   if((pin||i===x||j===y)&&i>=0&&i<TD.W&&j>=0&&j<TD.H)blocked.add(key(i,j))
 };
 for(const [x,y] of m.stops)reserve(x,y,true);
 if(ground&&air)for(const path of [g.path,m.path]){
  for(let i=1;i<path.length-1;i++){
   const k=key(...path[i]),dir=key(...path[i+1])-key(...path[i-1]);
   if(heading.has(k)&&heading.get(k)!==dir)blocked.add(k);
   heading.set(k,dir)
  }
 }
 const arrows=(path,layer)=>Route.guides(path).map(({x,y,angle})=>{
  if(blocked.has(key(x,y)))return '';
  reserve(x,y);
  return '<path class="routeArrow '+layer+'" transform="translate('+c(x)+' '+c(y)+') rotate('+angle+')" d="M-4 -5L5 0L-4 5L-2 0Z"/>'
 }).join('');
 const pins=m.stops.map(([x,y],i)=>'<g transform="translate('+c(x)+' '+c(y)+')"><circle r="9" fill="'+pinColor(i)+'" stroke="white" stroke-width="1.5"/><text y="3.8" font-size="11" font-weight="bold" text-anchor="middle" fill="white">'+marker(i)+'</text></g>').join('');
 const diagram='<svg class="routeDiagram" role="img" aria-label="'+m.name+'　'+(last-1)+' 個中繼點，入口 '+coord(...m.stops[0])+'，出口 '+coord(...m.stops[last])+'" viewBox="-5 -5 '+(dx+10)+' '+(dy+10)+'">'+
  '<defs><pattern id="atlasGrid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 12V0H12" fill="none" stroke="#d2ded9" stroke-width="1"/></pattern></defs>'+
  '<rect width="'+dx+'" height="'+dy+'" fill="url(#atlasGrid)" stroke="#d2ded9"/>'+
  cells(g.rocks,'#9daaa6')+cells(g.towers,'#385460')+cells(g.draft,'#d79339')+
  (ground?line(g.path,'stroke="#228560" stroke-width="5"'):'')+
  (air?line(m.path,'stroke="#326ddd" stroke-width="'+(ground?2.5:3.5)+'" stroke-dasharray="6 4"'):'')+
  (ground?arrows(g.path,'ground'):'')+(air?arrows(m.path,'air'):'')+pins+'</svg>';
 const controls=[['both','疊合'],['ground','地面'],['air',word('空運','飛行')]].map(([id,label])=>atlasTab('lab:route:'+id,label,routeLayer===id)).join('');
 const table='<div class="routeTable"><div><b>區段</b><b>地面</b><b>'+word('空運','飛行')+'</b></div>'+info.legs.map((s,i)=>
  btn('lab:leg:'+i,'','<span>'+marker(s.from)+' → '+marker(s.to)+'</span><span>'+s.ground+'</span><span>'+s.air+'</span>','','title="'+coord(...m.stops[s.from])+' → '+coord(...m.stops[s.to])+'"')).join('')+
  '<div><b>總步數</b><b>'+info.ground+'</b><b>'+info.air+'</b></div></div>';
 return '<div class="atlasTabs">'+controls+'<strong>'+TD.W+' × '+TD.H+'　·　中繼 '+(m.stops.length-2)+'　·　全線暢通</strong></div>'+
  '<div class="routePanel"><div>'+diagram+'<div class="routeKey">'+(ground?'<span class="ground">地面實線</span>':'')+(air?'<span class="air">'+word('空運','飛行')+'虛線</span>':'')+'<span>占用 '+info.blocked+' 格</span>'+(ground?'<span>重走 '+info.revisited+' 步</span>':'')+'</div></div><div>'+
  table+'<p class="labHint">從 <b class="routeStart">'+coord(...m.stops[0])+'</b> 入場，依序通過 1 至 '+(last-1)+'，由 <b class="routeEnd">'+coord(...m.stops[last])+'</b> 離場。點區段可回主圖查看本'+word('批','波')+'的'+(TD.air(waveView(),g)?word('空運','飛行'):'地面')+'動線。</p></div></div>'
}
