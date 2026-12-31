const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=['path.js','gems.js'].map(file=>readFileSync(join(__dirname,'..','src','td',file),'utf8')).join('\n');
const {Route,Gems}=Function(source+'\nreturn {Route,Gems}')();
const {W,H}=Route;
const N=W*H;
const make=(map=0,seed=37)=>{
  const g={phase:'build',map,wave:0,cash:0,towers:[],rocks:[],draft:[]};
  g.path=Route.find(g);
  Gems.init(g,seed);
  return g;
};
const stone=(x,y,type,level=1)=>({x,y,type,level,target:0,cooldown:0,kills:0});
const placeAll=g=>{for(let x=1;x<=5;x++)assert(Gems.place(g,x,0));assert.equal(g.phase,'pick')};
const same=(g,fn)=>{
  const backup=structuredClone(g);
  assert.equal(fn(),false);
  assert.deepEqual(g,backup);
};
const routeTest=g=>{
  const path=Route.find(g);
  assert(path);
  assert.deepEqual(g.path,path);
  const blocked=[...g.rocks,...g.draft,...g.towers].map(({x,y})=>x+W*y);
  assert.equal(new Set(blocked).size,blocked.length);
  assert(!path.some(([x,y])=>blocked.includes(x+W*y)));
  assert.deepEqual(path[0],Route.maps[g.map].stops[0]);
  assert.deepEqual(path.at(-1),Route.maps[g.map].stops.at(-1));
  path.forEach(([x,y],index)=>{
    assert(x>=0&&x<W&&y>=0&&y<H);
    if(index){
      const [px,py]=path[index-1];
      assert.equal(Math.abs(x-px)+Math.abs(y-py),1);
    }
  });
  let i=0;for(const [x,y] of path){
    const p=Route.maps[g.map].stops[i];
    if(p&&x===p[0]&&y===p[1])i++;
  }
  assert.equal(i,Route.maps[g.map].stops.length);
};
test('Every layout starts empty and rejects reserved, duplicate and out-of-bounds placements',()=>{
  assert.deepEqual([W,H],[37,31]);
  assert.equal(Route.maps.length,3);
  Route.maps.forEach(({stops,path},m)=>{
    const g=make(m);
    assert.equal(g.towers.length+g.rocks.length+g.draft.length,0);
    assert.deepEqual(g.path,path);
    for(const [x,y] of [[-1,1],[1.5,2],[0,10.1],[W,1],[0,H],...stops])same(g,()=>Gems.place(g,x,y));
    const [x,y]=path[1];
    assert(Gems.place(g,x,y));assert(g.path.length>path.length);
    same(g,()=>Gems.place(g,x,y));
    same(g,()=>Gems.keep(g,g.draft[0]));
    same(g,()=>Gems.remove(g,x,y));
    routeTest(g);
    assert(Gems.undo(g));
    assert.deepEqual(g.path,path);
  });
});
test('All unreserved cells on every empty map accept a first placement and undo',()=>{
  Route.maps.forEach(({stops,path},m)=>{
    const g=make(m);
    const reserved=new Set(stops.map(([x,y])=>x+y*W));
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const allowed=!reserved.has(x+y*W);
      assert.equal(Gems.place(g,x,y),allowed,`map ${m}, cell ${x},${y}`);
      if(!allowed)continue;
      assert(!g.path.some(([a,b])=>a===x&&b===y));
      assert(Gems.undo(g));
      assert.deepEqual(g.path,path);
    }
  });
});
test('A single gate beyond Z cannot be sealed, and reopening another passage restores connectivity',()=>{
  for(let m=0;m<Route.maps.length;m++){
    const g=make(m);
    for(let y=1;y<H;y++)g.rocks.push({x:26,y});
    g.path=Route.find(g);
    routeTest(g);
    assert(g.path.some(([x,y])=>x===26&&y===0));
    same(g,()=>Gems.place(g,26,0));
    assert(Gems.remove(g,26,H-1));
    const before=structuredClone(g.path);
    assert(Gems.place(g,26,0));
    assert(g.path.some(([x,y])=>x===26&&y===H-1));
    routeTest(g);
    assert(Gems.undo(g));
    assert.deepEqual(g.path,before);
  }
});
test('AA through AK, including the far corner and the old row-stride collision, support save and removal',()=>{
  for(let m=0;m<Route.maps.length;m++){
    const g=make(m,42);
    const points=[[26,0],[36,30],[31,21],[17,29],[36,28]];
    for(const [x,y] of points)assert(Gems.place(g,x,y));
    const saved=JSON.parse(JSON.stringify(g));
    assert(Gems.keep(saved,saved.draft[1]));
    assert.deepEqual([saved.towers[0].x,saved.towers[0].y],[36,30]);
    routeTest(saved);
    for(const [x,y] of points)assert(Gems.remove(saved,x,y));
    assert.deepEqual(saved.path,Route.maps[m].path);
  }
});
test('Undo all five, save, place elsewhere, pay to reroll and re-place without free draws',()=>{
  const g=make(1,0);placeAll(g);
  const first=structuredClone(g.draws);
  const rng=g.seed;
  same(g,()=>Gems.reroll(g));
  same(g,()=>Gems.place(g,9,0));
  for(let i=0;i<5;i++)assert(Gems.undo(g));
  const saved=JSON.parse(JSON.stringify(g));
  for(let i=1;i<=5;i++)assert(Gems.place(saved,i,1));
  assert.equal(saved.seed,rng);
  assert.deepEqual(saved.draft.map(({type,level})=>({type,level})),first);
  const stale=saved.draft[0];
  saved.cash=26;
  assert(Gems.reroll(saved));assert.equal(saved.cash,0);
  assert.notDeepEqual(saved.draws,first);
  const fresh=structuredClone(saved.draws);
  same(saved,()=>Gems.keep(saved,stale));
  assert(Gems.undo(saved));assert(Gems.place(saved,6,0));
  assert.deepEqual(saved.draws,fresh);
  assert(Gems.keep(saved,saved.draft[0]));
  assert.equal(saved.towers.length,1);assert.equal(saved.rocks.length,4);assert.equal(saved.draws.length,0);
  assert.equal(saved.phase,'ready');routeTest(saved);
  assert(Gems.remove(saved,2,1));assert.equal(saved.rocks.length,3);routeTest(saved);
});
test('Positive prices through level five, quality applies only to future rolls',()=>{
  const g=make(0,0);
  assert.equal(g.quality,0);
  same(g,()=>Gems.quality(g));
  g.cash=1175;
  assert(Gems.place(g,4,1));const first=structuredClone(g.draft[0]);
  same(g,()=>Gems.quality(g));
  assert(Gems.undo(g));
  for(let i=0;i<=5;i++){
    assert.equal(g.quality,i);
    assert.equal(Gems.odds(g).reduce((a,b)=>a+b),100);
    if(i<5){assert(Gems.qualityCost(g)>0);assert(Gems.quality(g))}
  }
  assert.equal(g.cash,0);
  g.cash=9999;
  assert.equal(Gems.qualityCost(g),0);same(g,()=>Gems.quality(g));
  assert(Gems.place(g,4,1));assert.deepEqual(g.draft[0],first);
  for(let i=0;i<4;i++)assert(Gems.place(g,i,0));
  for(let i=0;i<100;i++){
    assert(Gems.reroll(g));assert(g.draft.every(x=>x.level>=2&&x.level<=5&&x.type<8&&x.type>=0));
  }
});
test('Pairs use matching tiers, respect cap, and reject stale or altered options',()=>{
  const g=make();placeAll(g);
  g.draft=[stone(1,0,0),stone(2,0,0,2),stone(3,0,0),stone(4,0,1,5),stone(5,0,1,5)];
  const a=g.draft[0],offers=Gems.options(g,a);
  assert.equal(offers.length,1);assert.equal(offers[0].parts[1],g.draft[2]);
  assert(!Gems.options(g,g.draft[3]).length);
  same(g,()=>Gems.combine(g,a,{...offers[0],level:5}));
  assert(Gems.combine(g,a,offers[0]));
  assert.equal(g.phase,'ready');assert.deepEqual(g.towers,[stone(1,0,0,2)]);
  assert.equal(g.rocks.length,4);routeTest(g);
  same(g,()=>Gems.combine(g,a,offers[0]));
});
test('Every fusion supports any draft anchor and permanent ingredients, duplicates handled individually',()=>{
  for(const {needs,type} of Gems.recipes)for(const which of [0,1,2]){
    const g=make();
    const [a,b,c]=[needs[which],needs[(which+1)%3],needs[(which+2)%3]];
    g.towers=[stone(7,0,b,3),stone(8,0,c,1),stone(9,0,c,2)];
    placeAll(g);
    g.draft=Array.from({length:5},(_,i)=>stone(i+1,0,a,5));
    const base=g.draft[2];
    assert.equal(Gems.options(g,g.towers[0]).length,0);
    const choices=Gems.options(g,base).filter(x=>x.type===type);
    assert.equal(choices.length,2);
    assert.equal(choices[0].level,3);
    assert(Gems.combine(g,base,choices[0]));
    assert.equal(g.phase,'ready');assert.equal(g.towers.length,2);assert.equal(g.rocks.length,6);
    assert.deepEqual(g.towers.find(x=>x.type===type),stone(3,0,type,3));
    assert(g.towers.some(x=>x.x===9));routeTest(g);
  }
});
test('Permanent synthesis does not consume the pending pick, and all modifications freeze during combat',()=>{
  const g=make();
  g.towers=[stone(8,0,3),stone(9,0,1),stone(10,0,0)];
  placeAll(g);
  const draft=structuredClone(g.draft),anchor=g.towers[0];
  const offer=Gems.options(g,anchor)[0];
  assert(Gems.combine(g,anchor,offer));
  assert.equal(g.towers.length,1);assert.equal(g.rocks.length,2);
  assert.equal(g.phase,'pick');assert.deepEqual(g.draft,draft);routeTest(g);
  assert(Gems.keep(g,g.draft[2]));
  g.phase='running';
  for(const fn of [()=>Gems.keep(g,draft[0]),()=>Gems.place(g,7,7),()=>Gems.undo(g),()=>Gems.reroll(g),()=>Gems.quality(g),()=>Gems.remove(g,8,0),()=>Gems.combine(g,anchor,offer)])same(g,fn);
});
test('20 campaign rounds plus 40 endless rounds stay connected on all layouts with blockers retained',()=>{
  for(let m=0;m<Route.maps.length;m++){
    const g=make(m);
    for(let wave=1;wave<=60;wave++){
      for(let i=0;i<N&&g.draft.length<5;i++){
        const idx=(i*73+wave*13)%N;
        Gems.place(g,idx%W,Math.floor(idx/W));
      }
      assert.equal(g.phase,'pick');
      assert(Gems.keep(g,g.draft[3]));
      assert.equal(g.rocks.length,wave*4);routeTest(g);
      g.phase='build';
    }
    assert(g.rocks.some(t=>t.x>=26));
    assert(g.rocks.some(t=>t.y>=25));
  }
});
