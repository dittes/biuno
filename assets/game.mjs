import {i18n,ids} from './i18n.mjs';
import {newGame,shuffle,rng,codeFeedback,rotate,pipeSolved,connectedTiles,finishScore,dailyKey,dailyGames} from './engine.mjs';
import {load,save,record,canSave} from './storage.mjs';
import {classicIds,revealMine,flagMine,ticMove,ticComputer,navalShot,navalComputer,sunkShips,c4Drop,c4Computer,revMove,revComputer,revMoves,revCount} from './classic-engine.mjs';
import {puzzleIds,mergeSlide,mergeBoard,mergeStats,mergeProgress,sudokuBoard,sudokuStats,sudokuProgress,sudokuPlace,sudokuHint,lightsPress,lightsBoard,lightsStats,lightsProgress,slideMove,slideDirMove,slideBoard,slideStats,slideProgress,floodPlay,floodBoard,floodStats,floodProgress,patternBoard,nonoSet,nonoBoard,nonoStats,nonoProgress,pegClick,pegUndo,pegBoard,pegStats,pegProgress,nbackAnswer,nbackBoard,nbackStats,nbackProgress} from './puzzle.mjs';
import {ckClick,ckPlay,ckComputer,dbPlay,dbComputer,cePlay,ceDraw,ceComputer,ceIs8,cePlayable} from './duels2.mjs';
import {wordBoard,wordStats,wordSecret,fold,wordScoreRow} from './words.mjs';
import {waterClick,waterUndo,waterBoard,waterStats,waterProgress,hanoiClick,hanoiUndo,hanoiBoard,hanoiStats,hanoiProgress,takuzuSet,takuzuBoard,takuzuStats,takuzuProgress,mcPlay,mcComputer,mcProgress} from './set5.mjs';
import {skMove,skClick,skUndo,skBoard,skStats,skProgress,kkBoard,gfPlay,gfDraw,gfUndo,gfBoard,gfStats,gfProgress,hashiClick,hashiUndo,hashiBoard,hashiStats,hashiProgress,gmMove,gmComputer,gmProgress} from './set6.mjs';
import {ntTouch,ntLock,ntRelease,ntAdvance,ntStop,ntMatch,ntBoard,ntStats,ntProgress,ntShare,ntValid} from './set7.mjs';
import {classicBoard,classicStats} from './classic-ui.mjs';
import {icon,pipe,sequencePad} from './art.mjs';
import {encouragement,finalBoard,confetti} from './round-ui.mjs';
import {notify} from './app.mjs';
import {sfx,tone,buzz,burst,countUp,sound,setSound} from './fx.mjs';
const lang=document.documentElement.lang,t=i18n[lang]||i18n.en,id=document.body.dataset.game,index=ids.indexOf(id);
const area=document.querySelector('#game-area'),radios=[...document.querySelectorAll('[name=difficulty]')],seg=document.querySelector('#seg'),thumb=document.querySelector('#thumb'),best=document.querySelector('#best-score'),bar=document.querySelector('#bar'),soundBtn=document.querySelector('#sound');
const rawDay=new URLSearchParams(location.search).get('daily'),daily=rawDay===dailyKey(),day=dailyKey();
let g=null,level=daily?1:load().settings.level,epoch=0,timers=[],playingSequence=false,botScheduled=false,lastPick=-1,finishing=false,suppressUntil=0,hold=null;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const HERO=['🃏','🔍','🎵','🔐','🚰','🧮','💣','⚓','⭕','🔴','⚫','🔢','🧩','💡','🔀','🎨','🧠','♟️','🔲','🖼️','🔤','🔁','♠️','📍','🧪','🗼','🌗','🌰','📦','➗','⚪','⛳','🌉','👣'],outcomeIds=[...classicIds,...puzzleIds];
const pairHero=()=>{const e=['🦊','🐙','🍉','🚀','🎸','🌵','🍩','🐝'][Math.floor(Math.random()*8)];return `<span class="start-hero pair" aria-hidden="true"><i>${e}</i><i>${e}</i></span>`;};
const sym=[1,8,12,11,0,3];
const button=(label,action,kind='button',extra='')=>`<button type="button" class="${kind}" data-action="${action}" ${extra}>${label}</button>`;
const cell=(v,k,extra='',disabled=false)=>`<button type="button" style="--i:${k}" class="cell ${extra}" data-action="pick" data-value="${k}" data-focus="pick-${k}" aria-label="${t.symbols[v]}" ${disabled?'disabled':''}>${icon(v)}</button>`;
function stopTimers(){epoch++;timers.forEach(clearTimeout);timers=[];playingSequence=false;botScheduled=false;finishing=false;}
function later(fn,ms){const token=epoch;timers.push(setTimeout(()=>{if(epoch===token)fn();},ms));}
function persist(){if(!g||g.status!=='playing')return;const d=load();d.sessions[id]=structuredClone(g);save(d);}
function updateBest(){const r=load().records[`${id}:${level}`],v=r?`${r.best.toLocaleString(lang)}`:'—';if(best.textContent!==v){const pill=document.querySelector('#best-pill');best.textContent=v;if(pill&&best.dataset.ready){pill.classList.remove('bump');void pill.offsetWidth;pill.classList.add('bump');}}best.dataset.ready='1';}
function setLevelUI(){radios.forEach(r=>{r.checked=Number(r.value)===level;});thumb.style.transform=`translateX(${level*100}%)`;}
function syncSound(){soundBtn.setAttribute('aria-pressed',String(sound.on));const label=sound.on?t.soundOn:t.soundOff;soundBtn.setAttribute('aria-label',label);soundBtn.title=label;}
syncSound();setLevelUI();document.querySelector('#mode-label').textContent=daily?t.dailyMode:t.freeMode;
document.querySelector('#toolbar-daily').hidden=!daily;
function safeSession(s){
 if(!s||s.id!==id||s.status!=='playing'||!Number.isInteger(s.level)||s.level<0||s.level>2||typeof s.seed!=='string'||!Number.isInteger(s.round)||s.round<0||s.round>10||!Number.isFinite(s.correct)||s.correct<0||s.correct>10)return false;
 if(Boolean(s.daily)!==daily||(daily&&s.day!==day))return false;
 const bounded=(a,max=15)=>Array.isArray(a)&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=max);
 if(id==='minesweeper')return s.n===6&&s.mineCount===[5,7,9][s.level]&&bounded(s.mines,35)&&bounded(s.opened,35)&&bounded(s.flags,35)&&Array.isArray(s.justOpened)&&['reveal','flag'].includes(s.tool)&&!s.outcome;
 if(id==='tic-tac-toe')return Array.isArray(s.board)&&s.board.length===9&&s.board.every(v=>v===null||v==='X'||v==='O')&&['X','O'].includes(s.turn)&&Array.isArray(s.line)&&!s.outcome;
 if(id==='sea-battle')return s.n===6&&[s.playerFleet,s.enemyFleet].every(f=>Array.isArray(f)&&f.length===3&&f.every(a=>bounded(a,35)))&&bounded(s.shots,35)&&bounded(s.enemyShots,35)&&bounded(s.aiTargets,35)&&['X','O'].includes(s.turn)&&!s.outcome;
 if(id==='connect-four')return Array.isArray(s.board)&&s.board.length===42&&s.board.every(v=>v===null||v==='X'||v==='O')&&['X','O'].includes(s.turn)&&Array.isArray(s.line)&&!s.outcome;
 if(id==='reversi')return Array.isArray(s.board)&&s.board.length===36&&s.board.every(v=>v===null||v==='X'||v==='O')&&['X','O'].includes(s.turn)&&!s.outcome;
 if(id==='merge')return Array.isArray(s.board)&&s.board.length===16&&s.board.every(v=>Number.isInteger(v)&&v>=0&&v<=65536)&&s.target===[128,256,512][s.level]&&!s.outcome;
 if(id==='sudoku')return s.n===[4,6,9][s.level]&&[s.solution,s.given,s.cells].every(a=>Array.isArray(a)&&a.length===s.n*s.n&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=s.n))&&!s.outcome;
 if(id==='lights-out')return s.n===[4,5,6][s.level]&&Array.isArray(s.cells)&&s.cells.length===s.n*s.n&&s.cells.every(v=>v===0||v===1)&&!s.outcome;
 if(id==='slide-puzzle')return s.n===[3,4,5][s.level]&&Array.isArray(s.tiles)&&s.tiles.length===s.n*s.n&&s.tiles.every(v=>Number.isInteger(v)&&v>=0&&v<s.n*s.n)&&new Set(s.tiles).size===s.tiles.length&&!s.outcome;
 if(id==='colour-flood')return s.n===[8,10,12][s.level]&&Number.isInteger(s.colors)&&s.colors>=2&&s.colors<=6&&Array.isArray(s.cells)&&s.cells.length===s.n*s.n&&s.cells.every(v=>Number.isInteger(v)&&v>=0&&v<s.colors)&&s.limit===[15,20,24][s.level]&&!s.outcome;
 if(id==='pattern-recall')return s.round<5&&['show','input','feedback'].includes(s.phase)&&Array.isArray(s.rounds)&&s.rounds.length===5&&s.rounds.every(a=>bounded(a,24)&&a.length>=1)&&bounded(s.input,24);
 if(id==='checkers')return Array.isArray(s.board)&&s.board.length===64&&s.board.every(v=>v===null||['x','X','o','O'].includes(v))&&['X','O'].includes(s.turn)&&!s.outcome;
 if(id==='dots-boxes')return s.n===[3,4,5][s.level]&&Array.isArray(s.edges)&&s.edges.length===2*s.n*(s.n+1)&&s.edges.every(v=>v===null||v==='X'||v==='O')&&Array.isArray(s.boxes)&&s.boxes.length===s.n*s.n&&s.boxes.every(v=>v===null||v==='X'||v==='O')&&['X','O'].includes(s.turn)&&!s.outcome;
 if(id==='crazy-eights')return s.hands&&[s.hands.X,s.hands.O,s.stock,s.discard].every(a=>bounded(a,51))&&s.discard.length>=1&&['X','O'].includes(s.turn)&&!s.outcome;
 if(id==='nonogram')return s.n===[5,7,10][s.level]&&[s.solution,s.cells].every(a=>Array.isArray(a)&&a.length===s.n*s.n&&a.every(v=>v===0||v===1||v===2))&&!s.outcome;
 if(id==='peg-solitaire')return Array.isArray(s.pegs)&&s.pegs.length===49&&s.pegs.every(v=>v===0||v===1)&&Number.isFinite(s.start)&&!s.outcome;
 if(id==='water-sort')return s.cap===4&&s.colours===[4,6,8][s.level]&&Array.isArray(s.tubes)&&s.tubes.length===s.colours+2&&s.tubes.every(tb=>bounded(tb,7)&&tb.length<=4)&&s.tubes.flat().length===s.colours*4&&Array.isArray(s.history)&&s.history.length<=300&&s.history.every(h=>Array.isArray(h)&&h.length===s.tubes.length&&h.every(tb=>bounded(tb,7)&&tb.length<=4))&&Number.isInteger(s.sel)&&!s.outcome;
 if(id==='hanoi')return s.n===[3,5,6][s.level]&&Array.isArray(s.pegs)&&s.pegs.length===3&&s.pegs.every(p=>bounded(p,s.n)&&p.every((d,i)=>d>=1&&(i===0||d<p[i-1])))&&new Set(s.pegs.flat()).size===s.n&&s.pegs.flat().length===s.n&&Array.isArray(s.history)&&s.history.length<=400&&s.history.every(h=>Array.isArray(h)&&h.length===3&&h.every(p=>bounded(p,s.n)))&&Number.isInteger(s.sel)&&!s.outcome;
 if(id==='takuzu')return s.n===[4,6,8][s.level]&&[s.solution,s.given,s.cells].every(a=>Array.isArray(a)&&a.length===s.n*s.n&&a.every(v=>v===0||v===1||v===2))&&s.solution.every(Boolean)&&!s.outcome;
 if(id==='mancala')return Array.isArray(s.pits)&&s.pits.length===14&&s.pits.every(v=>Number.isInteger(v)&&v>=0&&v<=48)&&s.pits.reduce((a,v)=>a+v,0)===48&&['X','O'].includes(s.turn)&&!s.outcome;
 if(id==='sokoban'){const nn=s.n,cells=a=>Array.isArray(a)&&a.every(v=>Number.isInteger(v)&&v>=0&&v<nn*nn);return nn===[6,7,8][s.level]&&Array.isArray(s.walls)&&s.walls.length===nn*nn&&cells(s.boxes)&&cells(s.goals)&&s.boxes.length===[2,3,4][s.level]&&s.goals.length===s.boxes.length&&Number.isInteger(s.player)&&s.player>=0&&s.player<nn*nn&&!s.walls[s.player]&&s.boxes.every(b=>!s.walls[b])&&new Set(s.boxes).size===s.boxes.length&&!s.boxes.includes(s.player)&&Array.isArray(s.history)&&s.history.length<=600&&s.history.every(h=>cells(h.boxes)&&Number.isInteger(h.player))&&Number.isFinite(s.par)&&!s.outcome;}
 if(id==='kenken')return s.n===[4,5,6][s.level]&&[s.solution,s.given,s.cells].every(a=>Array.isArray(a)&&a.length===s.n*s.n&&a.every(v=>Number.isInteger(v)&&v>=0&&v<=s.n))&&Array.isArray(s.cages)&&s.cages.every(c=>Array.isArray(c.cells)&&c.cells.length>=1&&bounded(c.cells,s.n*s.n-1)&&['=','+','−','×','÷'].includes(c.op)&&Number.isFinite(c.target))&&s.cages.reduce((a,c)=>a+c.cells.length,0)===s.n*s.n&&!s.outcome;
 if(id==='gomoku')return Array.isArray(s.board)&&s.board.length===81&&s.board.every(v=>v===null||v==='X'||v==='O')&&['X','O'].includes(s.turn)&&Array.isArray(s.line)&&!s.outcome;
 if(id==='golf-solitaire')return [7,7,6][s.level]===s.cols&&[5,5,6][s.level]===s.rows&&Array.isArray(s.tab)&&s.tab.length===s.cols&&s.tab.every(c=>bounded(c,51)&&c.length<=s.rows)&&bounded(s.stock,51)&&bounded(s.waste,51)&&s.waste.length>=1&&new Set([...s.tab.flat(),...s.stock,...s.waste]).size===s.tab.flat().length+s.stock.length+s.waste.length&&Array.isArray(s.history)&&s.history.length<=120&&!s.outcome;
 if(id==='hashi')return s.n===[5,7,9][s.level]&&Array.isArray(s.islands)&&s.islands.length>=2&&s.islands.length<=20&&s.islands.every(i=>Number.isInteger(i.x)&&Number.isInteger(i.y)&&i.x>=0&&i.y>=0&&i.x<s.n&&i.y<s.n&&Number.isInteger(i.n)&&i.n>=1&&i.n<=8)&&s.bridges&&typeof s.bridges==='object'&&Object.entries(s.bridges).every(([k,v])=>/^\d+-\d+$/.test(k)&&(v===1||v===2)&&k.split('-').every(x=>Number(x)<s.islands.length))&&Array.isArray(s.history)&&s.history.length<=300&&Number.isInteger(s.sel)&&!s.outcome;
 if(id==='number-trails')return ntValid(s);
 if(id==='n-back')return s.n===s.level+1&&bounded(s.seq,7)&&s.seq.length===s.n+16&&Number.isInteger(s.i)&&s.i>=0&&s.i<s.seq.length&&!s.outcome;
 if(id==='word-guess')return s.tries===[8,6,5][s.level]&&Number.isInteger(s.wi)&&Array.isArray(s.guesses)&&s.guesses.length<s.tries&&s.guesses.every(w=>/^[A-Z]{5}$/.test(w))&&typeof s.cur==='string'&&/^[A-Z]{0,5}$/.test(s.cur)&&!s.outcome;
 if(id==='matching-pairs')return bounded(s.cards)&&s.cards.length===[12,16,20][s.level]&&bounded(s.matched,s.cards.length-1)&&bounded(s.open,s.cards.length-1)&&s.open.length<=2&&Number.isFinite(s.moves);
 if(id==='what-changed')return s.round<5&&['study','answer','feedback'].includes(s.phase)&&Array.isArray(s.trials)&&s.trials.length===5&&s.trials.every(x=>bounded(x.before)&&bounded(x.after)&&Number.isInteger(x.answer)&&x.answer<16);
 if(id==='sequence-memory')return s.round<5&&['watch','input','feedback'].includes(s.phase)&&Array.isArray(s.sequences)&&s.sequences.length===5&&s.sequences.every(a=>bounded(a,3)&&a.length<=8)&&bounded(s.input,3);
 if(id==='codebreaker')return bounded(s.secret,5)&&s.secret.length===[3,4,5][s.level]&&Array.isArray(s.guess)&&s.guess.length===s.secret.length&&s.guess.every(x=>x===null||Number.isInteger(x)&&x>=0&&x<6)&&Array.isArray(s.history)&&s.history.length<=8&&s.history.every(x=>bounded(x.guess,5)&&x.guess.length===s.secret.length&&Number.isInteger(x.exact)&&Number.isInteger(x.other));
 if(id==='pipes')return s.n===[3,4,5][s.level]&&bounded(s.tiles)&&bounded(s.solution)&&s.tiles.length===s.n*s.n&&s.solution.length===s.tiles.length&&Number.isFinite(s.moves)&&Number.isFinite(s.hints);
 if(id==='mental-math')return s.round<10&&Array.isArray(s.questions)&&s.questions.length===10&&s.questions.every(x=>Number.isFinite(x.a)&&Number.isFinite(x.b)&&Number.isFinite(x.answer)&&['+','−','×'].includes(x.op)&&bounded(x.choices,1000));
 return false;
}
let saved=load().sessions[id];if(!safeSession(saved))saved=null;
const isDone=()=>Boolean(g.outcome)||(id==='matching-pairs'&&g.matched.length===g.cards.length)||(id==='pipes'&&pipeSolved(g.tiles,g.n));
const settleDelay=()=>id==='word-guess'?(g.outcome==='loss'?2000:1200):id==='n-back'?800:id==='connect-four'?1100:id==='minesweeper'?(g.outcome==='win'?1400:1300):id==='matching-pairs'?1100:id==='pipes'?1300:1000;
function start(){stopTimers();g={...newGame(id,level,daily?`${day}:${id}`:`${Date.now()}:${Math.random()}`),daily,day,streak:0,marks:[]};saved=null;area.innerHTML='';persist();sfx.click();render();}
function finish(won=true){
 stopTimers();g.status='finished';g.won=won;g.score=finishScore(g);
 const previous=load().records[`${id}:${g.level}`];g.previousBest=previous?.best||0;g.previousPlayed=previous?.played||0;
 record(load(),g);saved=null;updateBest();render();area.querySelector('h2')?.focus({preventScroll:true});
 if(won||g.score>g.previousBest){sfx.win();buzz([30,40,30]);}else sfx.lose();
}
function scheduleAdvance(){if(g?.feedback?.right&&!g.paused)later(()=>{if(g?.feedback?.right&&!g.paused&&g.status==='playing')next();},1400);}
function feedback(right,answer,picked){
 g.correct+=right?1:0;g.streak=right?(g.streak||0)+1:0;g.marks=[...(g.marks||[]),right];g.feedback={right,answer,picked};
 if(g.phase)g.phase='feedback';persist();render();
 if(right){sfx.good();buzz(14);burst(area.querySelector('.is-right,.is-answer'),{n:8});scheduleAdvance();}
 else{sfx.bad();buzz(60);area.querySelector('[data-action=next]')?.focus({preventScroll:true});}
}
function next(){stopTimers();g.round++;g.feedback=null;if(g.round===(id==='mental-math'?10:5)){finish(g.correct===(id==='mental-math'?10:5));return;}if(id==='what-changed')g.phase='study';if(id==='sequence-memory'){g.phase='watch';g.input=[];}if(id==='pattern-recall'){g.phase='show';g.input=[];}persist();sfx.click();render();}
function pause(){if(!g||g.status!=='playing'||g.paused||isDone())return;g.paused=true;stopTimers();if(id==='sequence-memory'&&g.phase==='input'){g.phase='watch';g.input=[];}if(id==='pattern-recall'&&g.phase!=='feedback'){g.phase='show';g.input=[];}persist();render();}
function resume(){g.paused=false;if(id==='matching-pairs'&&g.open.length===2)g.open=[];persist();render();scheduleAdvance();}

// ── progress bar ──
function progress(){
 let p=0;
 if(g){
  if(id==='matching-pairs')p=g.matched.length/g.cards.length;
  else if(id==='what-changed'||id==='sequence-memory'||id==='pattern-recall')p=(g.round+(g.feedback?.right?1:0))/5;
  else if(id==='mental-math')p=(g.round+(g.feedback?.right?1:0))/10;
  else if(id==='codebreaker')p=g.history.length/8;
  else if(id==='pipes')p=connectedTiles(g.tiles,g.n).length/g.tiles.length;
  else if(id==='minesweeper')p=g.opened.filter(k=>!g.mines.includes(k)).length/(36-g.mineCount);
  else if(id==='sea-battle')p=sunkShips(g.enemyFleet,g.shots)/3;
  else if(id==='connect-four')p=g.moves/42;
  else if(id==='reversi')p=g.board.filter(Boolean).length/36;
  else if(id==='merge')p=mergeProgress(g);
  else if(id==='nonogram')p=nonoProgress(g);
  else if(id==='peg-solitaire')p=pegProgress(g);
  else if(id==='n-back')p=nbackProgress(g);
  else if(id==='water-sort')p=waterProgress(g);
  else if(id==='hanoi')p=hanoiProgress(g);
  else if(id==='takuzu')p=takuzuProgress(g);
  else if(id==='mancala')p=mcProgress(g);
  else if(id==='sokoban')p=skProgress(g);
  else if(id==='kenken')p=sudokuProgress(g);
  else if(id==='gomoku')p=gmProgress(g);
  else if(id==='golf-solitaire')p=gfProgress(g);
  else if(id==='hashi')p=hashiProgress(g);
  else if(id==='number-trails')p=ntProgress(g);
  else if(id==='word-guess')p=g.guesses.length/g.tries;
  else if(id==='checkers')p=1-g.board.filter(v=>v&&v.toLowerCase()==='o').length/12;
  else if(id==='dots-boxes')p=g.boxes.filter(Boolean).length/g.boxes.length;
  else if(id==='crazy-eights')p=1-g.hands.X.length/10;
  else if(id==='lights-out')p=lightsProgress(g);
  else if(id==='slide-puzzle')p=slideProgress(g);
  else if(id==='colour-flood')p=floodProgress(g);
  else if(id==='sudoku')p=sudokuProgress(g);
  else p=g.moves/9;
  if(g.status==='finished'&&g.won)p=1;
 }
 bar.style.width=Math.min(100,p*100)+'%';
}

// ── markup ──
function stats(){
 const chip=g.streak>=2?`<span class="streak">🔥 ${t.streak.replace('{n}',g.streak)}</span>`:'';
 if(classicIds.includes(id))return classicStats(g,t);
 if(id==='merge')return mergeStats(g,t);
 if(id==='nonogram')return nonoStats(g,t);
 if(id==='peg-solitaire')return pegStats(g,t);
 if(id==='n-back')return nbackStats(g,t);
 if(id==='water-sort')return waterStats(g,t);
 if(id==='hanoi')return hanoiStats(g,t);
 if(id==='takuzu')return takuzuStats(g,t);
 if(id==='sokoban')return skStats(g,t);
 if(id==='kenken')return sudokuStats(g,t);
 if(id==='golf-solitaire')return gfStats(g,t);
 if(id==='hashi')return hashiStats(g,t);
 if(id==='number-trails')return ntStats(g,t);
 if(id==='word-guess')return wordStats(g,t);
 if(id==='lights-out')return lightsStats(g,t);
 if(id==='slide-puzzle')return slideStats(g,t);
 if(id==='colour-flood')return floodStats(g,t);
 if(id==='sudoku')return sudokuStats(g,t);
 if(id==='matching-pairs')return `<span>${t.moves}: <strong>${g.moves}</strong></span><span><strong>${g.matched.length/2}</strong> / ${g.cards.length/2}</span>${chip}`;
 if(id==='pipes')return `<span>${t.moves}: <strong>${g.moves}</strong></span><span>${t.hints}: <strong>${g.hints}</strong></span>`;
 if(id==='codebreaker')return `<span>${t.guess}: <strong>${g.history.length} / 8</strong></span>`;
 return `<span>${t.challenge}: <strong>${g.round+1} / ${id==='mental-math'?10:5}</strong></span><span>${t.correct}: <strong>${g.correct}</strong></span>${chip}`;
}
function dots(total){return `<div class="round-dots" aria-hidden="true">${Array.from({length:total},(_,k)=>{const m=(g.marks||[])[k];return `<i class="${m===true?'ok':m===false?'no':k===g.round?'now':''}"></i>`;}).join('')}</div>`;}
function cardHTML(v,k){
 const m=g.matched.includes(k),up=m||g.open.includes(k);
 return `<button type="button" class="card ${up?'up':''} ${m?'match':''}" style="--i:${k}" data-action="pick" data-value="${k}" data-focus="pick-${k}" aria-label="${up?t.symbols[v]:`${t.hidden} ${k+1}`}" aria-disabled="${up}"><span class="in" aria-hidden="true"><span class="face back"></span><span class="face front">${icon(v)}</span></span>${m?'<i class="ring"></i>':''}</button>`;
}
function patchPairs(){
 area.querySelectorAll('.card').forEach(el=>{
  const k=Number(el.dataset.value),v=g.cards[k],m=g.matched.includes(k),up=m||g.open.includes(k);
  el.classList.toggle('up',up);el.classList.remove('wrong');
  if(m&&!el.classList.contains('match')){el.classList.add('match');el.insertAdjacentHTML('beforeend','<i class="ring"></i>');}
  el.setAttribute('aria-label',up?t.symbols[v]:`${t.hidden} ${k+1}`);el.setAttribute('aria-disabled',String(up));
 });
 area.querySelector('.readout').innerHTML=stats();
}
function mathBody(){
 const q=g.questions[g.round],f=g.feedback;
 return `${dots(10)}<div class="math-card ${f?'static':''}"><p class="math-equation" aria-label="${q.a} ${q.op} ${q.b}">${q.a} ${q.op} ${q.b} <span aria-hidden="true">= ${f?q.answer:'?'}</span></p></div><div class="math-answers ${f?'static':''}">${q.choices.map((v,k)=>`<button type="button" style="--i:${k}" class="${f?(v===q.answer?'is-right':v===f.picked?'is-wrong':''):''}" data-action="pick" data-value="${v}" data-focus="pick-${k}" ${f?'disabled':''}><kbd aria-hidden="true">${k+1}</kbd>${v}</button>`).join('')}</div>`;
}
function codeBody(){
 const n=g.secret.length;
 const clueMarkup=(h,fresh)=>{if(!h.exact&&!h.other)return `<span class="code-clues none" aria-label="${h.exact} ${t.placed}, ${h.other} ${t.misplaced}">—</span>`;let k=0;const dot=c=>`<i class="${c}" style="--k:${k++}"></i>`;return `<span class="code-clues" aria-label="${h.exact} ${t.placed}, ${h.other} ${t.misplaced}">${Array.from({length:h.exact},()=>dot('exact')).join('')}${Array.from({length:h.other},()=>dot('other')).join('')}</span>`;};
 return `<div class="code-board" style="--length:${n}">${g.history.map((h,k)=>`<div class="code-row ${lastPick===-2&&k===g.history.length-1?'fresh':''}"><span class="code-number">${k+1}</span><div class="code-pegs">${h.guess.map(v=>`<span class="code-peg" role="img" aria-label="${t.symbols[sym[v]]}">${icon(sym[v])}</span>`).join('')}</div>${clueMarkup(h)}</div>`).join('')}<div class="code-row"><span class="code-number">${g.history.length+1}</span><div class="code-pegs">${g.guess.map((v,k)=>`<button type="button" class="code-peg ${k===lastPick&&v!==null?'filled':''}" data-action="position" data-value="${k}" data-focus="position-${k}" aria-current="${g.position===k}" aria-label="${t.position} ${k+1}: ${v===null?'—':t.symbols[sym[v]]}">${v===null?'<span>·</span>':icon(sym[v])}</button>`).join('')}</div><span class="code-clues"></span></div></div><p class="code-legend"><span><i class="exact"></i>${t.placed}</span><span><i class="other"></i>${t.misplaced}</span></p><div class="code-palette" role="group" aria-label="${t.select}">${sym.map((v,k)=>`<button type="button" data-action="symbol" data-value="${k}" data-focus="symbol-${k}" aria-label="${t.symbols[v]}">${icon(v)}<kbd aria-hidden="true">${k+1}</kbd></button>`).join('')}</div>`;
}
function render(){
 const focus=document.activeElement?.dataset?.focus;
 const locked=daily;
 radios.forEach(r=>{r.disabled=locked;});seg.classList.toggle('is-locked',locked);setLevelUI();updateBest();progress();
 if(!g){
  const played=load().records[`${id}:${level}`]?.played||0;
  area.innerHTML=`<div class="round-start">${index===0?pairHero():`<span class="start-hero" aria-hidden="true">${HERO[index]}</span>`}<h2>${t.readyTitle}</h2><p>${t.desc[index]}</p><div class="start-actions">${saved?button(t.resumeSaved,'restore','button invite-play'):''}${button(daily?t.dailyPlay:t.start,'start',saved?'button secondary':'button invite-play')}</div><p class="start-note">${t.readyNotes[played%t.readyNotes.length]}</p></div>`;return;
 }
 if(g.paused){area.innerHTML=`<div class="intro-game"><h2 tabindex="-1">${t.paused}</h2><p>${canSave()?t.pausedText:t.saveUnavailable}</p><div class="intro-actions">${button(t.resume,'resume','button invite-play')}${id==='number-trails'&&!daily&&g.cleared?button(t.ntStop,'nt-stop','button secondary'):''}${button(t.reset,'reset','button secondary')}</div></div>`;if(document.querySelector('.game-help')?.open)document.querySelector('.game-help summary').focus({preventScroll:true});else area.querySelector('button').focus({preventScroll:true});return;}
 if(g.status==='finished'){renderResult();return;}
 const done=isDone();
 if(id==='matching-pairs'&&area.querySelector('.pairs-board')){patchPairs();if(done&&!finishing){finishing=true;later(()=>finish(true),settleDelay());}return;}
 let body='';
 if(id==='mental-math'){
  body=mathBody();
 }else if(g.feedback){
  const f=g.feedback;
  if(id==='what-changed'){const trial=g.trials[g.round];body=`<p class="game-message" role="status">${f.right?t.right:t.wrong}</p><div class="board question-board static" style="--cols:${g.level===0?2:3};--bw:${g.level===0?340:g.level===1?460:480}px">${trial.after.map((v,k)=>`<div class="cell ${v===f.answer?'is-answer':k===f.picked&&!f.right?'is-picked-wrong':''}" role="img" aria-label="${t.symbols[v]}">${icon(v)}</div>`).join('')}</div>`;}
  else if(id==='pattern-recall')body=`<p class="game-message" role="status">${f.right?t.right:t.wrong}</p>${patternBoard(g,t)}`;
  else body=`<p class="game-message" role="status">${f.right?t.right:t.wrong}</p><div class="board sequence-board">${[0,1,2,3].map(k=>sequencePad(k,true,`${t.padNames[k]}, ${k+1}`)).join('')}</div><div class="sequence-steps" aria-hidden="true">${g.sequences[g.round].map(()=>'<span class="done"></span>').join('')}</div>`;
  body=dots(5)+body;
 }
 else if(classicIds.includes(id)){body=classicBoard(g,t);}
 else if(id==='merge'){body=mergeBoard(g,t);}
 else if(id==='nonogram'){body=nonoBoard(g,t);}
 else if(id==='peg-solitaire'){body=pegBoard(g,t);}
 else if(id==='n-back'){body=nbackBoard(g,t,icon);}
 else if(id==='water-sort'){body=waterBoard(g,t);}
 else if(id==='hanoi'){body=hanoiBoard(g,t);}
 else if(id==='takuzu'){body=takuzuBoard(g,t);}
 else if(id==='sokoban'){body=skBoard(g,t);}
 else if(id==='kenken'){body=kkBoard(g,t);}
 else if(id==='golf-solitaire'){body=gfBoard(g,t);}
 else if(id==='hashi'){body=hashiBoard(g,t);}
 else if(id==='number-trails'){body=ntBoard(g,t);}
 else if(id==='word-guess'){body=wordBoard(g,t,lang);}
 else if(id==='lights-out'){body=lightsBoard(g,t);}
 else if(id==='slide-puzzle'){body=slideBoard(g,t);}
 else if(id==='colour-flood'){body=floodBoard(g,t);}
 else if(id==='pattern-recall'){body=`${dots(5)}<p class="game-message" role="status">${g.phase==='show'?t.patternShow:t.patternInput}</p>${patternBoard(g,t)}`;}
 else if(id==='sudoku'){body=sudokuBoard(g,t);}
 else if(id==='matching-pairs'){body=`<div class="board pairs-board" style="--cols:${[4,4,5][g.level]};--bw:${[440,520,640][g.level]}px">${g.cards.map((v,k)=>cardHTML(v,k)).join('')}</div>`;}
 else if(id==='what-changed'){
  const trial=g.trials[g.round],study=g.phase==='study';
  body=`${dots(5)}<p class="game-message" role="status">${study?t.study:t.newPicture}</p><div class="board question-board ${study?'':'selecting shuffled'}" style="--cols:${g.level===0?2:3};--bw:${g.level===0?340:g.level===1?460:480}px">${(study?trial.before:trial.after).map((v,k)=>study?`<div class="cell" style="--i:${k}" role="img" aria-label="${t.symbols[v]}">${icon(v)}</div>`:cell(v,k)).join('')}</div>`;
 }else if(id==='sequence-memory'){
  const watching=g.phase==='watch';
  body=`${dots(5)}<p class="game-message" role="status">${watching?t.watch:t.repeat}</p><div class="board sequence-board">${[0,1,2,3].map(k=>sequencePad(k,watching,`${t.padNames[k]}, ${k+1}`)).join('')}</div><div class="sequence-steps" aria-label="${g.input.length} / ${g.sequences[g.round].length}">${g.sequences[g.round].map((_,k)=>`<span class="${k<g.input.length?'done':''}"></span>`).join('')}</div>`;
 }else if(id==='codebreaker'){body=codeBody();}
 else if(id==='pipes'){
  const reached=connectedTiles(g.tiles,g.n);
  body=`<div class="board pipe-board ${g.moves+g.hints===0?'fresh':''} ${done?'solved':''}" style="--cols:${g.n};--bw:${g.n*104}px">${g.tiles.map((mask,k)=>`<button type="button" style="--i:${k}" class="cell pipe-tile ${reached.includes(k)?'reached':''} ${k===0?'source':''} ${k===lastPick?'spin':''}" data-action="pick" data-value="${k}" data-focus="pick-${k}" aria-label="${t.tile} ${Math.floor(k/g.n)+1}, ${k%g.n+1}${reached.includes(k)?', '+t.connected:''}">${pipe(mask,k===0)}</button>`).join('')}</div>`;
 }
 const studying=id==='what-changed'&&g.phase==='study'&&!g.feedback;
 const primary=done?'':id==='number-trails'?ntPrimary():studying?button(t.studyReady,'ready','button invite-play'):id==='codebreaker'?button(t.clear,'clear','button secondary')+button(t.check,'check','button',g.guess.includes(null)?'disabled':''):id==='pipes'?button(t.hint,'hint','button secondary'):id==='sudoku'||id==='kenken'?button(t.hint,'hint','button secondary'):['peg-solitaire','water-sort','hanoi','sokoban','golf-solitaire','hashi'].includes(id)?button(t.undo,'undo','button secondary',g.history.length?'':'disabled'):'';
 area.innerHTML=`<div class="readout">${stats()}</div>${body}<div class="action-row">${studying||done?'':button(t.pause,'pause','button secondary')}${primary}</div>${!canSave()?`<p class="save-warning">${t.saveUnavailable}</p>`:''}${g.feedback?feedbackBox():''}`;
 if(focus){const target=area.querySelector(`[data-focus="${focus}"]`);(target&&!target.disabled?target:area.querySelector('[data-action=pick]:not(:disabled)'))?.focus({preventScroll:true});}
 lastPick=-1;
 scheduleComputer();
 if(done&&!finishing){finishing=true;later(()=>finish(outcomeIds.includes(id)?g.outcome==='win':true),settleDelay());}
 if(id==='number-trails'&&g.phase==='clear'&&!done&&!finishing){finishing=true;later(()=>{finishing=false;ntAdvance(g);persist();render();if(!g.outcome)area.querySelector('[data-action=pick]')?.focus({preventScroll:true});},1300);}
 if(id==='sequence-memory'&&g.phase==='watch'&&!g.feedback&&!playingSequence)playSequence();
 if(id==='pattern-recall'&&g.phase==='show'&&!g.feedback&&!playingSequence)playPattern();
}
function feedbackBox(){const f=g.feedback;return `<div class="feedback-overlay ${f.right?'good':'bad'}"><div class="feedback-box ${f.right?'good':'bad'}" role="status"><h2>${f.right?'✓ '+t.right:'× '+t.wrong}</h2>${id==='mental-math'&&!f.right?`<p>${t.answer}: <strong>${f.answer}</strong></p>`:''}<p>${f.right?t.autoNext:t.review}</p>${f.right?'':button(t.next,'next','button invite-play')}</div></div>`;}
function renderResult(){
 const mood=encouragement(g,t,lang),heading=id==='number-trails'?(daily&&g.won?t.solved:t.finish):puzzleIds.includes(id)&&id!=='sudoku'?(g.outcome==='win'?(id==='merge'?t.youWin:id==='n-back'?t.finish:t.solved):t.finish):classicIds.includes(id)?(g.outcome==='win'?t.youWin:g.outcome==='draw'?t.draw:t.youLose):g.won&&(id==='pipes'||id==='codebreaker'||id==='sudoku')?t.solved:t.finish;
 const detail=id==='number-trails'?`${t.ntBoards}: ${g.cleared} · ${t.ntForm}: ${g.form}`:id==='word-guess'?`${t.guess}: ${g.guesses.length} / ${g.tries}`:id==='n-back'?`${t.correct}: ${g.correct} / ${g.seq.length-g.n}`:id==='matching-pairs'||id==='pipes'||outcomeIds.includes(id)?`${t.moves}: ${g.moves}`:id==='codebreaker'?`${t.guess}: ${g.history.length} / 8`:`${t.correct}: ${g.correct} / ${id==='mental-math'?10:5}`;
 let nextBtn=button(t.again,'start','button play-again invite-play'),strip='';
 if(daily){
  const picks=dailyGames(day),rec=load().daily,done=picks.map(i=>Boolean(rec[`${day}:${ids[i]}`])||ids[i]===id),nx=picks.findIndex((_,k)=>!done[k]);
  strip=`<p class="daily-strip" aria-label="${t.dailyCount.replace('{n}',done.filter(Boolean).length)}">${picks.map((i,k)=>`<span class="${done[k]?'done':''} ${ids[i]===id?'here':''}">${done[k]?'✓ ':''}${t.names[i]}</span>`).join('')}</p>`;
  nextBtn=nx>=0?`<a class="button play-again invite-play" href="/${lang}/${ids[picks[nx]]}/?daily=${day}">${t.dailyNext.replace('{game}',t.names[picks[nx]])} →</a>`:`<a class="button play-again invite-play" href="/${lang}/">${t.dailyCompleteBtn}</a>`;
 }
 area.innerHTML=`${confetti()}<div class="result"><h2 tabindex="-1">${heading}</h2><div class="result-overview"><figure class="result-snapshot" aria-label="${t.finishedView}"><div class="snapshot-art" inert aria-hidden="true">${finalBoard(g,t)}</div><figcaption>${t.finishedView}</figcaption></figure><div class="score-summary"><span class="result-label">${t.roundScore}</span><div class="result-score">${g.score.toLocaleString(lang)}</div><span class="score-unit">${t.pointsLabel}</span><p class="result-detail">${detail}</p></div></div><p class="result-encouragement" role="status">${mood.message}</p>${daily?'':`<p class="result-invite">${mood.invite}</p>`}${strip}</div><div class="result-actions"><div class="result-secondary">${button(t.share,'share','button secondary')}${button(t.randomGame,'random','button secondary')}</div>${nextBtn}</div>${!canSave()?`<p class="save-warning">${t.saveUnavailable}</p>`:''}`;
 countUp(area.querySelector('.result-score'),g.score,900,lang);
 later(()=>{if(g?.status==='finished'){const c=document.createElement('div');c.innerHTML=confetti();area.append(c.firstChild);}},1700);
 later(()=>area.querySelectorAll('.confetti').forEach(c=>c.remove()),9000);
}
function shareUrl(){const url=new URL(`/${lang}/${id}/`,location.origin);if(daily)url.searchParams.set('daily',g?.day||day);return url.href;}
async function share(){
 const url=shareUrl(),text=id==='number-trails'&&g?ntShare(g,t,t.names[index]):'',data={title:`${t.names[index]} · Biuno`,url,...(text?{text}:{})};
 if(navigator.share){try{await navigator.share(data);return;}catch(e){if(e.name==='AbortError')return;}}
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text?`${text}\n${url}`:url);notify(text?t.ntCopied:t.copied);return;}}catch{}
 const dialog=document.createElement('dialog');dialog.className='share-dialog';
 const title=document.createElement('h2');title.textContent=t.share;
 const label=document.createElement('label');label.textContent=t.shareHelp;
 const input=document.createElement('input');input.value=url;input.readOnly=true;label.append(input);
 const close=document.createElement('button');close.className='button';close.textContent=t.close;close.onclick=()=>dialog.close();
 dialog.append(title,label,close);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});dialog.showModal();input.select();
}
function playSequence(){
 playingSequence=true;const seq=g.sequences[g.round],step=[1100,900,760][g.level];
 seq.forEach((v,i)=>{
  later(()=>{area.querySelector(`[data-value="${v}"]`)?.classList.add('flash');sfx.pad(v);},650+i*step);
  later(()=>{area.querySelector(`[data-value="${v}"]`)?.classList.remove('flash');},650+i*step+step*.62);
 });
 later(()=>{playingSequence=false;g.phase='input';g.input=[];persist();render();area.querySelector('[data-action=pick]')?.focus({preventScroll:true});},650+seq.length*step);
}
function playPattern(){
 playingSequence=true;const pat=g.rounds[g.round],dur=1000+pat.length*380;
 later(()=>{pat.forEach(k=>area.querySelector(`.pr-cell[data-value="${k}"]`)?.classList.add('lit'));sfx.pad(0);},750);
 later(()=>{area.querySelectorAll('.pr-cell.lit').forEach(el=>el.classList.remove('lit'));},750+dur);
 later(()=>{playingSequence=false;g.phase='input';g.input=[];persist();render();sfx.click();},750+dur+350);
}
function afterShot(side){
 const s=g.lastShot;if(!s)return;
 if(s.sunk){sfx.sunk();buzz([40,30,60]);}else if(s.hit){sfx.hit();buzz(35);}else sfx.splash();
 const el=area.querySelector(`.sea-board:${side==='X'?'first':'last'}-child .new-cell`)||area.querySelector('.new-cell');
 if(s.hit)burst(el,{n:s.sunk?14:7,items:['🔥','💥','✨']});
}
function scheduleComputer(){
 if(!g||g.status!=='playing'||g.paused||g.turn!=='O'||!['sea-battle','tic-tac-toe','connect-four','reversi','checkers','dots-boxes','crazy-eights','mancala','gomoku'].includes(id)||botScheduled)return;
 botScheduled=true;
 later(()=>{
  botScheduled=false;const random=rng(`${g.seed}:bot:${g.moves}:${id==='crazy-eights'?g.hands.O.length+':'+g.stock.length:''}`);
  if(id==='tic-tac-toe'){ticMove(g,ticComputer(g.board,g.level,random),'O');sfx.place('O');}
  else if(id==='connect-four'){c4Drop(g,c4Computer(g.board,g.level,random),'O');sfx.place('O');}
  else if(id==='reversi'){revMove(g,revComputer(g.board,g.level,random),'O');sfx.flip();}
  else if(id==='checkers'){const m=ckComputer(g.board,g.level,random);if(m)ckPlay(g,m,'O');sfx.place('O');}
  else if(id==='gomoku'){gmMove(g,gmComputer(g.board,g.level,random),'O');sfx.place('O');}
  else if(id==='mancala'){mcPlay(g,mcComputer(g,g.level,random),'O');g.note==='capture'?sfx.match():sfx.place('O');}
  else if(id==='dots-boxes'){dbPlay(g,dbComputer(g,g.level,random),'O');g.scored.length?sfx.match():sfx.place('O');}
  else if(id==='crazy-eights'){const m=ceComputer(g,g.level,random);if(m.draw)ceDraw(g,'O',rng(`${g.seed}:od:${g.stock.length}`));else cePlay(g,'O',m.card,m.suit);sfx.flip();}
  else navalShot(g,navalComputer(g,g.level,random),'O');
  persist();render();
  if(g.outcome&&['connect-four','reversi','gomoku'].includes(id)){burst(area.querySelector('.win-disc,.gm-cell.win'),{n:8});if(g.outcome==='loss')buzz(40);}
  if(id==='sea-battle')afterShot('O');
  if(g.outcome&&id==='tic-tac-toe'&&g.outcome==='loss')buzz(40);
 },id==='sea-battle'?750:600);
}
function minesFx(){
 if(g.outcome==='loss'){sfx.boom();buzz([80,40,120]);const grid=area.querySelector('.mine-grid');grid?.classList.add('board-shake');burst(area.querySelector('.boom'),{n:12,items:['💥','🔥','✨']});}
 else if(g.outcome==='win'){sfx.win();burst(area.querySelector('.mine-grid'),{n:16,items:['✨','⭐','🎉'],spread:140});}
 else{sfx.reveal();buzz(8);}
}
function pick(k){
 if(!g||g.paused||g.feedback||g.status!=='playing'||isDone())return;
 if(classicIds.includes(id)){
  if(id==='minesweeper'){
   if(g.tool==='flag'){flagMine(g,k);g.lastFlag=k;sfx.flag();buzz(14);}
   else{g.lastFlag=-1;revealMine(g,k,rng(g.seed));persist();render();minesFx();return;}
  }else if(id==='tic-tac-toe'){ticMove(g,k,'X');sfx.place('X');buzz(10);if(g.outcome){persist();render();burst(area.querySelector('.winning-cell'),{n:10});if(g.outcome==='win')sfx.win();return;}}
  else if(id==='connect-four'){c4Drop(g,k,'X');sfx.place('X');buzz(10);persist();render();if(g.outcome==='win'){sfx.win();burst(area.querySelector('.win-disc'),{n:12});}return;}
  else if(id==='reversi'){revMove(g,k,'X');sfx.place('X');buzz(10);persist();render();if(g.flipped?.length)later(()=>sfx.flip(),90);if(g.outcome==='win')sfx.win();return;}
  else if(id==='gomoku'){if(!gmMove(g,k,'X'))return;sfx.place('X');buzz(10);persist();render();if(g.outcome==='win'){sfx.win();burst(area.querySelector('.gm-cell.win'),{n:12});}return;}
  else if(id==='mancala'){if(g.turn!=='X'||!mcPlay(g,k,'X'))return;g.note==='capture'?sfx.match():sfx.place('X');buzz(8);persist();render();if(g.note==='capture')burst(area.querySelector('.mc-store.mine'),{n:8});if(g.outcome==='win')sfx.win();return;}
  else if(id==='checkers'){const r=ckClick(g,k);if(!r.ok){if(g.sel>=0){g.sel=-1;persist();render();}return;}persist();render();if(r.moved){sfx.place('X');buzz(10);if(r.caps){sfx.match();burst(area.querySelector('.ck-piece.land'),{n:6});}if(g.outcome==='win')sfx.win();}else sfx.tap();return;}
  else if(id==='dots-boxes'){if(!dbPlay(g,k,'X'))return;persist();render();if(g.scored.length){sfx.match();buzz(12);burst(area.querySelector('.db-box.pop'),{n:7});}else sfx.tap();if(g.outcome==='win')sfx.win();return;}
  else if(id==='crazy-eights'){if(g.turn!=='X'||g.choosing||!cePlayable(g,k))return;if(ceIs8(k)){g.choosing=true;g.pending=k;sfx.tap();persist();render();return;}cePlay(g,'X',k);sfx.place('X');buzz(8);persist();render();if(g.outcome==='win')sfx.win();return;}
  else{navalShot(g,k,'X');persist();render();afterShot('X');return;}
 }else if(id==='matching-pairs'){
  if(g.open.length===2||g.matched.includes(k)||g.open.includes(k)||k>=g.cards.length)return;
  lastPick=k;g.open.push(k);sfx.flip();buzz(8);
  if(g.open.length===2){
   g.moves++;const[a,b]=g.open;
   if(g.cards[a]===g.cards[b]){
    g.matched.push(a,b);g.open=[];g.streak=(g.streak||0)+1;
    persist();render();
    later(()=>{sfx.match();buzz([10,30,10]);[a,b].forEach(i=>burst(area.querySelector(`[data-value="${i}"]`),{n:6}));},430);
    return;
   }
   g.streak=0;
   later(()=>{[a,b].forEach(i=>area.querySelector(`[data-value="${i}"]`)?.classList.add('wrong'));sfx.miss();buzz(30);},520);
   later(()=>{g.open=[];persist();render();},1150);
  }
 }
 else if(id==='nonogram'){nonoPaint(k);return;}
 else if(id==='peg-solitaire'){const r=pegClick(g,k);if(!r.ok){if(g.sel>=0){g.sel=-1;persist();render();}return;}persist();render();if(r.moved){sfx.match();buzz(10);burst(area.querySelector('.pg-hole.land'),{n:6});if(g.outcome==='win')sfx.win();}else sfx.tap();return;}
 else if(id==='water-sort'){const r=waterClick(g,k);if(!r.ok){if(g.sel>=0){g.sel=-1;persist();render();}return;}persist();render();if(r.moved){sfx.connect();buzz(10);burst(area.querySelector('.ws-tube.poured'),{n:6});if(g.outcome==='win'){sfx.win();burst(area.querySelector('.ws-board'),{n:16,items:['✨','⭐','💧'],spread:140});}else if(g.outcome==='loss')sfx.lose();}else sfx.tap();return;}
 else if(id==='hanoi'){const r=hanoiClick(g,k);if(!r.ok){sfx.bad();return;}persist();render();if(r.moved){sfx.rotate();buzz(8);if(g.outcome==='win'){sfx.win();burst(area.querySelector('.hn-board'),{n:16,items:['✨','⭐','🎉'],spread:140});}}else if(r.bad){sfx.bad();buzz(30);}else sfx.tap();return;}
 else if(id==='sokoban'){const r=skClick(g,k);if(!r.ok){if(r.bad){sfx.bad();buzz(20);}return;}persist();render();r.pushed?sfx.rotate():sfx.tap();buzz(6);if(g.outcome==='win'){sfx.win();burst(area.querySelector('.sk-board'),{n:16,items:['✨','⭐','📦'],spread:150});}return;}
 else if(id==='golf-solitaire'){if(!gfPlay(g,k)){sfx.bad();return;}persist();render();sfx.flip();buzz(8);if(g.outcome==='win'){sfx.win();burst(area.querySelector('.gf-board'),{n:16,items:['✨','⭐','⛳'],spread:150});}else if(g.outcome==='loss')sfx.lose();return;}
 else if(id==='hashi'){const r=hashiClick(g,k);if(!r.ok){if(r.bad){sfx.bad();buzz(30);}return;}persist();render();if(r.moved){sfx.connect();buzz(8);if(g.outcome==='win'){sfx.win();burst(area.querySelector('.hs-board'),{n:16,items:['✨','⭐','🌉'],spread:150});}}else sfx.tap();return;}
 else if(id==='number-trails'){ntPick(k);return;}
 else if(id==='takuzu'){if(!takuzuSet(g,k,(g.cells[k]+1)%3))return;sfx.tap();buzz(5);persist();render();if(g.outcome==='win'){sfx.win();burst(area.querySelector('.tk-board'),{n:16,items:['✨','⭐','🎉'],spread:150});}return;}
 else if(id==='lights-out'){lightsPress(g,k);sfx.tap();buzz(8);persist();render();if(g.outcome){sfx.win();burst(area.querySelector('.lo-board'),{n:14,items:['✨','⭐','💡'],spread:140});}return;}
 else if(id==='slide-puzzle'){if(!slideMove(g,k))return;sfx.rotate();buzz(8);persist();render();if(g.outcome){sfx.win();burst(area.querySelector('.sp-board'),{n:14,items:['✨','⭐','🎉'],spread:140});}return;}
 else if(id==='colour-flood'){if(!floodPlay(g,k))return;sfx.connect();buzz(10);persist();render();if(g.outcome==='win'){sfx.win();burst(area.querySelector('.fl-board'),{n:16,items:['✨','⭐','🎉'],spread:150});}else if(g.outcome==='loss')sfx.lose();return;}
 else if(id==='pattern-recall'){if(g.phase!=='input')return;const pat=g.rounds[g.round];if(g.input.includes(k))return;g.input.push(k);if(!pat.includes(k)){feedback(false,null,k);return;}sfx.good();buzz(8);if(pat.every(c=>g.input.includes(c))){feedback(true,null,k);return;}persist();render();return;}
 else if(id==='what-changed'&&g.phase==='answer'){feedback(g.trials[g.round].after[k]===g.trials[g.round].answer,g.trials[g.round].answer,k);return;}
 else if(id==='sequence-memory'&&g.phase==='input'){
  const seq=g.sequences[g.round];g.input.push(k);
  if(k!==seq[g.input.length-1]){feedback(false,null);return;}
  if(g.input.length===seq.length){sfx.pad(k);feedback(true,null);return;}
  sfx.pad(k);buzz(8);
 }else if(id==='mental-math'){feedback(k===g.questions[g.round].answer,g.questions[g.round].answer,k);return;}
 else if(id==='pipes'){
  const before=connectedTiles(g.tiles,g.n).length;
  g.tiles[k]=rotate(g.tiles[k]);g.moves++;lastPick=k;sfx.rotate();buzz(6);
  persist();render();
  if(connectedTiles(g.tiles,g.n).length>before)later(()=>sfx.connect(),120);
  return;
 }
 persist();render();
 if(id==='sequence-memory'&&g.phase==='input'){const pad=area.querySelector(`[data-value="${k}"]`);pad?.classList.add('flash');later(()=>pad?.classList.remove('flash'),200);}
}
function doSlide(dir){
 if(!g||g.status!=='playing'||g.paused||g.feedback||isDone())return;
 const before=Math.max(...g.board);
 if(!mergeSlide(g,dir,rng(`${g.seed}:s:${g.moves}`))){sfx.bad();area.querySelector('.merge-board')?.classList.remove('nudge');void area.offsetWidth;area.querySelector('.merge-board')?.classList.add('nudge');return;}
 persist();render();
 const merged=area.querySelectorAll('.tile.merged');
 if(merged.length){sfx.match();buzz(10);if(Math.max(...g.board)>before)burst(area.querySelector('.tile.merged:last-of-type')||merged[0],{n:6});}else sfx.tap();
 if(g.outcome==='win'){sfx.win();burst(area.querySelector('.merge-board'),{n:18,items:['✨','⭐','🎉'],spread:150});}
}
function doDigit(d){
 if(!g||g.status!=='playing'||g.paused||isDone()||g.sel<0)return;
 const k=g.sel;if(!sudokuPlace(g,d))return;g.lastSet=k;persist();render();
 if(g.outcome==='win'){sfx.win();burst(area.querySelector('.sd-board,.kk-board'),{n:16,items:['✨','⭐','🎉'],spread:150});}else d?sfx.tap():sfx.click();buzz(6);
}
function nonoPaint(k,val){
 if(!g||g.status!=='playing'||g.paused||isDone())return false;
 const v=val!==undefined?val:g.tool==='mark'?(g.cells[k]===2?0:2):(g.cells[k]===1?0:1);
 if(!nonoSet(g,k,v))return false;persist();render();sfx.tap();buzz(5);
 if(g.outcome==='win'){sfx.win();burst(area.querySelector('.ng-board'),{n:16,items:['✨','⭐','🎉'],spread:150});}
 return v;
}
function wordKey(key){
 if(!g||g.status!=='playing'||g.paused||g.outcome)return;
 const secret=fold(wordSecret(g,lang));g.msg='';g.shake=false;
 if(key==='Backspace'){g.cur=g.cur.slice(0,-1);g.reveal=false;sfx.click();}
 else if(key==='Enter'){
  if(g.cur.length<5){g.msg=t.wordShort;g.shake=true;sfx.bad();buzz(30);}
  else{g.guesses.push(g.cur);const hit=g.cur===secret;g.cur='';g.reveal=true;sfx[hit?'good':'tap']();if(hit)g.outcome='win';else if(g.guesses.length>=g.tries)g.outcome='loss';}
 }else if(/^[A-Z]$/.test(key)&&g.cur.length<5){g.cur+=key;g.reveal=false;sfx.tap();}
 else return;
 persist();render();
}
// Number Trails: tap or drag a trail, lock it in, or pay a heart to take one back.
const NOTES=[523,587,659,698,784,880,988,1047];
function ntStep(){const n=g.path.length;tone(NOTES[Math.min(n,8)-1]||523,{dur:.09,type:'triangle',vol:.05});buzz(5);}
function ntPick(k){
 const r=ntTouch(g,k);if(!r)return;
 if(r==='lock'){ntLockIn();return;}
 persist();render();r==='add'?ntStep():sfx.click();
}
function ntLockIn(){
 if(!ntLock(g)){sfx.bad();return;}
 persist();render();buzz([10,20,10]);
 if(g.phase==='clear'){sfx.win();burst(area.querySelector('.nt-board'),{n:14,items:['✨','⭐','👣'],spread:150});}
 else if(g.note==='stuck'){sfx.miss();area.querySelector('.nt-board')?.classList.add('board-shake');}
 else{const f=523*2**(Math.min(12,g.chain)/12);tone(f,{dur:.12,type:'triangle'});tone(f*1.5,{dur:.2,type:'triangle',at:.08});burst(area.querySelector('.nt-targets .fresh'),{n:6,spread:46});}
}
function ntBack(){
 if(!ntRelease(g))return;persist();render();sfx.bad();buzz(50);area.querySelector('.nt-board')?.classList.add('board-shake');
}
function ntPrimary(){return g.sel>=0?button(`${t.ntTakeBack} −♥`,'nt-back'):button(t.ntLockIn,'nt-lock','button',ntMatch(g)<0?'disabled':'');}
// While a finger is down the squares must stay in the page, so a drag updates them in place instead of rendering again.
function ntPatch(){
 const next=document.createElement('div');next.innerHTML=ntBoard(g,t);
 const now=area.querySelectorAll('.nt-cell');next.querySelectorAll('.nt-cell').forEach((c,k)=>{now[k].className=c.className;now[k].setAttribute('aria-pressed',c.getAttribute('aria-pressed'));});
 for(const part of ['.nt-targets','.nt-sum','.nt-grid svg'])area.querySelector(part).innerHTML=next.querySelector(part).innerHTML;
 area.querySelector('[data-action=nt-lock],[data-action=nt-back]').outerHTML=ntPrimary();
}
let trail=null;
// The square under the pointer, ignoring its outer edge so that a drag round a corner does not catch a neighbour.
function ntAt(e){
 const box=area.querySelector('.nt-grid')?.getBoundingClientRect();if(!box)return -1;
 const x=(e.clientX-box.left)/box.width*g.n,y=(e.clientY-box.top)/box.height*g.n,c=Math.floor(x),r=Math.floor(y);
 return c<0||r<0||c>=g.n||r>=g.n||Math.abs(x-c-.5)>.4||Math.abs(y-r-.5)>.4?-1:r*g.n+c;
}
const ntLive=()=>id==='number-trails'&&g?.status==='playing'&&!g.paused&&!isDone()&&g.phase==='play';
area.addEventListener('pointerdown',e=>{
 if(!ntLive()||!e.isPrimary||e.button>0||!e.target.closest('.nt-cell'))return;
 const k=ntAt(e);trail=k<0?null:{from:k,moved:false};
});
addEventListener('pointermove',e=>{
 if(!trail||!e.isPrimary)return;if(!ntLive()){trail=null;return;}
 let changed=false;
 for(const p of [...(e.getCoalescedEvents?.()||[]),e]){
  const k=ntAt(p);if(k<0||(k===trail.from&&!trail.moved))continue;
  if(!trail.moved){trail.moved=true;if(!g.path.includes(trail.from)||g.path.at(-1)!==trail.from){g.path.includes(trail.from)?ntTouch(g,trail.from,true):ntTouch(g,trail.from);changed=true;}}
  const before=g.path.length;ntTouch(g,k,true);if(g.path.length!==before)changed=true;
 }
 if(changed){ntPatch();ntStep();}
});
addEventListener('pointerup',e=>{
 if(!trail||!e.isPrimary)return;const moved=trail.moved;trail=null;if(!moved||!ntLive())return;
 suppressUntil=Date.now()+60;if(ntMatch(g)>=0)ntLockIn();else persist();
});
addEventListener('pointercancel',()=>{trail=null;});
let paint=null;
area.addEventListener('pointerdown',e=>{
 if(id!=='nonogram')return;const b=e.target.closest('.ng-cell');if(!b||b.disabled)return;
 e.preventDefault();const k=Number(b.dataset.value),v=g.tool==='mark'?(g.cells[k]===2?0:2):(g.cells[k]===1?0:1);
 if(nonoPaint(k,v)!==false)paint=v;else paint=null;suppressUntil=Date.now()+400;
});
area.addEventListener('pointermove',e=>{
 if(paint===null||id!=='nonogram'||!(e.buttons&1)&&e.pointerType==='mouse')return;
 const el=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('.ng-cell');if(el&&!el.disabled)nonoPaint(Number(el.dataset.value),paint);
});
['pointerup','pointercancel'].forEach(ev=>addEventListener(ev,()=>{paint=null;}));
let swipe=null;
area.addEventListener('pointerdown',e=>{if(id==='merge'&&e.target.closest('.merge-board'))swipe={x:e.clientX,y:e.clientY};});
area.addEventListener('pointerup',e=>{if(!swipe)return;const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;if(Math.max(Math.abs(dx),Math.abs(dy))<28)return;doSlide(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));});
area.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
 if(Date.now()<suppressUntil){suppressUntil=0;return;}
 const a=b.dataset.action,k=Number(b.dataset.value);
 if(a==='share'){share();return;}
 if(a==='random'){const others=ids.filter(x=>x!==id);location.href=`/${lang}/${others[Math.floor(Math.random()*others.length)]}/`;return;}
 if(a==='start'||a==='reset'){start();return;}
 if(a==='restore'){g=structuredClone(saved);level=g.level;g.paused=false;if(id==='matching-pairs'&&g.open.length===2)g.open=[];if(id==='sequence-memory'&&!g.feedback){g.phase='watch';g.input=[];}if(id==='pattern-recall'&&!g.feedback){g.phase='show';g.input=[];}render();scheduleAdvance();return;}
 if(a==='pause'){pause();return;}
 if(a==='resume'){resume();return;}
 if(a==='next'){next();return;}
 if(a==='nt-stop'){if(g&&ntStop(g)){g.paused=false;finish(g.outcome==='win');}return;}
 if(!g||g.paused||g.status!=='playing')return;
 if(a==='nt-lock'){ntLockIn();return;}
 if(a==='nt-back'){ntBack();return;}
 if(a==='mine-tool'){g.tool=b.dataset.tool;sfx.click();persist();render();return;}
 if(a==='pick'){if(id==='nonogram'&&e.detail>0)return;pick(k);return;}
 if(a==='ready'){g.phase='answer';sfx.click();persist();render();area.querySelector('[data-action=pick]')?.focus({preventScroll:true});return;}
 if(a==='position'){g.position=k;sfx.tap();persist();render();return;}
 if(a==='symbol'){lastPick=g.position;g.guess[g.position]=k;g.position=(g.position+1)%g.secret.length;sfx.tap();buzz(6);persist();render();return;}
 if(a==='clear'){g.guess.fill(null);g.position=0;sfx.click();persist();render();return;}
 if(a==='check'&&!g.guess.includes(null)){
  const f=codeFeedback(g.secret,g.guess);g.history.push({guess:[...g.guess],...f});
  if(f.exact===g.secret.length){finish();return;}
  if(g.history.length===8){finish(false);return;}
  g.guess.fill(null);g.position=0;lastPick=-2;persist();render();
  f.exact?sfx.good():sfx.tap();buzz(12);area.querySelector('[data-action=position]')?.focus({preventScroll:true});return;
 }
 if(a==='draw'&&id==='golf-solitaire'){if(gfDraw(g)){persist();render();sfx.flip();buzz(8);if(g.outcome==='loss')sfx.lose();}return;}
 if(a==='dir'&&id==='sokoban'){const r=skMove(g,k);if(r.ok){persist();render();r.pushed?sfx.rotate():sfx.tap();buzz(6);if(g.outcome==='win'){sfx.win();burst(area.querySelector('.sk-board'),{n:16,items:['✨','⭐','📦'],spread:150});}}else if(r.bad){sfx.bad();buzz(20);}return;}
 if(a==='draw'){if(g.turn!=='X'||g.choosing)return;ceDraw(g,'X',rng(`${g.seed}:d:${g.moves}:${g.stock.length}`));sfx.flip();buzz(8);persist();render();return;}
 if(a==='suit'){if(!g.choosing)return;const c=g.pending;g.choosing=false;cePlay(g,'X',c,k);sfx.place('X');persist();render();if(g.outcome==='win')sfx.win();return;}
 if(a==='undo'){const undo={'peg-solitaire':pegUndo,'water-sort':waterUndo,'hanoi':hanoiUndo,'sokoban':skUndo,'golf-solitaire':gfUndo,'hashi':hashiUndo}[id];if(undo&&undo(g)){sfx.click();persist();render();}return;}
 if(a==='nb'){const right=nbackAnswer(g,b.dataset.value==='1');if(right===true){sfx.good();buzz(8);}else if(right===false){sfx.bad();buzz(40);}else sfx.tap();persist();render();return;}
 if(a==='wkey'){wordKey(b.dataset.value);return;}
 if(a==='slide'){doSlide(b.dataset.dir);return;}
 if(a==='cell'){g.sel=k;g.lastSet=-1;sfx.tap();persist();render();return;}
 if(a==='digit'||a==='erase'){doDigit(a==='erase'?0:k);return;}
 if(a==='hint'&&(id==='sudoku'||id==='kenken')){const k=sudokuHint(g);if(k>=0){g.lastSet=k;sfx.good();persist();render();}return;}
 if(a==='hint'){const k=g.tiles.findIndex((v,i)=>v!==g.solution[i]);if(k>=0){g.tiles[k]=g.solution[k];g.hints++;lastPick=k;sfx.connect();persist();render();}}
});
// Long-press plants a flag on touch screens; right-click does the same with a mouse.
area.addEventListener('pointerdown',e=>{
 if(id!=='minesweeper'||e.pointerType==='mouse')return;
 const b=e.target.closest('.mine-cell[data-action=pick]');if(!b||b.disabled||!g||g.status!=='playing'||g.paused)return;
 clearTimeout(hold);const k=Number(b.dataset.value);
 hold=setTimeout(()=>{hold=null;if(!g||g.status!=='playing'||isDone())return;flagMine(g,k);g.lastFlag=k;suppressUntil=Date.now()+700;sfx.flag();buzz(28);persist();render();},420);
});
['pointerup','pointercancel','pointerleave','pointermove'].forEach(ev=>area.addEventListener(ev,()=>{clearTimeout(hold);hold=null;}));
area.addEventListener('contextmenu',e=>{const b=e.target.closest('[data-action=pick]');if(id==='minesweeper'&&b){e.preventDefault();if(g?.status==='playing'&&!g.paused&&!isDone()){flagMine(g,Number(b.dataset.value));g.lastFlag=Number(b.dataset.value);sfx.flag();persist();render();}}});
radios.forEach(r=>r.addEventListener('change',()=>{if(!r.checked)return;const wasPlaying=Boolean(g&&g.status==='playing');level=Number(r.value);const d=load();d.settings.level=level;save(d);sfx.click();if(wasPlaying)start();else render();}));
soundBtn.addEventListener('click',()=>{setSound(!sound.on);syncSound();sfx.click();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
document.querySelector('.game-help')?.addEventListener('toggle',e=>{if(e.target.open)pause();});
window.addEventListener('pagehide',persist);
window.addEventListener('storage',e=>{if(e.key==='biuno:v1')updateBest();});
document.addEventListener('keydown',e=>{
 if(id==='number-trails'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.repeat&&!e.target.closest?.('select,textarea,dialog')){
  const key=e.key.toLowerCase();
  if(key==='m'){soundBtn.click();return;}
  if(key==='p'&&g?.status==='playing'){g.paused?resume():pause();return;}
  // Restart works from the pause and result screens, so one slip never wipes a running round.
  if(key==='r'&&g&&(g.paused||g.status==='finished')&&!(daily&&g.status==='finished')){start();return;}
 }
 if(e.key==='Escape'&&g?.status==='playing'){e.preventDefault();g.paused?resume():pause();return;}
 if(!g||g.status!=='playing'||g.paused||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,select,textarea'))return;
 if(id==='word-guess'){if(e.key==='Backspace'||(e.key==='Enter'&&e.target.tagName!=='BUTTON')||/^[a-z]$/i.test(e.key)){e.preventDefault();wordKey(e.key.length===1?fold(e.key):e.key);}return;}
 if(id==='n-back'){const yes=['y','m','ArrowRight'].includes(e.key),no=['n','ArrowLeft'].includes(e.key);if(yes||no){e.preventDefault();const bs=area.querySelectorAll('[data-action=nb]');const btn=bs.length===2?bs[yes?1:0]:bs[0];btn?.click();}return;}
 const n=Number(e.key);
 if(['mancala','hanoi','water-sort'].includes(id)&&n>=1&&n<=9){const b=area.querySelector(`[data-focus="pick-${id==='mancala'?n-1:n-1}"]`);if(b&&!b.disabled){e.preventDefault();b.click();}return;}
 if(id==='merge'){const d={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down'}[e.key];if(d){e.preventDefault();doSlide(d);}return;}
 if(id==='slide-puzzle'){const d={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[e.key];if(d){e.preventDefault();if(slideDirMove(g,d)){sfx.rotate();persist();render();if(g.outcome)sfx.win();}}return;}
 if(id==='sokoban'){const d={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3,w:0,d:1,s:2,a:3}[e.key];if(d!==undefined){e.preventDefault();const r=skMove(g,d);if(r.ok){persist();render();r.pushed?sfx.rotate():sfx.tap();if(g.outcome==='win'){sfx.win();burst(area.querySelector('.sk-board'),{n:16,items:['✨','⭐','📦'],spread:150});}}else if(r.bad)sfx.bad();}else if(e.key==='z'||e.key==='u'){area.querySelector('[data-action=undo]')?.click();}return;}
 if(id==='sudoku'||id==='kenken'){const size=g.n;if(n>=1&&n<=size)doDigit(n);else if(['Backspace','Delete','0'].includes(e.key))doDigit(0);else if(e.key.startsWith('Arrow')){e.preventDefault();const cur=g.sel<0?0:g.sel,r=Math.floor(cur/size),c=cur%size,nr=Math.max(0,Math.min(size-1,r+(e.key==='ArrowDown')-(e.key==='ArrowUp'))),nc=Math.max(0,Math.min(size-1,c+(e.key==='ArrowRight')-(e.key==='ArrowLeft')));g.sel=nr*size+nc;g.lastSet=-1;render();area.querySelector(`[data-focus="cell-${g.sel}"]`)?.focus({preventScroll:true});}return;}
 if(id==='number-trails'){
  if(e.key.startsWith('Arrow')){e.preventDefault();const at=document.activeElement?.closest?.('.nt-cell'),cur=at?Number(at.dataset.value):-1,r=Math.floor(cur/g.n),c=cur%g.n,to=cur<0?0:Math.max(0,Math.min(g.n-1,r+(e.key==='ArrowDown')-(e.key==='ArrowUp')))*g.n+Math.max(0,Math.min(g.n-1,c+(e.key==='ArrowRight')-(e.key==='ArrowLeft')));area.querySelector(`[data-focus="pick-${to}"]`)?.focus({preventScroll:true});}
  else if(e.key==='Backspace'&&ntLive()&&g.path.length){e.preventDefault();g.path.pop();persist();render();sfx.click();}
  return;
 }
 if(id==='mental-math'&&n>=1&&n<=4&&!g.feedback){area.querySelectorAll('.math-answers button')[n-1]?.click();}
 else if(id==='sequence-memory'&&n>=1&&n<=4&&g.phase==='input'&&!g.feedback){area.querySelector(`.sequence-pad[data-value="${n-1}"]`)?.click();}
 else if(id==='codebreaker'){if(n>=1&&n<=6)area.querySelectorAll('.code-palette button')[n-1]?.click();else if(e.key==='Backspace')area.querySelector('[data-action=clear]')?.click();else if(e.key==='Enter'&&e.target.tagName!=='BUTTON')area.querySelector('[data-action=check]')?.click();}
});
render();
