/* Xiangqi. Positive pieces belong to red, which begins at the bottom.
   Public positions contain plain JSON. Search uses a private signed board. */
(function(root){
  'use strict';
  const K=1,A=2,E=3,H=4,R=5,C=6,P=7, names=' KAEHRCP';
  const code={'':0};
  for(let n=1;n<=7;n++){code[names[n]]=n;code[names[n].toLowerCase()]=-n}
  const squares=f=>Array.from({length:90},(_,i)=>f(i,i%9,Math.floor(i/9)));
  const valid=(x,y)=>x>=0 && x<=8 && y>=0 && y<=9;
  const home=(t,y)=>t>0?y>=5:y<=4;
  const palace=(t,x,y)=>x>=3 && x<=5 && y>=0 && y<=9 && (t>0?y>=7:y<=2);
  const straight=[[0,-1],[0,1],[-1,0],[1,0]],diagonal=[[-1,-1],[1,-1],[-1,1],[1,1]];
  const lines=squares((i,x,y)=>straight.map(([dx,dy])=>{
    const path=[];
    for(let a=x+dx,b=y+dy;valid(a,b);a+=dx,b+=dy)path.push(b*9+a);
    return path;
  }));
  // Each jump stores its destination and the leg or eye which has to be clear.
  const incoming=squares(()=>[]),jumps=squares((i,x,y)=>{
    const list=[];
    for(const [dx,dy] of straight){
      const leg=i+dx+9*dy;
      for(const n of [-1,1]){
        const a=x+dx*2+n*dy,b=y+dy*2+n*dx;
        if(valid(a,b)){list.push([b*9+a,leg]);incoming[b*9+a].push([i,leg])}
      }
    }
    return list;
  });
  const steps={};
  for(const t of [1,-1]){
    steps[t]=squares((i,x,y)=>{
      const table=[];
      for(const piece of [K,A,E,H,P]){
        let dest=[];
        if(piece===H)dest=jumps[i];
        else if(piece===E){
          for(const [dx,dy] of diagonal){
            const a=x+2*dx,b=y+2*dy;
            if(valid(a,b)&&home(t,b))dest.push([b*9+a,i+dx+9*dy]);
          }
        }else if(piece===P){
          if(valid(x,y-t))dest.push([i-9*t,-1]);
          if(!home(t,y)){
            if(x>0)dest.push([i-1,-1]);
            if(x<8)dest.push([i+1,-1]);
          }
        }else{
          for(const [dx,dy] of piece===K?straight:diagonal)
            if(palace(t,x+dx,y+dy))dest.push([i+dx+9*dy,-1]);
        }
        table[piece]=dest;
      }
      return table;
    });
  }
  // A general stays in its palace, out of reach of enemy guards and elephants.
  function attacked(b,t,k){
    if(k<0)return true;
    const x=k%9, enemyPawn=-t*P;
    if(b[k-9*t]===enemyPawn || (x>0&&b[k-1]===enemyPawn) || (x<8&&b[k+1]===enemyPawn))return true;
    const horses=incoming[k];
    for(let i=0;i<horses.length;i++){
      const pair=horses[i];
      if(b[pair[0]]===-t*H && b[pair[1]]===0)return true;
    }
    for(let d=0;d<4;d++){
      const ray=lines[k][d];
      let screen=false;
      for(let j=0;j<ray.length;j++){
        const p=-t*b[ray[j]];
        if(!p)continue;
        if(screen){if(p===C)return true;break}
        if(p===R || (p===K && (d<2||j===0)))return true;
        screen=true;
      }
    }
    return false;
  }
  function legal(b,t,one=false){
    const out=[],k=b.indexOf(t*K);
    if(k<0)return out;
    function emit(i,j){
      const piece=b[i],taken=b[j];
      if(taken*t>0 || taken===-t*K)return false;
      b[j]=piece;b[i]=0;
      const safe=!attacked(b,t,piece===t*K?j:k);
      b[i]=piece;b[j]=taken;
      if(safe)out.push((i<<7)|j);
      return safe&&one;
    }
    for(let i=0;i<90;i++){
      const p=b[i]*t;
      if(p<=0)continue;
      if(p===C || p===R){
        for(let d=0;d<4;d++){
          const ray=lines[i][d];
          let screen=false;
          for(let n=0;n<ray.length;n++){
            const j=ray[n];
            if(!b[j]){if(!screen&&emit(i,j))return out;continue}
            if(p===C&&!screen){screen=true;continue}
            if(emit(i,j))return out;
            break;
          }
        }
      }else{
        const options=steps[t][i][p];
        for(let n=0;n<options.length;n++){
          const pair=options[n];
          if((pair[1]===-1||!b[pair[1]])&&emit(i,pair[0]))return out;
        }
      }
    }
    return out;
  }
  const numeric=s=>Int8Array.from(s.b,p=>code[p]);
  const unpack=m=>({from:m>>7,to:m&127});
  const identity=(b,t)=>String.fromCharCode(t+72,...b.map(v=>v+72));
  function init(){
    const b=['rheakaehr','.........','.c.....c.','p.p.p.p.p','.........',
             '.........','P.P.P.P.P','.C.....C.','.........','RHEAKAEHR']
             .join('').split('').map(x=>x==='.'?'':x);
    return {b,t:1,h:[]};
  }
  function moves(s){return legal(numeric(s),s.t).map(unpack)}
  function check(s){const b=numeric(s);return attacked(b,s.t,b.indexOf(s.t*K))}
  function next(s,m){
    const b=numeric(s),t=s.t;
    if(!m||!Number.isInteger(m.from)||!Number.isInteger(m.to)||m.from<0||m.from>=90||m.to<0||m.to>=90
       ||!legal(b,t).includes((m.from<<7)|m.to))throw new RangeError('這步棋無法移動');
    const {from,to}=m;
    const reset=!!b[to]||(b[from]===t*P&&Math.abs(from-to)===9);
    const h=reset?[]:(s.h||[]).concat(identity(b,t));
    const board=s.b.slice();
    board[to]=board[from];board[from]='';
    return {b:board,t:-t,h};
  }
  function result(s){
    const b=numeric(s),t=s.t,k=b.indexOf(t*K);
    if(k<0||b.indexOf(-t*K)<0)return {winner:k<0?-t:t,reason:'將帥被吃'};
    if(!legal(b,t,true).length)return {winner:-t,reason:attacked(b,t,k)?'將死':'困斃'};
    // Casual local rules: a third occurrence, including perpetual check, is drawn.
    if(s.h && s.h.length>=4){
      const key=identity(b,t);
      let count=1;
      for(const v of s.h)if(v===key&&++count===3)return {winner:0,reason:'三次重複局面'};
    }
    return null;
  }

  // Static values from the moving side's perspective. The squares nearer the
  // far palace encourage development and keep crossed soldiers in play.
  const worth=[0,10000,210,220,428,945,482,90],ps=[];
  for(let p=1;p<=7;p++){
    ps[p]=squares((i,x,y)=>{
      const middle=4-Math.abs(4-x),forward=9-y;
      switch(p){
        case K:return -14*forward+8*middle;
        case A:return y===8?7:0;
        case E:return x===4?12:middle*2;
        case H:return 8*middle+Math.min(forward,6)*4+(y>=2&&y<=7?8:0);
        case R:return middle*2+Math.min(forward,7)*4+(y===1?13:0);
        case C:return middle*3+(y===7?10:0)+(x===4?12:0);
        case P:return y>4?forward*6:75+middle*10+(y===0?-38:y<=2?32:0);
      }
    });
  }
  const value=(p,i)=>worth[Math.abs(p)]+ps[Math.abs(p)][p>0?i:89-i];
  const gain=(b,i,j)=>value(b[i],j)-value(b[i],i)+(b[j]?value(b[j],j):0);
  const now=()=>typeof performance!=='undefined'?performance.now():Date.now();
  function best(s,level=1){
    if(result(s))return null;
    const b=numeric(s),side=s.t,options=legal(b,side);
    if(options.length===1)return unpack(options[0]);
    level=level===2?2:level===0?0:1;
    // Vary the first move: central cannon, develop a horse or shoulder pawn.
    if(side===1&&!(s.h||[]).length&&s.b.join('.')===init().b.join('.')){
      const open=[[64,67],[70,67],[82,65],[88,69],[56,47],[60,51]];
      const [from,to]=open[Math.floor(Math.random()*open.length)];
      return {from,to};
    }
    const time=now()+[40,145,345][level],timeout={},mate=60000;
    const history=new Map(),killers=[],lastBest=[],limits=[1,3,6];
    for(const key of s.h||[])history.set(key,(history.get(key)||0)+1);
    let visited=0,initial=0,choice=options[0],candidates=[];
    for(let i=0;i<90;i++)if(b[i])initial+=Math.sign(b[i])*side*value(b[i],i);
    function order(a,ply,pv){
      const keys=new Map();
      for(const m of a){
        const i=m>>7,j=m&127;
        let v=gain(b,i,j);
        if(b[j])v+=5000+worth[Math.abs(b[j])]*10-worth[Math.abs(b[i])]*.3;
        else if(killers[ply]===m)v+=2600;
        if(m===pv)v+=50000;
        keys.set(m,v);
      }
      a.sort((x,y)=>keys.get(y)-keys.get(x));
    }
    function score(t,depth,ply,alpha,beta,staticScore){
      if((++visited&31)===0 && now()>=time)throw timeout;
      const k=b.indexOf(t*K),inCheck=attacked(b,t,k);
      if(depth<=0&&!inCheck&&staticScore>=beta){
        if(!legal(b,t,true).length)return -mate+ply;
        return staticScore;
      }
      let ms=legal(b,t);
      if(!ms.length)return -mate+ply;
      const key=depth>=0?identity(b,t):null,prior=key?(history.get(key)||0):0;
      if(prior>=2)return 0;
      if(depth<=-[2,3,5][level])return staticScore-(inCheck?32:0);
      if(depth<=0&&!inCheck){
        alpha=Math.max(alpha,staticScore);
        ms=ms.filter(m=>b[m&127]!==0);
        if(!ms.length)return alpha;
      }
      order(ms,ply,ply===0?choice:lastBest[ply]);
      if(key)history.set(key,prior+1);
      for(const m of ms){
        const i=m>>7,j=m&127,p=b[i],q=b[j],delta=gain(b,i,j);
        b[j]=p;b[i]=0;
        // Easy play samples safe alternatives. Exact root scores avoid including
        // a losing trade on the strength of a search bound alone.
        const v=-score(-t,depth-1,ply+1,-beta,(ply===0&&level===0)?mate:-alpha,-staticScore-delta);
        b[i]=p;b[j]=q;
        if(ply===0)candidates.push([m,v]);
        if(v>alpha){
          alpha=v;lastBest[ply]=m;
          if(alpha>=beta){if(!q)killers[ply]=m;break}
        }
      }
      if(key){if(prior)history.set(key,prior);else history.delete(key)}
      return alpha;
    }
    order(options,0,-1);choice=options[0];
    for(let depth=1;depth<=limits[level];depth++){
      candidates=[];
      try{
        const v=score(side,depth,0,-mate,mate,initial);
        if(lastBest[0]!=null)choice=lastBest[0];
        if(!level&&v<mate-100){
          const safe=candidates.filter(a=>a[1]>=v-52).sort((a,b)=>b[1]-a[1]).slice(0,7);
          if(safe.length)choice=safe[Math.floor(Math.random()*safe.length)][0];
        }
        if(Math.abs(v)>mate-100||now()>=time)break;
      }catch(err){
        if(err!==timeout)throw err;
        break; // The game state was never modified. Discard the partial iteration.
      }
    }
    return unpack(choice);
  }
  root.east=Object.freeze({init,moves,next,result,best,check});
})(globalThis);
