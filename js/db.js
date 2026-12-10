// DB Sword - Database engine (SQLite via sql.js + simulated drivers)
// 100% FREE & AD-FREE: every database, SSH tunnel, export, AI and theme is unlocked for everyone. No ads, no in-app purchases, no paywalls.
const DATABASES = [
  {id:'postgres', name:'PostgreSQL', short:'PG', color:'#336791', port:5432, type:'sql', free:true, desc:'psql-style client, schemas, JSONB'},
  {id:'mysql', name:'MySQL', short:'My', color:'#00758f', port:3306, type:'sql', free:true, desc:'MySQL client on the go'},
  {id:'sqlite', name:'SQLite', short:'Sq', color:'#003b57', port:0, type:'sql', free:true, desc:'Offline editor & practice'},
  {id:'mariadb', name:'MariaDB', short:'Ma', color:'#003545', port:3306, type:'sql', free:true, desc:'MariaDB compatible'},
  {id:'cockroach', name:'CockroachDB', short:'Cr', color:'#6950fa', port:26257, type:'sql', free:true, desc:'Distributed SQL'},
  {id:'clickhouse', name:'ClickHouse', short:'Ch', color:'#f9d949', port:8123, type:'sql', free:true, desc:'Analytics OLAP'},
  {id:'redis', name:'Redis', short:'Re', color:'#d82c20', port:6379, type:'nosql', free:true, desc:'Redis commands + completion'},
  {id:'mongodb', name:'MongoDB', short:'Mo', color:'#47a248', port:27017, type:'nosql', free:true, desc:'NoSQL document DB'},
  {id:'mssql', name:'SQL Server', short:'Ms', color:'#cc2927', port:1433, type:'sql', free:true, desc:'Microsoft SQL Server'},
  {id:'oracle', name:'Oracle', short:'Or', color:'#f80000', port:1521, type:'sql', free:true, desc:'Oracle Database'},
  {id:'cassandra', name:'Cassandra', short:'Ca', color:'#1287a7', port:9042, type:'nosql', free:true, desc:'Wide-column NoSQL'},
  {id:'duckdb', name:'DuckDB', short:'Du', color:'#fff000', port:0, type:'sql', free:true, desc:'Embedded analytics'},
];

let sqlDB = null, sqliteReady = false, currentDBType = 'sqlite';
let redisStore = new Map([['user:1','{"name":"Aarav","role":"admin"}'],['user:2','{"name":"Priya","role":"user"}'],['counter','42'],['session:abc','active']]);
let mongoStore = [{_id:1,name:'Aarav',city:'Jaipur',score:95},{_id:2,name:'Priya',city:'Delhi',score:88},{_id:3,name:'Rohan',city:'Mumbai',score:76}];
let lastResults = {columns:[], rows:[], time:0, sql:''};
let history = JSON.parse(localStorage.getItem('dbsword_history')||'[]');
let connections = JSON.parse(localStorage.getItem('dbsword_conns')||'null') || [
  {id:'c1', name:'Chinook SQLite', db:'sqlite', host:'local', port:0, database:'chinook.db', user:'', pass:'', ssh:false},
  {id:'c2', name:'Local Postgres', db:'postgres', host:'localhost', port:5432, database:'postgres', user:'postgres', pass:'', ssh:false},
  {id:'c3', name:'MySQL Demo', db:'mysql', host:'localhost', port:3306, database:'mydb', user:'root', pass:'', ssh:false},
];
let activeConnId = localStorage.getItem('dbsword_active') || 'c1';
let snippets = JSON.parse(localStorage.getItem('dbsword_snippets')||'null') || [
  {name:'Select all', sql:'SELECT * FROM Artist LIMIT 10;'},
  {name:'Count rows', sql:'SELECT COUNT(*) AS total FROM Track;'},
  {name:'Join albums', sql:'SELECT a.Title, ar.Name FROM Album a JOIN Artist ar ON a.ArtistId=ar.ArtistId LIMIT 10;'},
  {name:'Top customers', sql:'SELECT CustomerId, FirstName, LastName, Country FROM Customer ORDER BY Country LIMIT 10;'},
  {name:'Create table', sql:'CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY, title TEXT, body TEXT);'},
];

async function initSQLite(){
  if(sqliteReady) return;
  const SQL = await initSqlJs({locateFile: f=>`vendor/sqljs/${f}`});
  sqlDB = new SQL.Database();
  seedChinook(sqlDB);
  sqliteReady = true;
  refreshSchema();
}

function seedChinook(db){
  db.run(`CREATE TABLE Artist(ArtistId INTEGER PRIMARY KEY, Name TEXT);
  CREATE TABLE Album(AlbumId INTEGER PRIMARY KEY, Title TEXT, ArtistId INTEGER);
  CREATE TABLE Track(TrackId INTEGER PRIMARY KEY, Name TEXT, AlbumId INTEGER, MediaTypeId INTEGER, GenreId INTEGER, Composer TEXT, Milliseconds INTEGER, Bytes INTEGER, UnitPrice REAL);
  CREATE TABLE Customer(CustomerId INTEGER PRIMARY KEY, FirstName TEXT, LastName TEXT, Company TEXT, Address TEXT, City TEXT, State TEXT, Country TEXT, PostalCode TEXT, Phone TEXT, Fax TEXT, Email TEXT);
  CREATE TABLE Employee(EmployeeId INTEGER PRIMARY KEY, LastName TEXT, FirstName TEXT, Title TEXT, ReportsTo INTEGER, BirthDate TEXT, HireDate TEXT, Address TEXT, City TEXT, State TEXT, Country TEXT, PostalCode TEXT, Phone TEXT, Fax TEXT, Email TEXT);
  CREATE TABLE Invoice(InvoiceId INTEGER PRIMARY KEY, CustomerId INTEGER, InvoiceDate TEXT, BillingAddress TEXT, BillingCity TEXT, BillingState TEXT, BillingCountry TEXT, BillingPostalCode TEXT, Total REAL);
  CREATE TABLE InvoiceLine(InvoiceLineId INTEGER PRIMARY KEY, InvoiceId INTEGER, TrackId INTEGER, UnitPrice REAL, Quantity INTEGER);
  CREATE TABLE Genre(GenreId INTEGER PRIMARY KEY, Name TEXT);
  CREATE TABLE MediaType(MediaTypeId INTEGER PRIMARY KEY, Name TEXT);
  CREATE TABLE Playlist(PlaylistId INTEGER PRIMARY KEY, Name TEXT);
  CREATE TABLE PlaylistTrack(PlaylistId INTEGER, TrackId INTEGER, PRIMARY KEY(PlaylistId,TrackId));`);
  const artists=[['AC/DC'],['Accept'],['Aerosmith'],['Alanis Morissette'],['Alice Cooper'],['Anim\'s'],['Antônio Carlos Jobim'],['Apocalyptica'],['Audioslave'],['BackBeat']];
  artists.forEach((a,i)=>db.run(`INSERT INTO Artist VALUES(${i+1},'${a[0].replace(/'/g,"''")}')`));
  const albums=[['For Those About To Rock We Salute You',1],['Balls to the Wall',2],['Restless and Wild',2],['Let There Be Rock',1],['Big Ones',3],['Jagged Little Pill',4],['Facelift',5],['Warner Brothers',6],['High Voltage',1],['Live at Donington',1]];
  albums.forEach((a,i)=>db.run(`INSERT INTO Album VALUES(${i+1},'${a[0]}',${a[1]})`));
  const genres=['Rock','Metal','Alternative','Pop','Jazz']; genres.forEach((g,i)=>db.run(`INSERT INTO Genre VALUES(${i+1},'${g}')`));
  const tracks=[['For Those About To Rock',1,1,1,'Angus Young',343719,11170334,0.99],['Balls to the Wall',2,1,2,'Udo Dirkschneider',342562,5510424,0.99],['Restless and Wild',3,1,2,'Accept',252051,4331779,0.99],['Let There Be Rock',4,1,1,'Bon Scott',366654,12021211,0.99],['Big Ones',5,1,1,'Steven Tyler',431644,1420191,0.99],['You Oughta Know',6,1,3,'Alanis Morissette',242514,d=>0,0.99],['Come Undone',7,1,3,'Warren Cuccurullo',326719,10724315,0.99],['Walk This Way',8,1,1,'Steven Tyler',340788,11170334,0.99],['Whole Lotta Rosie',9,1,1,'Angus Young',233926,7636356,0.99],['Live at Donington',10,1,1,'Angus Young',295262,9665535,0.99]];
  tracks.forEach((t,i)=>{ const ms = typeof t[5]==='number'?t[5]:242514; db.run(`INSERT INTO Track VALUES(${i+1},'${t[0]}',${t[1]},1,${t[3]},'${t[4]}',${ms},${t[6]},${t[7]})`)});
  const customers=[['Luís','Gonçalves','Embraer','Av. Brig. Faria Lima, 2179','São José dos Campos','SP','Brazil','12200-000','+55 (12) 3881-4000','luisg@embraer.com.br'],['Leonie','Köhler','Tag der Jugend','Grüner Weg 1','Stuttgart','BW','Germany','70174','+49 0711 2842222','leonie@tagderjugend.de'],['François','Tremblay','','1498 rue Bélanger','Montréal','QC','Canada','H2G 1A1','+1 (514) 721-4719','ftremblay@gmail.com'],['Bjørn','Hansen','Nokia','Ullevålsveien 3','Oslo','','Norway','0171','+47 22 41 64 00','bjorn.hansen@yahoo.no'],['František','Wichterlová','JetBrains s.r.o.','Klanova 9/506','Prague','','Czech Republic','14700','+420 2 4172 5555','frantisek.wichterlova@gmail.com']];
  customers.forEach((c,i)=>db.run(`INSERT INTO Customer VALUES(${i+1},'${c[0]}','${c[1]}','${c[2]}','${c[3]}','${c[4]}','${c[5]}','${c[6]}','${c[7]}','${c[8]}','','${c[9]}')`));
  db.run(`INSERT INTO Employee VALUES(1,'Adams','Andrew','General Manager',NULL,'1962-02-18','2002-08-14','11120 Jasper Ave NW','Edmonton','AB','Canada','T5K 2N1','+1 (780) 428-5504','','andrew@chinookcorp.com')`);
  db.run(`INSERT INTO Invoice VALUES(1,2,'2021-01-01','Grüner Weg 1','Stuttgart','BW','Germany','70174',1.98)`);
  db.run(`INSERT INTO InvoiceLine VALUES(1,1,1,0.99,2)`);
  db.run(`INSERT INTO MediaType VALUES(1,'MPEG audio file'),(2,'Protected AAC audio file')`);
  db.run(`INSERT INTO Playlist VALUES(1,'Music'),(2,'Rock Classics')`);
  db.run(`INSERT INTO PlaylistTrack VALUES(1,1),(1,2),(2,1),(2,4)`);
}

function getActiveConn(){ return connections.find(c=>c.id===activeConnId) || connections[0]; }
function getDBDef(id){ return DATABASES.find(d=>d.id===id) || DATABASES[2]; }

function parseConnectionString(str){
  str=str.trim();
  try{
    if(str.startsWith('sqlite:')||str.endsWith('.db')||str.endsWith('.sqlite')) return {db:'sqlite', name:'SQLite '+str, host:'local', database:str};
    if(str.startsWith('redis://')||str.startsWith('rediss://')){ const u=new URL(str); return {db:'redis', host:u.hostname, port:+u.port||6379, database:u.pathname.slice(1)||'0', user:u.username, pass:u.password}; }
    if(str.startsWith('mongodb://')||str.startsWith('mongodb+srv://')){ const u=new URL(str); return {db:'mongodb', host:u.hostname, port:+u.port||27017, database:u.pathname.slice(1)||'test', user:u.username, pass:u.password}; }
    if(str.startsWith('postgres://')||str.startsWith('postgresql://')){ const u=new URL(str); return {db:'postgres', host:u.hostname, port:+u.port||5432, database:u.pathname.slice(1), user:u.username, pass:u.password}; }
    if(str.startsWith('mysql://')){ const u=new URL(str); return {db:'mysql', host:u.hostname, port:+u.port||3306, database:u.pathname.slice(1), user:u.username, pass:u.password}; }
    if(str.startsWith('clickhouse://')){ const u=new URL(str); return {db:'clickhouse', host:u.hostname, port:+u.port||8123, database:u.pathname.slice(1)||'default', user:u.username, pass:u.password}; }
    // host:port/db user pass fallback
    const m=str.match(/(\S+):(\d+)\/(\S+)/); if(m) return {db:'postgres', host:m[1], port:+m[2], database:m[3]};
  }catch(e){}
  return null;
}

function simulateQuery(sql, dbType){
  const s=sql.trim().toLowerCase();
  // Redis simulation
  if(dbType==='redis'){
    const parts=sql.trim().split(/\s+/); const cmd=(parts[0]||'').toUpperCase();
    if(cmd==='GET') return {columns:['key','value'], rows:[[parts[1], redisStore.get(parts[1])||'(nil)']]};
    if(cmd==='SET'){ redisStore.set(parts[1], parts.slice(2).join(' ')); return {columns:['status'], rows:[['OK']]}; }
    if(cmd==='KEYS'||cmd==='SCAN') return {columns:['key','value'], rows:[...redisStore.entries()].map(([k,v])=>[k,v])};
    if(cmd==='INFO') return {columns:['info'], rows:[['redis_version:7.2.0'],['connected_clients:1'],['used_memory_human:1.2M']]};
    if(cmd==='PING') return {columns:['pong'], rows:[['PONG']]};
    if(cmd==='FLUSHALL'){ redisStore.clear(); return {columns:['status'], rows:[['OK']]}; }
    return {columns:['result'], rows:[[`Redis ${cmd} executed (demo)`]]};
  }
  if(dbType==='mongodb'){
    if(s.includes('find')||s.startsWith('select')) return {columns:['_id','name','city','score'], rows:mongoStore.map(d=>[d._id,d.name,d.city,d.score])};
    if(s.includes('insert')) return {columns:['acknowledged','insertedId'], rows:[[true, Date.now()]]};
    return {columns:['result'], rows:[['MongoDB command executed (demo)']]};
  }
  // Generic demo for other SQL DBs when not sqlite
  if(dbType!=='sqlite' && dbType!=='duckdb'){
    if(s.startsWith('select')){
      // try to infer table
      const m=sql.match(/from\s+(\w+)/i); const tbl=m?m[1]:'users';
      const demo={
        users:[['id','name','email','created_at'],[[1,'Aarav Sharma','aarav@example.com','2024-01-10'],[2,'Priya Patel','priya@example.com','2024-02-15'],[3,'Rohan Mehta','rohan@example.com','2024-03-20']]],
        orders:[['id','customer','total','status'],[[101,'Aarav',299.99,'paid'],[102,'Priya',149.50,'pending']]],
        products:[['id','name','price','stock'],[[1,'Keyboard',49.99,120],[2,'Mouse',29.99,340]]],
      };
      const d=demo[tbl.toLowerCase()]||[['id','name','value'],[[1,'Sample Row 1','Demo'],[2,'Sample Row 2','Demo'],[3,'Sample Row 3','Demo']]];
      return {columns:d[0], rows:d[1]};
    }
    if(s.startsWith('insert')||s.startsWith('update')||s.startsWith('delete')||s.startsWith('create')||s.startsWith('alter')||s.startsWith('drop'))
      return {columns:['status'], rows:[['OK — executed on '+dbType+' (demo mode)']]};
    return {columns:['result'], rows:[['Executed on '+dbType+' (demo)']]};
  }
  return null;
}

async function executeSQL(sql){
  const conn=getActiveConn(); const def=getDBDef(conn.db);
  const start=performance.now();
  // SQLite real
  if(conn.db==='sqlite' || conn.db==='duckdb'){
    await initSQLite();
    const trimmed=sql.trim(); if(!trimmed) throw new Error('Empty query');
    // sql.js exec returns array of {columns, values}
    const res=sqlDB.exec(trimmed);
    const time=Math.round(performance.now()-start);
    if(res.length===0){
      // check if it was a mutation - get changes
      return {columns:['status'], rows:[['OK']], time, sql};
    }
    const r=res[res.length-1];
    return {columns:r.columns, rows:r.values, time, sql};
  }
  // Redis / Mongo / others simulated
  const sim=simulateQuery(sql, conn.db);
  const time=Math.round(performance.now()-start)+ (Math.random()*8|0);
  return {...sim, time, sql};
}

function getSchema(){
  const conn=getActiveConn();
  if(conn.db==='sqlite'||conn.db==='duckdb'){
    if(!sqlDB) return [];
    const res=sqlDB.exec("SELECT name, sql FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name");
    if(!res.length) return [];
    return res[0].values.map(([name,sql])=>{
      let cols=[];
      try{ const c=sqlDB.exec(`PRAGMA table_info(${name})`); if(c.length) cols=c[0].values.map(v=>({name:v[1], type:v[2]})); }catch(e){}
      return {name, cols, sql};
    });
  }
  // Demo schemas for other DBs
  const demoSchemas={
    postgres:[{name:'users',cols:[{name:'id',type:'int'},{name:'name',type:'text'},{name:'email',type:'text'}]},{name:'orders',cols:[{name:'id',type:'int'},{name:'total',type:'numeric'}]},{name:'products',cols:[{name:'id',type:'int'},{name:'name',type:'text'},{name:'price',type:'numeric'}]}],
    mysql:[{name:'users',cols:[{name:'id',type:'int'},{name:'name',type:'varchar'}]},{name:'orders',cols:[{name:'id',type:'int'},{name:'amount',type:'decimal'}]}],
    redis:[{name:'keys',cols:[{name:'key',type:'string'},{name:'value',type:'string'}]}],
    mongodb:[{name:'users',cols:[{name:'_id',type:'ObjectId'},{name:'name',type:'string'}]},{name:'orders',cols:[{name:'_id',type:'ObjectId'},{name:'total',type:'number'}]}],
  };
  return demoSchemas[conn.db]||[{name:'users',cols:[{name:'id',type:'int'},{name:'name',type:'text'}]},{name:'orders',cols:[{name:'id',type:'int'},{name:'total',type:'numeric'}]}];
}
