const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=['path.js','gems.js','forge.js'].map(file=>readFileSync(join(__dirname,'..','src','td',file),'utf8')).join('\n');
const {Route,Gems,Forge}=Function(source+'\nreturn {Route,Gems,Forge}')();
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
  const fifth=Gems.options(g,g.draft[3]);
  assert.equal(fifth.length,1);assert.equal(fifth[0].level,6);
  g.draft[3].level=g.draft[4].level=6;
  assert(!Gems.options(g,g.draft[3]).length);
  same(g,()=>Gems.combine(g,g.draft[3],fifth[0]));
  same(g,()=>Gems.combine(g,a,{...offers[0],level:5}));
  assert(Gems.combine(g,a,offers[0]));
  assert.equal(g.phase,'ready');assert.deepEqual(g.towers,[stone(1,0,0,2)]);
  assert.equal(g.rocks.length,4);routeTest(g);
  same(g,()=>Gems.combine(g,a,offers[0]));
});
test('All 26 recipes accept each draft anchor with exact permanent ingredients',()=>{
  assert.equal(Gems.recipes.length,26);
  const signature=r=>r.needs.map((id,i)=>id+':'+r.grades[i]).sort().join(',');
  assert.equal(new Set(Gems.recipes.map(signature)).size,Gems.recipes.length);
  for(let type=8;type<21;type++)assert.deepEqual(Gems.recipes.filter(r=>r.type===type).map(r=>r.level),[3,5]);
  for(const [index,{needs,grades,type,level}] of Gems.recipes.entries())for(const which of needs.keys()){
    const g=make();
    g.towers=needs.map((id,i)=>stone(7+i,0,id,grades[i]));
    const base=g.towers.splice(which,1)[0];base.x=3;
    placeAll(g);
    g.draft=Array.from({length:5},(_,i)=>i===2?base:stone(i+1,0,0,5));
    const choices=Gems.options(g,base).filter(x=>x.recipeIndex===index);
    assert.equal(choices.length,1);
    assert.equal(choices[0].level,level);
    assert.equal(choices[0].parts.length,needs.length);
    assert.equal(new Set(choices[0].parts).size,needs.length);
    // A higher grade is not a substitute until explicitly cut down.
    base.level++;
    assert(!Gems.options(g,base).some(x=>x.recipeIndex===index));
    same(g,()=>Gems.combine(g,base,choices[0]));
    assert(Gems.downgrade(g,base));
    assert.equal(g.draws[2].level,grades[which]);
    assert(Gems.combine(g,base,choices[0]));
    assert.equal(g.phase,'ready');assert.equal(g.rocks.length,needs.length+3);
    assert.deepEqual(g.towers,[stone(3,0,type,level)]);routeTest(g);
  }
});
test('Each distinct physical set is selectable once, even with nonadjacent identical ingredients',()=>{
  const g=make();
  const [a,b,c,d]=[0,1,2,3].map(i=>stone(i+1,0,5,3));
  const ruby=stone(5,0,0,4),sapphire=stone(6,0,1,2);
  g.towers=[a,b,c,d,ruby,sapphire];
  const offers=t=>Gems.options(g,t).filter(o=>o.recipeIndex===23);
  assert.equal(offers(a).length,3);
  const all=offers(ruby);
  assert.equal(all.length,6);
  assert.equal(new Set(all.map(o=>o.parts.map(t=>t.x).sort().join(','))).size,6);
  const wanted=all.find(o=>o.parts.includes(b)&&o.parts.includes(d));
  same(g,()=>Gems.combine(g,ruby,{...wanted,parts:[ruby,b,b,sapphire]}));
  g.path=Route.find(g);
  assert(Gems.combine(g,ruby,wanted));
  assert.deepEqual(g.towers,[a,c,stone(5,0,18,5)]);routeTest(g);
});
test('Permanent synthesis does not consume the pending pick, and all modifications freeze during combat',()=>{
  const g=make();
  g.towers=[stone(8,0,3),stone(9,0,1),stone(10,0,0)];
  placeAll(g);
  const draft=structuredClone(g.draft),anchor=g.towers[0];
  const offer=Gems.options(g,anchor).find(o=>o.parts.every(t=>g.towers.includes(t)));
  assert(Gems.combine(g,anchor,offer));
  assert.equal(g.towers.length,1);assert.equal(g.rocks.length,2);
  assert.equal(g.phase,'pick');assert.deepEqual(g.draft,draft);routeTest(g);
  assert(Gems.keep(g,g.draft[2]));
  g.phase='running';
  for(const fn of [()=>Gems.keep(g,draft[0]),()=>Gems.place(g,7,7),()=>Gems.undo(g),()=>Gems.reroll(g),()=>Gems.quality(g),()=>Gems.remove(g,8,0),()=>Gems.combine(g,anchor,offer),()=>Gems.downgrade(g,g.towers[0]),()=>Gems.castSlab(g,draft[0],offer)])same(g,fn);
});
test('A retained anchor can spend the current pick and keeps its position, targeting and combined kills',()=>{
  const g=make();
  g.towers=[stone(8,0,3),stone(9,0,1),stone(10,0,0)];
  placeAll(g);
  g.draft[2]=stone(3,0,0);
  const anchor=g.towers[0];anchor.target=2;anchor.kills=18;g.towers[1].kills=4;
  const options=Gems.options(g,anchor);
  assert(options[0].parts.every(t=>g.towers.includes(t)));
  const offer=options.find(o=>o.type===8&&o.parts.includes(g.draft[2]));
  assert(offer);
  same(g,()=>Gems.combine(g,anchor,{...offer,kind:'pair'}));
  same(g,()=>Gems.combine(g,anchor,{...offer,recipeIndex:15}));
  same(g,()=>Gems.combine(g,anchor,{...offer,parts:[anchor,anchor,g.draft[2]]}));
  assert(Gems.combine(g,anchor,offer));
  assert.deepEqual(g.towers,[stone(10,0,0),{...stone(8,0,8,3),kills:22,target:2}]);
  assert.equal(g.rocks.length,6);assert.equal(g.phase,'ready');
  assert(!g.draws.length&&!g.draft.length);routeTest(g);
});
test('Four matching stones jump two grades with unique material choices and no overflow beyond VI',()=>{
  for(let grade=1;grade<=6;grade++){
    const g=make();placeAll(g);
    g.draft=g.draft.map(({x,y})=>stone(x,y,2,grade));
    const anchor=g.draft[1],offers=Gems.options(g,anchor);
    const quads=offers.filter(o=>o.kind==='quad');
    assert.equal(offers.filter(o=>o.kind==='pair').length,grade<6?4:0);
    assert.equal(quads.length,grade<=4?4:0);
    assert.equal(new Set(quads.map(o=>o.parts.map(p=>p.x).sort().join(','))).size,quads.length);
    if(quads.length){
      assert(Gems.combine(g,anchor,quads[0]));
      assert.deepEqual(g.towers,[stone(2,0,2,grade+2)]);
      routeTest(g);
    }
  }
  const g=make();
  g.towers=[stone(7,0,0,4),stone(8,0,0,4),stone(9,0,0,4)];
  placeAll(g);
  g.draft[4]=stone(5,0,0,4);
  const mixed=Gems.options(g,g.towers[1]).find(o=>o.kind==='quad'&&o.parts.includes(g.draft[4]));
  assert(Gems.combine(g,g.towers[1],mixed));
  assert.equal(g.towers.at(-1).level,6);
  assert.equal(g.phase,'ready');assert.equal(g.rocks.length,7);routeTest(g);
});
test('Cutting a grade is explicit and survives undoing placement, saving and moving the same draw',()=>{
  const g=make();placeAll(g);
  const last=g.draft[4];last.level=5;
  assert(Gems.downgrade(g,last));assert.equal(last.level,4);
  assert(Gems.undo(g));
  same(g,()=>Gems.downgrade(g,g.draft[0]));
  same(g,()=>Gems.downgrade(g,last));
  const saved=JSON.parse(JSON.stringify(g));
  assert(Gems.place(saved,9,0));
  assert.equal(saved.draft.at(-1).level,4);assert.equal(saved.seed,g.seed);
  assert(Gems.keep(saved,saved.draft.at(-1)));
  const t=saved.towers[0];
  saved.phase='running';same(saved,()=>Gems.downgrade(saved,t));
  saved.phase='build';
  for(const level of [3,2,1]){assert(Gems.downgrade(saved,t));assert.equal(t.level,level)}
  same(saved,()=>Gems.downgrade(saved,t));
  assert.equal(saved.cash,0);
  t.type=8;t.level=5;same(saved,()=>Gems.downgrade(saved,t));
  t.type=0;t.mastery=2;same(saved,()=>Gems.downgrade(saved,t));
});
test('Each slate pattern accepts every matching anchor at arbitrary grades and settles one pick',()=>{
  assert(Forge.patterns.length>=12);
  Forge.patterns.forEach(({slab,rank,needs},patternIndex)=>{
    for(let slot=0;slot<needs.length;slot++){
      const g=make();placeAll(g);
      g.draft=g.draft.map(({x,y},i)=>stone(x,y,needs[i]??needs[0],i+1));
      const a=g.draft[slot],path=g.path;
      const options=Gems.slabOptions(g,a).filter(o=>o.patternIndex===patternIndex);
      assert.equal(options.length,1);
      const offer=options[0];
      assert.equal(offer.parts[0],a);
      assert.equal(new Set(offer.parts).size,needs.length);
      assert.deepEqual(offer.parts.map(t=>t.type).sort(),needs.slice().sort());
      same(g,()=>Gems.castSlab(g,a,{...offer,rank:rank+1}));
      same(g,()=>Gems.castSlab(g,a,{...offer,slab:slab+1}));
      same(g,()=>Gems.castSlab(g,a,{...offer,parts:[a,a]}));
      assert(Gems.castSlab(g,a,offer));
      assert.equal(g.rocks.length,5);assert.equal(g.towers.length,0);
      assert.deepEqual(g.rocks.filter(r=>r.slab!=null),[{x:a.x,y:a.y,slab,rank,kills:0}]);
      assert(!g.draws.length&&!g.draft.length);assert.equal(g.phase,'ready');
      assert.equal(g.path,path);routeTest(g);
      same(g,()=>Gems.castSlab(g,a,offer));
      assert(Gems.remove(g,a.x,a.y));routeTest(g);
    }
  });
});
test('Slate recipes never borrow from older towers, reuse one gem twice or accept stale hands',()=>{
  const g=make();g.towers=[stone(7,0,7)];placeAll(g);
  g.draft=[5,7,3,0,1].map((type,i)=>stone(i+1,0,type));
  const a=g.draft[0];
  const ranks=()=>Gems.slabOptions(g,a).filter(o=>o.slab===0).map(o=>o.rank);
  assert.deepEqual(ranks(),[1,2]);
  assert.deepEqual(Gems.slabOptions(g,g.towers[0]),[]);
  g.draft[4].type=7;
  assert.deepEqual(ranks(),[1,2,3]);
  const offer=Gems.slabOptions(g,a).find(o=>o.slab===0&&o.rank===3);
  same(g,()=>Gems.castSlab(g,g.draft[3],offer));
  assert(Gems.undo(g));assert.deepEqual(ranks(),[]);
  same(g,()=>Gems.castSlab(g,a,offer));
  assert(Gems.place(g,5,0));g.cash=26;assert(Gems.reroll(g));
  same(g,()=>Gems.castSlab(g,a,offer));
  assert.equal(g.towers.length,1);assert.equal(g.rocks.length,0);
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
