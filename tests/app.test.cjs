const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
function app(saved={}){
  const nodes=new Map();
  function element(){return {value:'',textContent:'',innerHTML:'',style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},removeAttribute(){},querySelectorAll(){return []},scrollIntoView(){},click(){},append(){},remove(){},showModal(){this.open=true},close(){this.open=false;this.onclose?.()}};}
  const document={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)},querySelectorAll(){return []},querySelector(){return element()},addEventListener(){},createElement:element,body:{dataset:{}},visibilityState:'visible'};
  const storage={...saved};
  const context=vm.createContext({document,window:{scrollTo(){},print(){},addEventListener(){}},navigator:{},localStorage:{getItem(k){return storage[k]??null},setItem(k,v){storage[k]=v}},FileReader:class{readAsText(file){this.result=file.content;this.onload();}},structuredClone,console,URL,Blob,setTimeout(){},clearTimeout(){},setInterval(){return 1},clearInterval(){},confirm(){return true}});
  vm.runInContext(source,context);
  return {run:code=>vm.runInContext(code,context),nodes,storage};
}
test('canonical library, durations and references are valid',()=>{
  const a=app(); assert.equal(a.run('LIB.length'),120);
  assert.equal(a.run('plan().blocks.reduce((n,b)=>n+b.min,0)'),90);
  assert.equal(a.run("PLANS.find(p=>p.id==='p2').blocks.reduce((n,b)=>n+b.min,0)"),120);
  assert.equal(a.run("PLANS.find(p=>p.id==='setting90').blocks.reduce((n,b)=>n+b.min,0)"),90);
  assert.equal(a.run('PLANS.every(p=>p.blocks.every(b=>exById(b.exId)))'),true);
  assert.equal(a.run('JSON.stringify(SEED_LIB)===JSON.stringify('+fs.readFileSync('library.json','utf8')+'.library)'),true);
});
test('valid full backup round-trips and malformed data is rejected',()=>{
 const a=app();assert.equal(a.run('validateBackup({library:LIB,plans:PLANS}).library.length'),120);
 for(const input of ['{}','{library:[{id:"bad\\\""}]}','{plans:[{id:"p",name:"x",blocks:[{exId:"a",min:-1}]}]}','{library:[],plans:[{id:"p",name:"x",blocks:[],players:100}]}'])assert.throws(()=>a.run(`validateBackup(${input})`));
 assert.throws(()=>a.run('validateBackup({library:[LIB[0],LIB[0]]})'));
});
test('timer catches up over several blocks after backgrounding',()=>{
 const a=app();a.run('buildRun();goTo(0);play();deadline=Date.now()-370000;step()');
 assert.equal(a.run('idx'),2);assert.ok(a.run('remaining')<=710&&a.run('remaining')>=709);assert.equal(a.run('running'),true);
});
test('pause, resume and navigation keep a single deadline',()=>{
 const a=app();a.run('buildRun();goTo(0);play();deadline=Date.now()+123000;pause()');assert.equal(a.run('remaining'),123);assert.equal(a.run('running'),false);
 a.run('play();goTo(1)');assert.equal(a.run('remaining'),360);assert.ok(a.run('Math.abs(deadline-Date.now()-360000)<100'));
});
test('completion is stable and restart starts at first block',()=>{
 const a=app();a.run('buildRun();goTo(runBlocks.length-1);play();deadline=Date.now()-1000;step()');
 assert.equal(a.run('completed'),true);assert.equal(a.run('running'),false);assert.equal(a.run('remaining'),0);assert.equal(a.nodes.get('playBtn').textContent,'Restart');
 a.run('play()');assert.equal(a.run('idx'),0);assert.equal(a.run('remaining'),300);assert.equal(a.run('running'),true);
});
test('old saved drills migrate without overwriting personal edits or resurrecting deleted originals',()=>{
 const old=JSON.parse(fs.readFileSync('tests/legacy-backup.json','utf8'));
 old.library=old.library.filter(e=>e.id!=='bab1');old.library.find(e=>e.id==='tc3').cue='My cue';old.library[0].fav=true;
 const a=app({'bvt.lib':JSON.stringify(old.library),'bvt.plans':JSON.stringify(old.plans)});
 assert.equal(a.run("exById('bab1')"),undefined);assert.equal(a.run("exById('tc3').cue"),'My cue');assert.equal(a.run("exById('tc3').diagram"),'setting');assert.equal(a.run('LIB[0].fav'),true);assert.equal(a.run("!!exById('new8')"),true);
 const b=app({...a.storage});assert.equal(b.run('LIB.length'),a.run('LIB.length'));
});
test('run instructions are a snapshot of the selected session',()=>{
 const a=app();a.run("buildRun();LIB[0].name='Changed'");assert.notEqual(a.run('runBlocks[0].ex.name'),'Changed');
});
test('all selected diagrams exist and unknown diagrams stay hidden',()=>{
 const a=app();assert.equal(a.run("LIB.every(e=>e.diagram==='court'||!!DIAGRAMS[e.diagram])"),true);
 assert.equal(a.run("diagramFor({diagram:'court'})"),'');assert.equal(a.run("diagramFor({diagram:'unknown'})"),'');
 for(const key of a.run('Object.keys(DIAGRAMS)'))assert.ok(a.run(`DIAGRAMS[${JSON.stringify(key)}]`).includes('<title>'));
});
test('saved empty library and plan arrays recover to valid defaults',()=>{
 const a=app({'bvt.lib':'[]','bvt.plans':'[]'});assert.equal(a.run('LIB.length'),120);assert.ok(a.run('PLANS.length')>0);
});
test('court splitting never loses a pair',()=>{
 const a=app();for(let p=2;p<=40;p++)for(let c=1;c<=6;c++)assert.equal(a.run(`distribute(${p},${c}).per.reduce((n,v)=>n+v,0)`),Math.floor(p/2));
});
test('every figure is to scale: players apart, inside the picture, servers behind the end line',()=>{
 const a=app();
 const figures=JSON.parse(a.run("JSON.stringify(Object.keys(FIGURES).map(k=>({key:k,...parseFigure(FIGURES[k])})))"));
 for(const f of figures){
  const dots=Object.entries(f.players),gap=1.4*f.scale;
  assert.ok(dots.length,f.key);
  for(const [id,p] of dots){
   assert.ok(p.x>=-1.4&&p.x<=9.4&&Math.abs(p.y)<=9.2,`${f.key}: ${id} is outside the picture`);
   assert.ok(a.run(`!!ROLES[${JSON.stringify(/^\d/.test(id)?'1':id[0])}]`),`${f.key}: ${id} has no role name`);
   for(const [other,q] of dots)if(other!==id)assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=gap,`${f.key}: ${id} overlaps ${other}`);
  }
  for(const i of f.items){
   for(const v of Object.values(i))if(typeof v==='number')assert.ok(Number.isFinite(v),`${f.key}: bad number`);
   if(i.a)assert.ok([i.a.x,i.a.y,i.b.x,i.b.y].every(Number.isFinite),`${f.key}: arrow ${i.from}>${i.to} points at nothing`);
   if(i.type==='serve'){
    if(f.key!=='partnerserve')assert.ok(Math.abs(i.a.y)>8,`${f.key}: serve starts inside the court`);
    assert.ok(i.a.y*i.b.y<0,`${f.key}: serve does not cross the net`);
   }
  }
 }
});
test('every drill on court has a figure; only the circuit and the cool-down go without',()=>{
 const a=app();assert.equal(a.run("LIB.filter(e=>!diagramFor(e)).map(e=>e.id).join()"),'cd1,nt8');
 assert.match(a.run("language='de';diagramFor(exById('tc1'))"),/Annahme/);
});
test('version 3 content reaches saved libraries once and keeps personal edits',()=>{
 const a=app();
 a.run("for(const e of LIB)Object.assign(e,structuredClone(CONTENT_BEFORE_V3[e.id]||{}));LIB=LIB.filter(e=>!ADDED_V3.includes(e.id));exById('nt21').cue='My cue';exById('nt30').name='My sets';saveLib()");
 delete a.storage['bvt.content.v3'];
 const b=app({...a.storage});
 assert.equal(b.run('LIB.length'),120);assert.equal(b.run("exById('bab5').diagram"),'butterfly');
 assert.equal(b.run("exById('nt21').cue"),'My cue');assert.equal(b.run("exById('nt30').name"),'My sets');
 b.run("LIB=LIB.filter(e=>e.id!=='sk1');saveLib()");
 assert.equal(app({...b.storage}).run("exById('sk1')"),undefined);
});
if(process.env.EXPORT_DIAGRAMS){const a=app();fs.writeFileSync('/tmp/beach-diagrams.json',a.run('JSON.stringify(DIAGRAMS)'));}

test('failed import leaves library and sessions unchanged',()=>{
 const a=app(); const before=a.run('JSON.stringify({library:LIB,plans:PLANS})');
 a.run(`document.getElementById('importFile').onchange({target:{files:[{content:JSON.stringify({plans:[{id:'badref',name:'Broken reference',blocks:[{exId:'missing',min:5}]}]})}],value:'backup.json'}})`);
 assert.equal(a.run('JSON.stringify({library:LIB,plans:PLANS})'),before);
});
test('valid import merges records and switches to imported plan',()=>{
 const a=app();a.run(`document.getElementById('importFile').onchange({target:{files:[{content:JSON.stringify({library:[{...LIB[0],name:'Updated import'}],plans:[{id:'imported',name:'Imported plan',blocks:[{exId:LIB[0].id,min:7}]}]})}],value:'backup.json'}})`);
 assert.equal(a.run('LIB[0].name'),'Updated import');assert.equal(a.run('plan().id'),'imported');assert.equal(a.run('plan().players'),8);
});
test('Start session starts the clock and preserves run squad when selection changes',()=>{
 const a=app();a.run("document.getElementById('startBtn').onclick();activePlan='np1';renderRunSquad()");
 assert.equal(a.run('running'),true);assert.ok(a.nodes.get('runSquad').innerHTML.includes('<b>8</b> players'));
});
test('storage failures retain edits in memory and show a backup warning',()=>{
 const a=app();a.run("localStorage.setItem=()=>{throw Error('quota')};store.set('test',{value:42})");
 assert.equal(a.run("store.get('test').value"),42);assert.match(a.nodes.get('toast').textContent,/backup/);
});

test('generator has a staged, topic-linked progression with exact durations',()=>{
 const a=app();
 for(const topic of ['mixed','reception','setting','attack','block','transition','defense']){
  for(const total of [45,60,90,120])for(let n=0;n<20;n++){
   const p=a.run(`createGeneratedPlan('${topic}',${total},14,2)`);
   assert.equal(p.blocks.reduce((sum,b)=>sum+b.min,0),total);
   assert.equal(new Set(p.blocks.map(b=>b.exId)).size,7);
   assert.deepEqual(Array.from(p.blocks,b=>b.stage),Array.from(a.run('STAGES')));
   for(const [i,key] of ['simple','decision','complex','game'].entries())assert.equal(a.run(`TOPIC_POOLS['${p.topic}']['${key}'].includes('${p.blocks[i+1].exId}')`),true);
   assert.equal(a.run(`exById('${p.blocks[0].exId}').phase`),'Warm-up');
   assert.equal(p.blocks[5].exId,'new8'); // normal scoring, no artificial contact limits
   assert.equal(a.run(`exById('${p.blocks[6].exId}').phase`),'Cool-down');
   assert.ok(p.blocks.every(b=>b.min>=1&&b.min<=60));
   assert.equal(a.run(`validateBackup({plans:[${JSON.stringify(p)}]}).plans.length`),1);
  }
 }
});
test('generator preserves sessions, rejects invalid settings and handles missing drills atomically',()=>{
 const a=app(),before=a.run('JSON.stringify(PLANS)');
 assert.equal(a.run("createGeneratedPlan('block',60,4,6).courts"),1);
 for(const args of ["'wrong',90,14,2","'setting',61,14,2","'setting',60,2,2","'setting',60,14,0"])assert.throws(()=>a.run(`createGeneratedPlan(${args})`));
 a.run("LIB=LIB.filter(e=>!TOPIC_POOLS.block.simple.includes(e.id))");
 assert.throws(()=>a.run("createGeneratedPlan('block',90,14,2)"));
 assert.equal(a.run('JSON.stringify(PLANS)'),before);
});
test('German preference persists without modifying saved content',()=>{
 const a=app(),before=a.run('JSON.stringify({library:LIB,plans:PLANS})');
 a.run("document.getElementById('language').onchange({target:{value:'de'}})");
 assert.equal(a.run("t('Reception')"),'Annahme');
 assert.equal(a.run("t('4 · Linked complex drill')"),'4 · Komplexe Übungskette');
 assert.equal(a.run('JSON.stringify({library:LIB,plans:PLANS})'),before);
 const b=app({...a.storage});assert.equal(b.run('language'),'de');
 assert.match(b.run("createGeneratedPlan('setting',90,14,2).name"),/Zuspiel/);
});
test('fresh sessions default to eight players and one court; saved settings survive',()=>{
 const a=app();assert.equal(a.run('plan().players'),8);assert.equal(a.run('plan().courts'),1);
 a.run("document.getElementById('newPlan').onclick()");assert.equal(a.run('plan().players'),8);assert.equal(a.run('plan().courts'),1);
 a.run('plan().players=12;plan().courts=2;savePlans()');
 const b=app({...a.storage});assert.equal(b.run('plan().players'),12);assert.equal(b.run('plan().courts'),2);
 const manifest=JSON.parse(fs.readFileSync('version.json','utf8'));assert.equal(manifest.version,a.run('APP_VERSION'));
});

test('old 14/2 defaults migrate once while other settings and later overrides survive',()=>{
 const saved=[{id:'old',name:'Old default',players:14,courts:2,blocks:[{exId:'wm1',min:5}]},{id:'custom',name:'Custom',players:10,courts:2,blocks:[]}];
 const a=app({'bvt.plans':JSON.stringify(saved),'bvt.content.v2':'true'});
 assert.equal(a.run('plan().players'),8);assert.equal(a.run('plan().courts'),1);
 assert.equal(a.run("PLANS.find(p=>p.id==='custom').players"),10);assert.equal(a.run("PLANS.find(p=>p.id==='custom').courts"),2);
 a.run('plan().players=14;plan().courts=2;savePlans()');
 const b=app({...a.storage});assert.equal(b.run('plan().players'),14);assert.equal(b.run('plan().courts'),2);
});
test('warm-up upgrade adds new games once, preserves edits/deletions and localizes display only',()=>{
 const old=JSON.parse(fs.readFileSync('tests/legacy-backup.json','utf8'));
 const a=app({'bvt.lib':JSON.stringify(old.library),'bvt.content.v2':'true','bvt.language':'"de"'});
 assert.equal(a.run("LIB.filter(e=>e.id.startsWith('wu')).length"),6);
 assert.equal(a.run("displayExercise(exById('wuhands')).name"),'Zwei einhändige Kontakte + rüber');
 assert.equal(a.run("exById('wuhands').name"),'Two one-handed touches + send');
 a.run("exById('wuhands').cue='Mein Hinweis';exById('wuhands').fav=true;LIB=LIB.filter(e=>e.id!=='wu3m');saveLib()");
 const b=app({...a.storage});assert.equal(b.run("exById('wu3m')"),undefined);
 assert.equal(b.run("displayExercise(exById('wuhands')).cue"),'Mein Hinweis');assert.equal(b.run("exById('wuhands').fav"),true);
 assert.equal(b.run("LIB.filter(e=>e.id==='wuhands').length"),1);
});
test('every library exercise can expand in English and German without a runtime error',()=>{
 const a=app();for(const lang of ['en','de'])a.run(`language='${lang}';for(const e of LIB){libOpenId=e.id;renderLib();}`);
 assert.match(a.nodes.get('libList').innerHTML,/Baggern und Position wechseln/);
});

test('an idle Run view follows the selected plan, a started one stays fixed',()=>{
 const a=app();a.run("switchTab('run')");const first=a.run('runBlocks.length');
 a.run("document.getElementById('planSwitch').onchange({target:{value:'p2'}});switchTab('run')");
 assert.notEqual(a.run('runBlocks.length'),first);assert.equal(a.run('runConfig.name'),'Extended 120 (2h)');
 a.run("play();document.getElementById('planSwitch').onchange({target:{value:'p1'}});switchTab('run')");
 assert.equal(a.run('runConfig.name'),'Extended 120 (2h)');
 a.run("pause();switchTab('plan');switchTab('run')");assert.equal(a.run('runConfig.name'),'Extended 120 (2h)');
});
test('a running or paused timer survives a reload; finished, reset and stale ones do not',()=>{
 const a=app();a.run('buildRun();play();goTo(1);deadline=Date.now()+100000;saveRun()');
 const b=app({...a.storage});assert.equal(b.run('running'),true);assert.equal(b.run('idx'),1);assert.ok(b.run('remaining')<=100&&b.run('remaining')>=98);
 b.run('pause()');const c=app({...b.storage});
 assert.equal(c.run('running'),false);assert.equal(c.run('started'),true);assert.equal(c.run('remaining'),b.run('remaining'));
 const stale=JSON.parse(a.storage['bvt.run']);stale.savedAt-=13*3600*1000;
 assert.equal(app({...a.storage,'bvt.run':JSON.stringify(stale)}).run('started'),false);
 c.run("document.getElementById('resetBtn').onclick()");assert.equal(app({...c.storage}).run('started'),false);
 a.run('goTo(runBlocks.length-1);finish()');assert.equal(app({...a.storage}).run('started'),false);
});
test('stepping back after the end offers Resume, not Restart',()=>{
 const a=app();a.run('buildRun();play();goTo(runBlocks.length-1);finish()');assert.equal(a.nodes.get('playBtn').textContent,'Restart');
 a.run("document.getElementById('prevBtn').onclick()");assert.equal(a.nodes.get('playBtn').textContent,'Resume');
});
test('editing keeps every diagram preset, extra fields and the favourite',()=>{
 const a=app();a.run("exById('new1').fav=true");
 for(const key of a.run('Object.keys(DIAGRAMS)')){
  a.run(`exById('new1').diagram='${key}';openEditor('new1');document.getElementById('edSave').onclick()`);
  assert.equal(a.run("exById('new1').diagram"),key);assert.ok(a.nodes.get('edDiagram').innerHTML.includes(`value="${key}"`));
 }
 assert.equal(a.run("exById('new1').fav"),true);assert.equal(a.run("exById('new1').level"),a.run("SEED_LIB.find(e=>e.id==='new1').level"));assert.equal(a.run('LIB.length'),a.run('SEED_LIB.length'));
});
test('search matches all words in any order',()=>{
 const a=app();const count=q=>{a.run(`document.getElementById('libSearch').oninput({target:{value:${JSON.stringify(q)}}})`);return +a.nodes.get('libCount').textContent.split(' ')[0];};
 const both=count('serve passing');assert.ok(both>0);assert.equal(both,count('PASSING  serve'));assert.ok(both<count('serve'));
 assert.equal(count('zzz'),0);assert.match(a.nodes.get('libList').innerHTML,/No exercise matches/);
});
test('a dangling active session falls back to the first and can be deleted',()=>{
 const a=app({'bvt.active':'"gone"'});const n=a.run('PLANS.length');
 a.run("document.getElementById('delPlan').onclick()");assert.equal(a.run('PLANS.length'),n-1);
});
test('every text passed to t() has a German translation',()=>{
 const a=app(),texts=[...source.matchAll(/\bt\('((?:[^'\\]|\\.)+)'/g)].map(m=>m[1].replaceAll('\\n','\n'));
 assert.ok(texts.length>40);
 assert.deepEqual(texts.filter(x=>!a.run(`Object.hasOwn(DE,${JSON.stringify(x)})`)),[]);
});

// Made-up people in the layout of a sign-up sheet. Never put real names or a real link here.
const SHEET_ID='EXAMPLE_sheet_id_0123456789',SHEET_LINK=`https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit?gid=7#gid=7`;
const SHEET_CSV=['Beach sign-up 26/27,,,,,','"Wednesday, 19:30-21:00 ",,,,,',',Mi,Mi,Mi,,30',',01.02.2020,30.12.2098,06.01.2099,,','Coach,,,,,',
 'Coach One,no,yes,offen,,','Player A,yes,offen,offen,,','Total Spieler,3,2,1,,','Spieler,,,,,','Player A,yes,yes,offen,,"33,33%"','"B, ""Bo""",no,ausgesetzt,yes,,','<i>C</i> ,yes,Ja,no,,','Player D,yes,,no,,',',"60,00%","80,00%","40,00%",,'].join('\r\n');
const names=(a,code)=>JSON.parse(a.run(`JSON.stringify(${code})`));
function linked(extra={}){
 const roster=app().run(`JSON.stringify({...parseRoster(${JSON.stringify(SHEET_CSV)}),at:Date.now()})`);
 return app({'bvt.sheet':JSON.stringify({id:SHEET_ID,gid:'7'}),'bvt.roster':roster,...extra});
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function serve(a,reply){a.requests=[];a.run('globalThis').fetch=async(url,options)=>{a.requests.push({url,options});return reply();};}
const csvReply=(text=SHEET_CSV,type='text/csv; charset=utf-8',ok=true)=>()=>({ok,headers:{get:()=>type},text:async()=>text});
async function submit(a,link){a.nodes.get('roster');a.run("document.getElementById('sheetLink')").value=link;a.run("rosterForm=true;document.getElementById('roster').onsubmit({preventDefault(){}})");await flush();await flush();}

test('the sheet shows who comes on the next date, with coaches, totals and absences told apart',()=>{
 const a=linked(),day=names(a,'rosterDay()');
 assert.equal(day.date,'2098-12-30');assert.deepEqual(day.yes,['Player A','<i>C</i>']);
 assert.deepEqual(day.no,['B, "Bo"']);assert.deepEqual(day.open,['Player D']);assert.deepEqual(day.coaches,['Coach One']);
 assert.deepEqual(day.upcoming.map(d=>d.date),['2098-12-30','2099-01-06']); // past dates are not offered
 assert.ok(!a.nodes.get('roster').innerHTML.includes('<i>'));assert.match(a.nodes.get('roster').innerHTML,/&lt;i&gt;C/);
 a.run("document.getElementById('roster').onchange({target:{id:'rosterDate',value:'2099-01-06'}})");
 assert.deepEqual(names(a,'rosterDay().yes'),['B, "Bo"']);
 a.run("switchTab('run')");assert.match(a.nodes.get('runSquad').innerHTML,/B, &quot;Bo&quot;/);
});
test('today is still upcoming and an old sheet asks for a new link',()=>{
 const a=linked();a.run('roster.dates=[todayISO()];roster.people.forEach(p=>p.answers.length=1)');
 assert.equal(a.run('rosterDay().date===todayISO()'),true);
 a.run("roster.dates=['2020-02-01'];paintRoster()");assert.equal(a.run('rosterDay()'),null);assert.match(a.nodes.get('roster').innerHTML,/No upcoming date/);
});
test('sheet dates and links are read strictly',()=>{
 const a=app();
 for(const [text,date] of [['30.12.2026','2026-12-30'],['Mi 6.1.27','2027-01-06'],['2026-12-30','2026-12-30'],['Winter 26/27',null],['31.13.2026',null],['80,00%',null]])assert.equal(a.run(`readDate(${JSON.stringify(text)})`),date);
 assert.deepEqual(names(a,`parseSheetLink(${JSON.stringify(SHEET_LINK)})`),{id:SHEET_ID,gid:'7'});
 assert.deepEqual(names(a,`parseSheetLink('https://docs.google.com/spreadsheets/u/1/d/${SHEET_ID}/edit')`),{id:SHEET_ID,gid:null});
 for(const bad of ['','abc',`https://example.com/spreadsheets/d/${SHEET_ID}/edit`,`https://docs.google.com/document/d/${SHEET_ID}/edit`,`javascript:alert(1)`])assert.equal(a.run(`parseSheetLink(${JSON.stringify(bad)})`),null);
});
test('linking only reads the sheet, anonymously, and keeps link and names out of backups and sessions',async()=>{
 const a=app();assert.equal(a.run('sheet'),null);assert.match(a.nodes.get('roster').innerHTML,/Link player list/);
 serve(a,csvReply());await submit(a,SHEET_LINK);
 assert.equal(a.requests.length,1);const {url,options}=a.requests[0];
 assert.equal(url,`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=7`);
 assert.equal(options.method,undefined);assert.equal(options.body,undefined);assert.equal(options.credentials,'omit');
 assert.equal(JSON.parse(a.storage['bvt.sheet']).id,SHEET_ID);assert.match(a.storage['bvt.roster'],/Player A/);
 a.run("document.getElementById('roster').onclick({target:{closest:()=>({dataset:{act:'use'}})}});buildRun();play()");
 assert.equal(a.run('plan().players'),2);
 for(const key of ['bvt.plans','bvt.lib','bvt.run'])assert.ok(!/Player A|EXAMPLE/.test(a.storage[key]||''),key);
 a.run("document.getElementById('roster').onclick({target:{closest:()=>({dataset:{act:'unlink'}})}})");
 assert.equal(a.storage['bvt.sheet'],'null');assert.equal(a.storage['bvt.roster'],'null');
});
test('a link that cannot be read keeps the previous sheet and names',async()=>{
 const a=linked(),before=a.storage['bvt.roster'],other=SHEET_LINK.replace('EXAMPLE','ANOTHER');
 for(const [reply,message] of [[csvReply('','text/html',false),/not found/],[csvReply('a,b\n1,2'),/No dates/],[()=>{throw Error('offline')},/Could not read/]]){
  serve(a,reply);await submit(a,other);
  assert.match(a.nodes.get('sheetStatus').innerHTML,message);assert.equal(a.run('sheet.id'),SHEET_ID);assert.equal(a.storage['bvt.roster'],before);
 }
 serve(a,csvReply());await submit(a,other);assert.equal(a.run('sheet.id'),SHEET_ID.replace('EXAMPLE','ANOTHER'));
});
