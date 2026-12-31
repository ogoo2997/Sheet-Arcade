const Gems=(()=>{
  'use strict';
  const oddsTable=[
    [85,15, 0, 0,0],
    [60,37, 3, 0,0],
    [32,50,17, 1,0],
    [12,40,40, 8,0],
    [ 3,23,50,23,1],
    [ 0, 7,45,43,5]
  ];
  const prices=[85,150,245,330,365];
  // Keep the early/advanced IDs of the original eight lines stable for
  // bookmarked recipes. The next five lines add repeats and four-piece cuts.
  const series=(start,level,rows)=>rows.map(([needs,grades],i)=>({type:start+i,level,needs,grades}));
  const recipes=[
    ...series(8,3,[
      [[0,1,3],[1,1,1]], [[1,2,4],[1,2,1]],
      [[2,3,7],[1,1,1]], [[3,6,4],[2,1,1]],
      [[4,5,7],[1,2,2]], [[0,5,6],[2,1,1]],
      [[6,1,3],[1,2,1]], [[7,0,2],[1,2,2]]
    ]),
    ...series(8,5,[
      [[0,1,6],[4,3,2]], [[1,2,0],[3,4,3]],
      [[2,3,7,5],[3,3,2,2]], [[3,6,4],[4,3,3]],
      [[4,5,7],[4,3,2]], [[0,5,6],[4,3,2]],
      [[6,1,2],[4,3,3]], [[7,0,2],[4,3,3]]
    ]),
    ...series(16,3,[
      [[1,1,6],[1,2,1]], [[3,0,7],[1,1,2]], [[5,5,0],[1,1,1]],
      [[6,4,5],[1,2,1]], [[2,3,5],[1,1,2]]
    ]),
    ...series(16,5,[
      [[1,1,6,7],[3,4,2,2]], [[3,0,7,4],[3,4,3,2]], [[5,0,5,1],[3,4,3,2]],
      [[6,4,5,2],[3,4,3,2]], [[2,3,3,5],[3,3,4,3]]
    ])
  ];
  const mutable=g=>g.phase==='build'||g.phase==='pick'||g.phase==='ready';
  const odds=g=>oddsTable[g.quality].slice();
  const qualityCost=g=>prices[g.quality]||0;
  const rerollCost=g=>26+4*g.quality;
  function init(g,seed){
    g.quality=0;
    g.draws=[];
    g.seed=Number.isFinite(seed)?seed>>>0:Math.floor(Math.random()*4294967296);
    return true;
  }
  // Only advance the stream when allocating a new slot or paying to reroll.
  function random(g){
    let n=g.seed=(g.seed+0x6d2b79f5)>>>0;
    n=Math.imul(n^(n>>>15),n|1);
    n^=n+Math.imul(n^(n>>>7),n|61);
    return ((n^(n>>>14))>>>0)/4294967296;
  }
  function roll(g){
    const type=Math.floor(random(g)*8);
    let value=random(g)*100,level=1;
    for(const chance of oddsTable[g.quality]){
      if(value<chance)break;
      value-=chance;level++;
    }
    return {type,level:Math.min(level,5)};
  }
  const stone=(x,y,{type,level})=>({x,y,type,level,target:0,kills:0,cooldown:0});
  const rock=({x,y})=>({x,y});
  function place(g,x,y){
    if(g.phase!=='build'||g.draft.length>=5||!Number.isInteger(x)||!Number.isInteger(y))return false;
    const path=Route.find(g,x,y);
    if(!path)return false;
    const slot=g.draft.length;
    if(!g.draws[slot])g.draws[slot]=roll(g);
    g.draft.push(stone(x,y,g.draws[slot]));
    g.path=path;
    if(g.draft.length===5)g.phase='pick';
    return true;
  }
  function undo(g){
    if((g.phase!=='pick'&&g.phase!=='build')||!g.draft.length)return false;
    const draft=g.draft.slice(0,-1),path=Route.find({...g,draft});
    if(!path)return false;
    Object.assign(g,{draft,path,phase:'build'});
    return true;
  }
  function reroll(g){
    const cost=rerollCost(g);
    if(g.phase!=='pick'||g.draft.length!==5||g.cash<cost)return false;
    g.cash-=cost;
    g.draws=g.draft.map(()=>roll(g));
    g.draft=g.draft.map(({x,y},i)=>stone(x,y,g.draws[i]));
    return true;
  }
  function quality(g){
    const cost=qualityCost(g);
    if(g.phase!=='build'||g.draft.length||!cost||g.cash<cost)return false;
    g.cash-=cost;
    g.quality++;
    return true;
  }
  // Every unchosen slot remains occupied by a rock, so committing a pick
  // preserves the exact same route, even for cross-round combinations.
  function keep(g,anchor){
    if(g.phase!=='pick'||g.draft.length!==5||!g.draft.includes(anchor))return false;
    g.towers.push(anchor);
    g.rocks.push(...g.draft.filter(t=>t!==anchor).map(rock));
    g.draft=[];g.draws=[];g.phase='ready';
    return true;
  }
  const fullHand=g=>g.phase==='pick'&&g.draft.length===5;
  function canDowngrade(g,t){
    return !!(mutable(g)&&t&&t.type<8&&t.level>1&&!t.mastery&&
      (g.towers.includes(t)||(fullHand(g)&&g.draft.includes(t))));
  }
  function downgrade(g,t){
    if(!canDowngrade(g,t))return false;
    t.level--;
    // Undoing a placement and moving that draw must not undo a cut.
    const i=g.draft.indexOf(t);
    if(i>=0)g.draws[i]={type:t.type,level:t.level};
    return true;
  }
  function options(g,anchor){
    if(!mutable(g)||!anchor)return [];
    const hand=fullHand(g);
    if(!g.towers.includes(anchor)&&!(hand&&g.draft.includes(anchor)))return [];
    const pool=(hand?g.towers.concat(g.draft):g.towers).filter(p=>p!==anchor);
    const out=[];
    // Using different physical copies can consume different retained towers.
    // Emit each unordered set exactly once while keeping the chosen anchor first.
    const peers=pool.filter(p=>p.type===anchor.type&&p.level===anchor.level);
    function merge(kind,gain,...others){
      const parts=[anchor,...others];
      const offer={kind,type:anchor.type,level:anchor.level+gain,parts};
      const mastery=Math.max(...parts.map(p=>p.mastery||0));
      if(mastery)offer.mastery=mastery;
      if(anchor.type>=8&&parts.some(p=>p.evolved===true))offer.evolved=true;
      out.push(offer);
    }
    if(anchor.level<6)for(const p of peers)merge('pair',1,p);
    if(anchor.level<=4){
      for(let a=0;a<peers.length-2;a++)
        for(let b=a+1;b<peers.length-1;b++)
          for(let c=b+1;c<peers.length;c++)merge('quad',2,peers[a],peers[b],peers[c]);
    }
    recipes.forEach(({type,level,needs,grades},recipeIndex)=>{
      const chosen=needs.findIndex((id,i)=>id===anchor.type&&grades[i]===anchor.level);
      if(chosen<0)return;
      // Exact grades make different slots disjoint. For equal slots require
      // ascending pool indices to emit combinations, never permutations.
      const parts=[anchor],indices=[];
      function pick(i){
        if(i===chosen)i++;
        if(i===needs.length){
          out.push({type,level,parts:parts.slice(),kind:'recipe',recipeIndex});
          return;
        }
        let start=0;
        for(let j=i-1;j>=0;j--){
          if(j!==chosen&&needs[j]===needs[i]&&grades[j]===grades[i]){start=indices[j]+1;break}
        }
        for(let k=start;k<pool.length;k++){
          const p=pool[k];
          if(p.type!==needs[i]||p.level!==grades[i])continue;
          indices[i]=k;parts.push(p);pick(i+1);parts.pop();
        }
      }
      pick(0);
    });
    if(hand&&g.towers.includes(anchor)){
      // Group options which leave this round's pick intact ahead of those
      // which would spend it. No material set is selected automatically.
      const usesPick=o=>o.parts.some(p=>g.draft.includes(p));
      out.sort((a,b)=>Number(usesPick(a))-Number(usesPick(b)));
    }
    return out;
  }
  const sameParts=(a,b)=>a.length===b.length&&a.every((p,i)=>p===b[i]);
  function combine(g,anchor,offer){
    if(!Array.isArray(offer?.parts))return false;
    // Validate against the current board. Never accept stale parts or a
    // client-supplied output level after a reroll or another synthesis.
    const valid=options(g,anchor).find(o=>o.type===offer.type&&o.level===offer.level&&
      o.kind===offer.kind&&o.recipeIndex===offer.recipeIndex&&sameParts(o.parts,offer.parts));
    if(!valid)return false;
    const consume=new Set(valid.parts),draftPick=g.draft.some(p=>consume.has(p));
    const result=stone(anchor.x,anchor.y,valid);
    if(valid.mastery)result.mastery=valid.mastery;
    if(valid.evolved)result.evolved=true;
    result.kills=valid.parts.reduce((n,t)=>n+t.kills,0);
    result.target=anchor.target;
    g.rocks.push(...g.towers.filter(t=>t!==anchor&&consume.has(t)).map(rock));
    g.towers=g.towers.filter(t=>!consume.has(t));
    g.towers.push(result);
    if(draftPick){
      g.rocks.push(...g.draft.filter(p=>p!==anchor).map(rock));
      g.draft=[];g.draws=[];g.phase='ready';
    }
    return true;
  }
  function slabOptions(g,anchor){
    if(!fullHand(g)||!g.draft.includes(anchor)||typeof Forge==='undefined')return [];
    const offers=[];
    Forge.patterns.forEach(({slab,rank,needs},patternIndex)=>{
      const at=needs.indexOf(anchor.type);
      if(at<0)return;
      // The entire hand becomes rock. Duplicate copies of any ingredient
      // therefore lead to one identical result at the same chosen anchor.
      const parts=[anchor];
      for(let i=0;i<needs.length;i++){
        if(i===at)continue;
        const part=g.draft.find(p=>p.type===needs[i]&&!parts.includes(p));
        if(!part)return;
        parts.push(part);
      }
      offers.push({slab,rank,parts,patternIndex});
    });
    return offers;
  }
  function castSlab(g,anchor,offer){
    if(!Array.isArray(offer?.parts))return false;
    const valid=slabOptions(g,anchor).find(o=>o.slab===offer.slab&&o.rank===offer.rank&&
      o.patternIndex===offer.patternIndex&&sameParts(o.parts,offer.parts));
    if(!valid)return false;
    for(const p of g.draft){
      const r=rock(p);
      if(p===anchor)Object.assign(r,{slab:valid.slab,rank:valid.rank,kills:0});
      g.rocks.push(r);
    }
    g.draft=[];g.draws=[];g.phase='ready';
    return true;
  }
  function remove(g,x,y){
    if(!mutable(g))return false;
    const at=t=>t.x===x&&t.y===y;
    const field=g.rocks.some(at)?'rocks':g.towers.some(at)?'towers':null;
    if(!field)return false;
    const next=g[field].filter(t=>!at(t)),path=Route.find({...g,[field]:next});
    if(!path)return false;
    g[field]=next;g.path=path;
    return true;
  }
  return {init,place,undo,keep,reroll,quality,qualityCost,rerollCost,odds,recipes,
    options,combine,canDowngrade,downgrade,slabOptions,castSlab,remove};
})();
