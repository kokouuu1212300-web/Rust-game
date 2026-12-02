const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer}=require('ws');
const PORT=process.env.PORT||3000,DB=path.join(__dirname,'players.json');
let seen={};try{seen=JSON.parse(fs.readFileSync(DB,'utf8'))}catch(e){}
const save=()=>fs.writeFile(DB,JSON.stringify(seen),()=>{});
const srv=http.createServer((q,r)=>{
if(q.url.startsWith('/players')){r.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});return r.end(JSON.stringify(seen))}
fs.readFile(path.join(__dirname,'index.html'),(e,d)=>{
if(e){r.writeHead(500);return r.end('index.html not found')}
r.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});r.end(d)})});
const wss=new WebSocketServer({server:srv}),pl=new Map();let nid=1;
const num=v=>Math.max(-75,Math.min(75,+v||0));
wss.on('connection',ws=>{const id=nid++,p={id,n:'Гравець',x:0,z:0,a:0,w:0};pl.set(id,p);
ws.send(JSON.stringify({t:'hi',id}));
ws.on('message',d=>{let m;try{m=JSON.parse(d)}catch(e){return}
if(m.t!='p')return;
p.x=num(m.x);p.z=num(m.z);p.a=+m.a||0;p.w=m.w?1:0;
const n=String(m.n||'Гравець').slice(0,16);
if(p.n!==n){p.n=n;seen[n]=Date.now();save()}});
ws.on('close',()=>pl.delete(id));ws.on('error',()=>{})});
setInterval(()=>{const s=JSON.stringify({t:'s',p:[...pl.values()],total:Object.keys(seen).length});
for(const c of wss.clients)if(c.readyState===1)c.send(s)},100);
srv.listen(PORT,()=>console.log('port '+PORT));
