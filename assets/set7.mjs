// Number Trails, a Biuno original: split the whole board into trails that hit every target.
// Per step: board size, targets, largest number, minus numbers, targets without a length, drafts to choose from (more drafts, fewer misleading sums).
const NT_STEPS=[[3,3,6,0,0,20],[3,3,9,0,0,10],[4,5,9,0,0,40],[4,5,9,0,0,20],[4,5,9,0,1,30],[4,4,9,1,1,20],[4,5,9,0,2,20],[4,4,12,2,2,10],[5,8,12,0,0,60],[5,8,12,1,0,60],[5,7,12,2,1,40],[5,7,15,3,2,20],[6,10,15,3,2,8],[6,10,15,4,4,3]];
export const NT_HEARTS=3,NT_DAILY=5;
export const ntStep=s=>NT_STEPS[Math.max(0,Math.min(NT_STEPS.length-1,s))];
const ntAdj=(n,k)=>{const r=Math.floor(k/n),c=k%n,o=[];if(r)o.push(k-n);if(c<n-1)o.push(k+1);if(r<n-1)o.push(k+n);if(c)o.push(k-1);return o;};
export const ntNear=(n,a,b)=>ntAdj(n,a).includes(b);
const ntSeed=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);let n=h>>>0;return ()=>{n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};};
const mix=(a,random)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
// Start from single squares and join trail ends until the wanted number is left. The result covers the board, so the board is solvable by construction.
function ntPartition(n,count,random){
 const cap=Math.ceil(n*n/count)+2;
 for(;;){
  const own=Array.from({length:n*n},(_,k)=>k),paths=own.map(k=>[k]);let left=n*n;
  const edges=mix(own.flatMap(k=>ntAdj(n,k).filter(j=>j>k).map(j=>[k,j])),random);
  for(const single of [true,false])for(const [a,b] of edges){
   if(left===count)break;
   const p=paths[own[a]],q=paths[own[b]];
   if(p===q||p.length+q.length>cap||(single&&p.length>1&&q.length>1))continue;
   if((a!==p[0]&&a!==p.at(-1))||(b!==q[0]&&b!==q.at(-1)))continue;
   if(a===p[0])p.reverse();if(b!==q[0])q.reverse();
   const id=own[a],old=own[b];p.push(...q);q.forEach(k=>{own[k]=id;});paths[old]=null;left--;
  }
  const out=paths.filter(Boolean);
  if(out.length===count&&out.every(p=>p.length>1))return out;
 }
}
// How many trails of up to six squares hit some target, including the misleading ones.
function ntHits(b){
 let hits=0;const goal=new Set(b.targets.map((v,i)=>`${v}:${b.lens[i]}`)),used=Array(b.vals.length).fill(false);
 const walk=(k,len,sum)=>{sum+=b.vals[k];if(len>1&&(goal.has(`${sum}:${len}`)||goal.has(`${sum}:0`)))hits++;if(len===6)return;used[k]=true;for(const j of ntAdj(b.n,k))if(!used[j])walk(j,len+1,sum);used[k]=false;};
 b.vals.forEach((_,k)=>walk(k,1,0));return hits;
}
export function ntBoardNew(seed,stage,step){
 const random=ntSeed(`${seed}:trail:${stage}:${step}`),drafts=ntStep(step)[5];let best=null,low=Infinity;
 for(let i=0;i<drafts;i++){const b=ntDraft(step,random),hits=drafts>1?ntHits(b):0;if(hits<low){best=b;low=hits;}}
 return best;
}
function ntDraft(step,random){
 const [n,count,max,minus,open]=ntStep(step),solution=ntPartition(n,count,random);
 for(;;){
  const vals=Array.from({length:n*n},()=>1+Math.floor(random()*max));
  mix(vals.map((_,k)=>k),random).slice(0,minus).forEach(k=>{vals[k]=-(1+Math.floor(random()*5));});
  const sums=solution.map(p=>p.reduce((s,k)=>s+vals[k],0));
  if(sums.some(s=>s<2))continue;
  const order=sums.map((_,i)=>i).sort((a,b)=>sums[a]-sums[b]);
  const hide=new Set(mix(order.map((_,i)=>i),random).slice(0,open));
  return {n,vals,targets:order.map(i=>sums[i]),lens:order.map((i,j)=>hide.has(j)?0:solution[i].length),solution:order.map(i=>solution[i]),trails:order.map(()=>null),gains:order.map(()=>0),path:[],sel:-1,phase:'play',slips:0,moves:0,fresh:-1,note:''};
 }
}
export const ntNew=(level,seed)=>({...ntBoardNew(seed,0,[0,2,5][level]),step:[0,2,5][level],stage:0,hearts:NT_HEARTS,points:0,form:100,chain:0,cleared:0,log:[],outcome:null});
export const ntOwner=(g,k)=>g.trails.findIndex(p=>p&&p.includes(k));
export const ntSum=g=>g.path.reduce((s,k)=>s+g.vals[k],0);
export const ntMatch=g=>{const len=g.path.length,sum=ntSum(g),fits=want=>g.targets.findIndex((v,i)=>!g.trails[i]&&v===sum&&g.lens[i]===want);if(len<2)return -1;const i=fits(len);return i>=0?i:fits(0);};
export const ntTimes=g=>1+Math.min(4,Math.floor(g.chain/4));
// Extend, shorten or restart the trail. Returns what happened so the interface can answer with the right sound.
export function ntTouch(g,k,drag=false){
 if(g.outcome||g.phase!=='play'||!Number.isInteger(k)||k<0||k>=g.vals.length)return '';
 const own=ntOwner(g,k);g.fresh=-1;g.note='';
 if(own>=0){if(drag)return '';g.path=[];g.sel=g.sel===own?-1:own;return 'select';}
 g.sel=-1;
 const at=g.path.indexOf(k);
 if(at>=0){
  if(at===g.path.length-1){if(drag)return '';if(ntMatch(g)>=0)return 'lock';g.path.pop();return 'back';}
  g.path=g.path.slice(0,at+1);return 'back';
 }
 if(g.path.length&&ntNear(g.n,g.path.at(-1),k)){g.path.push(k);return 'add';}
 if(drag)return '';
 g.path=[k];return 'add';
}
// With one target left the rest must be a single trail of the right length. Tell the player when it cannot be.
export function ntDeadEnd(g){
 if(g.trails.filter(p=>!p).length!==1)return false;
 const rest=g.vals.map((_,k)=>k).filter(k=>ntOwner(g,k)<0),want=g.lens[g.trails.indexOf(null)],walk=(k,left)=>!left.size||ntAdj(g.n,k).some(j=>{if(!left.has(j))return false;const l=new Set(left);l.delete(j);return walk(j,l);});
 return (want&&want!==rest.length)||!rest.some(k=>{const l=new Set(rest);l.delete(k);return walk(k,l);});
}
export function ntLock(g){
 const i=ntMatch(g);if(g.outcome||g.phase!=='play'||i<0)return false;
 const len=g.path.length;g.gain=2*len*len*ntTimes(g);g.points+=g.gain;g.gains[i]=g.gain;g.chain++;g.moves++;
 g.trails[i]=g.path;g.path=[];g.fresh=i;g.note='';
 if(g.trails.every(Boolean)&&g.trails.flat().length===g.vals.length){
  g.cleared++;g.points+=10*g.hearts;g.form=Math.min(160,g.form+(g.slips?2:6));g.log.push(Math.min(2,g.slips));g.phase='clear';
  if(g.slips&&g.hearts<NT_HEARTS)g.hearts++;else if(!g.slips)g.hearts=Math.min(NT_HEARTS,g.hearts+1);
 }else if(ntDeadEnd(g))g.note='stuck';
 return true;
}
export function ntRelease(g){
 if(g.outcome||g.phase!=='play'||g.sel<0||!g.trails[g.sel])return false;
 g.points-=g.gains[g.sel];g.gains[g.sel]=0;g.trails[g.sel]=null;g.sel=-1;g.fresh=-1;g.note='';g.hearts--;g.slips++;g.chain=0;g.moves++;g.form=Math.max(60,g.form-8);
 if(g.hearts<=0){g.hearts=0;g.log.push(3);g.outcome=g.cleared>=NT_DAILY?'win':'loss';}
 return true;
}
export function ntAdvance(g){
 if(g.outcome||g.phase!=='clear')return false;
 if(g.daily&&g.cleared>=NT_DAILY){g.outcome='win';return true;}
 // The daily climbs the same way for everyone; free play waits a board when the last one cost two hearts.
 const stage=g.stage+1,step=g.step+(g.daily||g.slips<2?1:0);
 Object.assign(g,ntBoardNew(g.seed,stage,step),{stage,step});return true;
}
export function ntStop(g){if(g.outcome||g.daily||!g.cleared)return false;g.outcome=g.cleared>=NT_DAILY?'win':'loss';return true;}
export const ntScore=g=>g.points;
export const ntProgress=g=>g.trails.flat().filter(k=>k!==null).length/g.vals.length;
export function ntValid(s){
 const count=a=>Array.isArray(a)&&a.every(k=>Number.isInteger(k)&&k>=0&&k<s.n*s.n)&&new Set(a).size===a.length,walk=a=>count(a)&&a.every((k,i)=>!i||ntNear(s.n,a[i-1],k)),int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
 return int(s.n,3,6)&&Array.isArray(s.vals)&&s.vals.length===s.n*s.n&&s.vals.every(v=>int(v,-5,15)&&v!==0)&&Array.isArray(s.targets)&&int(s.targets.length,2,12)&&s.targets.every(v=>int(v,2,500))&&Array.isArray(s.lens)&&s.lens.length===s.targets.length&&s.lens.every(v=>int(v,0,36))&&Array.isArray(s.trails)&&s.trails.length===s.targets.length&&s.trails.every((p,i)=>p===null||(walk(p)&&p.reduce((a,k)=>a+s.vals[k],0)===s.targets[i]))&&Array.isArray(s.gains)&&s.gains.length===s.targets.length&&s.gains.every(v=>int(v,0,1e6))&&walk(s.path)&&count([...s.trails.flat().filter(k=>k!==null),...s.path])&&['play','clear'].includes(s.phase)&&(s.phase==='play'||s.trails.every(Boolean))&&int(s.hearts,1,NT_HEARTS)&&int(s.stage,0,9999)&&int(s.step,0,9999)&&int(s.cleared,0,9999)&&int(s.chain,0,1e6)&&int(s.points,0,1e9)&&int(s.form,60,160)&&int(s.slips,0,NT_HEARTS)&&int(s.sel,-1,s.targets.length-1)&&Array.isArray(s.log)&&s.log.length<=9999&&!s.outcome;
}
// ── interface ──
const hearts=g=>`<span class="nt-hearts">${Array.from({length:NT_HEARTS},(_,k)=>`<i class="${k<g.hearts?'on':''}">♥</i>`).join('')}</span>`;
export const ntStats=(g,t)=>`<span>${t.ntBoard}: <strong>${g.stage+1}${g.daily?` / ${NT_DAILY}`:''}</strong></span><span aria-label="${t.ntHearts}: ${g.hearts} / ${NT_HEARTS}">${hearts(g)}</span><span>${t.ntPoints}: <strong>${g.points}</strong></span><span>${t.ntForm}: <strong>${g.form}</strong></span>${ntTimes(g)>1?`<span class="streak">🔥 ×${ntTimes(g)}</span>`:''}`;
const num=v=>String(v).replace('-','−');
const line=(g,p,cls)=>`<polyline class="${cls}" points="${p.map(k=>`${k%g.n+.5},${Math.floor(k/g.n)+.5}`).join(' ')}"/>`;
export function ntSumText(g,t){
 if(g.phase==='clear')return `<strong class="nt-clear">${t.ntCleared.replace('{n}',g.stage+1)}</strong>`;
 if(g.note==='stuck')return `<strong class="nt-stuck">${t.ntStuck}</strong>`;
 if(g.sel>=0)return g.hearts===1?t.ntLast:t.ntCost;
 if(!g.path.length)return t.ntPrompt;
 return `${g.path.map((k,i)=>`${i?(g.vals[k]<0?' − ':' + '):(g.vals[k]<0?'−':'')}${Math.abs(g.vals[k])}`).join('')} = <strong>${num(ntSum(g))}</strong>`;
}
export function ntBoard(g,t,preview=false){
 const n=g.n,done=preview||Boolean(g.outcome)||g.phase==='clear',match=ntMatch(g),end=g.path.at(-1);
 const chips=g.targets.map((v,i)=>`<li class="${g.trails[i]?`done c${i%4}`:''} ${i===match?'match':''} ${i===g.fresh?'fresh':''}" aria-label="${v}, ${g.lens[i]?t.ntSquares.replace('{n}',g.lens[i]):t.ntAny}${g.trails[i]?`, ${t.ntDone}`:''}"><b>${v}</b><small aria-hidden="true">${g.lens[i]?'<i></i>'.repeat(g.lens[i]):'?'}</small></li>`).join('');
 const cells=g.vals.map((v,k)=>{
  const own=ntOwner(g,k),at=g.path.indexOf(k),cls=['nt-cell',own>=0?`done c${own%4}`:'',own>=0&&own===g.sel?'sel':'',own>=0&&own===g.fresh?'fresh':'',at>=0?'on':'',at>=0&&k===end?'end':'',at>=0&&match>=0?'match':''].filter(Boolean).join(' ');
  return `<button type="button" class="${cls}" data-action="pick" data-value="${k}" data-focus="pick-${k}" aria-pressed="${at>=0||(own>=0&&own===g.sel)}" aria-label="${num(v)}, ${t.row} ${Math.floor(k/n)+1}, ${t.column} ${k%n+1}${own>=0?`, ${t.ntDone} ${g.targets[own]}`:''}" ${done?'disabled':''}><span>${num(v)}</span></button>`;
 }).join('');
 const lines=g.trails.map((p,i)=>p?line(g,p,`c${i%4}`):'').join('')+(g.path.length>1?line(g,g.path,'live'):'');
 return `${preview?'':`<ul class="nt-targets" aria-label="${t.ntTargets}">${chips}</ul><p class="game-message nt-sum" role="status">${ntSumText(g,t)}</p>`}<div class="nt-board ${g.phase==='clear'&&!preview?'cleared':''}" style="--n:${n}"><div class="nt-grid">${cells}<svg viewBox="0 0 ${n} ${n}" aria-hidden="true">${lines}</svg></div></div>${preview?'':`<p class="board-note">${t.ntNote}</p>`}`;
}
export const ntShare=(g,t,name)=>`Biuno · ${name}${g.daily?` · ${g.day}`:''}\n${g.log.slice(-12).map(v=>['🟩','🟨','🟧','🟥'][v]).join('')}\n${t.ntBoards}: ${g.cleared} · ${t.ntPoints}: ${g.points} · ${t.ntForm}: ${g.form}`;
