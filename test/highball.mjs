// High balls of every height, depth and spin against a person with ordinary errors: your push is the moment of the hit, so a swing a little early
// or late still goes into the ball, and a ball that drops by the net or spins back is not out of reach. node test/highball.mjs
import assert from 'node:assert/strict';
import { World } from '../src/world.js'; import { ROBOTS } from '../src/ai.js'; import { Human, PEOPLE } from './human.mjs'; import { COUNT_M } from '../src/player.js';
const N = 700, BAD = ['untouched', 'whiff side', 'whiff height'];
let seed=7; Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}; const R=(a,b)=>a+(b-a)*Math.random();
for (const [assist, who] of [['casual', 'decent'], ['standard', 'decent'], ['sim', 'decent'], ['standard', 'beginner']]) { seed = 7;
const w=new World({assist,sens:1,power:1,autoFoot:true,leftHanded:false},ROBOTS[6],{bestOf:9999,firstServer:1}),p=w.player,H=new Human(PEOPLE[who]); const G={};
for(let n=0;n<+N;n++){ const b=w.ball,m=w.match; w.startPoint(); w.state='rally';w.stateT=0;m.result=null;m.phase='live';m.hitter=1;m.bounced=false;m.shots=3+2*n; const high=n%3; b.x=R(-.6,.6);b.y=R(.8,1.2);b.z=R(-2.2,-1.5);
  if(high){b.vy=R(4.2,7);const T=(b.vy+Math.sqrt(b.vy*b.vy+19.6*.25))/9.81;b.vz=(R(.5,1.25)-b.z)/T*1.1;b.vx=(R(-.6,.6)-b.x)/T;}else{b.vy=R(1.6,2.6);const T=(b.vy+Math.sqrt(b.vy*b.vy+19.6*.25))/9.81;b.vz=(R(.6,1.2)-b.z)/T*1.15;b.vx=(R(-.6,.6)-b.x)/T;} b.wx=R(-250,250);b.wy=R(-200,200);b.wz=0;
  w.hitT=w.time;w.lastHit={side:1,speed:8,spin:0,kind:'flat'};p.clearPlan();w.replan(false); let fz=null,out=null,sy=null,wh=null,pf=0,near=null;
  for(let i=0;i<500&&!out;i++){ const S0=p.strike.t; if(p.strike.valid){ if(fz===null||w.time<fz-.12){fz=p.strike.t;sy=p.strike.y;} p.strike.t=fz; } const [a,c]=H.frame(w,.007); p.strike.t=S0; const d=p.strike.valid?p.strike.x-p.x:0,tl=p.strike.t-w.time; for(let k=0;k<7;k++)w.step(a*COUNT_M/7,c*COUNT_M/7); if(p.strike.valid&&tl<.02&&near===null)near=d;
    for(const e of w.events){ if(e.type==='whiff'&&!wh)wh=e; if(e.type==='racket'&&e.side===0){out='hit';pf=p.last.swing;} } w.events.length=0;
    if(out==='hit'){ const st=w.match; for(let k=0;k<1500&&!m.result&&!(m.hitter===0&&m.bounced);k++)w.step(0,0); w.events.length=0; out=m.result&&m.result.winner===1?m.result.reason:'in'; } else if(m.result){ out=m.bounced||m.result.winner===1?(wh?(Math.abs(wh.up)>Math.abs(wh.off)?'whiff height':'whiff side'):'untouched'):'not on table'; } }
  if(!out||out==='not on table'||sy===null)continue; const g=sy<1.0?'a <1.0 ':sy<1.2?'b 1.0-1.2':sy<1.4?'c 1.2-1.4':sy<1.55?'d 1.4-1.55':'e >1.55'; const o=G[g]||={n:0,soft:0,off:[]}; o.n++; o[out]=(o[out]||0)+1; if(out==='in'&&pf<.8)o.soft++; if(near!==null)o.off.push(Math.abs(near)); }
const all = Object.entries(G).filter(([g]) => /^[cde]/.test(g)).map(([, o]) => o), sum = k => all.reduce((s, o) => s + (o[k] || 0), 0), n = sum('n'), miss = BAD.reduce((s, k) => s + sum(k), 0) / n, soft = sum('soft') / n, good = sum('in') / n;
console.log(`  ${assist.padEnd(8)} ${who.padEnd(8)} ${n} balls met above 1.2 m: on the table ${(100 * good).toFixed(0)}%, missed ${(100 * miss).toFixed(1)}%, hit without your swing in it ${(100 * soft).toFixed(0)}%`);
assert.ok(n > 200 && miss < .03, 'high balls are missed'); assert.ok(good > (who === 'beginner' ? .88 : .92), 'high balls go astray'); assert.ok(soft < (who === 'beginner' ? .15 : .04), 'the swing is wasted'); }
