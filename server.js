#!/usr/bin/env node
'use strict';
const http=require('http'),https=require('https'),fs=require('fs'),path=require('path'),crypto=require('crypto'),url=require('url');
const PORT=parseInt(process.env.PORT)||3000,ROOT=__dirname;
const RUNNERS={javascript:null,python:process.env.PYTHON_URL||'http://localhost:4001',php:process.env.PHP_URL||'http://localhost:4002',java:process.env.JAVA_URL||'http://localhost:4003',go:process.env.GO_URL||'http://localhost:4004',ruby:process.env.RUBY_URL||'http://localhost:4005',bash:process.env.BASH_URL||'http://localhost:4006'};
const GH_ID=process.env.GITHUB_CLIENT_ID||'',GH_SEC=process.env.GITHUB_CLIENT_SECRET||'';
const MIME={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.md':'text/markdown','.txt':'text/plain','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon'};
const store={files:new Map(),git:new Map(),chats:new Map()};
const T0=Date.now();
function uptime(){const s=Math.floor((Date.now()-T0)/1000);return`${Math.floor(s/60)}m ${s%60}s`;}
function readBody(req){return new Promise((res,rej)=>{let r='';req.on('data',c=>{r+=c;if(r.length>2e6)req.destroy();});req.on('end',()=>{try{res(JSON.parse(r||'{}'));}catch{res({});}});req.on('error',rej);});}
function send(res,status,data){const b=Buffer.from(JSON.stringify(data),'utf8');res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':b.length,'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type,X-Session-Id,Authorization','Cache-Control':'no-cache'});res.end(b);}
function serveFile(res,fp){const a=path.resolve(fp);if(!a.startsWith(ROOT)){send(res,403,{error:'Interdit'});return;}try{const d=fs.readFileSync(a);const m=MIME[path.extname(a).toLowerCase()]||'application/octet-stream';res.writeHead(200,{'Content-Type':m,'Content-Length':d.length});res.end(d);}catch{send(res,404,{error:'Not found'});}}
function proxyRun(u,body){return new Promise(resolve=>{const p=new URL(u);const lib=p.protocol==='https:'?https:http;const d=JSON.stringify(body);const r=lib.request({hostname:p.hostname,port:p.port||(p.protocol==='https:'?443:80),path:p.pathname,method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(d)}},res=>{let raw='';res.on('data',c=>raw+=c);res.on('end',()=>{try{resolve(JSON.parse(raw));}catch{resolve({error:'Runner response error'});}});});r.setTimeout(15000,()=>{r.destroy();resolve({output:[],errors:['⏱ Timeout (15s)'],duration:'15s'});});r.on('error',e=>resolve({output:[],errors:[`Runner offline: ${e.message}`],exit:-1}));r.write(d);r.end();});}
function getFiles(sid){if(!store.files.has(sid))store.files.set(sid,{'index.html':'<!DOCTYPE html>\n<html lang="fr">\n<head><meta charset="UTF-8"><title>Ma Page</title></head>\n<body>\n  <h1>Bonjour Cloud IDE!</h1>\n</body>\n</html>','app.js':'console.log("Hello World!");\n\nconst greet = name => `Bonjour, ${name}!`;\nconsole.log(greet("Dev"));\n\nconst nums=[1,2,3,4,5];\nconsole.log(nums.map(n=>n*2));','style.css':'body{font-family:sans-serif;background:#1e1e1e;color:white;margin:20px}\nh1{color:#007acc}','script.py':'print("Hello depuis Python!")\n\nfor i in range(5):\n    print(f"Carré de {i} = {i**2}")','hello.go':'package main\n\nimport "fmt"\n\nfunc main() {\n\tfmt.Println("Hello depuis Go!")\n}'});return store.files.get(sid);}
function getGit(sid){if(!store.git.has(sid))store.git.set(sid,{branches:['main','develop'],current:'main',commits:[],staging:[]});return store.git.get(sid);}
function getChat(sid){if(!store.chats.has(sid))store.chats.set(sid,[]);return store.chats.get(sid);}

function runJS(code){
  const out=[],err=[];const t0=Date.now();
  const sb={console:{log:(...a)=>out.push(a.map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(' ')),error:(...a)=>err.push('[ERR] '+a.map(String).join(' ')),warn:(...a)=>out.push('[WARN] '+a.map(String).join(' ')),info:(...a)=>out.push('[INFO] '+a.map(String).join(' ')),table:(...a)=>out.push(JSON.stringify(a[0],null,2))},Math,JSON,Date,Array,Object,String,Number,Boolean,RegExp,Error,parseInt,parseFloat,isNaN,isFinite,encodeURIComponent,decodeURIComponent,setTimeout:()=>{},clearTimeout:()=>{}};
  try{const r=new Function(...Object.keys(sb),code)(...Object.values(sb));if(r!==undefined)out.push('→ '+JSON.stringify(r,null,2));}catch(e){err.push(e.constructor.name+': '+e.message);}
  return{output:out,errors:err,duration:`${Date.now()-t0}ms`,language:'javascript'};
}

function analyze(code){
  const issues=[];let score=100;
  const chk=(c,lv,msg,rule,p)=>{if(c){issues.push({level:lv,message:msg,rule});score-=p;}};
  chk(code.includes('var '),'warning','Utilisez "let" ou "const" au lieu de "var"','no-var',5);
  chk(/==(?!=)/.test(code),'warning','Préférez "===" à "==" pour comparaison stricte','eqeqeq',5);
  chk(code.includes('eval('),'error','"eval()" est dangereux','no-eval',15);
  chk(/console\.log/.test(code),'info','Supprimez les console.log en production','no-console',2);
  chk(/while\s*\(\s*true\s*\)/.test(code),'error','Boucle infinie !','no-infinite-loop',20);
  chk(/innerHTML\s*=/.test(code),'info','innerHTML peut exposer à des XSS','safe-innerhtml',3);
  const lines=code.split('\n').length,chars=code.length,funcs=(code.match(/function\s+\w+|\w+=.*=>/g)||[]).length,comments=(code.match(/\/\/|\/\*/g)||[]).length,loops=(code.match(/\bfor\b|\bwhile\b/g)||[]).length,branches=(code.match(/\bif\b|\belse\b|\bcase\b/g)||[]).length;
  score=Math.max(0,score);
  return{score,grade:score>=90?'A':score>=75?'B':score>=60?'C':score>=40?'D':'F',issues,complexity:branches>10?'Complexe':branches>5?'Modéré':'Simple',metrics:{lines,chars,funcs,comments,loops,branches}};
}

function format(code){let i=0;const r=[];for(const raw of code.split('\n')){const line=raw.trim();if(!line){r.push('');continue;}const o=(line.match(/[{[(]/g)||[]).length,c=(line.match(/[}\])]/g)||[]).length;if(c>o)i=Math.max(0,i-(c-o));r.push('  '.repeat(i)+line);if(o>c)i+=(o-c);}return{formatted:r.join('\n'),lines:r.length};}

function aiHandle(action,code){
  if(action==='optimize'){const s=[];if(/for.*\.length/.test(code))s.push({type:'performance',priority:'high',msg:'Cachez array.length dans une variable'});if(/\+\s*['"]/.test(code))s.push({type:'style',priority:'medium',msg:'Utilisez les template literals `${...}`'});if(!code.includes('use strict'))s.push({type:'best-practice',priority:'low',msg:'Ajoutez "use strict"'});return{suggestions:s,count:s.length};}
  if(action==='fix'){let f=code;const c=[];if(f.includes('var ')){f=f.replace(/\bvar\b/g,'let');c.push('"var"→"let"');}if(/==(?!=)/.test(f)){f=f.replace(/==(?!=)/g,'===');c.push('"=="→"==="');}if(/!=(?!=)/.test(f)){f=f.replace(/!=(?!=)/g,'!==');c.push('"!="→"!=="');}return{fixed:f,changes:c,count:c.length};}
  if(action==='document'){const m=[...code.matchAll(/function\s+(\w+)\s*\(([^)]*)\)/g)];return{docs:m.map(x=>({name:x[1],jsdoc:`/**\n * @function ${x[1]}\n${x[2].split(',').map(p=>`* @param {*} ${p.trim()}`).join('\n ')}\n * @returns {*}\n */`})),count:m.length};}
  if(action==='explain'){return{summary:`${code.split('\n').length} lignes · ${(code.match(/function\s+\w+/g)||[]).length} fn · ${/async|await/.test(code)?'async':'sync'}`,logic:['① Init variables','② Logique principale','③ Gestion erreurs','④ Retour résultat']};}
  return{error:`Action inconnue: ${action}`};
}

function compile(code,target){
  if(target==='minify'){const r=code.replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s+/g,' ').replace(/\s*([{}();,:])\s*/g,'$1').trim();const s=code.length-r.length;return{result:r,message:`Minifié — ${s} chars (${Math.round(s/code.length*100)||0}%)`,originalSize:code.length,resultSize:r.length};}
  if(target==='es6-to-es5'){let r=code.replace(/const\s+(\w+)\s*=\s*\(([^)]*)\)\s*=>\s*\{/g,'function $1($2) {').replace(/`([^`]*)`/g,(_,s)=>'"'+s.replace(/\$\{([^}]+)\}/g,'"+ ($1) +"')+'"').replace(/\bconst\b/g,'var').replace(/\blet\b/g,'var');return{result:r,message:'ES6→ES5',originalSize:code.length,resultSize:r.length};}
  return{error:`Target inconnu: ${target}`};
}

function chatReply(msg){
  const m=msg.toLowerCase();
  if(/bonjour|salut|hello/.test(m))return'👋 Bonjour ! Je suis votre assistant Cloud IDE v5. Posez vos questions sur le code, Docker, Nginx ou l\'IDE !';
  if(/docker/.test(m))return'🐳 **Docker** : Chaque langage tourne dans un conteneur isolé.\n\n```bash\ndocker-compose up -d    # démarrer\ndocker-compose ps       # statut\ndocker-compose logs -f  # logs\n```\n\nRunners disponibles : Python, PHP, Java, Go, Ruby, Bash';
  if(/nginx/.test(m))return'⚙️ **Nginx** est configuré comme reverse proxy sur le port 80.\n\nIl redirige :\n• `/api/*` → Node.js :3000\n• Fichiers statiques → `/var/www/cloudide`\n• Rate limiting activé\n\nTest : `curl http://localhost/health`';
  if(/python.*erreur|erreur.*python/.test(m))return'🐍 **Erreurs Python fréquentes** :\n• `IndentationError` → mauvaise indentation (4 espaces)\n• `SyntaxError` → deux-points manquants après `if/for/def`\n• `NameError` → variable non définie\n\nActivez Python dans l\'IDE (icône 🐍) et cliquez Exécuter !';
  if(/git/.test(m))return'🔀 **Git dans l\'IDE** :\n\nTerminal intégré :\n```\ngit stage app.js       # ajouter\ngit commit feat: X     # committer\ngit log                # historique\ngit status             # statut\n```\nOu utilisez le panneau **Git** (onglet droit).';
  if(/github/.test(m))return'🐙 **GitHub** :\n\n1. Configurez vos tokens dans `.env`\n2. Cliquez l\'icône GitHub dans l\'IDE\n3. Connectez votre compte\n4. Importez/exportez vos repos\n\nVous pouvez aussi utiliser `git` directement depuis le terminal.';
  if(/async|await|promise/.test(m))return'⏳ **Async/Await** JS :\n\n```javascript\nasync function getData(url) {\n  try {\n    const res = await fetch(url);\n    const data = await res.json();\n    return data;\n  } catch (err) {\n    console.error("Erreur:", err);\n  }\n}\n```';
  if(/help|aide|que faire/.test(m))return'🆘 **Aide** :\n\n• 🐛 Déboguer votre code\n• 📚 Expliquer des concepts\n• 🐳 Configurer Docker\n• ⚙️ Nginx et déploiement\n• 🔀 Git et GitHub\n• ⚡ Optimisation et bonnes pratiques\n\nPosez simplement votre question !';
  const reps=['💡 Utilisez le bouton **IA** dans l\'IDE pour analyser votre code automatiquement.','🔍 Essayez la commande `analyze` dans le terminal intégré pour des métriques détaillées.','📖 Consultez les **pages Learning** pour des leçons interactives avec exemples pratiques.','⚡ Raccourci : `Ctrl+Enter` pour exécuter, `Ctrl+S` pour sauvegarder.'];
  return reps[Math.floor(Math.random()*reps.length)];
}

async function router(req,res){
  const parsed=url.parse(req.url,true),pathname=parsed.pathname.replace(/\/+/g,'/'),method=req.method.toUpperCase(),sid=req.headers['x-session-id']||'default';
  if(method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type,X-Session-Id,Authorization'});res.end();return;}
  if(!pathname.startsWith('/api/')){const t=pathname==='/'?'/dashboard.html':pathname;serveFile(res,path.join(ROOT,t));return;}
  const body=(method==='POST'||method==='PUT')?await readBody(req):{};
  if(pathname==='/health'||pathname==='/api/health'){send(res,200,{ok:true,ts:Date.now()});return;}
  if(method==='GET'&&pathname==='/api/stats'){send(res,200,{status:'online',uptime:uptime(),sessions:store.files.size,memory:`${Math.round(process.memoryUsage().heapUsed/1024/1024)}MB`,node:process.version,runners:Object.keys(RUNNERS).filter(k=>RUNNERS[k]),timestamp:new Date().toISOString()});return;}
  if(method==='POST'&&pathname==='/api/run'){const{code='',language='javascript'}=body;if(!code.trim()){send(res,400,{error:'Code vide'});return;}if(language==='javascript'){send(res,200,runJS(code));return;}const ru=RUNNERS[language];if(!ru){send(res,400,{error:`Langage non supporté: ${language}`});return;}const result=await proxyRun(ru+'/run',{code,language,stdin:body.stdin||''});send(res,200,result);return;}
  if(method==='POST'&&pathname==='/api/format'){send(res,200,format(body.code||''));return;}
  if(method==='POST'&&pathname==='/api/analyze'){send(res,200,analyze(body.code||''));return;}
  if(method==='POST'&&pathname==='/api/ai'){send(res,200,aiHandle(body.action,body.code||''));return;}
  if(method==='POST'&&pathname==='/api/compile'){send(res,200,compile(body.code||'',body.target||'minify'));return;}
  if(method==='POST'&&pathname==='/api/chat'){const{message='',clearHistory=false}=body;const hist=getChat(sid);if(clearHistory){hist.length=0;send(res,200,{cleared:true});return;}if(!message.trim()){send(res,400,{error:'Message vide'});return;}const reply=chatReply(message);hist.push({role:'user',content:message,ts:Date.now()},{role:'assistant',content:reply,ts:Date.now()});if(hist.length>100)hist.splice(0,2);send(res,200,{reply,history:hist.slice(-20)});return;}
  if(method==='GET'&&pathname==='/api/chat/history'){send(res,200,{history:getChat(sid)});return;}
  if(method==='GET'&&pathname==='/api/runners'){const checks=await Promise.all(Object.entries(RUNNERS).map(async([lang,u])=>{if(!u)return{lang,status:'local',url:null};try{const r=await new Promise(resolve=>{const p=new URL(u);const req2=http.request({hostname:p.hostname,port:p.port,path:'/health',method:'GET'},res=>{let d='';res.on('data',c=>d+=c);res.on('end',()=>{try{resolve(JSON.parse(d));}catch{resolve({});}});});req2.on('error',()=>resolve({}));req2.setTimeout(3000,()=>{req2.destroy();resolve({});});req2.end();});return{lang,status:r.ok?'online':'error',url:u};}catch{return{lang,status:'offline',url:u};}}));send(res,200,{runners:checks});return;}
  if(method==='POST'&&pathname==='/api/github'){const{action,...p}=body;if(action==='oauth_url'){if(!GH_ID){send(res,400,{error:'GITHUB_CLIENT_ID non configuré'});return;}const state=crypto.randomBytes(16).toString('hex');send(res,200,{url:`https://github.com/login/oauth/authorize?client_id=${GH_ID}&scope=repo,user&state=${state}`});return;}if(action==='user'||action==='repos'||action==='repo'||action==='commits'||action==='contents'){const ep=action==='user'?'/user':action==='repos'?'/user/repos?sort=updated&per_page=30':action==='repo'?`/repos/${p.owner}/${p.repo}`:action==='commits'?`/repos/${p.owner}/${p.repo}/commits?per_page=20`:`/repos/${p.owner}/${p.repo}/contents/${p.path||''}`;const r=await new Promise(resolve=>{const req2=https.request({hostname:'api.github.com',path:ep,headers:{'Authorization':`Bearer ${p.token}`,'User-Agent':'CloudIDE-Pro/5','Accept':'application/vnd.github.v3+json'}},res=>{let d='';res.on('data',c=>d+=c);res.on('end',()=>{try{resolve(JSON.parse(d));}catch{resolve({raw:d});}});});req2.on('error',e=>resolve({error:e.message}));req2.end();});send(res,200,r);return;}send(res,400,{error:`Action GitHub inconnue: ${action}`});return;}
  if(method==='GET'&&pathname==='/api/files'){const f=getFiles(sid);send(res,200,{files:Object.entries(f).map(([n,c])=>({name:n,size:c.length,ext:n.split('.').pop()}))});return;}
  if(method==='GET'&&pathname.startsWith('/api/files/')){const n=decodeURIComponent(pathname.slice('/api/files/'.length));const f=getFiles(sid);if(!f[n]){send(res,404,{error:'Not found'});return;}send(res,200,{name:n,content:f[n]});return;}
  if(method==='POST'&&pathname==='/api/files'){const{name,content=''}=body;if(!name){send(res,400,{error:'name requis'});return;}if(/[/\\<>:|?* -]|\.\./.test(name)||name.length>128){send(res,400,{error:'Nom de fichier invalide'});return;}getFiles(sid)[name]=content;send(res,200,{success:true,name,size:content.length});return;}
  if(method==='DELETE'&&pathname.startsWith('/api/files/')){const n=decodeURIComponent(pathname.slice('/api/files/'.length));const f=getFiles(sid);if(!f[n]){send(res,404,{error:'Not found'});return;}delete f[n];send(res,200,{success:true,deleted:n});return;}
  if(method==='POST'&&pathname==='/api/git'){const git=getGit(sid),{action,...p}=body;if(action==='status'){send(res,200,{branch:git.current,staging:git.staging,commits:git.commits.length});return;}if(action==='stage'){if(!git.staging.includes(p.file))git.staging.push(p.file);send(res,200,{success:true,staging:git.staging});return;}if(action==='unstage'){git.staging=git.staging.filter(f=>f!==p.file);send(res,200,{success:true,staging:git.staging});return;}if(action==='log'){send(res,200,{commits:git.commits.slice().reverse().slice(0,20)});return;}if(action==='branch'){if(p.name&&!git.branches.includes(p.name))git.branches.push(p.name);send(res,200,{branches:git.branches,current:git.current});return;}if(action==='checkout'){if(!git.branches.includes(p.branch)){send(res,400,{error:'Branche inexistante'});return;}git.current=p.branch;send(res,200,{success:true,current:git.current});return;}if(action==='commit'){if(!git.staging.length){send(res,400,{error:'Rien en staging'});return;}const commit={id:crypto.randomBytes(4).toString('hex'),message:p.message||'Update',files:[...git.staging],timestamp:new Date().toISOString(),author:'Vous'};git.commits.push(commit);git.staging=[];send(res,200,{success:true,commit});return;}send(res,400,{error:`Action git inconnue: ${action}`});return;}
  send(res,404,{error:`Route inconnue: ${method} ${pathname}`});
}

const server=http.createServer(async(req,res)=>{try{await router(req,res);}catch(e){console.error('❌',e.message);try{send(res,500,{error:'Erreur interne'});}catch{}}});
server.on('error',e=>{if(e.code==='EADDRINUSE')console.error(`\n❌ Port ${PORT} occupé.\n`);else console.error('Erreur:',e.message);process.exit(1);});
server.listen(PORT,'0.0.0.0',()=>{
  console.log(`\n╔${'═'.repeat(50)}╗`);
  console.log(`║  ⚡  Cloud IDE Pro v5 — Prêt                   ║`);
  console.log(`╚${'═'.repeat(50)}╝`);
  console.log(`\n  🌐  http://localhost:${PORT}`);
  console.log(`  📡  API     : http://localhost:${PORT}/api/stats`);
  console.log(`  🐳  Runners : http://localhost:${PORT}/api/runners`);
  console.log(`  💬  Chat    : POST http://localhost:${PORT}/api/chat`);
  console.log(`  🐙  GitHub  : ${GH_ID?'configuré ✓':'non configuré (optionnel)'}`);
  console.log(`\n  Node.js ${process.version} · 0 dépendances npm\n`);
});
process.on('SIGINT',()=>{console.log('\n👋 Arrêt.');process.exit(0);});
process.on('SIGTERM',()=>{console.log('\n👋 Arrêt.');process.exit(0);});
