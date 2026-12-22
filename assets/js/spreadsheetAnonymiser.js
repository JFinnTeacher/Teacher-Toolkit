/* ---------------------------------------------------------------
   Spreadsheet Anonymiser
   Replaces names and other personal details in .xlsx, .xlsm and .csv
   files, consistently across several files. Everything runs in this
   browser tab: files are never uploaded, nothing is saved to
   localStorage, and all data is cleared when the page is left.
   Needs assets/js/vendor/exceljs.min.js (and jszip.min.js for the zip
   download), loaded before this script.
--------------------------------------------------------------- */
(() => {
const $=i=>document.getElementById(i),h=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const TYPES={keep:'Keep as is',full:'Full name',first:'First name',last:'Surname',email:'Email',phone:'Phone',match:'ID, same as name',id:'Other number',address:'Address',date:'Date, keep year',code:'Label and number',blank:'Clear the cells'};
const FIRST='Alex Robin Sam Jamie Casey Morgan Riley Jordan Taylor Quinn Rowan Avery Charlie Drew Frankie Harley Jesse Kerry Lee Logan Max Nicky Parker Reese River Rory Sasha Shay Skyler Toby Val Ari Billie Blair Bobbie Cameron Corey Dale Dana Devon Ellis Emery Finley Glenn Hayden Indie Jules Kit Lane Marley Micah Noel Oakley Pat Peyton Remy Sage Shiloh Stevie Tatum Tracy Wren Zion Ash Bailey Brook Darcy Eden Francis'.split(' ');
const LAST='Ashford Barton Birch Bolton Carver Clayton Colby Crane Dalton Denton Draper Easton Elmwood Fairley Farrow Fenton Fielding Foster Garland Granger Hadley Harlow Hartley Hawthorn Heath Holden Holloway Hurst Kendal Kirby Langley Lawson Linden Lockwood Marlow Marsden Mercer Milton Norwood Oakes Osborne Paxton Pemberton Prescott Radley Ramsey Redfern Ridley Rowley Selby Shelton Shepherd Sheridan Stanton Stratton Sutton Tanner Thorne Tilden Upton Wainwright Walton Webster Weston Whitaker Winslow Woodley Yardley Alder Beckett Calder'.split(' ');
const rnd=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/[’‘`]/g,"'").trim().replace(/\s+/g,' ').toLowerCase();
let files=[],S={},turn=0,orig=new Set(),knownF=new Set(),knownL=new Set(),look=new Map(),seen=new Map(),saver=null,isSample=false,nid=1,gen=0;

/* ---------- reading cells ---------- */
const plain=v=>v&&v.richText?v.richText.map(r=>r.text).join(''):v;
function val(cell){let v=cell.value;if(v==null)return null;if(v instanceof Date)return v;
 if(typeof v==='object'){if('richText'in v)return plain(v);if('hyperlink'in v)return plain(v.text)??'';if('formula'in v||'sharedFormula'in v)v=v.result;if(v==null)return null;if(v instanceof Date)return v;if(typeof v==='object')return null}
 return v}
const slave=c=>c.isMerged&&c.master!==c;
const show=v=>v instanceof Date?(isNaN(v)?'':v.toISOString().slice(0,10).split('-').reverse().join('/')):v==null?'':String(v);
function norm(t,v){if(v instanceof Date)return isNaN(v)?'':v.toISOString().slice(0,10);let s=fold(v);if(t==='phone'){s=s.replace(/\D/g,'').replace(/^(00)?353/,'').replace(/^0+/,'')||s}return s}

/* ---------- replacements ---------- */
const cat=t=>S[t]||(S[t]={m:new Map,r:new Set});
function entry(t,o,make,k=norm(t,o)){const c=cat(t);let e=c.m.get(k);
 if(!e){let r,i=0;do r=make(c.m.size,i++);while(i<600&&(c.r.has(fold(r))||(orig.has(fold(r))&&i<500)));e={o:show(o),r};c.m.set(k,e);c.r.add(fold(r))}
 e.u=turn;return e.r}
const pool=(a,i)=>i<60?a[rnd(a.length)]:a[rnd(a.length)]+'-'+a[rnd(a.length)];
const pad=n=>String(n).padStart(3,'0');
const like=(o,r)=>/\p{L}{2}/u.test(o)&&o===o.toUpperCase()&&o!==o.toLowerCase()?r.toUpperCase():r;
const PRE=new Set("o ni nic ui mac mc de del della van von der den la le al el bin di da dos st".split(' '));
function split(s){s=s.trim().replace(/\s+/g,' ');let t='';const m=s.match(/^(mr|mrs|ms|miss|dr|prof|sr|fr)\.?\s+/i);if(m){t=m[0];s=s.slice(t.length)}
 const c=s.indexOf(',');if(c>0)return{t,l:s.slice(0,c).trim(),f:s.slice(c+1).trim(),comma:1};
 const w=s.split(' ');if(w.length<2)return knownL.has(fold(s))&&!knownF.has(fold(s))?{t,f:'',l:s}:{t,f:s,l:''};
 const cut=i=>({t,f:w.slice(0,i).join(' '),l:w.slice(i).join(' ')});
 for(let i=1;i<w.length;i++){const x=cut(i);if(knownF.has(fold(x.f))&&knownL.has(fold(x.l)))return x}
 for(let i=1;i<w.length-1;i++)if(PRE.has(fold(w[i])))return cut(i);
 return cut(w.length-1)}
const first=o=>like(o,entry('first',o,(n,i)=>pool(FIRST,i))),last=o=>like(o,entry('last',o,(n,i)=>pool(LAST,i)));
const shape=(s,i)=>{const x=i>200?s+'0'.repeat(Math.ceil((i-200)/100)):s;let lead=true;return x.replace(/[\p{L}\d]/gu,c=>{let r;if(/\d/.test(c))r=lead&&c!=='0'?1+rnd(9):rnd(10);else{r=String.fromCharCode(97+rnd(26));if(c!==c.toLowerCase())r=r.toUpperCase()}lead=false;return r})};
function dateParts(v){if(v instanceof Date)return isNaN(v)?null:{d:v,out:d=>d};
 if(typeof v==='number'&&v>1&&v<80000)return{d:new Date(Math.round((v-25569)*864e5)),out:d=>Math.round(d/864e5+25569)};
 const s=String(v);let m;if(m=s.match(/^\s*(\d{4})([-\/.])(\d{1,2})\2(\d{1,2})/))return{d:new Date(Date.UTC(+m[1],m[3]-1,+m[4])),out:d=>[d.getUTCFullYear(),pad(d.getUTCMonth()+1).slice(1),pad(d.getUTCDate()).slice(1)].join(m[2])};
 if(m=s.match(/^\s*(\d{1,2})([-\/. ])(\d{1,2})\2(\d{4}|\d{2})\b/)){const y=+m[4]<100?(+m[4]>40?1900:2000)+ +m[4]:+m[4];return{d:new Date(Date.UTC(y,m[3]-1,+m[1])),out:d=>[pad(d.getUTCDate()).slice(1),pad(d.getUTCMonth()+1).slice(1),y].join(m[2])}}
 return null}
/* numbered labels: one number per person, however the name is laid out */
const num=()=>$('style').value==='num',word=()=>$('lab').value.trim()||'Student',NAMES={full:1,first:1,last:1};
function pair(sh,col){const same=sh.cols.filter(c=>c.type===col.type),other=sh.cols.filter(c=>c.type===(col.type==='first'?'last':'first'));return other[same.indexOf(col)]}
function person(v,col,f,sh,rn){const s=show(v).trim().replace(/\s+/g,' ');let p;if(col.type==='full')p=split(s);else{const q=pair(sh,col),o=q?show(val(f.wb.getWorksheet(sh.id).getRow(rn).getCell(q.c))).trim().replace(/\s+/g,' '):'';p=col.type==='first'?{f:s,l:o}:{f:o,l:s}}
 return{f:p.f,l:p.l,o:[p.f,p.l].filter(Boolean).join(' '),second:col.type==='last'&&!!p.f}}
function number(p){const r=entry('name',p.o,(n,i)=>word()+pad(n+1+i)),e=cat('name').m.get(norm('name',p.o));e.f=p.f;e.l=p.l;return r}
/* an ID column follows the name on its row; a file with IDs but no names uses the link found in another file */
let links=new Map;const LINK='linked id',real=c=>c.type==='match'&&!num()?'id':c.type;
function rowPerson(f,sh,rn){for(const c of sh.cols)if(NAMES[c.type]){const p=person(val(f.wb.getWorksheet(sh.id).getRow(rn).getCell(c.c)),c,f,sh,rn);if(p.o)return p}return null}
const linked=(v,f,sh,rn)=>rowPerson(f,sh,rn)||[...(links.get(norm('id',v))||new Map).values()][0]||null;
function matchId(v,f,sh,rn){const s=show(v),p=linked(v,f,sh,rn),m=cat(LINK).m,k=norm(LINK,s),e=m.get(k);if(!p&&e&&e.lock){e.u=turn;return e.r}
 const x=number(p||{o:'ID '+s,f:'',l:''});if(e)e.u=turn;else m.set(k,{o:s,r:x,u:turn});return x}
function alias(col,v,f,sh,rn){const t=real(col);if(v==null||String(v).trim()==='')return v;const s=show(v);
 if(t==='blank')return null;if(t==='match')return matchId(v,f,sh,rn);if(NAMES[t]&&num()){const p=person(v,col,f,sh,rn),r=number(p);return p.second?null:r}if(t==='first')return first(s);if(t==='last')return last(s);
 if(t==='full'){const c=cat('full'),k=norm(t,s),e=c.m.get(k);if(e){e.u=turn;const p=split(s);if(!e.lock){if(p.f)first(p.f);if(p.l)last(p.l)}return like(s,e.r)}
  const p=split(s),f=p.f&&first(p.f),l=p.l&&last(p.l),r=p.t+(p.comma?l+', '+f:[f,l].filter(Boolean).join(' '));c.m.set(k,{o:s,r,u:turn});return r}
 if(t==='email')return entry(t,s,(n,i)=>`user${pad(n+1+i)}@example.com`);
 if(t==='phone')return entry(t,s,(n,i)=>'000 000 '+String(n+1+i).padStart(4,'0'));
 if(t==='address')return entry(t,s,(n,i)=>`${n+1+i} Sample Road`);
 if(t==='id'){const r=entry(t,s,(n,i)=>shape(s,i));return typeof v==='number'&&!isNaN(r)?Number(r):r}
 if(t==='date'){const p=dateParts(v);if(!p||isNaN(p.d))return null;const y=p.d.getUTCFullYear(),leap=new Date(Date.UTC(y,1,29)).getUTCMonth()===1?366:365;
  const r=entry('date',p.d,()=>new Date(Date.UTC(y,0,1+rnd(leap))).toISOString().slice(0,10));return p.out(new Date(r+'T00:00:00Z'))}
 const g=col.group.trim()||'Person';return entry('code: '+g,s,(n,i)=>g+pad(n+1+i))}

/* ---------- mentions in free text ---------- */
const WORD=/[\p{L}\p{N}]\p{M}*(?:[\p{L}\p{N}]\p{M}*|['’@.\-_](?=[\p{L}\p{N}]))*/gu;
const toks=s=>[...String(s).matchAll(WORD)];
function buildLook(){look=new Map();const key=x=>toks(x).map(y=>fold(y[0])).join(' ');
 if(S.name){const one=new Map;for(const e of S.name.m.values()){if(e.u!==turn)continue;look.set(key(e.o),e.r);if(e.f&&e.l){look.set(key(e.l+' '+e.f),e.r);for(const x of[e.f,e.l]){const k=key(x);one.set(k,one.has(k)&&one.get(k)!==e.r?word():e.r)}}}
  for(const[k,x]of one)if(k.length>1&&!look.has(k))look.set(k,x)}
 for(const t in S){if(t==='date'||t==='name')continue;for(const e of S[t].m.values()){if(e.u!==turn)continue;const w=toks(e.o).map(x=>fold(x[0])),k=w.join(' ');
  if(k.length<3&&!/^(first|last)$/.test(t)||k.length<2||(/^[\d .\-]+$/.test(k)&&k.replace(/\D/g,'').length<5))continue;if(!look.has(k)&&w.length<9)look.set(k,e.r)}}}
function swap(s){if(typeof s!=='string'||!s||!look.size)return null;const w=toks(s);let out='',at=0,hit=[];
 for(let i=0;i<w.length;i++)for(let n=Math.min(8,w.length-i);n>0;n--){const a=w[i].index,z=w[i+n-1];let b=z.index+z[0].length,p=w.slice(i,i+n).map(x=>fold(x[0])),r=look.get(p.join(' '));
  if(r==null&&/['’]s$/i.test(z[0])){p[n-1]=p[n-1].slice(0,-2);r=look.get(p.join(' '));b-=2}
  if(r==null||(n===1&&/^\p{Ll}/u.test(w[i][0])&&!/[@\d]/.test(w[i][0])))continue;
  hit.push([s.slice(a,b),r]);out+=s.slice(at,a)+r;at=b;i+=n-1;break}
 return hit.length?{t:out+s.slice(at),hit}:null}

/* ---------- walk a workbook ---------- */
const clean=v=>v===undefined?null:v;
function walk(f,wb,apply){const on=$('swap').checked,res={n:0,other:[],warn:[]};
 const note=(where,x)=>{for(const[a,b]of x.hit)res.other.push({where,a,b})};
 if(apply)wb.eachSheet(ws=>{const fs=[];ws.eachRow(r=>r.eachCell(c=>{if(c.value&&c.value.sharedFormula||c.value&&c.value.shareType==='shared')fs.push([c,c.formula,c.result])}));for(const[c,formula,result]of fs)c.value={formula,result}});
 for(const sh of f.sheets){const ws=wb.getWorksheet(sh.id),by=new Map(sh.cols.map(c=>[c.c,c]));
  if(swap(ws.name))res.warn.push(`The tab name "${ws.name}" in ${f.name} contains a marked value. Rename it in Excel.`);
  ws.eachRow((row,rn)=>row.eachCell((c,cn)=>{if(slave(c))return;const where=`${f.name}, ${sh.name} ${c.address}`,col=by.get(cn);
   if(c.note){const t=typeof c.note==='string'?c.note:(c.note.texts||[]).map(x=>x.text).join(''),x=swap(t);if(x){note(where+' note',x);if(apply&&on)c.note=x.t}}
   if(rn===sh.hdr)return;
   if(col&&col.type!=='keep'&&rn>sh.hdr){const v=val(c);if(v==null){if(apply&&c.value&&c.value.formula)c.value=null;return}res.n++;if(apply)c.value=clean(alias(col,v,f,sh,rn));return}
   const raw=c.value,v=val(c);
   if(typeof v==='number'){if(Number.isInteger(v)&&look.has(String(v)))res.warn.push(`${where}: the number ${v} matches a marked value and was left alone.`);return}
   const em=((typeof v==='string'?v:'')+' '+(raw&&raw.hyperlink||'')).match(/[^\s:<>,;]+@[^\s:<>,;]+\.\w+/);if(em&&!look.has(fold(em[0])))res.warn.push(`${where}: contains the email address ${em[0]}, which is not in a marked column.`);
   const x=swap(v),lx=raw&&raw.hyperlink?swap(decodeSafe(raw.hyperlink)):null,fx=raw&&raw.formula?swap(raw.formula):null;
   if(x||lx||fx){note(where,x||lx||fx);if(apply&&on)c.value=x?x.t:v}}));
  if(apply){const d=ws.dataValidations&&ws.dataValidations.model;if(d)for(const k in d)if(d[k]&&(d[k].formulae||[]).some(q=>swap(String(q))))delete d[k];
   const hf=ws.headerFooter||{};for(const k in hf){const x=swap(hf[k]);if(x&&on)hf[k]=x.t}}
 }return res}
const decodeSafe=s=>{try{return decodeURIComponent(s).replace(/^mailto:/i,'')}catch{return s}};

/* ---------- loading ---------- */
function guess(head,vals){const s=fold(head);if(vals.length&&vals.filter(v=>/^\S+@\S+\.\S+$/.test(v)).length>vals.length/2)return'email';
 if(/first ?name|forename|given name|^first$/.test(s))return'first';if(/surname|last ?name|family name|^last$/.test(s))return'last';if(/e-?mail/.test(s))return'email';if(/phone|mobile|\btel/.test(s))return'phone';if(/address|street/.test(s))return'address';
 if(/birth|\bdob\b/.test(s))return'date';if(/^id$|^(student|pupil|learner|candidate|exam|roll) ?(id|no\.?|num(ber)?)$/.test(s))return'match';if(/\bid\b|eircode|post ?code|pps|(exam|student|roll|candidate|staff|account|customer) ?(no|num)/.test(s))return'id';
 if(/^(full |student |pupil |teacher |parent |guardian |customer |client |staff |employee )?names?$|^(student|pupil|teacher|parent|guardian|customer|client|employee|candidate)s?$/.test(s)&&vals.some(v=>/\p{L}/u.test(v)))return'full';
 return'keep'}
function readCols(ws,sh){const old=new Map((sh.cols||[]).map(c=>[c.c,c]));sh.cols=[];const n=ws.actualColumnCount?ws.columnCount:0;
 for(let c=1;c<=Math.min(n,300);c++){const vals=[];let any=false;const head=show(val(ws.getRow(sh.hdr).getCell(c)));ws.eachRow((r,i)=>{if(i<=sh.hdr||vals.length>=30)return;const v=val(r.getCell(c));if(v!=null&&v!==''){any=true;vals.push(show(v))}});
  if(!any&&!head)continue;const o=old.get(c),g=guess(head,vals);sh.cols.push({c,head:head||'Column '+ws.getColumn(c).letter,type:o?o.type:NAMES[g]?g:'keep',hint:g!=='keep'&&!NAMES[g],group:o?o.group:'Person'})}}
function parseCSV(t){t=t.replace(/^\uFEFF/,'');const l1=t.split(/\r?\n/,1)[0],d=[',',';','\t'].sort((a,b)=>l1.split(b).length-l1.split(a).length)[0],rows=[];let r=[],s='',q=false;
 for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){s+='"';i++}else q=false}else s+=c}else if(c==='"'&&!s)q=true;else if(c===d){r.push(s);s=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;r.push(s);rows.push(r);r=[];s=''}else s+=c}
 if(s||r.length){r.push(s);rows.push(r)}return{rows,d}}
async function open(f){const wb=new ExcelJS.Workbook();if(f.csv){let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(f.buf)}catch{t=new TextDecoder('windows-1252').decode(f.buf)}const p=parseCSV(t);f.d=p.d;const ws=wb.addWorksheet('CSV');p.rows.forEach((r,i)=>r.forEach((v,j)=>{if(v!=='')ws.getCell(i+1,j+1).value=v}));f.shape=p.rows.map(r=>r.length)}else await wb.xlsx.load(f.buf.slice(0));return wb}
async function addFile(name,buf){const f={id:nid++,name,buf,csv:/\.csv$/i.test(name)};f.wb=await open(f);f.sheets=[];
 f.wb.eachSheet(ws=>{if(!ws.actualRowCount)return;let hdr=1,best=0;for(let r=1;r<=Math.min(10,ws.rowCount);r++){let k=0;ws.getRow(r).eachCell(c=>{if(!slave(c)&&typeof val(c)==='string')k++});if(k>best){best=k;hdr=r}}
  const sh={id:ws.id,name:ws.name,hidden:ws.state!=='visible',hdr,show:8};readCols(ws,sh);f.sheets.push(sh)});
 if(!f.sheets.length)throw Error('it has no data');
 const i=files.findIndex(x=>x.name.toLowerCase()===name.toLowerCase());if(i<0){files.push(f);return false}
 for(const sh of f.sheets){const o=files[i].sheets.find(x=>x.name===sh.name);if(o)for(const c of sh.cols){const q=o.cols.find(x=>x.head===c.head);if(q){c.type=q.type;c.group=q.group}}}
 files[i]=f;return true}
const say=t=>$('msg').textContent=t;
async function take(list){const g=gen;const bad=[],up=[];if(isSample){files=[];S={};isSample=false}
 for(const x of list){if(!/\.(xlsx|xlsm|csv)$/i.test(x.name)){bad.push(x.name+': save it as .xlsx in Excel first.');continue}
  say('Reading '+x.name+'...');try{if(await addFile(x.name,await x.arrayBuffer()))up.push(x.name);if(g!==gen)return wipe()}catch(e){bad.push(`${x.name} could not be opened (${e.message}). A password-protected file needs its password removed first.`)}}
 say([up.length?`Updated ${up.join(', ')} with the new version. Names keep the labels they already had.`:'',...bad].filter(Boolean).join(' '));refresh()}

/* ---------- refresh and draw ---------- */
function eachMarked(fn){for(const f of files)for(const sh of f.sheets){const ws=f.wb.getWorksheet(sh.id);for(const col of sh.cols)if(col.type!=='keep')ws.eachRow((r,i)=>{if(i<=sh.hdr)return;const c=r.getCell(col.c);if(slave(c))return;const v=val(c);if(v!=null&&String(v).trim()!=='')fn(f,col,v,sh,i)})}}
function refresh(){turn++;if(S.full)for(const[k,e]of S.full.m)if(!e.lock)S.full.m.delete(k);
 if(S[LINK])for(const[k,e]of S[LINK].m)if(!e.lock)S[LINK].m.delete(k);
 links=new Map;orig=new Set;knownF=new Set;knownL=new Set;seen=new Map;
 eachMarked((f,c,v)=>{if(c.type==='first')knownF.add(fold(v));if(c.type==='last')knownL.add(fold(v))});
 eachMarked((f,c,v)=>{const s=show(v);orig.add(fold(s));if(c.type==='full'){const p=split(s);orig.add(fold(p.f));orig.add(fold(p.l))}});
 eachMarked((f,c,v,sh,rn)=>{if(real(c)!=='match')return;const p=rowPerson(f,sh,rn);if(!p)return;const k=norm('id',v);if(!links.has(k))links.set(k,new Map);const m=links.get(k),n=norm('name',p.o);if(!m.has(n))m.set(n,{...p,id:show(v)})});
 eachMarked((f,c,v,sh,rn)=>{alias(c,v,f,sh,rn);if(c.type==='blank')return;const add=(t,o)=>{if(!o)return;if(!seen.has(t))seen.set(t,new Map);const m=seen.get(t),k=norm(t,o);if(!m.has(k))m.set(k,{o:show(o),in:new Set});m.get(k).in.add(f.id)};
  if(real(c)==='match'){const p=linked(v,f,sh,rn);add('name',p?p.o:'ID '+show(v))}else if(NAMES[c.type]&&num())add('name',person(v,c,f,sh,rn).o);else if(c.type==='full'){const p=split(show(v));add('full',[p.f,p.l].filter(Boolean).join(' '));add('first',p.f);add('last',p.l)}else add(c.type==='code'?'code: '+(c.group.trim()||'Person'):real(c),c.type==='date'?(dateParts(v)||{}).d:v)});
 buildLook();draw()}
function table(f,sh){const ws=f.wb.getWorksheet(sh.id),on=$('swap').checked;let n=0;const rows=[];ws.eachRow((r,i)=>{if(i>sh.hdr){n++;if(rows.length<sh.show)rows.push(r)}});
 return`<div class="sheet"><div class="row"><div><h2>${h(f.name)}</h2><span class="dim">${f.csv?'':'Tab: '+h(sh.name)+(sh.hidden?' (hidden in Excel)':'')+', '}${n} rows</span></div><div class="row"><label>Headings in row<input type="number" min="1" max="${ws.rowCount}" id="h${f.id}-${sh.id}" data-hdr="${f.id},${sh.id}" value="${sh.hdr}"></label><button data-rm="${f.id}" aria-label="Remove ${h(f.name)}">Remove</button></div></div>
<div class="scroll" id="s${f.id}-${sh.id}"><table><thead><tr>${sh.cols.map((c,i)=>`<th class="${c.type==='keep'?'':'on'}">${h(c.head)}<select id="t${f.id}-${sh.id}-${c.c}" data-t="${f.id},${sh.id},${i}" aria-label="What to do with ${h(c.head)}">${[['Names',['keep','full','first','last']],['Other details',['match','id','email','phone','address','date','code','blank']]].map(([g,ks])=>`<optgroup label="${g}">${ks.map(k=>`<option value="${k}"${k===c.type?' selected':''}>${TYPES[k]}</option>`).join('')}</optgroup>`).join('')}</select>${c.type==='code'?`<input type="text" id="g${f.id}-${sh.id}-${c.c}" data-g="${f.id},${sh.id},${i}" value="${h(c.group)}" aria-label="Label word for ${h(c.head)}">`:''}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+sh.cols.map(c=>{const cell=r.getCell(c.c),v=slave(cell)?null:val(cell);
 if(c.type!=='keep'){const a=alias(c,v,f,sh,r.number);return v==null||v===''?'<td></td>':`<td class="on">${a==null?'(cleared)':h(show(a))}<s>${h(show(v))}</s></td>`}
 const x=on&&swap(v);return x?`<td class="on">${h(x.t)}<s>${h(v)}</s></td>`:`<td>${h(show(v))}</td>`}).join('')+'</tr>').join('')}</tbody></table></div>
<div class="foot dim">Showing ${rows.length} of ${n} rows. ${rows.length<n?`<button data-more="${f.id},${sh.id}">Show more</button>`:''}</div></div>`}
const label=t=>t==='name'?'Names':TYPES[t]&&t!=='code'?({full:'Full names',first:'First names',last:'Surnames',email:'Emails',phone:'Phone numbers',id:'Other numbers',address:'Addresses',date:'Dates'})[t]:t.replace(/^code: /,'Label: ');
function draw(){const sc={};document.querySelectorAll('.scroll[id]').forEach(e=>sc[e.id]=e.scrollLeft);const act=document.activeElement&&document.activeElement.id;
 $('sample').hidden=!isSample;$('sheets').innerHTML=files.map(f=>f.sheets.map(s=>table(f,s)).join('')).join('')||'<div class="sheet empty"><h2>No files loaded</h2><p>Add your spreadsheets to begin, or see how it works with two made-up files.</p><button id="demo" type="button">Try the sample files</button></div>';
 for(const k in sc)if($(k))$(k).scrollLeft=sc[k];if(act&&$(act)&&document.activeElement.id!==act)$(act).focus();
 $('out').hidden=!files.length;if(!files.length){for(const i of['match','else','dl'])$(i).textContent='';return}
 const direct=new Set(files.flatMap(f=>f.sheets.flatMap(s=>s.cols.map(c=>c.type==='code'?'code: '+(c.group.trim()||'Person'):(NAMES[c.type]||c.type==='match')&&num()?'name':real(c)))));
 let m='';for(const[t,mp]of seen){if(!direct.has(t))continue;const all=[...mp.values()],both=all.filter(e=>e.in.size>1),one=all.filter(e=>e.in.size<2),src=new Set(all.flatMap(e=>[...e.in]));
  if(files.length>1&&src.size<2){m+=`<div class="m"><b>${h(label(t))}</b><br><span class="dim">Only in ${h(files.find(f=>src.has(f.id)).name)}, so nothing to match</span></div>`;continue}
  m+=`<div class="m"><b>${h(label(t))}</b><div class="bar"><i style="width:${100*both.length/all.length}%"></i></div>${files.length>1?`${both.length} of ${all.length} appear in more than one file`:`${all.length} different values`}${files.length>1&&one.length&&both.length?`<details><summary class="dim">${one.length} in one file only. Check for spelling differences</summary><ul>${one.slice(0,60).map(e=>`<li>${h(e.o)} (${h(files.find(f=>e.in.has(f.id)).name)})</li>`).join('')}${one.length>60?`<li>and ${one.length-60} more</li>`:''}</ul></details>`:''}</div>`}
 m=clashes()+m;$('match').innerHTML=(m||'<p>No columns are marked yet. Choose a type above a column to start.</p>')+(m?'<p class="dim">Capitals, accents and extra spaces are ignored when matching. Two people with the same name get the same replacement.</p>':'');
 const w=files.map(f=>walk(f,f.wb,false)),o=w.flatMap(x=>x.other),wn=w.flatMap(x=>x.warn),on=$('swap').checked;
 $('else').innerHTML=`<p>${o.length?`${o.length} found outside the marked columns. ${on?'They will be replaced.':'They will be left in the copies.'}`:'None found outside the marked columns.'}</p>${o.length?`<ul>${o.slice(0,30).map(x=>`<li>${h(x.where)}: ${h(x.a)}${on?' becomes '+h(x.b):''}</li>`).join('')}${o.length>30?`<li>and ${o.length-30} more</li>`:''}</ul>`:''}${wn.length?`<p><b>Check these yourself</b></p><ul>${wn.slice(0,30).map(x=>`<li>${h(x)}</li>`).join('')}${wn.length>30?`<li>and ${wn.length-30} more</li>`:''}</ul>`:''}`;
 const any=w.some(x=>x.n);$('dl').innerHTML=(files.length>1&&self.JSZip?`<button class="main" id="all" ${any&&saver?'':'disabled'}>All ${files.length} files in one zip</button>`:'')+files.map(f=>`<button data-dl="${f.id}" ${any&&saver?'':'disabled'}>${h(outName(f))}</button>`).join('')+`<button id="key" ${any&&saver?'':'disabled'}>Replacement key.xlsx</button>`+(saver===null?'<p class="dim">Downloads are getting ready.</p>':'')}
function clashes(){const a=[],by=new Map;for(const f of files)for(const sh of f.sheets){const q=sh.cols.filter(c=>c.hint&&c.type==='keep').map(c=>c.head);if(q.length)a.push(`${f.name}: ${q.join(', ')} left as is. This could still identify someone, so change the dropdown above the column if it should be hidden.`)}
 for(const m of links.values()){const v=[...m.values()];if(v.length>1)a.push(`ID ${v[0].id} has ${v.length} names: ${v.map(x=>x.o).join(', ')}. They get different labels, so fix the spelling if this is one person.`);
  for(const[k,x]of m){if(!by.has(k))by.set(k,{o:x.o,ids:[]});by.get(k).ids.push(x.id)}}
 for(const x of by.values())if(x.ids.length>1)a.push(`${x.o} has ${x.ids.length} IDs: ${x.ids.join(', ')}. They share one label, so if these are two people, make the names different in Excel.`);
 return a.length?`<div class="m"><b>${a.length} to check</b><ul>${a.slice(0,40).map(x=>`<li>${h(x)}</li>`).join('')}${a.length>40?`<li>and ${a.length-40} more</li>`:''}</ul></div>`:''}
const outName=f=>f.name.replace(/\.[^.]+$/,'')+' anonymised'+(f.csv?'.csv':'.xlsx');

/* ---------- saving ---------- */
async function build(f){const wb=await open(f);walk(f,wb,true);
 if(f.csv){const ws=wb.worksheets[0],q=s=>/["\r\n]/.test(s)||s.includes(f.d)?'"'+s.replace(/"/g,'""')+'"':s;return'\uFEFF'+f.shape.map((n,i)=>Array.from({length:n},(_,j)=>{const v=ws.getCell(i+1,j+1).value;return q(v==null?'':String(v))}).join(f.d)).join('\r\n')}
 for(const k of['creator','lastModifiedBy','company','manager','title','subject','keywords','description','category'])wb[k]='';
 wb.calcProperties={...wb.calcProperties,fullCalcOnLoad:true};return new Blob([await wb.xlsx.writeBuffer()])}
async function buildAll(){const z=new JSZip;for(const f of files)z.file(outName(f),await build(f));return z.generateAsync({type:'blob',compression:'DEFLATE'})}
async function buildKey(){const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Key');ws.addRow(['Type','Original','Replacement']);ws.getRow(1).font={bold:true};ws.columns.forEach(c=>c.width=32);
 for(const t in S)for(const[k,e]of S[t].m)if(e.u===turn||e.lock)ws.addRow([t,t==='date'?k:e.o,e.r]);return new Blob([await wb.xlsx.writeBuffer()])}
async function save(filename,make){say('Preparing '+filename+'...');try{await saver.save({filename,data:await make()});say('Saved '+filename+'.')}catch(e){say(e&&e.code==='declined'?'Download cancelled.':`${filename} was not saved: ${e&&e.message||e}`)}}
async function loadKey(x){const g=gen;try{const wb=new ExcelJS.Workbook();await wb.xlsx.load(await x.arrayBuffer());if(g!==gen)return;const ws=wb.worksheets[0];if(show(val(ws.getCell('A1')))!=='Type'||show(val(ws.getCell('C1')))!=='Replacement')throw Error('it is not a key saved from this page');
  if(isSample){files=[];isSample=false}S={};let n=0,nm=0,fk=0;ws.eachRow((r,i)=>{if(i<2)return;const[t,o,p]=[1,2,3].map(j=>show(val(r.getCell(j))));if(!t||!o)return;if(t==='name'||t===LINK)nm++;if(NAMES[t])fk++;cat(t).m.set(norm(t,o),{o,r:p,lock:true,u:0});cat(t).r.add(fold(p));n++});if(nm)$('style').value='num';else if(fk)$('style').value='fake';style();refresh();say(`Loaded ${n} replacements. They will be reused in any files you add.`)}catch(e){say('That key could not be loaded: '+e.message+'.')}}

/* ---------- clearing: nothing is kept between uses ---------- */
let armed=0;
function wipe(){gen++;files=[];S={};orig=new Set;knownF=new Set;knownL=new Set;look=new Map;seen=new Map;links=new Map;isSample=false;clearTimeout(armed);armed=0;
 $('files').value=$('keyfile').value='';$('style').value='num';$('lab').value='Student';$('swap').checked=true;$('clear').textContent='Clear all data';say('');style();draw()}
$('clear').onclick=()=>{if(files.length&&!isSample&&!armed){$('clear').textContent='Press again to clear';say('This removes every file and the name list from the page. Save the key first if you need it.');armed=setTimeout(()=>{armed=0;$('clear').textContent='Clear all data';say('')},8000);return}
 wipe();say('All data cleared.')};
addEventListener('pagehide',wipe); /* browsers can keep a page in memory for the Back button, so empty it on the way out */
addEventListener('pageshow',e=>{if(e.persisted)wipe()});

/* ---------- events ---------- */
const at=s=>{const[a,b,c]=s.split(',').map(Number),f=files.find(x=>x.id===a),sh=f.sheets.find(x=>x.id===b);return{f,sh,col:sh.cols[c]}};
$('files').onchange=e=>{const l=[...e.target.files];e.target.value='';if(l.length)take(l)};
$('keyfile').onchange=e=>{const x=e.target.files[0];e.target.value='';if(x)loadKey(x)};
function style(){$('lw').hidden=!num();$('eg').textContent=num()?`${word()}001, ${word()}002. With separate columns, the label goes in First name and Surname is cleared.`:'Such as Casey Farrow';}
const restyle=()=>{if(S.name)for(const[k,e]of S.name.m)if(!e.lock){S.name.m.delete(k);S.name.r.delete(fold(e.r))}style();refresh()};
style();$('style').onchange=$('lab').onchange=restyle;
$('swap').onchange=draw;$('fresh').onclick=()=>{S={};refresh();say('New replacements picked. Any key you loaded or saved before no longer applies.')};
$('sheets').onchange=e=>{const d=e.target.dataset;if(d.t){at(d.t).col.type=e.target.value;refresh()}else if(d.g){at(d.g).col.group=e.target.value;refresh()}else if(d.hdr){const{f,sh}=at(d.hdr),ws=f.wb.getWorksheet(sh.id);sh.hdr=Math.max(1,Math.min(ws.rowCount,parseInt(e.target.value)||1));sh.cols=[];readCols(ws,sh);refresh()}};
$('sheets').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='demo'){b.disabled=true;sample().then(refresh);return}if(b.dataset.rm){files=files.filter(f=>f.id!=b.dataset.rm);if(!files.length)isSample=false;refresh()}else if(b.dataset.more){at(b.dataset.more).sh.show+=50;draw()}};
$('dl').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='all')save('Anonymised files.zip',buildAll);else if(b.id==='key')save('Replacement key.xlsx',buildKey);else{const f=files.find(x=>x.id==b.dataset.dl);save(outName(f),()=>build(f))}};
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('over')});addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('over')});
addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('over');const l=[...e.dataTransfer.files];if(l.length)take(l)});

/* ---------- made-up sample ---------- */
async function sample(){const g=gen;const P=[['Aoife','Brennan','5A','Strong start to the year'],['Seán','Ó Riordan','5A','Works well with Aoife'],['Marta','Kowalska','5B',''],['Daniel','Okafor','5B','Parent meeting arranged'],['Ciara','Walsh','5A','']];
 const mk=async(name,rows)=>{const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Sheet1');rows.forEach(r=>ws.addRow(r));ws.getRow(1).font={bold:true};await addFile(name,await wb.xlsx.writeBuffer())};
 await mk('Class list.xlsx',[['First name','Surname','Class','Comment'],...P]);
 await mk('Exam results.xlsx',[['Student','Subject','Result','Note'],['Sean Ó Riordan','Maths',62,''],['Aoife Brennan','Maths',88,''],['Aoife Brennan','Irish',79,''],['Daniel Okafor','Maths',54,'Daniel missed the first section'],['Marta Kowalska','Maths',91,'']]);
 if(g!==gen)files=[];else isSample=true}
if(!self.ExcelJS)$('sheets').innerHTML='<p>The spreadsheet reader did not load. Reload the page to try again.</p>';
else draw();
/* downloads straight from the browser: nothing leaves this computer */
saver={save:async({filename,data})=>{const b=data instanceof Blob?data:new Blob([data],{type:'text/csv;charset=utf-8'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000)}};
})();
