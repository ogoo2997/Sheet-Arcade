function chessIcon(p){
 const white=p===p.toUpperCase(),type=p.toUpperCase();
 const body=white?'#fffdf3':'#152d2b',ink='#122b2a',line=white?'#263c39':'#d1e5d9';
 const designs={
 P:['M16 36Q15 31 20 25L19 21C11 15 16 6 24 6S37 15 29 21L28 25Q33 31 32 36Z','M19 23H29'],
 R:['M13 37L16 30V19L11 15V6H18V11H21V6H27V11H30V6H37V15L32 19V30L35 37Z','M14 16H34M17 29H31'],
 N:['M12 37C12 28 22 28 21 19L12 25L6 22L7 17L16 9L15 3L22 6L28 4L28 7C36 11 38 23 36 37Z','M17 13h2M24 10Q33 16 31 28M10 20l1-1'],
 B:['M13 37Q14 35 19 30L19 27C8 21 16 13 22 7C20 3 28 3 26 7C34 14 39 21 29 27L29 30Q34 35 35 37Z','M20 27H28M19 31H29M20 12L26 19'],
 Q:['M14 36L7 11L17 22L16 8L24 20L24 6L32 20L33 9L40 11L34 36Z','M15 28Q24 25 33 28M16 32H32'],
 K:['M14 36L14 30C13 26 6 24 7 17Q9 9 21 15L24 11L27 15Q39 9 41 17C42 24 35 26 34 30L34 36Z','M15 27Q24 24 33 27M16 31H32M24 14V23']
 };
 if(type==='Q') designs.Q[0]='M14 36L6 12L16 21L15 8L22 20L24 5L27 20L33 8L32 21L42 12L34 36Z';
 const detail=type==='Q'?[[6,11],[15,8],[24,5],[33,8],[42,11]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.3"/>').join(''):type==='K'?'<path d="M24 3V13M19.5 7H28.5" fill="none" stroke-width="3.5"/>':'';
 return '<svg class="token" viewBox="0 0 48 48" aria-hidden="true"><g stroke="'+ink+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.1" fill="'+body+'"><path d="'+designs[type][0]+'"/>'+detail+'<path d="'+(type==='P'?'M15 35H33L36 41H12Z':'M12 35H36L39 42H9Z')+'"/><path d="'+designs[type][1]+'" stroke="'+line+'" stroke-width="1.85" fill="none"/>'+(white?'':'<path d="M15 36H33" stroke="'+line+'" stroke-width="1.3"/>')+'</g></svg>'
}

