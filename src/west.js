// Western chess. Squares run from a8 (0) to h1 (63).
(function(root) {
  'use strict';
  const range = n => Array.from({length:n}, (_,i)=>i);
  const side = p => !p ? 0 : p < 'a' ? 1 : -1;
  const pieces = (p,t) => t === 1 ? p : p.toLowerCase();
  const kings = t => t === 1 ? 'K' : 'k';
  const valid = (x,y) => x >= 0 && x < 8 && y >= 0 && y < 8;
  const lines = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
  const offsets = [[1,2],[-1,2],[1,-2],[-1,-2],[2,1],[-2,1],[2,-1],[-2,-1]];
  const rays = range(64).map(i=>lines.map(([dx,dy])=>{
    const list=[];
    for(let x=(i&7)+dx,y=(i>>3)+dy;valid(x,y);x+=dx,y+=dy) list.push(y*8+x);
    return list;
  }));
  const knights=range(64).map(i=>offsets.map(([dx,dy])=>{
    const x=(i&7)+dx,y=(i>>3)+dy;
    return valid(x,y)?y*8+x:-1;
  }).filter(i=>i>=0));
  const kingSteps=rays.map(r=>r.filter(a=>a.length).map(a=>a[0]));
  const castleMask={0:8,4:12,7:4,56:2,60:3,63:1};
  const rooks=['R','r'], bishops=['B','b'], queens=['Q','q'];
  function init(){
    return {b:[...'rnbqkbnrpppppppp',...Array(32).fill(''),...'PPPPPPPPRNBQKBNR'],
      t:1,castle:15,ep:-1,half:0,rep:[]};
  }
  function attacked(b,i,t){
    if(i<0)return true;
    const p=t===1?'P':'p', rank=i+8*t, n=t===1?'N':'n',k=kings(t);
    if(((i&7)>0 && b[rank-1]===p)||((i&7)<7 && b[rank+1]===p))return true;
    for(const j of knights[i])if(b[j]===n)return true;
    const color=t===1?0:1;
    for(let d=0;d<8;d++){
      const through=rays[i][d];
      for(let r=0;r<through.length;r++){
        const c=b[through[r]];
        if(!c)continue;
        if(c===queens[color]||c===(d<4?rooks:bishops)[color]||(!r&&c===k))return true;
        break;
      }
    }
    return false;
  }
  function check(s){return attacked(s.b,s.b.indexOf(kings(s.t)),-s.t)}

  function changeBoard(s,m){
    const b=s.b.slice(),p=b[m.from];
    b[m.from]='';
    b[m.to]=m.promo?pieces(m.promo,s.t):p;
    if(m.ep)b[m.to+8*s.t]='';
    if(m.castle){
      const short=m.to>m.from,rook=m.from+(short?3:-4);
      b[m.from+(short?1:-1)]=b[rook];
      b[rook]='';
    }
    return b;
  }
  function moves(s){
    const {b,t}=s, king=b.indexOf(kings(t)),out=[];
    if(king<0)return out;
    function add(from,to,extra){
      const occupant=b[to];
      if(side(occupant)===t||occupant===kings(-t))return;
      const m={from,to,...extra};
      if(occupant)m.capture=occupant;
      if(!attacked(changeBoard(s,m),from===king?to:king,-t))out.push(m);
    }
    function pawn(from,to){
      if(to<8||to>=56)for(const promo of 'QRBN')add(from,to,{promo});
      else add(from,to);
    }
    for(let from=0;from<64;from++){
      if(side(b[from])!==t)continue;
      const p=b[from].toUpperCase();
      if(p==='P'){
        const forward=from-8*t;
        if(forward<0||forward>63)continue;
        if(!b[forward]){
          pawn(from,forward);
          if((from>>3)===(t===1?6:1)&&!b[from-16*t])add(from,from-16*t);
        }
        for(const dx of [-1,1]){
          if(!valid((from&7)+dx,forward>>3))continue;
          const to=forward+dx;
          if(b[to])pawn(from,to);
          else if(s.ep===to&&b[from+dx]===pieces('P',-t)) add(from,to,{ep:true,capture:b[from+dx]});
        }
      }else if(p==='N'){
        for(const to of knights[from])add(from,to);
      }else if(p==='K'){
        for(const to of kingSteps[from])add(from,to);
        if(from===(t===1?60:4)&&s.castle&&!attacked(b,from,-t)){
          const rook=pieces('R',t),mask=t===1?1:4;
          if((s.castle&mask)&&b[from+3]===rook&&!b[from+1]&&!b[from+2]&&!attacked(b,from+1,-t))
            add(from,from+2,{castle:'K'});
          if((s.castle&(mask<<1))&&b[from-4]===rook&&!b[from-1]&&!b[from-2]&&!b[from-3]&&!attacked(b,from-1,-t))
            add(from,from-2,{castle:'Q'});
        }
      }else{
        for(let d=p==='B'?4:0;d<(p==='R'?4:8);d++){
          for(const to of rays[from][d]){add(from,to);if(b[to])break}
        }
      }
    }
    return out;
  }
  // Repetition compares available actions. A pinned pawn cannot make an
  // otherwise possible en passant capture, so it cannot distinguish positions.
  function position(s){
    let ep=-1;
    if(s.ep>=0&&moves(s).some(m=>m.ep))ep=s.ep;
    let key='';
    for(const p of s.b)key+=p||'.';
    return key+'|'+s.t+'|'+s.castle+'|'+ep;
  }
  function advance(s,m){
    const isPawn=s.b[m.from].toUpperCase()==='P',reset=isPawn||!!m.capture;
    const castle=s.castle&~(castleMask[m.from]|castleMask[m.to]);
    return {b:changeBoard(s,m),t:-s.t,castle,
      ep:isPawn&&Math.abs(m.from-m.to)===16?(m.from+m.to)/2:-1,
      half:reset?0:(s.half||0)+1,
      rep:reset||castle!==s.castle?[]:(s.rep||[]).concat(position(s))};
  }
  function next(s,m){
    const move=m&&moves(s).find(v=>v.from===m.from&&v.to===m.to&&
      (v.promo?v.promo===(m.promo||'Q').toUpperCase():!m.promo));
    if(!move)throw new RangeError('這一步不合法');
    return advance(s,move);
  }
  function draw(s){
    if(s.half>=100)return '五十回合未動兵或吃子';
    if(s.rep?.length>=8){
      const here=position(s);
      let hits=1;
      for(const key of s.rep)if(key===here&&++hits>=3)return '三次重複局面';
    }
    let n=0,color=-1;
    for(let i=0;i<64;i++)if(s.b[i]){
      const p=s.b[i].toUpperCase();
      if(p==='N'){if(++n>1||color>=0)return ''}
      else if(p==='B'){
        const sq=(i+(i>>3))&1;
        if(n||(color>=0&&color!==sq))return '';
        color=sq;
      }else if(p!=='K')return '';
    }
    return '子力不足';
  }
  function result(s){
    if(!moves(s).length)return check(s)?{winner:-s.t,reason:'將死'}:{winner:0,reason:'逼和'};
    const reason=draw(s);
    return reason?{winner:0,reason}:null;
  }

  // Material and position scores are measured in hundredths of a pawn.
  const value={P:100,N:315,B:332,R:505,Q:930,K:20000};
  const central=range(64).map(i=>7-Math.abs(3.5-(i&7))-Math.abs(3.5-(i>>3)));
  function evaluate(s){
    let score=0,nonPawn=0,pairW=0,pairB=0,w=0,b=0;
    const pawnFiles=new Int8Array(16);
    for(let i=0;i<64;i++){
      const c=s.b[i];
      if(!c)continue;
      const t=side(c),p=c.toUpperCase(),x=i&7,y=t===1?7-(i>>3):i>>3;
      const center=central[i];
      if(p==='K'){if(t===1)w=i;else b=i;continue}
      let v=value[p];
      if(p==='P'){
        const f=x+(t===1?0:8);
        if(pawnFiles[f]++)v-=16;
        v+=y*y*1.6+center*3;
        if((x===3||x===4)&&y>=3)v+=14;
      }else{
        nonPawn+=v;
        if(p==='N')v+=center*9-(y===0?14:0);
        if(p==='B'){v+=center*5-(y===0?10:0);if(t===1)pairW++;else pairB++}
        if(p==='Q')v+=center*2;
        if(p==='R')v+=y===6?24:center;
      }
      score+=v*t;
    }
    if(pairW>=2)score+=31;
    if(pairB>=2)score-=31;
    for(let x=0;x<8;x++){
      if(pawnFiles[x]&&(!x||!pawnFiles[x-1])&&(x===7||!pawnFiles[x+1]))score-=10;
      if(pawnFiles[x+8]&&(!x||!pawnFiles[x+7])&&(x===7||!pawnFiles[x+9]))score+=10;
    }
    if(nonPawn<2200)score+=(central[w]-central[b])*11;
    else{
      score+=(central[b]-central[w])*8;
      if([58,62].includes(w))score+=34;
      if([2,6].includes(b))score-=34;
    }
    return Math.round(score*s.t);
  }
  const MATE=100000, INF=200000;
  const tick=()=>typeof performance!=='undefined'?performance.now():Date.now();
  function best(s,level=1){
    level=[0,1,2].includes(level)?level:1;
    const deadline=tick()+[55,145,345][level], stop={};
    let roots=moves(s);
    if(!roots.length||draw(s))return null;
    if(roots.length===1)return roots[0];
    let nodes=0,choice=roots[0];
    const killers=[];
    function priority(st,m,ply){
      if(m.promo)return 25000+value[m.promo];
      if(m.capture)return 10000+value[m.capture.toUpperCase()]*10-value[st.b[m.from].toUpperCase()]/10;
      if(killers[ply]===m.from*64+m.to)return 9000;
      if(m.castle)return 120;
      return central[m.to]-central[m.from];
    }
    function search(st,depth,alpha,beta,ply){
      if((++nodes&31)===0&&tick()>=deadline)throw stop;
      let list=moves(st);
      const danger=check(st);
      if(!list.length)return danger?-MATE+ply:0;
      if(draw(st))return 0;
      if(depth<=0){
        const stand=evaluate(st);
        if(depth<=[-1,-3,-5][level])return stand;
        if(!danger){
          if(stand>=beta)return stand;
          alpha=Math.max(alpha,stand);
          list=list.filter(m=>m.capture||m.promo);
        }
      }
      list.sort((a,b)=>priority(st,b,ply)-priority(st,a,ply));
      for(const m of list){
        const score=-search(advance(st,m),depth-1,-beta,-alpha,ply+1);
        if(score>=beta){
          if(!m.capture)killers[ply]=m.from*64+m.to;
          return score;
        }
        if(score>alpha)alpha=score;
      }
      return alpha;
    }
    roots.sort((a,b)=>priority(s,b,0)-priority(s,a,0));
    for(let depth=1;depth<=[1,3,6][level];depth++){
      try{
        const scored=[];
        let max=-INF;
        for(const m of roots){
          if(tick()>=deadline)throw stop;
          const score=-search(advance(s,m),depth-1,-INF,level===0?INF:-max,1);
          if(score===MATE-1)return m;
          max=Math.max(score,max);
          scored.push({score,m});
        }
        scored.sort((a,b)=>b.score-a.score);
        roots=scored.map(v=>v.m);
        const near=level===0?scored.filter(v=>v.score>=max-65).length:1;
        choice=roots[Math.floor(Math.random()*near)];
        if(max>MATE-100)break;
      }catch(e){if(e!==stop)throw e;break}
    }
    return choice;
  }
  root.west=Object.freeze({init,moves,next,result,check,best});
})(globalThis);
