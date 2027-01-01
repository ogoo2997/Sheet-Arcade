const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

// Exercise the real refresh → cleanGoals → save cycle. Stub only browser UI.
const source=['path','gems','forge','engine','icons','app','panels','progress','craft','atlas']
  .map(file=>readFileSync(join(__dirname,'..','src','td',file+'.js'),'utf8')).join('\n');
const boot=Function('document','localStorage',source+`
  const noop=()=>{},syncZoom=noop,renderGrid=noop,formula=noop,resizeBoard=noop,paint=noop,resetView=noop,ensureVisible=noop;
  chromeUI=renderSide=meters=toast=openLab=noop;
  refresh(false);
  return {TD,Forge,project,cleanGoals,goalSummary,goalsPage,towerKey,refresh,save,undo,switchMap,
    filterBy:type=>labAction(['recipe',type]),skillPage,gemsPage,slabPage,fusionPage,routePage,trimChoices,trim:(id,key,grade)=>cutAction('trim',id,key,grade),
    craftSpec,materialState,watchSummary,offerList,matchGroups,towerPage,detailSide,researchPage,intelPage,
    gemTitle,slabTitle,mode:value=>{style=value},upgrades,
    pair:(...args)=>{fuseAction(...args);return dialog.innerHTML},
    watch:id=>cutAction('watch',id),lower:t=>{selection=t;cutAction('lower')},
    cast:(t,i)=>{selection=t;cutAction('cast',i)},commit:(t,o)=>{selection=t;commitGem(o)},
    get g(){return g},pin:id=>labAction(['pin',id]),buy:id=>labAction(['buy',id]),fx,
    budget:t=>{selection=t;return budgetPage()},goalBalance};
`);
function game(store=new Map()){
  const document={body:{dataset:{}},getElementById:()=>({close(){},showModal(){}}),querySelector:()=>({}),querySelectorAll:()=>[]};
  const storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
  return boot(document,storage);
}
test('New and unused workbooks start on the twin loop, but map selection and active saves survive reload',()=>{
  const store=new Map(),a=game(store);
  assert.equal(a.g.map,4);
  assert.deepEqual(a.g.towers.concat(a.g.draft,a.g.rocks),[]);
  a.save();
  const [key,value]=[...store][0],old=JSON.parse(value);
  old.current=0;old.sheets.length=old.best.length=3;
  store.set(key,JSON.stringify(old));
  assert.equal(game(store).g.map,4);
  const b=game(store);
  b.switchMap(1);
  assert.equal(game(store).g.map,1);
  old.current=2;
  assert(b.TD.place(old.sheets[2],3,4));
  store.set(key,JSON.stringify(old));
  const c=game(store);
  assert.equal(c.g.map,2);
  assert.deepEqual(c.g.draft,old.sheets[2].draft);
  c.switchMap(3);assert.equal(c.g.draft.length,0);
  assert(c.TD.place(c.g,18,15));c.save();
  const d=game(store);
  assert.equal(d.g.map,3);assert.equal(d.g.path.length,132);
  d.switchMap(2);assert.deepEqual(d.g.draft,old.sheets[2].draft);
  assert.equal(JSON.parse(store.get(key)).best.length,5);
});
const gem=(x,type,level=1)=>({x,y:0,type,level,target:0,kills:0,cooldown:0});
test('Localized names resolve existing type IDs without changing work mode labels or adding a second suffix',()=>{
  const app=game();
  const plate={slab:0,rank:3};
  assert.equal(app.slabTitle(plate),'舊加速模組 Ⅲ');
  app.mode(1);assert.equal(app.gemTitle(gem(0,6,6)),'規格 07 Ⅵ');
  app.mode(2);
  assert.equal(app.gemTitle(gem(0,6,6)),'巨型海藍寶石　Q6');
  assert.equal(app.gemTitle(gem(0,2,1)),'碎裂的翡翠　E1');
  assert.equal(app.craftSpec('r.0').title,'銀 Ⅲ');
  assert.equal(app.craftSpec('r.8').title,'鈾238 Ⅲ');
  assert.equal(app.craftSpec('s.2'),null);
  assert.equal(app.craftSpec('b.2').title,'浮空石板');
  for(const s of app.Forge.patterns)
    assert.equal(app.slabTitle(s),app.Forge.slabs[s.slab].name);
});
function board(app){
  const t=gem(1,8,3),base=gem(2,3),r={x:8,y:0};
  app.g.towers.push(t,base);app.g.rocks.push(r);
  return {t,r,base,tower:app.towerKey(t)};
}
function draw(app,types){
  const {g,TD}=app;
  g.draws=types.map((type,i)=>({type,level:i+1}));
  types.forEach((_,i)=>assert(TD.place(g,3+i,g.wave)));
  return g.draft;
}

test('Only canonical, current and purchasable project steps resolve to prices and targets',()=>{
  const app=game(),{g,Forge,TD,project}=app;
  const {t,base,tower}=board(app);
  g.cash=7;
  for(const [id,target,price] of [
    ['r.0.0',null,Forge.research[0].costs[0]],
    ['q.0',null,TD.qualityCost(g)],
    [tower,t,Forge.cost(t)]
  ]){
    const p=project(id);
    assert.equal(p.target,target);assert.equal(p.price,price);assert.equal(p.unit,'預算');
    assert.equal(p.need,price-g.cash);
  }
  assert(app.towerPage().includes('lab:buy:'+tower));
  assert(!app.towerPage().includes('lab:buy:'+app.towerKey(base)));
  for(const id of [null,{},1,'','q.00','r.0.0.extra','r.0.1','r.-1.0','s.2.9.0',
    's.8.0.0','t.1.8.4','t.1.9.3',app.towerKey(base),'q.0'+'x'.repeat(40)]){
    assert.equal(project(id),undefined);
  }
  t.level=6;g.research[0]=3;g.quality=TD.maxQuality;
  for(const id of [app.towerKey(t),'r.0.3','q.'+TD.maxQuality])assert.equal(project(id),undefined);
});

test('Pinning is reversible and free, with at most three plans and one project per cell',()=>{
  const app=game(),{g,pin}=app;
  const {t,tower,base}=board(app);
  assert.equal(app.goalSummary(),'');
  pin(app.towerKey(base));pin('s.8.0.0');pin(tower);pin('q.0');pin('r.0.0');pin('r.1.0');
  assert.deepEqual(g.goals,[tower,'q.0','r.0.0']);
  assert(app.goalSummary().includes(app.project(tower).title));
  app.watch('b.0');
  assert.equal(g.watch,'b.0');assert.equal(g.goals.length,3);
  pin(tower);pin('r.1.0');pin('unknown');
  assert.deepEqual(g.goals,['q.0','r.0.0','r.1.0']);
  assert.deepEqual([g.cash,g.quality,g.research[1],t.level],[0,0,0,3]);
});

test('Budget preview prices the remaining steps only and never applies an upgrade',()=>{
  const app=game(),{t,base}=board(app);
  app.g.cash=500;
  const before=structuredClone(app.g);
  const hybrid=app.budget(t).split('</table>')[0],basic=app.budget(base).split('</table>')[0];
  assert.match(hybrid,/升滿尚需 760 預算/);
  assert.match(basic,/32 顆 Ⅰ/);
  assert(!basic.includes('本階費用'));
  for(const rank of ['Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ']){
    assert(hybrid.includes('<td>'+rank+'</td>'));assert(basic.includes('<td>'+rank+'</td>'));
  }
  assert.deepEqual(app.g,before);
  t.level=5;t.mastery=1;
  assert.match(app.budget(t),/升滿尚需 360 預算/);
  assert.match(app.budget(t),/Ⅴ \+1/);
  assert.equal(t.mastery,1);
  app.g.phase='running';
  app.g.cash=109;
  assert.equal(app.goalBalance(app.project('r.0.0')),'差 6 預算');
  app.g.cash+=10;
  assert.equal(app.goalBalance(app.project('r.0.0')),'待整備');
});

test('Undoing a post-pick purchase does not discard the checkpoint needed for retry',()=>{
  const app=game(),{g}=app;
  board(app);
  g.cash=120;g.phase='ready';g.prePick={phase:'pick',cash:120};
  app.buy('r.0.0');
  assert.equal(g.cash,5);
  app.undo();
  assert.equal(app.g.cash,120);
  assert.deepEqual(app.g.prePick,{phase:'pick',cash:120});
});

test('The forecast spends projected income in order without purchasing or consuming materials',()=>{
  const app=game(),{g,pin}=app;
  const {tower}=board(app);
  pin('q.0');pin('r.0.0');pin(tower);
  const before=structuredClone(g);
  // Clean clears earn 52, 165 and 290 by waves 1, 3 and 5 respectively.
  const text=app.goalsPage().replace(/<[^>]*>/g,'');
  assert.deepEqual(text.match(/預計 \d+ 批結束後/g),['預計 01 批結束後','預計 03 批結束後','預計 05 批結束後']);
  assert.deepEqual(text.match(/依序執行後餘 \d+ 預算/g),
    ['依序執行後餘 32 預算','依序執行後餘 30 預算','依序執行後餘 0 預算']);
  assert.deepEqual(g,before);
});

test('Direct lab commands respect phase, eligible towers, funds and the pre-draw quality lock',()=>{
  const app=game(),{g,TD,project,pin,buy}=app;
  const {tower,base}=board(app),ids=[tower,'r.0.0','q.0'];
  g.cash=1000;
  for(const phase of ['running','win','lost']){
    g.phase=phase;
    const before=structuredClone(g);
    for(const id of ids){assert(project(id).locked);pin(id);buy(id)}
    assert.deepEqual(g,before);
  }
  g.phase='build';
  buy('s.8.0.0');buy(app.towerKey(base));
  assert.equal(g.rocks[0].slab,undefined);assert.equal(base.level,1);assert.equal(g.cash,1000);
  g.cash=0;
  for(const id of [tower,'r.0.0','q.0','r.0.0.extra'])buy(id);
  assert.deepEqual([g.cash,g.quality,g.research[0],g.towers[0].level],[0,0,0,3]);
  assert.equal(g.memo,undefined);
  g.cash=1000;
  assert(TD.place(g,3,0));assert(TD.undo(g));assert(g.draws.length);
  assert(project('q.0').locked);buy('q.0');
  assert.equal(g.quality,0);assert.equal(g.cash,1000);
});

test('Manual purchases consume one step, remove stale targets and reject duplicate commands',()=>{
  const app=game(),{g,pin,buy,project,TD}=app;
  const {t,tower}=board(app);
  g.cash=1000;
  pin(tower);pin('q.0');pin('r.0.0');
  for(const id of [tower,'r.0.0','q.0']){
    const {price}=project(id),cash=g.cash;
    buy(id);
    assert(!g.goals.includes(id));assert.equal(project(id),undefined);
    assert.equal(g.cash,cash-price);
    const after=structuredClone(g);buy(id);assert.deepEqual(g,after);
  }
  assert.deepEqual([t.level,g.research[0],g.quality],[4,1,1]);
  pin(app.towerKey(t));pin('q.1');
  assert(TD.remove(g,t.x,t.y));
  app.refresh();assert.deepEqual(g.goals,['q.1']);
});

test('Reload cleans invalid IDs, resolves fresh targets per map and preserves undo across sessions',()=>{
  const store=new Map(),a=game(store);
  const {tower,base}=board(a);
  a.g.cash=500;
  a.g.goals=[null,'q.1',tower,tower,'s.8.1.0',a.towerKey(base),{},'r.0.0','q.0'];
  a.g.shards=12;a.g.watch='r.0';
  a.save();
  const b=game(store);
  assert.deepEqual(b.g.goals,[tower,'r.0.0','q.0']);
  assert.equal(b.g.shards,undefined);assert.equal(b.g.watch,'r.0');
  assert.equal(b.project(tower).target,b.g.towers[0]);assert.notEqual(b.g.towers[0],a.g.towers[0]);
  b.switchMap(1);assert.deepEqual(b.g.goals,[]);b.pin('q.0');b.watch('b.0');
  b.switchMap(a.g.map);assert.deepEqual(b.g.goals,[tower,'r.0.0','q.0']);
  b.buy(tower);
  const c=game(store);
  assert.equal(c.g.towers[0].level,4);assert.deepEqual(c.g.goals,['r.0.0','q.0']);
  c.undo();
  assert.equal(c.g.cash,500);assert.equal(c.g.towers[0].level,3);assert.equal(c.g.watch,'r.0');
  assert.deepEqual(c.g.goals,[tower,'r.0.0','q.0']);
  c.switchMap(1);assert.deepEqual(c.g.goals,['q.0']);assert.equal(c.g.watch,'b.0');
  c.g.goals='q.0';c.cleanGoals();assert.deepEqual(c.g.goals,[]);
});

test('A tracked recipe counts exact grades across waves and waits for the player to cut and commit',()=>{
  const app=game(),{g}=app,spec=app.craftSpec('r.0');
  for(const invalid of ['r.00','r.-1','s.99','s.2.0.0','q.0',1,null])assert.equal(app.craftSpec(invalid),null);
  const state=()=>app.materialState(spec);
  app.watch('r.0');
  assert.equal(g.watch,'r.0');
  assert.equal(state().count,0);
  const first=draw(app,[5,4,0,6,7]);
  app.commit(first[0]);
  assert.equal(state().count,1);assert.equal(state().ready,false);
  // Next hand contributes the yellow stone and an over-grade blue stone.
  g.phase='build';g.wave++;
  const second=draw(app,[3,1,6,0,4]);
  assert.deepEqual(state().matches.map(m=>m.status),['high','match','match']);
  assert.equal(state().ready,false);assert.match(app.watchSummary(),/可降/);
  const retained=g.towers[0];
  assert.deepEqual(app.offerList(retained,spec.id),[]);
  app.lower(second[1]);
  assert.equal(state().ready,true);assert.match(app.watchSummary(),/可製作/);
  const [offer]=app.offerList(retained,spec.id);
  assert.equal(offer.o.recipeIndex,spec.index);
  app.commit(retained,offer.o);
  assert.equal(g.phase,'ready');assert.equal(g.towers[0].type,spec.recipe.type);
  assert.equal(g.towers[0].x,retained.x);assert.equal(g.prePick.draft.length,5);
  assert.equal(state().count,0);
  app.undo();
  assert.equal(app.g.phase,'pick');assert.equal(state().ready,true);
  app.watch('r.0');assert.equal(app.watchSummary(),'');
});

test('Slate tracking uses two exact grades from a full hand and allows either matching anchor',()=>{
  const app=game(),{g,TD}=app,spec=app.craftSpec('b.0');
  const state=()=>app.materialState(spec);
  app.mode(2);app.watch(spec.id);
  assert.match(app.watchSummary(),/A3.*E2/);
  g.towers.push(gem(1,4,3));
  const draft=draw(app,[4,2,4,1,6]);
  assert.equal(state().count,2);assert.equal(state().ready,true);
  assert(TD.undo(g));
  assert.equal(state().count,2);assert.equal(state().ready,false);
  assert(TD.place(g,7,0));
  const [offer]=app.offerList(draft[1],spec.id);
  assert(offer.isSlate);assert.deepEqual(offer.o.parts,[draft[1],draft[2]]);
  assert.deepEqual(app.offerList(draft[2],spec.id)[0].o.parts,[draft[2],draft[1]]);
  assert.deepEqual(app.offerList(draft[0],spec.id),[]);
  assert.deepEqual(app.offerList(g.towers[0],spec.id),[]);
  app.cast(draft[1],offer.index);
  assert.equal(g.phase,'ready');assert.equal(g.towers.length,1);
  assert.equal(g.rocks.length,5);assert.equal(g.rocks[1].rank,1);
  assert.equal(g.rocks[1].slab,spec.recipe.slab);
  assert.equal(g.prePick.draft.length,5);assert.equal(state().count,0);
  app.undo();
  assert.equal(app.g.rocks.length,0);assert.equal(state().ready,true);
});

test('D3 + D2 reserves the exact D3 and offers only this hand for a manual downgrade',()=>{
  const app=game(),{g,Forge}=app;
  const index=Forge.patterns.findIndex(p=>p.needs.every(type=>type===5));
  const spec=app.craftSpec('b.'+index),state=()=>app.materialState(spec);
  app.mode(2);app.watch(spec.id);
  g.towers.push(gem(1,5,2),gem(2,5,5));
  const draft=draw(app,[5,1,5,5,6]);
  assert.deepEqual(state().matches.map(m=>m.status),['match','high']);
  assert.deepEqual(app.trimChoices(spec),[{t:draft[3],level:2}]);
  assert.match(app.watchSummary(),/D3.*D2.*可降/);
  assert.equal(state().ready,false);
  app.trim(spec.id,2,2);app.trim(spec.id,5,2);
  assert.equal(g.towers[1].level,5);assert.equal(draft[2].level,3);
  app.trim(spec.id,6,2);
  assert.equal(draft[3].level,2);assert.equal(state().ready,true);
  assert.deepEqual(app.offerList(draft[3],spec.id)[0].o.parts,[draft[3],draft[2]]);
  app.undo();
  app.g.draft[3].type=0;
  assert.deepEqual(state().matches.map(m=>m.status),['match','low']);
  assert.match(app.watchSummary(),/偏低/);
});

test('The fusion preview uses the combined kills, commits to the chosen cell and isolates legacy pairs',()=>{
  const app=game(),{g,Forge}=app;
  app.mode(2);
  const rock=(x,slab,kills)=>({x,y:0,slab,rank:1,kills});
  const first=rock(3,12,4),second=rock(5,16,6);
  g.rocks.push(first,second);
  assert.doesNotMatch(app.fusionPage(),/舊版配對|已完成/);
  assert.match(app.upgrades(),/浮空石板.*地空單體.*配對 1/);
  assert.match(app.pair('pick',0),/link:from:3.*link:from:5/);
  assert.match(app.pair('from',5),/link:commit:5:3.*遠古石板.*合計擊退 10.*100–1250/);
  assert.equal(second.slab,16);assert.equal(first.slab,12);
  app.pair('commit',5,3);
  assert.equal(first.slab,undefined);assert.equal(second.slab,20);
  assert.equal(second.kills,10);assert.match(app.detailSide(second),/100–1250/);
  assert.match(app.fusionPage(),/已完成/);
  const old=rock(6,3,1);
  g.rocks.push(old,rock(7,19,1));
  assert.match(app.fusionPage(),/舊版配對.*舊裂泉石板/);
  assert.doesNotMatch(app.fusionPage(),/舊雷翼石板/);
  assert.deepEqual(Forge.fusionOptions(g,old),[]);
  g.rocks.push(rock(8,7,1));
  assert.match(app.pair('pick',7),/link:from:6.*link:from:8/);
  app.mode(1);
  assert.doesNotMatch(app.upgrades()+app.fusionPage()+app.slabPage(),/石板|擊退|扣甲|震暈/);
});

test('Same-grade groups track eligible pairs and quads, with full-grade and partial hands omitted',()=>{
  const app=game(),{g,TD}=app;
  g.towers.push(gem(1,3,4),gem(2,3,4),gem(8,0,6),gem(9,0,6),gem(10,3,4));
  const draft=draw(app,[4,0,1,3,6]);
  assert.deepEqual(app.matchGroups().map(([id,list])=>[id,list.length]),[['p.3.4',4]]);
  const offers=app.offerList(draft[3],'p.3.4');
  assert.equal(offers.filter(a=>a.o.kind==='quad').length,1);
  assert.equal(offers.filter(a=>a.o.kind==='pair').length,3);
  assert(TD.undo(g));
  assert.equal(app.matchGroups()[0][1].length,3);
  assert.deepEqual(app.offerList(draft[3],'p.3.4'),[]);
});

test('An exact R2 is protected when the same formula also needs an R1',()=>{
  const app=game(),{g}=app,spec=app.craftSpec('r.2');
  const keep=gem(1,0,2),spare=gem(3,0,4);
  g.towers.push(keep,gem(2,4,1));
  const status=()=>app.materialState(spec).matches.map(m=>m.status);
  assert.deepEqual(status(),['match','missing','match']);
  assert.deepEqual(app.trimChoices(spec),[]);
  g.towers.push(spare);
  assert.deepEqual(status(),['match','high','match']);
  assert.deepEqual(app.trimChoices(spec),[{t:spare,level:1}]);
  app.trim(spec.id,1,1);assert.equal(keep.level,2);
  app.trim(spec.id,3,2);assert.equal(spare.level,4);
  app.trim(spec.id,3,1);assert.equal(spare.level,1);
  assert.equal(app.materialState(spec).ready,true);
  assert.equal(app.offerList(keep,spec.id).length,1);
  app.undo();assert.equal(app.g.towers[2].level,4);
});

test('Pink Diamond and Paraiba use distinct physical copies and exact grades',()=>{
  const app=game(),{g}=app;
  g.towers.push(gem(1,5,5),gem(2,3,3));
  const spec=app.craftSpec('r.10');
  assert.equal(app.materialState(spec).ready,false);
  assert.deepEqual(app.trimChoices(spec),[]);
  g.towers.push(gem(3,5,4));
  assert.equal(app.trimChoices(spec).length,1);
  app.trim(spec.id,3,3);assert.equal(app.materialState(spec).ready,true);
  g.towers=[gem(1,6,6),gem(2,6,6),gem(3,7,4),gem(4,2,2)];
  const t=app.craftSpec('r.12');
  assert.deepEqual(app.trimChoices(t).map(o=>[o.t.x,o.level]),[[1,5],[2,5],[1,2],[2,2]]);
  app.trim(t.id,1,5);
  assert.deepEqual(app.trimChoices(t).map(o=>[o.t.x,o.level]),[[2,2]]);
  app.trim(t.id,2,2);
  const [offer]=app.offerList(g.towers[0],t.id);
  assert.equal(offer.o.parts.length,4);app.commit(g.towers[0],offer.o);
  assert.equal(g.towers[0].type,20);
  assert.equal(g.towers[0].level,3);
  assert.equal(g.rocks.length,3);
});

test('The previous double catalogue migrates watches by output, once, on all maps and checkpoints',()=>{
  const store=new Map(),a=game(store);
  a.save();
  const [key,value]=[...store][0],legacy=JSON.parse(value);
  delete legacy.recipeSet;legacy.sheets.length=3;legacy.current=0;
  const [north,middle,south]=legacy.sheets;
  north.watch='r.10';north.memo={watch:'r.15'};north.retry={watch:'r.25'};
  north.prePick={watch:'r.18'};
  middle.watch='s.12';south.watch='r.19';
  north.towers.push({...gem(1,18,5),evolved:true,kills:9});
  store.set(key,JSON.stringify(legacy));
  const b=game(store);
  assert.equal(b.g.watch,'r.1');assert.equal(b.g.memo.watch,'r.7');
  assert.equal(b.g.retry.watch,'r.12');assert.equal(b.g.prePick.watch,'r.10');
  assert.equal(b.g.towers[0].kills,9);assert.equal(b.g.towers[0].evolved,true);
  b.switchMap(1);assert.equal(b.g.watch,undefined);
  b.switchMap(2);assert.equal(b.g.watch,'r.8');
  b.switchMap(0);b.save();
  const c=game(store);
  assert.equal(c.g.watch,'r.1');assert.equal(c.g.prePick.watch,'r.10');
});

test('Evolution replaces a tier goal at the same cell and survives reload, undo and re-purchase',()=>{
  const store=new Map(),app=game(store),{g,Forge}=app;
  g.towers.push(gem(1,8,4));g.cash=Forge.evoCost(g.towers[0])-1;
  const id='e.1.8';
  app.pin('t.1.8.4');app.pin(id);assert.deepEqual(g.goals,[id]);
  assert.equal(app.project(id).need,1);app.buy(id);assert(!g.towers[0].evolved);
  g.cash++;app.mode(2);assert.match(app.towerPage(),/凜冬銀/);
  app.buy(id);assert.equal(g.cash,0);assert.equal(g.towers[0].level,4);
  assert(g.towers[0].evolved);assert.deepEqual(g.goals,[]);assert(!app.project(id));
  const again=game(store);assert(again.g.towers[0].evolved);
  again.undo();assert(!again.g.towers[0].evolved);
  assert.deepEqual(again.g.goals,[id]);assert.equal(again.g.cash,25);
  again.buy(id);again.buy(id);assert.equal(again.g.cash,0);assert(again.g.towers[0].evolved);
});

test('A grade III can buy both evolutions in order, with separate forecasts and no stale second charge',()=>{
  const store=new Map(),app=game(store),{g}=app;
  const t=gem(1,8,3);
  g.towers.push(t);g.cash=315;app.mode(2);
  const first='e.1.8',second='e.1.8.1';
  assert.equal(app.project(second),undefined);
  const plan=app.budget(t);
  assert.match(plan,/尚需 315 金幣/);
  assert.match(plan,/銀霜騎士<\/td><td>290<\/td><td>315/);
  assert.match(app.detailSide(t),/特殊進化　25/);
  const old=app.project(first);
  app.buy(first);app.buy(first);assert(!old.run());
  assert.equal(g.cash,290);assert.equal(t.evolved,true);
  assert.match(app.detailSide(t),/二次進化　290/);
  assert.match(app.towerPage(),/lab:buy:e.1.8.1"/);
  assert.match(app.budget(t),/尚需 290 金幣/);
  app.pin(second);
  const b=game(store);b.mode(2);
  assert.deepEqual(b.g.goals,[second]);assert.equal(b.project(second).price,290);
  b.buy(second);assert.equal(b.g.cash,0);assert.deepEqual(b.g.goals,[]);
  assert.equal(b.g.towers[0].level,3);assert.equal(b.g.towers[0].evolved,2);
  assert.equal(b.gemTitle(b.g.towers[0]),'銀霜騎士 Ⅲ');
  assert(!b.detailSide(b.g.towers[0]).includes('lab:evo:1"'));
  const c=game(store);
  assert.equal(c.g.towers[0].evolved,2);
  c.undo();assert.equal(c.g.towers[0].evolved,true);
  assert.deepEqual(c.g.goals,[second]);assert.equal(c.g.cash,290);
});

test('The nine quality levels are forecast and saved, including transferred goals from the old scale',()=>{
  const store=new Map(),app=game(store);
  const plan=app.budget(null);
  assert.match(plan,/升滿尚需 1000 預算/);
  assert.match(plan,/<td>8<\/td><td>0%<\/td><td>30%<\/td><td>30%<\/td><td>30%<\/td><td>10%<\/td><td>230<\/td>/);
  app.g.quality=7;app.g.cash=230;
  assert.match(app.researchPage(),/等級 7 \/ 8/);
  app.buy('q.7');
  const b=game(store);
  assert.equal(b.g.quality,8);assert.equal(b.g.cash,0);
  assert.match(b.researchPage(),/等級 8 \/ 8/);
  const [key,value]=[...store][0],old=JSON.parse(value);
  old.current=0;old.sheets.length=3;
  old.sheets[0].quality=3;delete old.sheets[0].qualityVersion;
  old.sheets[0].goals=['q.3'];
  store.set(key,JSON.stringify(old));
  const c=game(store);
  assert.equal(c.g.quality,6);assert.deepEqual(c.g.goals,['q.6']);
  c.save();assert.equal(game(store).g.quality,6);
});

test('Tower sheets and wave intel show live mana, flat armor, passive damage, multi-targets and bonus income',()=>{
  const app=game(),{g,TD}=app;app.mode(2);
  const t=gem(1,20,3);g.towers.push(t);g.phase='running';t.mana=6.7;
  assert.match(app.detailSide(t),/對地光環扣甲 4 點/);
  assert.match(app.detailSide(t),/id="tmana">6<\/b> \/ 15/);
  for(const [type,evolved,match] of [[10,2,/射程內全體/],[19,true,/額外傷害 70/],[18,false,/10% 機率 5 倍暴擊/],[17,true,/單體扣甲 8 點/]]){
    Object.assign(t,{type,evolved});assert.match(app.detailSide(t),match);
  }
  app.fx({kind:'bonus',value:3});app.fx({kind:'kill',value:2});
  assert.equal(g.income,5);
  g.phase='build';
  const info=TD.intel(g,20);
  assert(info.air&&info.boss);
  assert.match(app.intelPage(20),/護甲 \/ 減傷/);assert.match(app.intelPage(20),/飛王/);
  app.mode(1);
  assert(!app.detailSide(t).includes('扣甲'));assert(!app.intelPage(20).includes('護甲'));
});

test('Skill, recipe, slab and route panels share game definitions and do not change the workbook',()=>{
  const app=game(),{g,TD,Forge}=app;
  const old=structuredClone(g);app.mode(2);
  const details=app.skillPage(),pairs=app.fusionPage();
  for(const t of TD.types){
    assert(details.includes(t.skill));
    if(t.evolution)assert(details.includes(t.evolution.name)&&details.includes(t.evolution.desc));
    if(t.second)assert(details.includes(t.second.name)&&details.includes(t.second.desc));
  }
  assert.equal((details.match(/class="skillNext"/g)||[]).length,18);
  for(const {slab} of Forge.fusions)assert(pairs.includes(Forge.slabs[slab].name));
  assert.equal((app.gemsPage().match(/class="cutRow /g)||[]).length,13);
  for(const [i,formula] of ['S1 + D1 + T1','O1 + E1 + Q1','R2 + R1 + A1','E3 + O3 + S2','E5 + S4 + T2','E4 + R3 + A2','S5 + T4 + R4','R5 + Q4 + A3','T5 + O2 + S3','A5 + A4 + D2','D5 + T3 + D3','O5 + D4 + Q3','Q5 + O4 + E2 + Q2'].entries()){
    const r=TD.recipes[i];
    assert(details.includes(TD.types[r.type].name+'<small class="skillFormula">'+formula+'</small>'));
  }
  assert.equal((app.slabPage().match(/class="cutRow /g)||[]).length,Forge.patterns.length);
  for(let i=0;i<TD.types.length;i++){
    app.filterBy(i);
    const recipes=TD.recipes.filter(r=>i<8?r.needs.includes(i):r.type===i);
    const list=app.gemsPage();
    assert.equal((list.match(/class="cutRow /g)||[]).length,recipes.length);
    for(const r of recipes)assert(list.includes('cut:watch:r.'+TD.recipes.indexOf(r)+'"'));
  }
  assert.deepEqual(g,old);
  for(let i=0;i<TD.maps.length;i++){
    app.switchMap(i);
    const html=app.routePage();
    assert.match(html,/全線暢通/);
    assert.equal(html.match(/data-action="lab:leg:/g).length,TD.maps[i].stops.length-1);
    assert.equal(html.match(/<polyline /g).length,2);
  }
  app.mode(1);assert(!app.skillPage().includes('凜冬銀'));assert(!app.fusionPage().includes('雷翼石板'));
});

test('Slate panel explains when the first grade III can be drawn in both modes',()=>{
  const app=game(),{g}=app;
  for(const q of [0,1,2,8]){
    g.quality=q;
    for(const mode of [0,1,2]){
      app.mode(mode);
      assert.equal(app.slabPage().includes(mode===2?'品質升到 2':'品管升到 2'),q<2);
    }
  }
});
