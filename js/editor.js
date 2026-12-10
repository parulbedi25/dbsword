// Editor: highlighting, completion, statement detection
const editor=document.getElementById('editor');
const highlight=document.getElementById('highlight');
const lineNumbers=document.getElementById('lineNumbers');
const completionEl=document.getElementById('completion');
const stmtOutline=document.getElementById('stmtOutline');

const KEYWORDS=['SELECT','FROM','WHERE','INSERT','INTO','VALUES','UPDATE','SET','DELETE','CREATE','TABLE','ALTER','DROP','JOIN','LEFT','RIGHT','INNER','OUTER','ON','GROUP','BY','ORDER','HAVING','LIMIT','OFFSET','AS','AND','OR','NOT','NULL','PRIMARY','KEY','INDEX','VIEW','TRIGGER','DISTINCT','COUNT','SUM','AVG','MAX','MIN','CASE','WHEN','THEN','ELSE','END','UNION','ALL','EXISTS','IN','LIKE','BETWEEN','IS','ASC','DESC'];
const REDIS_CMDS=['GET','SET','DEL','KEYS','SCAN','INFO','PING','FLUSHALL','EXPIRE','TTL','HGET','HSET','LPUSH','LRANGE','SMEMBERS','SADD'];

function escapeHtml(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function highlightSQL(code){
  let esc=escapeHtml(code);
  // comments
  esc=esc.replace(/(--.*$|\/\*[\s\S]*?\*\/)/gm,'<span class="cm">$1</span>');
  // strings
  esc=esc.replace(/('[^']*'|"[^"]*")/g,'<span class="str">$1</span>');
  // numbers
  esc=esc.replace(/\b(\d+\.?\d*)\b/g,'<span class="num">$1</span>');
  // keywords
  esc=esc.replace(/\b(SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|ALTER|DROP|JOIN|LEFT|RIGHT|INNER|OUTER|ON|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|AS|AND|OR|NOT|NULL|PRIMARY|KEY|INDEX|VIEW|TRIGGER|DISTINCT|CASE|WHEN|THEN|ELSE|END|UNION|ALL|EXISTS|IN|LIKE|BETWEEN|IS|ASC|DESC|GET|SET|DEL|KEYS|INFO|PING)\b/gi,'<span class="kw">$1</span>');
  // functions
  esc=esc.replace(/\b(COUNT|SUM|AVG|MAX|MIN|COALESCE|IFNULL|NOW|DATE|TIME)\s*\(/gi,'<span class="fn">$1(</span>');
  return esc+'\n';
}
function syncEditor(){
  const val=editor.value;
  highlight.innerHTML=highlightSQL(val);
  const lines=val.split('\n').length;
  lineNumbers.textContent=Array.from({length:lines},(_,i)=>i+1).join('\n');
  highlight.scrollTop=editor.scrollTop; highlight.scrollLeft=editor.scrollLeft;
  lineNumbers.scrollTop=editor.scrollTop;
  updateStmtOutline();
  updateMeta();
}
function updateMeta(){
  const pos=editor.selectionStart; const before=editor.value.slice(0,pos);
  const ln=before.split('\n').length; const col=pos-before.lastIndexOf('\n');
  const conn=getActiveConn();
  document.getElementById('editorMeta').textContent=`Ln ${ln}, Col ${col} • ${getDBDef(conn.db).name} • UTF-8`;
}
function splitStatements(sql){
  // split by ; respecting strings roughly
  return sql.split(';').map(s=>s.trim()).filter(Boolean).map(s=>s+';');
}
function getStatementAtCursor(){
  const sql=editor.value; const pos=editor.selectionStart;
  const before=sql.slice(0,pos);
  const stmts=splitStatements(sql);
  // find which statement contains cursor by counting semicolons before cursor
  const semiCount=(before.match(/;/g)||[]).length;
  if(stmts.length===0) return sql;
  if(semiCount < stmts.length) return stmts[semiCount];
  return stmts[stmts.length-1];
}
function updateStmtOutline(){
  const s=getStatementAtCursor();
  stmtOutline.textContent=s.length>90?s.slice(0,90)+'…':s||'—';
}
function showCompletion(){
  const pos=editor.selectionStart; const before=editor.value.slice(0,pos);
  const wordMatch=before.match(/([A-Za-z_][A-Za-z0-9_]*)$/);
  const word=wordMatch?wordMatch[1]:'';
  if(word.length<2){ completionEl.classList.add('hidden'); return; }
  const schema=getSchema();
  const tables=schema.map(t=>t.name);
  const cols=schema.flatMap(t=>t.cols.map(c=>c.name));
  const conn=getActiveConn();
  let candidates=[];
  if(conn.db==='redis') candidates=REDIS_CMDS.filter(c=>c.toLowerCase().startsWith(word.toLowerCase()));
  else candidates=[...KEYWORDS,...tables,...cols].filter(c=>c.toLowerCase().startsWith(word.toLowerCase()) && c.toLowerCase()!==word.toLowerCase()).slice(0,8);
  if(!candidates.length){ completionEl.classList.add('hidden'); return; }
  completionEl.innerHTML=candidates.map(c=>`<button onclick="applyCompletion('${c}')">${c}</button>`).join('');
  completionEl.classList.remove('hidden');
}
function applyCompletion(word){
  const pos=editor.selectionStart; const before=editor.value.slice(0,pos);
  const m=before.match(/([A-Za-z_][A-Za-z0-9_]*)$/);
  if(!m) return;
  const start=pos-m[1].length;
  editor.value=editor.value.slice(0,start)+word+editor.value.slice(pos);
  editor.focus(); editor.setSelectionRange(start+word.length,start+word.length);
  completionEl.classList.add('hidden'); syncEditor();
}
editor.addEventListener('input',()=>{syncEditor(); showCompletion();});
editor.addEventListener('scroll',syncEditor);
editor.addEventListener('click',updateStmtOutline);
editor.addEventListener('keyup',e=>{
  if(e.key==='Enter' && (e.ctrlKey||e.metaKey)) runCurrentStatement();
  if(e.key==='Escape') completionEl.classList.add('hidden');
});
editor.addEventListener('keydown',e=>{
  if(e.key==='Tab'){ e.preventDefault(); const s=editor.selectionStart; editor.value=editor.value.slice(0,s)+'  '+editor.value.slice(editor.selectionEnd); editor.setSelectionRange(s+2,s+2); syncEditor(); }
});
document.addEventListener('click',e=>{ if(!completionEl.contains(e.target) && e.target!==editor) completionEl.classList.add('hidden'); });

function formatSQL(){
  let sql=editor.value;
  sql=sql.replace(/\s+/g,' ').replace(/\s*;\s*/g,';\n').replace(/\b(SELECT|FROM|WHERE|JOIN|GROUP BY|ORDER BY|INSERT INTO|UPDATE|DELETE FROM|CREATE TABLE)\b/gi,'\n$1');
  sql=sql.replace(/\n\s*\n/g,'\n').trim();
  // simple indent
  editor.value=sql; syncEditor(); toast('Formatted ✨');
}
function insertSnippet(text){
  const s=editor.selectionStart;
  editor.value=editor.value.slice(0,s)+text+editor.value.slice(editor.selectionEnd);
  editor.focus(); syncEditor();
}
function copySQL(){ navigator.clipboard.writeText(editor.value); toast('SQL copied 📋'); }
