/* Freestyle five-in-a-row, 15 × 15 intersections. No forbidden moves. */
(function (root) {
  'use strict';
  const N = 15, size = N * N, middle = 112;
  const axes = [[0,1],[1,0],[1,1],[1,-1]];
  const inside = (r,c) => r >= 0 && c >= 0 && r < N && c < N;
  const init = () => ({b: Array(size).fill(''), t: 1});
  const move = to => ({from:-1, to});

  function result({b}) {
    let empty = false;
    for (let i=0; i<size; ++i) {
      const p = b[i];
      if (!p) { empty = true; continue; }
      const r = Math.floor(i/N), c = i%N;
      for (const [dr,dc] of axes) {
        const step = dr*N + dc;
        if (inside(r-dr,c-dc) && b[i-step] === p) continue;
        let n = 1;
        while (inside(r+n*dr,c+n*dc) && b[i+n*step] === p) ++n;
        if (n >= 5) return {
          winner:p === 'B' ? 1 : -1, reason:'五子連線',
          line:Array.from({length:n},(_,k)=>i+k*step)
        };
      }
    }
    return empty ? null : {winner:0,reason:'棋盤已滿',line:[]};
  }
  function moves(s) {
    const out=[];
    if (!result(s)) for (let i=0;i<size;i++) if (!s.b[i]) out.push(move(i));
    return out;
  }
  function next(s,m) {
    const i=m && m.to;
    if (!Number.isInteger(i) || i<0 || i>=size || s.b[i] || result(s))
      throw new RangeError('此處無法落子');
    const b=s.b.slice();
    b[i]=s.t===1?'B':'w';
    return {b,t:-s.t};
  }

  // For each empty intersection, imagine playing there. Encode the four
  // neighbours on either side as ternary digits (empty, friendly, blocked).
  // Counting distinct winning replies avoids double-counting a broken four.
  const WIN=100000, OPEN4=14000, FOUR=1400, THREE=300;
  const shapes = new Int32Array(3**8);
  function classify(key) {
    const v=[];
    for (let i=0;i<9;i++) {
      if (i===4) v.push(1);
      else { v.push(key%3); key=Math.floor(key/3); }
    }
    let best=0,replies=0;
    for (let start=0;start<=4;start++) {
      let count=0,gap=0,blocked=false;
      for(let j=start;j<start+5;j++) {
        if (v[j]===2) { blocked=true; break; }
        if (v[j]===1) ++count;
        else gap=j;
      }
      if (blocked) continue;
      if (count===5) return WIN;
      if (count===4) replies |= 1<<gap;
      if (count===3) best=Math.max(best,58);
      if (count===2) best=Math.max(best,3);
    }
    if (replies) return (replies & (replies-1)) ? OPEN4 : FOUR;
    // Open threes include split threes that can become an open four.
    for (let i=0;i<4;i++) {
      if (v[i] || v[i+5]) continue;
      let count=0,blocked=false;
      for(let j=i+1;j<i+5;j++) {
        if(v[j]===2){blocked=true;break;}
        count+=v[j];
      }
      if(!blocked && count===3) return THREE;
      if(!blocked && count===2) best=Math.max(best,14);
    }
    return best;
  }
  for (let k=0;k<shapes.length;++k) shapes[k]=classify(k);

  // A move changes at most 32 line codes. Keep the search local and
  // reversible, never writing into the game or the caller's history.
  const boundary=new Uint16Array(size*4);
  const deps=Array.from({length:size},()=>[]);
  const near=Array.from({length:size},()=>[]);
  const center=new Int16Array(size);
  for(let i=0;i<size;i++) {
    const r=Math.floor(i/N),c=i%N;
    center[i]=14-Math.abs(7-r)-Math.abs(7-c);
    for(let y=r-2;y<=r+2;y++)for(let x=c-2;x<=c+2;x++)
      if (inside(y,x)) near[i].push(y*N+x);
    axes.forEach(([dr,dc],d)=>{
      let w=1;
      for(let k=-4;k<=4;k++) {
        if(!k) continue;
        const y=r+k*dr,x=c+k*dc;
        if(inside(y,x)) deps[y*N+x].push(i*4+d,w);
        else boundary[i*4+d]+=w*2;
        w*=3;
      }
    });
  }
  function score(codes,i) {
    let sum=0,fours=0,threes=0;
    for(let j=i*4;j<i*4+4;j++) {
      const n=shapes[codes[j]];
      sum+=n;
      if(n===FOUR) ++fours;
      if(n===THREE) ++threes;
    }
    if(fours>=2 && sum<OPEN4) return OPEN4+sum;
    if(fours && threes) return 5000+sum;
    if(threes>=2) return 2900+sum;
    return sum;
  }
  const clock=()=>typeof performance==='object'?performance.now():Date.now();
  const MATE=10000000;
  function best(s,level=1) {
    if(result(s)) return null;
    if(!s.b.some(Boolean)) return move(middle);
    const strong=level>=2, easy=level<=0;
    const until=clock()+(strong?225:57),timeout={};
    const black=boundary.slice(),white=boundary.slice();
    const adjacent=new Int16Array(size),occupied=new Uint8Array(size);
    function adjust(i,t,delta) {
      occupied[i]=delta>0?1:0;
      const links=deps[i],blackSign=t>0?delta:2*delta,whiteSign=t<0?delta:2*delta;
      for(let j=0;j<links.length;j+=2) {
        const k=links[j],weight=links[j+1];
        black[k]+=weight*blackSign;
        white[k]+=weight*whiteSign;
      }
      for(const j of near[i])adjacent[j]+=delta;
    }
    for(let i=0;i<size;i++) if(s.b[i])adjust(i,s.b[i]==='B'?1:-1,1);

    function rank(t,expand) {
      const a=t>0?black:white,b=t>0?white:black;
      let canWin=-1,force=-1,stop=-1,blocks=0,topA=0,topB=0,sum=0;
      const options=[];
      for(let i=0;i<size;i++) {
        if(occupied[i]||!adjacent[i])continue;
        const attack=score(a,i),defend=score(b,i);
        if(attack>=WIN){canWin=i;break;}
        if(defend>=WIN){blocks++;stop=i;}
        if(attack>=OPEN4)force=i;
        if(attack>topA)topA=attack;
        if(defend>topB)topB=defend;
        sum+=attack-defend;
        if(expand) {
          const priority = Math.max(attack,defend*.94)+Math.min(attack,defend)*.45
                         + center[i]*.17 + adjacent[i]*.32;
          options.push({i,priority});
        }
      }
      if(expand) options.sort((a,b)=>b.priority-a.priority);
      return {canWin,force,stop,blocks,topA,topB,options,value:topA*10-topB*7+sum*.15};
    }
    const initial=rank(s.t,true);
    if(initial.canWin>=0) return move(initial.canWin);
    if(initial.stop>=0) return move(initial.stop);
    if(initial.force>=0) return move(initial.force);
    const first=initial.options[0].i;
    if(easy) {
      const n=Math.min(5,initial.options.length);
      return move(initial.options[Math.floor(Math.random()**2*n)].i);
    }
    let visited=0,chosen=first;
    function search(t,depth,ply,alpha,beta) {
      if((++visited & 31)===0 && clock()>=until) throw timeout;
      const info=ply===0?initial:rank(t,depth>0);
      if(info.canWin>=0)return MATE-ply-1;
      if(info.blocks>1)return -MATE+ply+2;
      if(!info.blocks && info.force>=0)return MATE-ply-3;
      if(depth<=0 && (!info.blocks || depth<=-5))return info.value;
      const opts=info.blocks?[{i:info.stop}]:info.options;
      if(!opts.length)return 0;
      const count=Math.min(opts.length,ply===0?(strong?16:10):ply===1?10:7);
      let value=-Infinity,choice=opts[0].i;
      for(let j=0;j<count;j++) {
        const i=opts[j].i;
        adjust(i,t,1);
        const evaluation=-search(-t,depth-1,ply+1,-beta,-alpha);
        adjust(i,t,-1);
        if(evaluation>value){value=evaluation;choice=i;}
        if(value>alpha)alpha=value;
        if(alpha>=beta || value>=MATE-ply-3)break;
      }
      if(ply===0)chosen=choice;
      return value;
    }
    try {
      for(let depth=1;depth<=(strong?6:3);depth++) {
        const value=search(s.t,depth,0,-Infinity,Infinity);
        if(Math.abs(value)>MATE-100 || clock()>=until)break;
      }
    } catch(e) { if(e!==timeout)throw e; }
    return move(chosen);
  }
  root.five=Object.freeze({init,moves,next,result,best});
})(globalThis);
