const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

// Exercise the real refresh → cleanGoals → save cycle. Stub only browser UI.
const source=['path','gems','forge','engine','icons','app','panels','progress']
  .map(file=>readFileSync(join(__dirname,'..','src','td',file+'.js'),'utf8')).join('\n');
const boot=Function('document','localStorage',source+`
  const noop=()=>{},syncZoom=noop,renderGrid=noop,formula=noop,resizeBoard=noop,paint=noop,resetView=noop;
  chromeUI=renderSide=meters=toast=openLab=noop;
  refresh(false);
  return {TD,Forge,project,cleanGoals,goalSummary,goalsPage,towerKey,rockKey,refresh,save,undo,switchMap,
    get g(){return g},pin:id=>labAction(['pin',id]),buy:id=>labAction(['buy',id]),
    budget:t=>{selection=t;return budgetPage()},goalBalance};
`);
function game(store=new Map()){
  const document={body:{dataset:{}},getElementById:()=>({}),querySelectorAll:()=>[]};
  const storage={getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)};
  return boot(document,storage);
}
function board(app){
  const t={x:1,y:0,type:3,level:1,target:0,kills:0,cooldown:0},r={x:2,y:0};
  app.g.towers.push(t);app.g.rocks.push(r);
  return {t,r,tower:app.towerKey(t),slab:app.rockKey(r,0)};
}

test('Only canonical, current and purchasable project steps resolve to prices and targets',()=>{
  const app=game(),{g,Forge,TD,project}=app;
  const {t,r,tower,slab}=board(app);
  g.cash=7;g.shards=1;
  for(const [id,target,price,material] of [
    ['r.0.0',null,Forge.research[0].costs[0],false],
    ['q.0',null,TD.qualityCost(g),false],
    [tower,t,Forge.cost(t),false],
    [slab,r,Forge.slabs[0].costs[0],true]
  ]){
    const p=project(id);
    assert.equal(p.target,target);assert.equal(p.price,price);assert.equal(p.material,material);
    assert.equal(p.need,price-(material?g.shards:g.cash));
  }
  for(const id of [null,{},1,'','q.00','r.0.0.extra','r.0.1','r.-1.0','s.2.9.0',
    's.3.0.0','t.1.3.2','t.1.4.1','t.2.3.1','q.0'+'x'.repeat(40)]){
    assert.equal(project(id),undefined);
  }
  t.level=5;t.mastery=3;r.slab=0;r.rank=3;g.research[0]=3;g.quality=5;
  for(const id of [app.towerKey(t),app.rockKey(r,0),'r.0.3','q.5'])assert.equal(project(id),undefined);
});

test('Pinning is reversible and free, with at most three plans and one project per cell',()=>{
  const app=game(),{g,pin}=app;
  const {r,tower,slab}=board(app),alternate=app.rockKey(r,1);
  assert.equal(app.goalSummary(),'');
  pin(slab);pin(tower);pin('q.0');pin('r.1.0');
  assert.deepEqual(g.goals,[slab,tower,'q.0']);
  assert(app.goalSummary().includes(app.project(slab).title));
  pin(alternate);
  assert.deepEqual(g.goals,[tower,'q.0',alternate]);
  pin(tower);pin('r.1.0');pin('unknown');
  assert.deepEqual(g.goals,['q.0',alternate,'r.1.0']);
  assert.deepEqual([g.cash,g.shards,g.quality,g.research[1],r.slab],[0,0,0,0,undefined]);
});

test('Budget preview prices the remaining steps only and never applies an upgrade',()=>{
  const app=game(),{t}=board(app);
  app.g.cash=500;
  const before=structuredClone(app.g);
  assert.match(app.budget(t),/升滿尚需 1,250 預算/);
  assert.deepEqual(app.g,before);
  t.level=5;t.mastery=1;
  assert.match(app.budget(t),/升滿尚需 550 預算/);
  assert.match(app.budget(t),/Ⅴ \+3/);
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

test('The plan forecast spends estimated income in order while keeping both real balances untouched',()=>{
  const app=game(),{g,pin}=app;
  const {slab}=board(app);
  pin('q.0');pin(slab);pin('r.0.0');
  const before=structuredClone(g);
  // W1 + W2 = 107 gold and four shards. Quality costs 85, engraving costs
  // two shards. The 115 gold study still needs two more perfect waves.
  const text=app.goalsPage().replace(/<[^>]*>/g,'');
  assert.deepEqual(text.match(/預計 \d+ 批結束後/g),['預計 02 批結束後','預計 02 批結束後','預計 04 批結束後']);
  assert.deepEqual(text.match(/依序執行後餘 \d+ (預算|餘料)/g),
    ['依序執行後餘 22 預算','依序執行後餘 2 餘料','依序執行後餘 26 預算']);
  assert.deepEqual(g,before);
});

test('Direct lab commands respect phases, exact currencies and the pre-draw quality lock',()=>{
  const app=game(),{g,TD,project,pin,buy}=app;
  const {tower,slab}=board(app),ids=[tower,slab,'r.0.0','q.0'];
  g.cash=1000;g.shards=100;
  for(const phase of ['running','win','lost']){
    g.phase=phase;
    const before=structuredClone(g);
    for(const id of ids){assert(project(id).locked);pin(id);buy(id)}
    assert.deepEqual(g,before);
  }
  g.phase='build';g.shards=0;
  buy(slab);assert.equal(g.rocks[0].slab,undefined);assert.equal(g.cash,1000);
  g.cash=0;g.shards=100;
  for(const id of [tower,'r.0.0','q.0','r.0.0.extra'])buy(id);
  assert.deepEqual([g.cash,g.shards,g.quality,g.research[0],g.towers[0].level],[0,100,0,0,1]);
  assert.equal(g.memo,undefined);
  g.cash=1000;
  assert(TD.place(g,3,0));assert(TD.undo(g));assert(g.draws.length);
  assert(project('q.0').locked);buy('q.0');
  assert.equal(g.quality,0);assert.equal(g.cash,1000);
});

test('Manual purchases consume one step, remove stale targets and reject duplicate commands',()=>{
  const app=game(),{g,pin,buy,project,TD}=app;
  const {t,r,tower,slab}=board(app);
  g.cash=1000;g.shards=50;
  pin(tower);pin(slab);pin('r.0.0');
  for(const id of [tower,slab,'r.0.0','q.0']){
    const {price,material}=project(id),cash=g.cash,shards=g.shards;
    buy(id);
    assert(!g.goals.includes(id));assert.equal(project(id),undefined);
    assert.equal(g.cash,cash-(material?0:price));assert.equal(g.shards,shards-(material?price:0));
    const after=structuredClone(g);buy(id);assert.deepEqual(g,after);
  }
  assert.deepEqual([t.level,r.slab,r.rank,g.research[0],g.quality],[2,0,1,1,1]);
  assert.equal(project(app.rockKey(r,1)),undefined);
  pin(app.towerKey(t));pin(app.rockKey(r,0));pin('q.1');
  assert(TD.remove(g,t.x,t.y));assert(app.Forge.salvage(g,r));
  app.refresh();assert.deepEqual(g.goals,['q.1']);
});

test('Reload cleans invalid IDs, resolves fresh targets per map and preserves undo across sessions',()=>{
  const store=new Map(),a=game(store);
  const {tower,slab,r}=board(a);
  a.g.cash=500;
  a.g.goals=[null,'q.1',tower,tower,slab,a.rockKey(r,1),{},'r.0.0','q.0'];
  a.save();
  const b=game(store);
  assert.deepEqual(b.g.goals,[tower,slab,'r.0.0']);
  assert.equal(b.project(tower).target,b.g.towers[0]);assert.notEqual(b.g.towers[0],a.g.towers[0]);
  b.switchMap(1);assert.deepEqual(b.g.goals,[]);b.pin('q.0');
  b.switchMap(0);assert.deepEqual(b.g.goals,[tower,slab,'r.0.0']);
  b.buy(tower);
  const c=game(store);
  assert.equal(c.g.towers[0].level,2);assert.deepEqual(c.g.goals,[slab,'r.0.0']);
  c.undo();
  assert.equal(c.g.cash,500);assert.equal(c.g.towers[0].level,1);
  assert.deepEqual(c.g.goals,[tower,slab,'r.0.0']);
  c.switchMap(1);assert.deepEqual(c.g.goals,['q.0']);
  c.g.goals='q.0';c.cleanGoals();assert.deepEqual(c.g.goals,[]);
});
