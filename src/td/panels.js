function chromeUI(){
 const menus=['檔案','常用','資料','檢視','說明'];
 set('nav',menus.map(v=>btn('tab:'+v,'',v,v===tab?'current':'')).join('')+'<div class="spacer"></div>'+btn('help','help',cover?'工作表說明':'操作說明','shelp')+(!cover?btn('log','chart',word('批次紀錄','戰績紀錄'),'shelp'):''));
 set('coverBtn',icon(cover?'branch':'table')+(cover?'返回排程':'出貨明細'));
 let tools='';
 const reportTools=btn('all','table','全部明細')+btn('pending','filter','待出貨')+divider+btn('sort','sort','依待出數')+btn('prevRow','left','上一列')+btn('nextRow','right','下一列')+divider+btn('csv','download','匯出明細');
 const fileTools=btn('save','save','儲存至本機')+btn('csv','download','匯出 CSV')+divider+btn('help','help','使用說明');
 if(cover){
  tools=tab==='檔案'?fileTools:tab==='檢視'?btn('resetZoom','focus','重設縮放')+btn('cover','branch','返回排程'):reportTools
 }else{
const running=g.phase==='running',lost=g.phase==='lost',choosing=g.phase==='pick',building=g.phase==='build';
  const primary=running?(paused?word('繼續作業','繼續戰鬥'):word('暫停作業','暫停戰鬥')):lost||g.phase==='win'?'查看結算':building?word('取樣 ','放置 ')+g.draft.length+' / 5':choosing?'選樣清單':word('開始批次','開始第 '+(g.wave+1)+' 波');
  const run=btn(choosing?'deselect':building?'samples':'batch',running&&!paused?'pause':building||choosing?'table':'play',primary,'primary run','title="'+(choosing||building?'取樣清單':'空白鍵')+'"\n');

  const speed='<div class="switch speeds">'+[1,2,3].map(i=>btn('speed:'+i,'',i+'×',opts.speed===i?'on':'','title="作業速度 '+i+' 倍"')).join('')+'</div>';
  const flow=btn('flow','branch','動線',opts.flow?'on':'','title="顯示行進動線"');
  const recipes=btn('recipes','table',word('配方表','合成圖鑑'));
  const quality=btn('qualityInfo','up',word('品管','品質')+' '+g.quality);
  const lab=btn('lab:up','chart',word('研發中心','升級規劃')+(g.goals.length?' · '+g.goals.length:''),'labBtn','title="U　升級規劃"');
  const forecast=btn('lab:intel','table',word('批次預報','波次情報'),'','title="V　波次情報"');
  const formats='<div class="switch formats">'+['簡碼','數量','圖示'].map((v,i)=>btn('mode:'+i,'',v,style===i?'on':'','title="'+['簡碼模式','數量模式 F7','圖示模式 F8'][i]+'"')).join('')+'</div>';
  const plan=btn('plan','refresh',word('重設排程','新遊戲'));
  tools=({
    '常用':run+speed+divider+btn('undo','undo','復原','','title="Ctrl + Z" '+(canUndo()?'':'disabled'))+recipes+quality+lab+forecast+flow+plan,
    '檔案':fileTools+divider+btn('cover','table','出貨明細')+plan,
    '資料':run+divider+lab+forecast+btn('log','chart','批次紀錄')+btn('csv','download','匯出紀錄')+btn('cover','table','出貨明細'),
    '檢視':btn('resetZoom','focus','符合視窗')+btn('minus','minus','縮小')+btn('plus','plus','放大')+btn('toggleNav','table','區域總覽')+btn('lab:map','branch',word('動線檢查','地圖檢查'))+divider+flow+btn('cover','table','出貨明細')
  })[tab]||run;
  tools+='<span class="spacer"></span>'+formats
 }
 set('ribbon',tools);
 const names=parent.sheetHub.names(isPlay()&&!cover);
 set('tabs',names.map((name,i)=>btn('workbook:'+i,'',name,i===5?'active':'',i===5?'aria-current="page"':'')).join(''));
 put('tip',(cover?'出貨明細':word('批次','波次')+' '+two(waveView())+'　·　'+opts.speed+'×')+'　·　Esc 回總覽');
 $('addr').readOnly=cover;
 if(cover)return;
 $('mapPicker').value=String(g.map);
 put('sheetCode',word('原石分級表','守城配置圖')+'　/　'+TD.maps[g.map].code);
 put('difficulty',word('作業量','難度')+'　'+(isPlay()?['休閒','普通','困難']:difficultyNames)[g.difficulty]);
 const flag=$('stateFlag');
 flag.className=active()?'live':paused?'paused':g.phase;
 put('stateFlag',paused?'已暫停':g.phase==='running'?word('作業中','防守中'):g.phase==='lost'?word('已中止','防守失敗'):g.phase==='win'?word('已結案','已通關'):g.phase==='build'?word('取樣中','放置寶石'):g.phase==='pick'?word('待選樣','選擇寶石'):word('已就緒','準備開波'));
}
function meters(){
 const n=waveView(),running=g.phase==='running',l=g.lives,remain=running?g.total-g.spawned+g.enemies.length:0;
 const metric=(ico,k,v,unit='',cl='')=>'<div class="metric '+cl+'">'+icon(ico,19)+'<div><div class="cap">'+k+'</div><b>'+v+'</b><small>'+unit+'</small></div></div>';
 set('metrics',metric('branch',word('作業批次','目前波次'),two(n),n>40?word('續批','無盡'):n>20?'/ 40':'/ 20')+metric('budget',word('可用預算','金幣'),g.cash,'','fund')+metric('shield',word('容錯額度','基地生命'),l,'/ '+g.maxLives,l<=5?'risk':'')+metric('parcel',word('加工模組','石板數量'),slateCount())+metric('clock',word('待處理','剩餘敵人'),running?remain:canEdit()?TD.intel(g,n).count:0,word('件','名')));
 put('stats',word('累計處理','擊退')+'　'+g.kills+'　　 '+word('異常','漏怪')+'　'+g.leaks+'　　 '+word('最高批次','最佳波次')+'　'+book.best[g.map]);
 put('status',paused?'已暫停':running?'執行中':'就緒');
 put('foot',statusLine());
 if($('progressFill')){$('progressFill').style.width=(g.total?100*(g.roundKills+g.roundLeaks)/g.total:0)+'%';put('progressCount',(g.roundKills+g.roundLeaks)+' / '+g.total)}
}
function statusLine(){
 if(paused)return '按空白鍵繼續';
 if(g.phase==='running')return '空白鍵暫停　·　點已選定的成品可調整優先順序';
 if(g.phase==='lost'||g.phase==='win')return '已結算，可查看本批紀錄';
 if(g.phase==='ready')return '按空白鍵開始';
 if(g.phase==='pick')return '1 – 5 選樣　·　右鍵取消選取';
 return 'Ctrl + Z 復原　·　U 研發　·　B 加工　·　V 預報'
}
function stageInfo(){
 if(walk)return '試走中　｜　依序經過編號節點，直到橘色出口。試走不會改變進度。';
 if(paused)return '已暫停　｜　按空白鍵繼續';
 if(g.phase==='running')return word('批次作業中','防守中')+'　｜　'+(TD.air(g.wave,g)?'空運依藍色虛線通行。':'可調整成品的優先順序。');
 if(g.phase==='win'||g.phase==='lost')return '本次作業已結束，點選查看結算。';
 if(g.phase==='ready')return '已完成選樣，按「開始批次」或空白鍵啟動。';
 if(g.phase==='pick')return '選一筆保留，或按 C 合成、B 加工。未保留的格位會變成石牆。';
 return word('點選 5 格放置原石，淺綠色動線也能放。點編號查看下一段動線。','點選 5 格放置寶石，淺綠色動線也能放。點編號看下一段，或按「試走全程」。')
}
const chip=(value,cl='')=>'<span class="markchip '+cl+'">'+value+'</span>';
const disabled=b=>b?'disabled':'';
function sampleList(){
 const picking=g.phase==='pick';
 const list=arr(5,i=>{
  const t=g.draft[i];
  if(!t)return '<div class="gslot blank"><em>'+two(i+1)+'</em><i></i><span>尚未取樣</span><span>—</span></div>';
  const name=isPlay()?gemCode(t)+'　'+towerName(t.type):tag(t),addr=pos(t),ways=picking?TD.options(g,t).length:0,plates=picking?TD.slabOptions(g,t).length:0;
  return '<button class="gslot" data-action="sample:'+i+'" title="'+gemTitle(t)+'　'+descOf(t.type)+'"><em>'+two(i+1)+'</em>'+badge(t.type,21)+ '<span><b>'+name+'</b>'+(ways||plates?'<span class="ways">'+(ways?'合成':'')+(ways&&plates?' · ':'')+(plates?word('加工','石板'):'')+'</span>':'')+'<small>'+descOf(t.type)+'</small></span><span class="adr">'+addr+'</span>'+icon('right',14)+'</button>'
 }).join('');
 const price=TD.qualityCost(g);
 return '<div class="sectionhead"><b>'+word('本批取樣','本波寶石')+'</b>'+chip(g.draft.length+' / 5')+'</div>'+
  '<div class="intro">'+(picking?'保留、合成或加工擇一。其餘格位會留下石牆。':'每批免費放置 5 顆原石。自行點選格位，立即顯示品種與等級。')+'</div>'+
  '<div class="sampleList">'+list+'</div><div class="gbtns">'+(picking?btn('reroll','refresh',(TD.rerollCost(g)?word('重抽本批','重抽 5 顆')+'　'+TD.rerollCost(g):'免費重抽'),'',disabled(TD.rerollCost(g)>g.cash)):btn('qualityInfo','up',word('品管','品質')+' '+g.quality+(price?'　↑ '+price:'　已滿級'),''))+
  btn('recipes','table',word('分級配方','寶石合成')+'　C')+'</div>'+slateShortcut()
}
function inventory(){
 const stones=g.rocks.filter(r=>r.slab!=null),n=g.towers.length+stones.length,rocks=g.rocks.length-stones.length;
 const content=g.towers.map((t,i)=>'<button class="inv" data-action="view:'+i+'">'+jewel(t.type,19,t.evolved)+'<span>'+tag(t)+'</span><span class="adr">'+pos(t)+'</span><b id="k'+i+'">'+t.kills+'</b></button>').join('')+
 stones.map(r=>btn('cut:view:'+key(r.x,r.y),'',stamp(Forge.slabs[r.slab])+'<span>'+slabTitle(r)+'</span><span class="adr">'+pos(r)+'</span><b id="sk'+key(r.x,r.y)+'">'+(r.kills||0)+'</b>','inv')).join('');
 return '<div class="sectionhead"><b>'+word('成品清單','寶石與石板')+'</b>'+chip(n+' 件')+'</div>'+
 '<div class="infoLine"><span>'+word('封存','石牆')+' '+rocks+' 格</span><span>'+word('地面動線','地面路徑')+' '+(g.path.length-1)+' 格</span></div>'+
 '<div class="invHeader"><span>品項</span><span>庫位</span><span>'+word('處理量','擊退')+'</span></div><div class="invlist">'+content+'</div>'+
 (g.phase==='ready'?btn('batch','play',word('開始批次','開始這波'),'primary wideBtn'):g.phase==='running'?btn('batch',paused?'play':'pause',paused?'繼續':'暫停','wideBtn'):btn('finish','chart','查看結算','primary wideBtn'))
}
function detailSide(t){
 const draft=isDraft(t),rock=t.type==null;
 const title='<div class="sectionhead">'+btn('deselect','left',g.phase==='build'||g.phase==='pick'?'取樣清單':'成品清單','backBtn')+chip(pos(t))+'</div>';
 if(rock)return title+rockDetail(t);
 const s=towerStats(t),offers=TD.options(g,t),picking=draft&&g.phase==='pick',permanent=g.towers.includes(t);
 const attrs=[
  s.airOnly?'只對空':s.groundOnly?'只對地':'',
  s.splash?'噴濺半徑 '+fixed(s.splash)+' 格':'',s.multi>=256?'射程內全體':s.multi>1?'同時 '+s.multi+' 個目標':'',
  s.poison?'毒傷 '+s.poison+' / 秒 · '+s.poisonTime+' 秒':'',
  s.slow?'減速 '+percent(s.slow)+' · '+fixed(s.duration)+' 秒':'',
  s.armorCut?(s.armorRange?(s.airOnly?'對空':'對地')+'光環':'單體')+'扣甲 '+s.armorCut+' 點'+(s.armorRange?' · '+fixed(s.armorRange)+' 格':''):'',
  s.critChance?percent(s.critChance)+' 機率 '+s.crit+' 倍暴擊':'',
  s.stunEvery?'每 '+s.stunEvery+' 擊凍結 '+s.stun+' 秒':'',
  s.luck?percent(s.luck)+' 機率獲得 '+Math.floor(waveView()/2)+' 金幣':'',
  s.stunChance?percent(s.stunChance)+' 機率暈眩 '+s.stun+' 秒':'',
  s.nova?percent(s.procChance)+' 機率冰霜爆發 · 主目標 '+s.nova+'、周圍 '+s.novaRadius+' 格 '+s.novaSplash+' 傷害':'',
  s.nova?'魔力 <b id="tmana">'+(g.phase==='running'?Math.floor(t.mana??s.manaMax):s.manaMax)+'</b> / '+s.manaMax+' · 消耗 '+s.manaCost+' · 每秒恢復 '+s.manaRegen:'',
  s.zoneDps?'範圍傷害 '+fixed(s.zoneDps)+' / 秒 · '+fixed(s.zoneRange)+' 格':'',
  s.zoneSlow?'範圍減速 '+percent(s.zoneSlow):'',
  s.outerDps?'額外傷害 '+fixed(s.outerDps)+' / 秒 · '+fixed(s.outerRange)+' 格':'',
  s.aura?'攻速光環 +'+percent(s.aura)+' · '+s.auraRange+' 格':'',
  s.damageAura?'傷害光環 +'+percent(s.damageAura)+' · '+s.auraRange+' 格':'',
  s.powerBuff?'受傷害光環加成 +'+percent(s.powerBuff):'',
  s.speedBuff?'受攻速光環加成 +'+percent(s.speedBuff):''
 ].filter(Boolean);
 const data=(name,v)=>'<div><span>'+name+'</span><b>'+v+'</b></div>';
 let line=title+'<div class="iname">'+badge(t.type,30,t.evolved)+'<div><b>'+gemTitle(t)+'</b><small>'+traitOf(t)+'</small></div></div>'+
 '<div class="spec">'+data(word('單次處理','傷害'),s.damage)+data(word('涵蓋範圍','射程'),fixed(s.range)+' 格')+data('間隔',fixed(s.delay,3)+' 秒')+data(word('累計處理','擊退'),'<span id="tkills">'+t.kills+'</span>')+'</div>';
 if(isPlay()&&attrs.length)line+='<div class="effectText">'+attrs.join('　')+'</div>';
 if(picking){
  const plates=TD.slabOptions(g,t);
  line+='<div class="gbtns">'+btn('keep','tick','保留這顆','primary')+btn('options','branch','合成 ('+offers.length+')','',disabled(!offers.length))+'</div>'+
   (plates.length?btn('cut:plates','batch',word('本批加工','製作石板')+' ('+plates.length+')','wideBtn enhance'):slateShortcut())+
   '<div class="smalltip">保留、合成、加工只能選一項。成品留在指定的材料格。</div>'
 }
 else if(draft)line+='<div class="smalltip">取滿 5 筆後即可保留或合成。點選其他空格可繼續取樣。</div>';
 else if(permanent){
  line+=btn(t.type<8?'lab:gems':'lab:up','up',towerAction(t)+(Forge.cost(t)?'　'+Forge.cost(t):''),'wideBtn enhance');
  if(Forge.evoCost(t))line+=btn('lab:evo:'+key(t.x,t.y),'up',(t.evolved?word('二次加工','二次進化'):word('專案加工','特殊進化'))+'　'+Forge.evoCost(t),'wideBtn evoBtn');
  line+=btn('target','filter',word('處理順序','優先鎖定')+'　'+(isPlay()?['最前方','最高血量','最後方']:['最前端','最大量','最後端'])[t.target],'targetbtn');
  if(canEdit())line+='<div class="gbtns">'+btn('options','branch','合成 ('+offers.length+')','',disabled(!offers.length))+btn('remove','wipe','拆除','remove')+'</div>'
 }
 line+=btn('lab:skill:'+t.type,'help',word('品種說明','技能圖鑑')+'　K','skillLink');
 if(TD.canDowngrade(g,t))line+=btn('cut:lower','',word('降低分級','降級')+'　'+rank(t.level)+' → '+rank(t.level-1),'wideBtn cutLower');
 if(offers.length)line+='<div class="optionsummary">'+[...new Set(offers.map(o=>tag(o)))].map(name=>chip(name)).join('')+'</div>';
 if(picking)line+='<div class="dotsel">'+g.draft.map((v,i)=>btn('sample:'+i,'',jewel(v.type,17)+rank(v.level),v===t?'chosen':'','title="'+pos(v)+' '+tag(v)+'"')).join('')+'</div>';
 return line
}
function renderSide(){
 const h=selection?detailSide(selection):g.phase==='build'||g.phase==='pick'?sampleList():inventory();
 set('tools',h+watchSummary()+goalSummary());
 const live=g.phase==='running',ended=g.phase==='win'||g.phase==='lost',n=waveView(),air=TD.air(n,g);
 const info=TD.intel(g,n),preview=info.groups,chief=preview.find(a=>a.type===4);
 const units=preview.map(a=>'<span class="kind k'+a.type+'"><i></i>'+unitName(a.type)+' <b>× '+a.count+'</b></span>').join('');
 const route=(air?word('空運','飛行')+'　'+(TD.maps[g.map].path.length-1)+' 格':word('陸運','地面')+'　'+(g.path.length-1)+' 格');
 const line=(air?'空運依原動線通過，不受石牆影響。':'')+(chief?word('本批專車',info.boss||'首領')+'　·　通過出口扣 '+chief.leak+' 點。':!air&&canEdit()?'依序經過編號節點，動線會隨格位變動。':'');
 set('forecast','<div class="sectionhead"><b>'+(live?word('處理進度','防守進度'):ended?'結算':word('批次預覽','波次預覽'))+'　'+two(n)+'</b>'+(live?'<span id="progressCount"></span>':chip(route,air?'air':''))+'</div>'+(live?'<div class="progress"><i id="progressFill"></i></div>':'')+(live&&chief?'<div id="chief"></div>':'')+'<div class="kinds">'+units+'</div>'+(line?'<div class="notice">'+line+'</div>':'')+btn('lab:intel','chart',word('批次預報','波次情報')+'　'+word('總量','總血盾')+' '+amount(info.hp),'intelLink')+(g.wave&&g.phase==='build'?'<div class="settled">上批收入　+'+(g.bonus+g.income)+'</div>':''));
 updateSide()
}
function updateSide(){
 if(g.goals.length&&g.phase==='running')put('goalBalance',goalBalance(project(g.goals[0])));
 if(g.phase==='running'&&$('chief')){
  const e=g.enemies.find(a=>a.type===4);
  put('chief',e?word('專車餘量','首領生命')+'　'+amount(Math.ceil(e.hp))+' / '+amount(e.maxHp)+(e.shield>0?'　+'+amount(Math.ceil(e.shield)):''):'')
 }
 if(selection){
  put('tkills',selection.kills||0);
  if(g.phase==='running'&&Forge.slabs[selection.slab]?.modern){
   put('slateStats',slabNumbers(selection));
   if(isPlay())put('slateSkill',slabSkill(selection))
  }
  if(g.phase==='running'&&Number.isFinite(selection.mana))put('tmana',Math.floor(selection.mana))
 }
 else if(g.phase==='running'){
  g.towers.forEach((t,i)=>put('k'+i,t.kills));
  for(const r of g.rocks)if(r.slab!=null)put('sk'+key(r.x,r.y),r.kills||0)
 }
}

function reportUpdate(){
 if(!cover)return;
 const f=Report.formula();$('addr').value=f.cell;$('expr').value=f.value;
 put('status','就緒');put('foot','出貨明細');put('stats','筆數　'+f.count+'　　 待出貨　'+f.remaining);
 for(const k of ['pending','all'])$('ribbon').querySelector('[data-action="'+k+'"]')?.classList.toggle('on',k==='pending'?f.pending:!f.pending)
}
function popup(title,content,cl=''){
 if(dialog.open)dialog.close();
 toast('');dialog.className=cl;
 dialog.innerHTML='<div class="dhead"><h2>'+title+'</h2>'+btn('close','x','','close','aria-label="關閉"')+'</div><section>'+content+'</section>';
 dialog.showModal();lag=0
}
function planBox(){
 const n=TD.maps[g.map].name;
 popup(word('重設排程','開始新遊戲'),'<p>重設「'+n+'」會清除此區的進度。其他區域與最佳紀錄會保留。</p><div class="choices">'+difficultyNames.map((t,i)=>{
  const a=fresh(g.map,i);
  return '<label><input type="radio" name="tier" value="'+i+'" '+(i===g.difficulty?'checked':'')+'><span><b>'+(isPlay()?['休閒','普通','困難'][i]:t)+'</b><small>預算 '+a.cash+'　'+word('容錯','生命')+' '+a.lives+'</small></span></label>'
 }).join('')+'</div><div class="endactions">'+btn('close','','取消')+btn('reset','refresh','確認重設','primary')+'</div>')
}
function resultBox(){
 const win=g.phase==='win';
 popup(win?word('第一階段完成','守住戰役 20 波！'):word('本次排程已中止','防線失守'),'<div class="summary"><b>'+TD.maps[g.map].name+'</b><span>'+difficultyNames[g.difficulty]+'</span></div><div class="outcome"><span>'+word('完成批次','守住波次')+'<b>'+Math.max(0,g.wave-(win?0:1))+'</b></span><span>'+word('處理件數','擊退')+'<b>'+g.kills+'</b></span><span>'+word('異常件數','漏怪')+'<b>'+g.leaks+'</b></span></div><p>'+(win?'已完成 20 '+word('批','波')+'。保留現有配置，繼續挑戰第 21 至 40 '+word('批','波')+'。':'重試會還原至本批選樣時的狀態。可重新選擇、合成，或用復原收回落點。')+'</p><div class="endactions">'+btn('log','chart','紀錄')+btn('plan','refresh','重新開始')+(win?btn('endless','play',word('第二階段 21–40','精英挑戰 21–40'),'primary'):g.retry?btn('retry','undo','重試本批','primary'):'')+'</div>')
}
function qualityBox(){
 const price=TD.qualityCost(g);
 const table=[g.quality,...(price?[g.quality+1]:[])].map(level=>'<tr><td>品管 '+level+'</td>'+TD.odds({...g,quality:level}).map(n=>'<td>'+n+'%</td>').join('')+'</tr>').join('');
 popup('品管等級','<p>每次提升會改變後續抽樣的等級機率。效果持續到本頁重設。</p><div class="logwrap"><table><tr><td>分級</td>'+arr(5,i=>'<td>'+rank(i+1)+(isPlay()?'<br>'+gradeNames[i+1]:'')+'</td>').join('')+'</tr>'+table+'</table></div><p class="reason">'+(!price?'已達最高等級。':!qualityAllowed()?'每批首次放置前才能提升。復原落點會保留已抽的樣品。':g.cash<price?'目前餘額 '+g.cash+'，尚差 '+(price-g.cash)+'。':'本次會扣除 '+price+'，本批起適用。')+'</p><div class="endactions">'+btn('close','','關閉')+(price?btn('quality','up','提升　'+price,'primary',disabled(!qualityAllowed()||price>g.cash)):'')+'</div>')
}
function helpBox(){
 if(cover)return popup('工作表說明','<p>選取儲存格可查看數值或公式，點欄位標題排序。工具列可篩選待出貨資料、匯出 CSV。表中資料為本機範例。</p><p>點右上方「返回排程」回到作業區，或按 Esc 回到庫存總覽。</p>');
 popup('操作說明','<div class="helptext"><h3>每波放五顆，留一件成品</h3><p>點選五個位置，每格會抽到一顆寶石。點滿後可保留其中一顆，或用這次機會合成一座寶石塔或石板。未保留的格子會變成石牆。開始前可按 Ctrl + Z 復原，移動位置不會重抽。</p><h3>地面動線與空運</h3><p>地面敵人從綠色入口出發，依編號通過各點，最後抵達橘色出口。按「試走全程」可查看當波實際路線。點入口或編號只看下一段，再點一次恢復全圖。淺綠色動線也可以放置，敵人會改道，不能完全封路。點石牆可免費拆除。空運波次沿藍色虛線通行，不受石牆影響。</p><h3>大圖操作</h3><p>按 F9 展開工作表，在「檢視」可開關區域總覽。點小地圖可放大定位，點區段可追蹤動線。放大後可直接拖曳地圖，按住 Ctrl 滾動滑鼠可縮放。按「全圖」還原。按 Ctrl + K 輸入 A3 到 AK33 的位址即可跳格。</p><h3>合成與品管</h3><p>同種同級兩顆升一階、四顆升兩階，最高 Ⅵ。按 C 查 13 組配方，字母代表品種，數字代表等級。例如銀要 S1、D1、T1 各一顆。所有配方產出未升級的 Ⅲ 階塔。可手動降級一般寶石。選擇任一材料格作為成品位置，消耗其他材料。只使用既有寶石時不占本波名額。可在每波第一次放置前提升品管，抽滿五顆後可花費預算整批重抽。若首波五顆全為紫晶，可免費重抽。</p><p>按「開始批次」進入戰鬥，敵人通過出口會扣生命。每 4 波是飛行波，每 5 波有首領。兩者重疊時，首領也會飛行。困難模式從第 17 波起強化地面敵人。通關 20 波後可保留配置挑戰精英 21–40 波，再進入無盡模式。按 V 可查看每波的實際數值和收入。</p><h3>升級與石板</h3><p>按 U 研究全局強化、升級複合寶石或試算支出。金幣不能直接提高普通寶石等級。按 B 查石板配方。只用本波五顆中的兩顆，品種與等級都要符合其中一組配方。等級過高可手動調降。指定其中一格製作石板，其餘四格變成石牆。石板不分階級，目標、射程和技能依種類而異。按 J 選擇兩座相符石板，先選保留格，再選要消耗的石板。合成後擊退數相加，另一格變石牆。拆除不返還材料。</p><h3>目標類型</h3><p>紫晶和紅水晶只打空中。鑽石和粉紅鑽石只打地面。帕拉依巴碧璽可攻擊兩者，扣防僅對地面生效。蛋白石和黑色貓眼石分別提供攻速和傷害光環。選取寶石後，實線圈代表光環或持續傷害範圍，虛線圈代表射程。</p><h3>進化與地圖檢查</h3><p>合成複合寶石後，按 U 或選取該寶石即可花費金幣進化。進化保留等級與擊退數，之後可繼續升階。銀、孔雀石、星彩紅寶石、玉和紅水晶能進化兩次。按 K 查各階段的費用與技能。按 M 可對照地面及飛行路徑、各段距離和重走步數。</p><h3>切換地圖與工作表</h3><p>左上方選單可切換四張地圖，各自保留進度。右上方「出貨明細」可查閱範例報表。點下方分頁切換工作表，或按 Esc 回到庫存總覽。離開戰鬥會自動暫停，回來後按空白鍵繼續。</p><div class="hotkeys"><span>1 – 5　檢視本批樣品</span><span>右鍵　取消選取</span><span>C　寶石合成</span><span>B　石板配方</span><span>U　升級規劃</span><span>V　波次情報</span><span>K　技能圖鑑</span><span>J　石板二次合成</span><span>M　地圖檢查</span><span>Ctrl + Z　復原</span><span>F7　數量模式</span><span>F8　圖示模式</span><span>Esc　回到庫存總覽</span><span>空白鍵　開始或暫停</span></div></div><div class="endactions">'+btn('close','tick','知道了','primary')+'</div>','wide')
}

function logRows(){
 return [[word('批次','波次'),word('已處理','擊退'),word('異常','漏怪'),'收入','獎金',word('模組數','石板數'),'剩餘額度','預算餘額'],...g.records.map(a=>[a.n,a.k,a.l,a.gain,a.b,a.slates??'—',a.life,a.money])]
}
function logBox(){
 const cells=logRows().map((r,i)=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
 popup('批次紀錄','<p>'+TD.maps[g.map].name+'　·　最高完成 '+book.best[g.map]+' 批</p><div class="logwrap"><table>'+cells+'</table></div>'+(!g.records.length?'<p>第一批結算後會顯示明細。</p>':'')+'<div class="endactions">'+btn('csv','download','匯出 CSV')+btn('close','tick','完成','primary')+'</div>','wide')
}
