import {classicIds,classicNew,classicScore} from './classic-engine.mjs';
import {mergeNew,mergeScore,sudokuNew,sudokuScore,lightsNew,lightsScore,slideNew,slideScore,floodNew,floodScore,patternRounds,nonoNew,nonoScore,pegNew,pegScore,nbackNew,nbackScore} from './puzzle.mjs';
import {wordNew,wordScore} from './words.mjs';
import {waterNew,waterScore,hanoiNew,hanoiScore,takuzuNew,takuzuScore} from './set5.mjs';
import {ntNew,ntScore} from './set7.mjs';
import {skNew,skScore,kkNew,gfNew,gfScore,hashiNew,hashiScore} from './set6.mjs';
export function rng(seed) {
 let n = hash(String(seed));
 return () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function hash(s) { let h=2166136261; for (const c of s) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; }
export function shuffle(items, random=Math.random) { const a=[...items]; for(let i=a.length-1;i>0;i--) { const j=Math.floor(random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
export function dailyKey(date=new Date()) { return `${date.getUTCFullYear()}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${String(date.getUTCDate()).padStart(2,'0')}`; }
// Four a day: one memory game, one logic puzzle, one numbers game, one classic duel.
export function dailyGames(day=dailyKey()) { return [shuffle([0,1,2,16,21],rng(day))[0],shuffle([3,4,13,15,19,20,23,24,25,28,32],rng(day+'logic'))[0],shuffle([5,11,12,14,26,29,31,33],rng(day+'numbers'))[0],shuffle([6,7,8,9,10,17,18,22,27,30],rng(day+'classic'))[0]]; }
// Best realistic score per game, so results can be compared as a percentage.
export const maxScores={'matching-pairs':1000,'what-changed':1000,'sequence-memory':1000,'codebreaker':1000,'pipes':1200,'mental-math':1000,'minesweeper':1300,'sea-battle':1400,'tic-tac-toe':1350,'connect-four':1340,'reversi':1500,'merge':1300,'sudoku':1200,'lights-out':1200,'slide-puzzle':1100,'colour-flood':1300,'pattern-recall':1000,'checkers':1400,'dots-boxes':1400,'nonogram':1200,'word-guess':1100,'n-back':1000,'crazy-eights':1400,'peg-solitaire':1200,'water-sort':1200,'hanoi':1200,'takuzu':1200,'mancala':1400,'sokoban':1200,'kenken':1200,'gomoku':1500,'golf-solitaire':1200,'hashi':1200,'number-trails':2000};
export const scorePercent=(id,score)=>Math.max(0,Math.min(100,Math.round(score/(maxScores[id]||1000)*100)));
export function codeFeedback(secret, guess) {
 let exact=0; const a=[],b=[];
 secret.forEach((v,i)=>{ if(v===guess[i]) exact++; else {a.push(v);b.push(guess[i]);} });
 let other=0; for(const v of b) {const i=a.indexOf(v); if(i!==-1){other++;a.splice(i,1);}}
 return {exact,other};
}
export function rotate(mask,times=1) { for(let i=0;i<times;i++) mask=((mask<<1)&15)|(mask>>3); return mask; }
export const dirs=[[-1,0,1,4],[0,1,2,8],[1,0,4,1],[0,-1,8,2]];
export function pipeSolved(tiles,n) {
 if(tiles.length!==n*n || tiles.some(x=>!x)) return false;
 for(let i=0;i<tiles.length;i++) for(const [dr,dc,bit,opp] of dirs) {
  if(!(tiles[i]&bit)) continue;
  const r=Math.floor(i/n)+dr,c=i%n+dc;
  if(r<0||r>=n||c<0||c>=n||!(tiles[r*n+c]&opp))return false;
 }
 return connectedTiles(tiles,n).length===tiles.length;
}
export function connectedTiles(tiles,n) {
 const seen=new Set([0]),todo=[0];
 while(todo.length){const i=todo.pop();for(const[dr,dc,bit,opp]of dirs){const r=Math.floor(i/n)+dr,c=i%n+dc,j=r*n+c;if(r>=0&&r<n&&c>=0&&c<n&&(tiles[i]&bit)&&(tiles[j]&opp)&&!seen.has(j)){seen.add(j);todo.push(j);}}}
 return [...seen];
}
export function makePipes(n,random) {
 const solution=Array(n*n).fill(0), seen=new Set([0]);
 function visit(i){for(const[dr,dc,bit,opp]of shuffle(dirs,random)){const r=Math.floor(i/n)+dr,c=i%n+dc,j=r*n+c;if(r<0||r>=n||c<0||c>=n||seen.has(j))continue;seen.add(j);solution[i]|=bit;solution[j]|=opp;visit(j);}}
 visit(0);const tiles=solution.map(x=>rotate(x,Math.floor(random()*4)));
 if(pipeSolved(tiles,n)) {const i=tiles.findIndex(x=>x!==15);tiles[i]=rotate(tiles[i]);}
 return {n,solution,tiles,moves:0,hints:0};
}
export function makeMath(level,random) {
 const max=[10,20,50][level], int=m=>Math.floor(random()*m);
 let a=1+int(max),b=1+int(max),op=level&&random()<.3?'×':random()<.5?'+':'−';
 if(op==='×'){a=2+int(level===2?11:8);b=2+int(8);}
 if(op==='−'&&a<b)[a,b]=[b,a];
 const answer=op==='+'?a+b:op==='−'?a-b:a*b;
 const choices=new Set([answer]);while(choices.size<4){const v=answer+int(15)-7;if(v>=0)choices.add(v);}
 return {a,b,op,answer,choices:shuffle([...choices],random)};
}
export function newGame(id,level=1,seed=String(Date.now())) {
 const random=rng(seed),base={id,level,seed,status:'playing',paused:false,score:0,round:0,correct:0};
 if(classicIds.includes(id))return {...base,...classicNew(id,level,random)};
 if(id==='matching-pairs'){const n=[6,8,10][level],v=shuffle([...Array(16).keys()],random).slice(0,n);return {...base,cards:shuffle([...v,...v],random),open:[],matched:[],moves:0};}
 if(id==='what-changed') return {...base,trials:Array.from({length:5},()=>{const a=shuffle([...Array(16).keys()],random),n=[4,6,8][level];return{before:a.slice(0,n),after:shuffle([...a.slice(0,n-1),a[n]],random),answer:a[n]};}),phase:'study',feedback:null};
 if(id==='sequence-memory')return {...base,sequences:Array.from({length:5},(_,i)=>Array.from({length:2+i+level},()=>Math.floor(random()*4))),phase:'watch',input:[],feedback:null};
 if(id==='codebreaker')return {...base,secret:Array.from({length:[3,4,5][level]},()=>Math.floor(random()*6)),guess:Array([3,4,5][level]).fill(null),history:[],position:0};
 if(id==='pipes')return {...base,...makePipes([3,4,5][level],random)};
 if(id==='mental-math')return {...base,questions:Array.from({length:10},()=>makeMath(level,random)),feedback:null};
 if(id==='merge')return {...base,...mergeNew(level,random,seed),moves:0};
 if(id==='sudoku')return {...base,...sudokuNew(level,random)};
 if(id==='lights-out')return {...base,...lightsNew(level,random)};
 if(id==='slide-puzzle')return {...base,...slideNew(level,random)};
 if(id==='colour-flood')return {...base,...floodNew(level,random)};
 if(id==='nonogram')return {...base,...nonoNew(level,random)};
 if(id==='peg-solitaire')return {...base,...pegNew(level,random)};
 if(id==='n-back')return {...base,...nbackNew(level,random)};
 if(id==='water-sort')return {...base,...waterNew(level,random)};
 if(id==='hanoi')return {...base,...hanoiNew(level)};
 if(id==='takuzu')return {...base,...takuzuNew(level,random)};
 if(id==='sokoban')return {...base,...skNew(level,random)};
 if(id==='kenken')return {...base,...kkNew(level,random)};
 if(id==='golf-solitaire')return {...base,...gfNew(level,random)};
 if(id==='hashi')return {...base,...hashiNew(level,random)};
 if(id==='number-trails')return {...base,...ntNew(level,seed)};
 if(id==='word-guess')return {...base,...wordNew(level,random)};
 if(id==='pattern-recall')return {...base,rounds:patternRounds(level,random),phase:'show',input:[],feedback:null};
 throw new Error('Unknown game');
}
export function finishScore(g){
 if(classicIds.includes(g.id))return classicScore(g);
 if(g.id==='merge')return mergeScore(g);
 if(g.id==='sudoku')return sudokuScore(g);
 if(g.id==='nonogram')return nonoScore(g);
 if(g.id==='peg-solitaire')return pegScore(g);
 if(g.id==='n-back')return nbackScore(g);
 if(g.id==='water-sort')return waterScore(g);
 if(g.id==='hanoi')return hanoiScore(g);
 if(g.id==='takuzu')return takuzuScore(g);
 if(g.id==='sokoban')return skScore(g);
 if(g.id==='kenken')return sudokuScore(g);
 if(g.id==='golf-solitaire')return gfScore(g);
 if(g.id==='hashi')return hashiScore(g);
 if(g.id==='number-trails')return ntScore(g);
 if(g.id==='word-guess')return wordScore(g);
 if(g.id==='lights-out')return lightsScore(g);
 if(g.id==='slide-puzzle')return slideScore(g);
 if(g.id==='colour-flood')return floodScore(g);
 if(g.id==='matching-pairs')return Math.max(100,1000-(g.moves-g.cards.length/2)*25);
 if(g.id==='codebreaker')return g.won?Math.max(100,1100-g.history.length*100):0;
 if(g.id==='pipes')return Math.max(100,1200-g.moves*10-g.hints*150);
 return g.correct*(g.id==='mental-math'?100:200);
}
