// DB Sword App Logic
let sortCol=-1, sortDir=1, gridFilterText='';

function toast(msg){ const t=document.getElementById('toast'); t.textContent=msg; t.classList.remove('hidden'); setTimeout(()=>t.classList.add('hidden'),2200); }
function openModal(html){ document.getElementById('modalBox').innerHTML=html; document.getElementById('modalOverlay').classList.remove('hidden'); }
function closeModal(){ document.getElementById('modalOverlay').classList.add('hidden'); }

function renderDBStrip(){
  document.getElementById('dbStrip').innerHTML=DATABASES.map(d=>`
    <button class="db-chip ${getActiveConn().db===d.id?'active':''}" onclick="quickConnect('${d.id}')">
      <span class="ic" style="background:${d.color}">${d.short}</span> ${d.name} <span class="muted">${d.port||'local'}</span>
    </button>`).join('');
}
function quickConnect(dbId){
  const def=getDBDef(dbId);
  if(dbId==='sqlite'){ switchConnection(connections.find(c=>c.db==='sqlite')?.id||'c1'); return; }
  // find existing or create
  let c=connections.find(x=>x.db===dbId);
  if(!c){ c={id:'c'+Date.now(), name:def.name+' Demo', db:dbId, host:'localhost', port:def.port, database:'demo', user:'', pass:'', ssh:false}; connections.push(c); saveConns(); }
  switchConnection(c.id);
  toast(`${def.name} demo selected — no server connection`);
}
function saveConns(){ localStorage.setItem('dbsword_conns',JSON.stringify(connections)); localStorage.setItem('dbsword_active',activeConnId); }
function switchConnection(id){
  activeConnId=id; saveConns();
  const c=getActiveConn(); const def=getDBDef(c.db);
  document.getElementById('connPillText').textContent=c.name+(c.db==='sqlite'?'':' (demo)');
  document.getElementById('connDot').className='dot '+(c.db==='sqlite'?'dot-green':'dot-gray');
  renderDBStrip(); renderConnList(); refreshSchema(); syncEditor();
  // set editor hint per DB
  if(c.db==='redis') editor.value='GET user:1\nKEYS *\nINFO';
  else if(c.db==='mongodb') editor.value='db.users.find().limit(10)';
  else if(!editor.value.trim()) editor.value='SELECT * FROM Artist LIMIT 10;';
  syncEditor();
  toast(`Switched to ${c.name}`);
}
function renderConnList(){
  document.getElementById('connList').innerHTML=connections.map(c=>{
    const d=getDBDef(c.db);
    return `<div class="conn-item ${c.id===activeConnId?'active':''}" onclick="switchConnection('${c.id}')">
      <span class="ic" style="background:${d.color};width:26px;height:26px;border-radius:7px;display:grid;place-items:center;color:#fff;font-size:11px;font-weight:800">${d.short}</span>
      <div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c.name}</div><div class="muted small">${c.host}:${c.port||''} / ${c.database}</div></div>
      <button class="mini-btn" onclick="event.stopPropagation();deleteConn('${c.id}')">✕</button>
    </div>`;
  }).join('');
}
function deleteConn(id){ if(connections.length<=1) return toast('Keep at least one connection'); connections=connections.filter(c=>c.id!==id); if(activeConnId===id) activeConnId=connections[0].id; saveConns(); renderConnList(); switchConnection(activeConnId); }
function refreshSchema(){ renderSchema(); }
function renderSchema(){
  const q=(document.getElementById('schemaSearch').value||'').toLowerCase();
  const schema=getSchema();
  const filtered=schema.filter(t=>!q||t.name.toLowerCase().includes(q)||t.cols.some(c=>c.name.toLowerCase().includes(q)));
  document.getElementById('schemaTree').innerHTML=filtered.length?filtered.map(t=>`
    <div class="schema-item" onclick="insertTable('${t.name}')">
      <div class="tname">▸ ${t.name}</div>
      <div class="cols">${t.cols.map(c=>c.name+' '+c.type).join(', ')||'no columns'}</div>
      <div style="margin-top:6px;display:flex;gap:6px"><button class="mini-btn" onclick="event.stopPropagation();selectTable('${t.name}')">SELECT *</button><button class="mini-btn" onclick="event.stopPropagation();insertTable('${t.name}')">Insert name</button></div>
    </div>`).join(''):'<p class="muted small">No tables found. Run a query first.</p>';
}
function insertTable(name){ insertSnippet(name); }
function selectTable(name){ editor.value=`SELECT * FROM ${name} LIMIT 20;`; syncEditor(); runCurrentStatement(); }
function renderSnippets(){
  document.getElementById('snippetList').innerHTML=snippets.map((s,i)=>`<div class="snippet-item" onclick="useSnippet(${i})"><b>${s.name}</b><div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${s.sql}</div></div>`).join('');
}
function useSnippet(i){ editor.value=snippets[i].sql; syncEditor(); }
function addSnippet(){ const name=prompt('Snippet name:'); if(!name) return; const sql=prompt('SQL:'); if(!sql) return; snippets.push({name,sql}); localStorage.setItem('dbsword_snippets',JSON.stringify(snippets)); renderSnippets(); }

async function runCurrentStatement(){
  const sql=getStatementAtCursor().trim();
  if(!sql) return toast('No statement under cursor');
  await runSQL(sql);
}
async function runAll(){
  const stmts=splitStatements(editor.value);
  if(!stmts.length) return;
  for(const s of stmts){ await runSQL(s); }
}
async function runSQL(sql){
  const btn=document.getElementById('runBtn'); btn.textContent='⏳ Running...'; btn.disabled=true;
  document.getElementById('resultsMeta').textContent='Running...';
  try{
    const res=await executeSQL(sql);
    lastResults=res;
    history.unshift({sql, time:res.time, rows:res.rows.length, at:new Date().toLocaleTimeString()});
    history=history.slice(0,30); localStorage.setItem('dbsword_history',JSON.stringify(history));
    renderGrid(); renderHistory();
    document.getElementById('resultsMeta').textContent=`${res.rows.length} rows • ${res.time} ms • ${getDBDef(getActiveConn().db).name}`;
    document.getElementById('jsonOut').textContent=JSON.stringify(res.rows.map(r=>Object.fromEntries(res.columns.map((c,i)=>[c,r[i]]))),null,2);
  }catch(e){
    document.getElementById('tableWrap').innerHTML=`<div class="empty-state"><div class="empty-icon">⚠️</div><h3>Query failed</h3><p style="color:#fca5a5">${escapeHtml(e.message)}</p><button class="primary-btn" onclick="fixSQL()">🩹 Fix with AI</button></div>`;
    document.getElementById('resultsMeta').textContent='Error: '+e.message;
  }finally{ btn.textContent='▶ Run'; btn.disabled=false; }
}
function renderGrid(){
  const wrap=document.getElementById('tableWrap');
  const filter=(document.getElementById('gridFilter').value||'').toLowerCase();
  const limit=document.getElementById('limitRows').checked?1000:10000;
  let rows=lastResults.rows||[];
  if(filter) rows=rows.filter(r=>r.join(' ').toLowerCase().includes(filter));
  rows=rows.slice(0,limit);
  if(sortCol>=0){ rows=[...rows].sort((a,b)=>{ const av=a[sortCol], bv=b[sortCol]; return (av>bv?1:av<bv?-1:0)*sortDir; }); }
  document.getElementById('gridCount').textContent=`${rows.length} / ${(lastResults.rows||[]).length} rows`;
  if(!lastResults.columns?.length){ wrap.innerHTML='<div class="empty-state"><p class="muted">No results yet. Run a query.</p></div>'; return; }
  wrap.innerHTML=`<table><thead><tr>${lastResults.columns.map((c,i)=>`<th onclick="sortBy(${i})">${escapeHtml(c)} ${sortCol===i?(sortDir===1?'▲':'▼'):''}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td title="${escapeHtml(String(v??''))}">${escapeHtml(String(v??'NULL'))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function sortBy(i){ if(sortCol===i) sortDir*=-1; else {sortCol=i; sortDir=1;} renderGrid(); }
function renderHistory(){
  document.getElementById('historyList').innerHTML=history.length?history.map((h,i)=>`<div class="history-item" onclick="loadHistory(${i})"><b>${h.at}</b> • ${h.rows} rows • ${h.time}ms<div class="muted">${escapeHtml(h.sql)}</div></div>`).join(''):'<p class="muted">No history yet.</p>';
}
function loadHistory(i){ editor.value=history[i].sql; syncEditor(); runCurrentStatement(); }
function switchResultTab(name,el){
  document.querySelectorAll('.rtab').forEach(b=>b.classList.remove('active')); el.classList.add('active');
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.getElementById('panel-'+name).classList.add('active');
}
function exportResults(){
  if(!lastResults.columns?.length) return toast('No results to export');
  const fmt=document.getElementById('exportFormat').value;
  const cols=lastResults.columns, rows=lastResults.rows;
  let content='', mime='text/plain', ext=fmt;
  if(fmt==='csv'||fmt==='xls'){ content=[cols.join(','),...rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(','))].join('\n'); mime=fmt==='xls'?'application/vnd.ms-excel':'text/csv'; ext=fmt==='xls'?'xls':'csv'; }
  else if(fmt==='json'){ content=JSON.stringify(rows.map(r=>Object.fromEntries(cols.map((c,i)=>[c,r[i]]))),null,2); mime='application/json'; }
  else if(fmt==='tsv'){ content=[cols.join('\t'),...rows.map(r=>r.join('\t'))].join('\n'); }
  else if(fmt==='md'){ content='| '+cols.join(' | ')+' |\n| '+cols.map(()=>'---').join(' | ')+' |\n'+rows.map(r=>'| '+r.join(' | ')+' |').join('\n'); }
  else if(fmt==='sql'){ content=rows.map(r=>`INSERT INTO results (${cols.join(', ')}) VALUES (${r.map(v=>typeof v==='number'?v:`'${String(v??'').replace(/'/g,"''")}'`).join(', ')});`).join('\n'); }
  const blob=new Blob([content],{type:mime}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`dbsword-results.${ext}`; a.click();
  toast(`Exported as ${ext.toUpperCase()} ⬇`);
}
function copyResults(){
  if(!lastResults.columns?.length) return toast('No results');
  const text=[lastResults.columns.join('\t'),...lastResults.rows.map(r=>r.join('\t'))].join('\n');
  navigator.clipboard.writeText(text); toast('Results copied 📋');
}
function loadSampleQuery(){ editor.value='SELECT a.Title AS Album, ar.Name AS Artist, t.Name AS Track, t.Milliseconds FROM Track t JOIN Album a ON t.AlbumId=a.AlbumId JOIN Artist ar ON a.ArtistId=ar.ArtistId LIMIT 10;'; syncEditor(); runCurrentStatement(); }

// AI
function addAIMsg(role, html){
  const box=document.getElementById('aiMessages');
  const div=document.createElement('div'); div.className='ai-msg '+role; div.innerHTML=html; box.appendChild(div); box.scrollTop=box.scrollHeight;
}
function explainSQL(){
  const sql=getStatementAtCursor()||editor.value;
  const steps=[];
  const s=sql.toLowerCase();
  if(s.includes('select')) steps.push('1. <b>SELECT</b> — chooses which columns to return.');
  if(s.includes('from')) steps.push('2. <b>FROM</b> — specifies the source table(s).');
  if(s.includes('join')) steps.push('3. <b>JOIN</b> — combines rows from related tables using ON condition.');
  if(s.includes('where')) steps.push('4. <b>WHERE</b> — filters rows before grouping.');
  if(s.includes('group by')) steps.push('5. <b>GROUP BY</b> — groups rows for aggregate functions (COUNT, SUM...).');
  if(s.includes('order by')) steps.push('6. <b>ORDER BY</b> — sorts the final result.');
  if(s.includes('limit')) steps.push('7. <b>LIMIT</b> — caps how many rows are returned (great for mobile).');
  if(!steps.length) steps.push('This statement modifies data. It will change the database when executed.');
  addAIMsg('bot',`<b>Explanation of:</b><pre>${escapeHtml(sql)}</pre>${steps.join('<br>')}<br><br><button class="primary-btn" onclick="document.getElementById('editor').value='${escapeHtml(sql).replace(/'/g,"\\'")}';runCurrentStatement()">▶ Run this</button>`);
  switchResultTab('ai',document.querySelectorAll('.rtab')[3]);
}
function fixSQL(){
  const sql=editor.value;
  let fixed=sql, fixes=[];
  if(!sql.trim().endsWith(';') && sql.trim()){ fixed=fixed.trim()+';'; fixes.push('Added missing semicolon'); }
  fixed=fixed.replace(/\bform\b/gi,'FROM').replace(/\bwhre\b/gi,'WHERE').replace(/\bselec\b/gi,'SELECT');
  if(fixed!==sql) fixes.push('Fixed common typos (form→FROM, whre→WHERE)');
  // table suggestions
  const schema=getSchema(); const m=fixed.match(/FROM\s+(\w+)/i);
  if(m && !schema.find(t=>t.name.toLowerCase()===m[1].toLowerCase())){
    const sug=schema.find(t=>t.name.toLowerCase().includes(m[1].toLowerCase().slice(0,4)));
    if(sug){ fixed=fixed.replace(new RegExp(m[1],'i'),sug.name); fixes.push(`Corrected table ${m[1]} → ${sug.name}`); }
  }
  if(fixes.length){ editor.value=fixed; syncEditor(); addAIMsg('bot',`🩹 <b>Fixed:</b> ${fixes.join('; ')}<pre>${escapeHtml(fixed)}</pre>`); toast('SQL fixed 🩹'); }
  else addAIMsg('bot','No obvious errors found. Check table/column names in Schema Explorer. Tip: use completion — type <b>SEL</b> and pick SELECT.');
  switchResultTab('ai',document.querySelectorAll('.rtab')[3]);
}
function sendAI(){
  const inp=document.getElementById('aiInput'); const text=inp.value.trim(); if(!text) return;
  addAIMsg('user',escapeHtml(text)); inp.value='';
  const t=text.toLowerCase();
  let sql='';
  if(t.includes('track')&&t.includes('long')) sql='SELECT Name, Milliseconds FROM Track WHERE Milliseconds > 300000 ORDER BY Milliseconds DESC LIMIT 10;';
  else if(t.includes('customer')&&t.includes('usa')||t.includes('united states')) sql="SELECT * FROM Customer WHERE Country='USA' LIMIT 10;";
  else if(t.includes('customer')) sql='SELECT CustomerId, FirstName, LastName, Country FROM Customer LIMIT 10;';
  else if(t.includes('artist')) sql='SELECT * FROM Artist LIMIT 10;';
  else if(t.includes('album')) sql='SELECT a.Title, ar.Name FROM Album a JOIN Artist ar ON a.ArtistId=ar.ArtistId LIMIT 10;';
  else if(t.includes('count')) sql='SELECT COUNT(*) AS total FROM Track;';
  else if(t.includes('explain')){ explainSQL(); return; }
  else if(t.includes('fix')){ fixSQL(); return; }
  else sql='SELECT * FROM Artist LIMIT 10; -- generated from: '+text;
  addAIMsg('bot',`Here's SQL for <i>"${escapeHtml(text)}"</i>:<pre>${escapeHtml(sql)}</pre><button class="primary-btn" onclick="document.getElementById('editor').value=\`${sql.replace(/`/g,'')}\`;syncEditor();runCurrentStatement()">▶ Run it</button>`);
}
function aiQuick(kind){ if(kind==='explain') explainSQL(); else if(kind==='fix') fixSQL(); else { document.getElementById('aiInput').value='Show all tracks longer than 5 minutes'; sendAI(); } }

// Modals
function openConnections(){
  openModal(`<h2>🔌 Connections</h2><p class="sub">Save demo connection profiles. Remote databases and SSH are simulated; do not enter real credentials.</p>
  <div class="db-grid">${DATABASES.map(d=>`<button class="db-card" onclick="quickConnect('${d.id}');closeModal()"><b>${d.name}</b><div class="muted small">${d.desc}</div><div class="small">Port ${d.port||'local'} • Free ✓</div></button>`).join('')}</div>
  <div class="modal-actions"><button class="outline-btn" style="width:auto" onclick="closeModal()">Close</button><button class="primary-btn" onclick="openConnectionEditor()">+ New Connection</button></div>`);
}
function openConnectionEditor(prefill){
  const p=prefill||{};
  openModal(`<h2>New Connection</h2><p class="sub">Demo profiles only. Do not enter real credentials; remote connections are not implemented.</p>
  <div class="field full"><label>PASTE CONNECTION STRING</label><input id="f_connstr" placeholder="postgresql://user:pass@host:5432/db" value="${p.connstr||''}"></div>
  <div class="form-grid" style="margin-top:10px">
    <div class="field"><label>NAME</label><input id="f_name" value="${p.name||''}" placeholder="My Postgres"></div>
    <div class="field"><label>DATABASE TYPE</label><select id="f_db">${DATABASES.map(d=>`<option value="${d.id}" ${p.db===d.id?'selected':''}>${d.name}</option>`).join('')}</select></div>
    <div class="field"><label>HOST</label><input id="f_host" value="${p.host||'localhost'}"></div>
    <div class="field"><label>PORT</label><input id="f_port" type="number" value="${p.port||5432}"></div>
    <div class="field"><label>DATABASE</label><input id="f_database" value="${p.database||'postgres'}"></div>
    <div class="field"><label>USER</label><input id="f_user" value="${p.user||''}"></div>

    <div class="field full"><label><input type="checkbox" id="f_ssh"> Use SSH Tunnel</label></div>
  </div>
  <div class="modal-actions"><button class="outline-btn" style="width:auto" onclick="closeModal()">Cancel</button><button class="primary-btn" onclick="saveConnection()">Save & Connect</button></div>`);
  document.getElementById('f_connstr').addEventListener('input',e=>{
    const parsed=parseConnectionString(e.target.value);
    if(parsed){ if(parsed.db) document.getElementById('f_db').value=parsed.db; if(parsed.host) document.getElementById('f_host').value=parsed.host; if(parsed.port) document.getElementById('f_port').value=parsed.port; if(parsed.database) document.getElementById('f_database').value=parsed.database; if(parsed.user) document.getElementById('f_user').value=parsed.user; if(parsed.name) document.getElementById('f_name').value=parsed.name; }
  });
}
function saveConnection(){
  const connstr=document.getElementById('f_connstr').value;
  let parsed=connstr?parseConnectionString(connstr):null;
  const c={
    id:'c'+Date.now(),
    name:document.getElementById('f_name').value||(parsed?.name)||'New Connection',
    db:document.getElementById('f_db').value,
    host:document.getElementById('f_host').value,
    port:+document.getElementById('f_port').value||5432,
    database:document.getElementById('f_database').value,
    user:document.getElementById('f_user').value,
    pass:'',
    ssh:document.getElementById('f_ssh').checked
  };
  if(parsed) Object.assign(c,parsed, {pass:''});
  connections.push(c); saveConns(); closeModal(); switchConnection(c.id); toast('Demo profile saved');
}
function pasteConnectionString(){
  const s=prompt('Paste connection string:\npostgresql://user:pass@host:5432/db\nmysql://root:pass@host/db\nredis://:pass@host:6379/0\nmongodb://user:pass@host/db');
  if(!s) return;
  const parsed=parseConnectionString(s);
  if(!parsed) return toast('Could not parse connection string');
  openConnectionEditor({...parsed, connstr:s});
}
function openSSH(){
  openModal(`<h2>🔐 SSH Tunnel</h2><p class="sub">Demo only. No tunnel or host-key verification is implemented. Do not enter credentials.</p>
  <div class="form-grid">
    <div class="field"><label>SSH HOST</label><input id="s_host" placeholder="bastion.example.com"></div>
    <div class="field"><label>SSH PORT</label><input id="s_port" type="number" value="22"></div>
    <div class="field"><label>SSH USER</label><input id="s_user" placeholder="ubuntu"></div>
    <div class="field"><label>AUTH</label><select id="s_auth"><option value="password">Password</option><option value="key">Private Key</option></select></div>
    <div class="field full"><label>PASSWORD / PRIVATE KEY (disabled)</label><textarea id="s_key" disabled rows="4" placeholder="Not supported"></textarea></div>
    <div class="field full"><label><input type="checkbox" id="s_verify" checked> Verify host key (recommended)</label></div>
    <div class="field full"><label>LOCAL FORWARD</label><input id="s_forward" value="localhost:5433 → db:5432"></div>
  </div>
  <div class="modal-actions"><button class="outline-btn" style="width:auto" onclick="closeModal()">Cancel</button><button class="primary-btn" onclick="closeModal()">Dismiss</button></div>`);
}
function testSSH(){
  toast('SSH tunnels are not implemented');
}
function openAbout(){
  openModal(`<h2>⚔️ DB Sword</h2><p class="sub">SQL Editor & Database Client for Android</p>
  <div style="background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:12px">
    <b>100% Free • Ad-Free • No In-App Purchases</b>
    <p class="muted small" style="margin-top:6px">Available features are free and ad-free. SQLite runs locally; other database profiles and SSH are demos, not real connections.</p>
  </div>
  <div class="learn-grid">
    <div class="learn-card"><h4>🗄️ 12 Databases</h4><p class="muted small">PostgreSQL, MySQL, SQLite, MariaDB, CockroachDB, ClickHouse, Redis, MongoDB, SQL Server, Oracle, Cassandra, DuckDB</p></div>
    <div class="learn-card"><h4>🔐 SSH Tunnel</h4><p class="muted small">Demo interface only; no tunnel or host-key verification</p></div>
    <div class="learn-card"><h4>🤖 AI Assistant</h4><p class="muted small">Explain, fix errors, generate SQL from English — offline, no API key</p></div>
    <div class="learn-card"><h4>⬇ Export</h4><p class="muted small">CSV, JSON, TSV, Markdown, SQL INSERT, Excel</p></div>
  </div>
  <div class="modal-actions"><button class="primary-btn" onclick="closeModal()">Start Querying</button></div>`);
}
function openSettings(){
  openModal(`<h2>⚙️ Settings</h2><p class="sub">Themes, fonts & editor preferences — all free, no ads.</p>
  <div class="field"><label>THEME</label><select id="set_theme" onchange="setTheme(this.value)"><option value="midnight">Midnight (dark)</option><option value="light">Light</option><option value="ocean">Ocean</option><option value="forest">Forest</option><option value="sunset">Sunset</option></select></div>
  <div class="field" style="margin-top:10px"><label>FONT SIZE: <span id="fsVal">14px</span></label><input type="range" min="11" max="20" value="14" oninput="setFontSize(this.value)"></div>
  <div class="field" style="margin-top:10px"><label>FONT</label><select onchange="setFontFamily(this.value)"><option value="ui-monospace,monospace">Monospace</option><option value="Inter,system-ui">Inter</option><option value="Georgia,serif">Serif</option></select></div>
  <div class="modal-actions"><button class="primary-btn" onclick="closeModal()">Done</button></div>`);
}
function setTheme(t){ document.body.dataset.theme=t; localStorage.setItem('dbsword_theme',t); }
function toggleTheme(){ const themes=['midnight','light','ocean','forest','sunset']; const cur=document.body.dataset.theme||'midnight'; const nxt=themes[(themes.indexOf(cur)+1)%themes.length]; setTheme(nxt); toast('Theme: '+nxt); }
function setFontSize(v){ document.documentElement.style.setProperty('--font-size',v+'px'); document.getElementById('fsVal').textContent=v+'px'; }
function setFontFamily(f){ editor.style.fontFamily=f; highlight.style.fontFamily=f; }
function openLearn(){
  openModal(`<h2>🎓 Learn & Practice SQL</h2><p class="sub">Practice on Chinook SQLite — no server needed.</p>
  <div class="learn-grid">
    <div class="learn-card"><h4>1. Basics</h4><p class="muted small">SELECT, FROM, WHERE</p><button class="mini-btn" onclick="closeModal();editor.value='SELECT Name FROM Artist WHERE Name LIKE \\'A%\\' LIMIT 10;';syncEditor();runCurrentStatement()">Try it</button></div>
    <div class="learn-card"><h4>2. JOINs</h4><p class="muted small">Combine tables</p><button class="mini-btn" onclick="closeModal();loadSampleQuery()">Try it</button></div>
    <div class="learn-card"><h4>3. Aggregates</h4><p class="muted small">COUNT, SUM, GROUP BY</p><button class="mini-btn" onclick="closeModal();editor.value='SELECT GenreId, COUNT(*) AS tracks FROM Track GROUP BY GenreId;';syncEditor();runCurrentStatement()">Try it</button></div>
    <div class="learn-card"><h4>4. Challenge</h4><p class="muted small">Find tracks > 5 min</p><button class="mini-btn" onclick="closeModal();editor.value='SELECT Name, Milliseconds FROM Track WHERE Milliseconds > 300000 ORDER BY Milliseconds DESC;';syncEditor();runCurrentStatement()">Try it</button></div>
  </div>
  <div class="modal-actions"><button class="primary-btn" onclick="closeModal()">Start Practicing</button></div>`);
}
function toggleSidebar(){ document.getElementById('sidebar').classList.toggle('open'); }
function mobileNav(kind,el){
  document.querySelectorAll('.mobile-nav button').forEach(b=>b.classList.remove('active')); el.classList.add('active');
  if(kind==='schema') toggleSidebar();
  else if(kind==='connections') openConnections();
  else if(kind==='ai') switchResultTab('ai',document.querySelectorAll('.rtab')[3]);
  else if(kind==='learn') openLearn();
  else { document.getElementById('sidebar').classList.remove('open'); editor.focus(); }
}
function newTab(){ toast('New tab created (demo)'); }

// Init
(async()=>{
  const savedTheme=localStorage.getItem('dbsword_theme'); if(savedTheme) document.body.dataset.theme=savedTheme;
  editor.value='SELECT * FROM Artist LIMIT 10;';
  renderDBStrip(); renderConnList(); renderSnippets(); renderHistory();
  await initSQLite();
  syncEditor(); runCurrentStatement();
  // PWA install prompt
  window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); window._deferredPrompt=e; });
})();
