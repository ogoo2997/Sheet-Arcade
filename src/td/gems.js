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
  const recipes=[
    [0,1,3],[1,2,4],[2,3,5],[3,4,6],
    [4,5,7],[5,6,0],[6,7,1],[7,0,2]
  ].map((needs,i)=>({type:8+i,needs}));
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
  function options(g,anchor){
    if(!mutable(g)||!anchor)return [];
    const fromDraft=g.phase==='pick'&&g.draft.length===5&&g.draft.includes(anchor);
    if(!fromDraft&&!g.towers.includes(anchor))return [];
    const pool=(fromDraft?g.draft.concat(g.towers):g.towers).filter(p=>p!==anchor);
    const out=[];
    if(anchor.level<5){
      for(const p of pool){
        if(p.type===anchor.type&&p.level===anchor.level)
          out.push({type:anchor.type,level:anchor.level+1,parts:[anchor,p],kind:'pair'});
      }
    }
    for(const recipe of recipes){
      const needs=recipe.needs.slice(),n=needs.indexOf(anchor.type);
      if(n<0)continue;
      needs.splice(n,1);
      const parts=[anchor];
      function match(i,floor){
        if(i===needs.length){
          // A mastered ingredient carries its highest refinement into the
          // hybrid. Unrefined recipes still use their usual average tier.
          const mastery=Math.max(...parts.map(p=>p.mastery||0));
          const level=mastery?5:Math.round(parts.reduce((v,p)=>v+p.level,0)/parts.length);
          const offer={type:recipe.type,level,parts:parts.slice(),kind:'recipe'};
          if(mastery)offer.mastery=mastery;
          out.push(offer);
          return;
        }
        for(let j=floor;j<pool.length;j++){
          const p=pool[j];
          if(p.type!==needs[i]||parts.includes(p))continue;
          parts.push(p);
          match(i+1,needs[i]===needs[i+1]?j+1:0);
          parts.pop();
        }
      }
      match(0,0);
    }
    return out;
  }
  function combine(g,anchor,offer){
    if(!Array.isArray(offer?.parts))return false;
    // Validate against the current board. Never accept stale parts or a
    // client-supplied output level after a reroll or another synthesis.
    const valid=options(g,anchor).find(o=>o.type===offer.type&&o.level===offer.level&&
      o.parts.length===offer.parts.length&&o.parts.every((p,i)=>p===offer.parts[i]));
    if(!valid)return false;
    const consume=new Set(valid.parts),draftPick=g.draft.includes(anchor);
    const result=stone(anchor.x,anchor.y,valid);
    if(valid.mastery)result.mastery=valid.mastery;
    result.kills=valid.parts.reduce((n,t)=>n+t.kills,0);
    result.target=anchor.target;
    g.towers=g.towers.filter(t=>!consume.has(t));
    g.towers.push(result);
    if(draftPick){
      g.rocks.push(...g.draft.filter(p=>p!==anchor).map(rock));
      g.rocks.push(...valid.parts.filter(p=>!g.draft.includes(p)).map(rock));
      g.draft=[];g.draws=[];g.phase='ready';
    }else{
      g.rocks.push(...valid.parts.filter(p=>p!==anchor).map(rock));
    }
    return true;
  }
  function remove(g,x,y){
    if(!mutable(g))return false;
    const at=t=>t.x===x&&t.y===y;
    if(g.rocks.some(r=>at(r)&&r.slab!=null))return false;
    const field=g.rocks.some(at)?'rocks':g.towers.some(at)?'towers':null;
    if(!field)return false;
    const next=g[field].filter(t=>!at(t)),path=Route.find({...g,[field]:next});
    if(!path)return false;
    g[field]=next;g.path=path;
    return true;
  }
  return {init,place,undo,keep,reroll,quality,qualityCost,rerollCost,odds,recipes,options,combine,remove};
})();
