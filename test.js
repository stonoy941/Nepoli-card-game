const assert=require('node:assert/strict'),createEngine=require('./engine');
for(const n of [2,3,4]){const e=createEngine();e.init(Array.from({length:n},(_,i)=>'P'+i),Array(n).fill(false),n);let rounds=0;for(let t=0;t<10000;t++){let s=e.snapshot(-1);assert.equal(s.players.length,n);if(s.phase!=='result'){assert(s.players.every(p=>p.hand.every(c=>Object.keys(c).length===0)));assert(s.players.every(p=>p.score===undefined));e.step();continue}rounds++;assert.equal(s.dealer,(s.round+n-2)%n);assert(s.players.every(p=>p.roundScores.length===rounds));assert(s.players.every(p=>p.hand.every(c=>Number.isInteger(c.id))));if(s.ended){assert.equal(rounds,n);assert(s.players.every(p=>p.score===p.roundScores.reduce((a,b)=>a+b,0)));break}assert(e.next())}assert.equal(rounds,n)}
const e=createEngine();e.init(['A','B'],[true,true],2);let s=e.snapshot(0);assert.equal(s.phase,'discard');assert.equal(e.action(0,{type:'draw',source:'deck'}),false);assert.equal(e.action(1,{type:'discard',ids:[s.players[0].hand[0].id]}),false);assert(e.action(0,{type:'discard',ids:[s.players[0].hand[0].id],call:true}));assert.equal(e.snapshot(0).phase,'draw');assert(e.action(0,{type:'draw',source:'deck'}));console.log('Engine tests passed: 2–4 players, fixed rounds, private hands, history, discard-first and bluff.');
// Failed SHOW must identify the global minimum, not just the first lower hand.
const resolve=createEngine.resolveShow;
assert.deepEqual(resolve([3,7,6,7],3),{winner:0,success:false,deltas:[0,7,6,37]});
assert.deepEqual(resolve([3,7,3,7],3),{winner:2,success:false,deltas:[3,7,0,37]});
assert.deepEqual(resolve([3,3,7,8],0),{winner:1,success:false,deltas:[33,0,7,8]});
assert.deepEqual(resolve([3,5,7,8],0),{winner:0,success:true,deltas:[0,5,7,8]});
for(let n=2;n<=4;n++)for(let c=0;c<n;c++){
  const t=Array(n).fill(3);t[c]=5;
  const r=resolve(t,c);assert.equal(r.winner,(c+n-1)%n);assert.equal(r.deltas[c],35);assert.equal(r.deltas.filter(v=>v===0).length,1);
}
// Locate a deterministic legal opening that leaves fewer than ten points after a draw.
const savedRandom=Math.random;let seed=42;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
let fixture;
for(let attempt=0;attempt<10000&&!fixture;attempt++){
  const g=createEngine();g.init(['A','B'],[true,true],2);const s=g.snapshot(0),h=s.players[0].hand;
  for(let mask=1;mask<2**h.length;mask++){
    const a=h.filter((_,i)=>mask&(1<<i)),r=a.map(c=>c.r).sort((x,y)=>x-y);
    const legal=a.length===1||(a.length<=3&&a.every(c=>c.r===a[0].r))||(a.length===3&&a.every(c=>c.s===a[0].s)&&r.every((v,i)=>i===0||v===r[i-1]+1));
    const rem=h.filter(c=>!a.includes(c)).reduce((v,c)=>v+Math.min(c.r+1,10),0)+Math.min(s.starter.r+1,10);
    if(legal&&rem<10&&rem>0){fixture={seed:0,g,ids:a.map(c=>c.id),starter:s.starter.id};break;}
  }
}
assert(fixture,'Low-hand fixture found');
const g=fixture.g;assert.equal(g.action(0,{type:'show'}),false);
assert(g.action(0,{type:'discard',ids:fixture.ids,call:true}));
assert.equal(g.action(0,{type:'show'}),false,'Cannot show immediately after CALL');
assert(g.action(0,{type:'draw',source:'pile',id:fixture.starter}));
assert.equal(g.action(0,{type:'show'}),false,'Cannot show on opponent turn');
const opponent=g.snapshot(1).players[1];assert(g.action(1,{type:'discard',ids:[opponent.hand[0].id]}));assert(g.action(1,{type:'draw',source:'deck'}));
assert.equal(g.snapshot(0).phase,'challenge');assert(g.snapshot(0).players[0].called);
assert(g.action(0,{type:'cancel'}));assert.equal(g.action(0,{type:'show'}),false,'Cancelled CALL cannot authorize SHOW');
Math.random=savedRandom;
console.log('Regression tests passed: absolute minimum, tie order, strict SHOW and active prior CALL.');
