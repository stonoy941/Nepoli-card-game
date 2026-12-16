'use strict';
const http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),createEngine=require('./engine');
const rooms=new Map(),alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',code=()=>Array.from({length:8},()=>alphabet[crypto.randomInt(alphabet.length)]).join(''),id=()=>crypto.randomBytes(12).toString('hex'),token=()=>crypto.randomBytes(32).toString('hex');const name=x=>String(x||'Player').trim().slice(0,24)||'Player';const fail=(msg,status=400)=>{throw Object.assign(Error(msg),{status})};
const iceServers=[{urls:'stun:stun.l.google.com:19302'}];if(process.env.TURN_URL&&process.env.TURN_USERNAME&&process.env.TURN_CREDENTIAL)iceServers.push({urls:process.env.TURN_URL,username:process.env.TURN_USERNAME,credential:process.env.TURN_CREDENTIAL});
const grace=Math.max(1000,Number(process.env.RECONNECT_GRACE_MS)||15000);
const inactivityMs=Math.max(1000,Number(process.env.TURN_INACTIVITY_MS)||60000);
const online=m=>Date.now()-m.last<grace;
const nameKey=n=>name(n).normalize('NFKC').toLowerCase();
function pinValue(v){if(typeof v!=='string'||!/^\d{4,8}$/.test(v))fail('Recovery PIN must be 4–8 digits');return v}
function setPin(m,v){const pin=pinValue(v);m.pinSalt=crypto.randomBytes(16).toString('hex');m.pinHash=crypto.scryptSync(pin,m.pinSalt,32);m.attempts=[];}
function member(n,seat,host=false,pin='1234'){const m={name:name(n),token:token(),id:id(),seat,host,voice:0,signals:[],last:Date.now(),disconnected:false,inactive:false};setPin(m,pin);return m}
function effectiveHost(r){return r.members.find(m=>m.host&&online(m))||r.members.find(online)||r.members.find(m=>m.host)}
function touch(r,m){const returned=m.disconnected||!online(m);r.last=m.last=Date.now();if(returned){m.disconnected=false;m.inactive=false;if(r.game&&m.seat>=0&&!r.game.snapshot(m.seat).ended){if(r.turnClock?.seat===m.seat)r.turnClock=null;r.game.setHuman(m.seat,true);r.game.notice(m.name+' reconnected.');}}}
// Count only time awaiting a human game action, never background polling.
function updateTurnClock(r){
 if(!r.game){r.turnClock=null;return;}
 const g=r.game.snapshot(-1),m=r.members.find(x=>x.seat===g.current);
 if(g.phase==='result'||!m||!g.players[g.current].human||m.inactive||m.disconnected){r.turnClock=null;return;}
 const key=`${g.round}:${g.turn}:${g.current}:${g.phase}`;
 if(r.turnClock?.key!==key)r.turnClock={key,seat:g.current,deadline:Date.now()+inactivityMs};
}
function enforceTurnClock(r){
 updateTurnClock(r);
 if(!r.turnClock||Date.now()<r.turnClock.deadline)return;
 const m=r.members.find(x=>x.seat===r.turnClock.seat);
 if(m){m.inactive=true;r.game.setHuman(m.seat,false);r.game.notice(m.name+' was inactive for 1 minute. AI took over.');}
 r.turnClock=null;
}
function checkName(r,n){if(r.members.some(m=>nameKey(m.name)===nameKey(n)))fail('Name already in use in this room. Use Rejoin with PIN.',409)}
function swap(r,q){const a=r.members.find(m=>m.id===q.from),b=r.members.find(m=>m.id===q.to);if(!a||!b||a.seat===b.seat)return false;[a.seat,b.seat]=[b.seat,a.seat];return true}
function handle(action,b){
if(action==='create'){if(b.roundLimit==null)b.roundLimit=2*b.count;if(![2,3,4].includes(b.count)||!Number.isInteger(b.roundLimit)||b.roundLimit<b.count||b.roundLimit>2*b.count)fail('Invalid game settings');if(rooms.size>=500)fail('Server room capacity reached',503);let c;do{c=code()}while(rooms.has(c));let m=member(b.name,0,true,b.pin??'1234');rooms.set(c,{count:b.count,roundLimit:b.roundLimit,members:[m],requests:[],last:Date.now(),game:null,matchId:null});return {room:c,token:m.token}}
const r=rooms.get(b.room);if(!r)fail('Room not found',404);const occupied=i=>r.members.some(m=>m.seat===i);
if(action==='join'){checkName(r,b.name);if(r.members.length>=12)fail('Room full');const seat=b.guest||r.game?-1:Array.from({length:r.count},(_,i)=>i).find(i=>!occupied(i))??-1;const m=member(b.name,seat,false,b.pin??'1234');r.members.push(m);r.last=Date.now();return {room:b.room,token:m.token}}
if(action==='recover'){
 const m=r.members.find(m=>nameKey(m.name)===nameKey(b.name));
 if(!m)fail('Recovery failed: check room, name and PIN',403);
 if(online(m))fail('Player is still connected. Wait until the seat is disconnected.',409);
 m.attempts=m.attempts.filter(t=>Date.now()-t<300000);
 if(m.attempts.length>=5)fail('Too many recovery attempts. Try again in five minutes.',429);
 m.attempts.push(Date.now());const pin=pinValue(b.pin);
 if(!crypto.timingSafeEqual(m.pinHash,crypto.scryptSync(pin,m.pinSalt,32)))fail('Recovery failed: check room, name and PIN',403);
 m.token=token();m.voice=0;m.signals=[];m.attempts=[];touch(r,m);return {room:b.room,token:m.token};
}
const m=r.members.find(m=>m.token===b.token);if(!m)fail('Invalid session',403);touch(r,m);enforceTurnClock(r);const i=m.seat,host=effectiveHost(r)===m;
if(action==='rejoin'){if(r.game&&i>=0&&!r.game.snapshot(i).ended&&m.inactive){m.inactive=false;r.game.setHuman(i,true);r.game.notice(m.name+' rejoined and resumed play.');updateTurnClock(r)}return {ok:true}}
if(action==='resume'){if(!r.game||i<0||r.game.snapshot(i).ended||!m.inactive)fail('No inactive seat to resume');m.inactive=false;r.game.setHuman(i,true);r.game.notice(m.name+' resumed play.');updateTurnClock(r);return {ok:true}}
if(action==='changePin'){setPin(m,b.pin);return {ok:true}}
if(action==='state')return {self:m.id,me:i,host,count:r.count,roundLimit:r.roundLimit,matchId:r.matchId,iceServers,members:r.members.map(m=>({name:m.name,host:effectiveHost(r)===m,seat:m.seat,id:m.id,online:online(m),ai:(m.disconnected||m.inactive)&&m.seat>=0,inactive:m.inactive&&m.seat>=0,voice:Date.now()-m.voice<12000})),requests:r.requests.filter(q=>q.from===m.id||q.to===m.id).map(q=>({...q,fromName:r.members.find(x=>x.id===q.from)?.name,toName:r.members.find(x=>x.id===q.to)?.name})),turnRemainingMs:r.turnClock?Math.max(0,r.turnClock.deadline-Date.now()):null,game:r.game?.snapshot(i)||null};
if(action==='seat'){if(r.game)fail('Seat changes are available in the lobby');if(!Number.isInteger(b.seat)||b.seat<-1||b.seat>=r.count)fail('Invalid seat');if(b.seat>=0&&b.seat!==i&&occupied(b.seat))fail('Seat occupied');m.seat=b.seat;r.requests=r.requests.filter(q=>q.from!==m.id&&q.to!==m.id);return {ok:true}}
if(action==='swap'){const dest=r.members.find(x=>x.id===b.target);if(!dest||dest===m||dest.seat===m.seat)fail('Choose a different occupied seat or guest');if(r.requests.some(q=>[q.from,q.to].some(x=>x===m.id||x===dest.id)))fail('A seat request is already pending');r.requests.push({id:id(),from:m.id,to:dest.id,accepted:false});return {ok:true}}
if(action==='swapReply'){const q=r.requests.find(q=>q.id===b.id);if(!q||![q.from,q.to].includes(m.id))fail('Request unavailable');if(!b.accept){r.requests=r.requests.filter(x=>x!==q);return {ok:true}}if(q.to!==m.id||q.accepted)fail('Only the recipient can accept');if(r.game)q.accepted=true;else{swap(r,q);r.requests=r.requests.filter(x=>x!==q)}return {ok:true}}
if(action==='leave'){m.voice=0;m.signals=[];if(r.game&&i>=0&&!r.game.snapshot(i).ended){r.game.setHuman(i,false);m.seat=-1;}r.requests=r.requests.filter(q=>q.from!==m.id&&q.to!==m.id);r.members=r.members.filter(x=>x!==m);if(host&&r.members.length)r.members[0].host=true;if(!r.members.length)rooms.delete(b.room);return {ok:true}}
if(action==='voice'){m.voice=b.enabled?Date.now():0;if(!b.enabled)m.signals=[];return {id:m.id,peers:r.members.filter(x=>x!==m&&Date.now()-x.voice<12000).map(({id,name})=>({id,name})),signals:m.signals.splice(0)}}
if(action==='signal'){const dest=r.members.find(x=>x.id===b.to);if(!dest||Date.now()-m.voice>=12000||Date.now()-dest.voice>=12000)fail('Voice peer unavailable');if(!['offer','answer','candidate'].includes(b.kind)||!b.payload||typeof b.payload!=='object')fail('Invalid signal');if(dest.signals.length>=200)dest.signals.shift();dest.signals.push({from:m.id,kind:b.kind,payload:b.payload});return {ok:true}}
if(action==='start'){if(!host||r.game)fail('Only the host can start in the lobby');const seats=Array.from({length:r.count},(_,j)=>r.members.find(x=>x.seat===j));if(!seats.some(Boolean))fail('At least one human must take a seat');for(const m of r.members)m.inactive=false;r.turnClock=null;r.game=createEngine();r.game.init(seats.map((x,j)=>x?.name||['Mira AI','Theo AI','Nova AI','Luna AI'][j]),seats.map(x=>!!x&&online(x)),r.roundLimit);r.matchId=id();updateTurnClock(r);return {ok:true}}
if(!r.game)fail('Game not started');const state=r.game.snapshot(i);
if(action==='lobby'){if(!host||!state.ended)fail('Only the host can return after the match');r.game=null;r.matchId=null;r.turnClock=null;for(const m of r.members)m.inactive=false;for(const q of r.requests.filter(q=>q.accepted))swap(r,q);r.requests=[];return {ok:true}}
if(b.version!==state.version)fail('Game changed; try again',409);
if(action==='next'){if(!host&&i!==(state.dealer+1)%r.count)fail('Only the next dealer or host can advance');if(!r.game.next())fail('No next round available')}else if(action==='action'){if(i<0||!r.game.action(i,b))fail('That move is not allowed')}else fail('Unknown action',404);updateTurnClock(r);return {ok:true};}
const page=fs.readFileSync(path.join(__dirname,'index.html'));const server=http.createServer(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');try{const url=new URL(req.url,'http://localhost');if(req.method==='GET'&&url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(page)}if(req.method==='GET'&&url.pathname==='/health'){return res.end('ok')}if(req.method!=='POST'||!url.pathname.startsWith('/api/'))fail('Not found',404);let body='';for await(const chunk of req){body+=chunk;if(body.length>64000)fail('Request too large',413)}let b;try{b=JSON.parse(body)}catch{fail('Invalid JSON')}if(!b||typeof b!=='object'||Array.isArray(b))fail('Invalid request');const out=handle(url.pathname.slice(5),b);res.setHeader('Content-Type','application/json');res.end(JSON.stringify(out))}catch(e){res.statusCode=e.status||500;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({error:e.status?e.message:'Server error'}));if(!e.status)console.error(e)}});
setInterval(()=>{for(const [key,r] of rooms){if(Date.now()-r.last>24*3600000){rooms.delete(key);continue}try{for(const m of r.members){if(!online(m)&&!m.disconnected){m.disconnected=true;m.voice=0;m.signals=[];if(r.game&&m.seat>=0){r.game.setHuman(m.seat,false);r.game.notice(m.name+' disconnected. AI took over.')}}}enforceTurnClock(r);r.game?.step();updateTurnClock(r)}catch(e){console.error('AI error',e)}}},1100).unref();server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Nepoli running on port '+(process.env.PORT||3000)));
