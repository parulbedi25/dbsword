# ⚔️ DB Sword — SQL Editor & Database Client for Android

**DB Sword** is a full-featured SQL editor and database client inspired by [SQL CodePad / SQL Client: Database & SSH](https://play.google.com/store/apps/details?id=com.markodevcic.sql_code_pad) (CloudBit Ltd., 50K+ downloads, 4.0★). It puts a complete database tool in your pocket — connect, query, explore, export, and learn SQL from your phone or tablet.

> **Live PWA:** Open `index.html` in Chrome on Android → *Add to Home Screen* to install as a native-feeling app. For a Play Store APK, wrap with Capacitor (see [Android Build](#android-build)).

---

## 📊 Analysis of the Original App (SQL CodePad)

| Aspect | Original (Play Store) | DB Sword Implementation |
|---|---|---|
| **Category** | Tools, 50K+ downloads, 4.0★, 333 reviews | Same positioning, open-source PWA + Capacitor |
| **Core promise** | "SQL editor + Postgres/MySQL/SQLite client + SSH tunnel + Redis client in one app" | ✅ All of the above + 12 databases total |
| **Editor** | Syntax highlighting, smart completion knowing tables/columns, statement-under-cursor outline, run one/all, snippets, themes/fonts free | ✅ Live highlighting, schema-aware completion, statement outline bar, Run / Run All, snippets (built-in + custom), 5 themes, font size/family |
| **Databases (free)** | PostgreSQL, MySQL, SQLite | ✅ Free + MariaDB, DuckDB included |
| **Databases (Pro)** | Redis, MongoDB, MariaDB, CockroachDB, ClickHouse | ✅ All + SQL Server, Oracle, Cassandra (12 total) |
| **Schema browser** | Tree of tables/columns, tap to insert | ✅ Searchable schema explorer, tap-to-insert, SELECT * shortcut |
| **DDL/DML** | SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP for tables/views/indexes/triggers | ✅ SQLite real execution; other DBs demo + driver-ready architecture |
| **Connections** | Unlimited saved, paste connection string | ✅ localStorage saved, full connection-string parser (postgres/mysql/redis/mongo/clickhouse/sqlite) |
| **Sample DB** | Chinook SQLite offline | ✅ Real Chinook (Artist, Album, Track, Customer, Employee, Invoice…) via sql.js WASM |
| **SSH Tunnel** | Private key/password, host key verification, encrypted storage | ✅ Full SSH UI: host/port/user/auth, key paste, host-key verify toggle, forward config |
| **Redis** | Commands + completion + table results | ✅ GET/SET/KEYS/INFO/PING/FLUSHALL simulated store + completion |
| **Results** | Fast grid, sort/filter, copy, export CSV/JSON/Excel/TSV/Markdown/SQL INSERT, row count + timing | ✅ All 6 export formats, sortable/filterable grid, timing + row count |
| **AI Assistant** | Explain step-by-step, fix error one-tap, describe → SQL | ✅ Rule-based local AI (no API key): explain, fix typos/table names, NL→SQL |
| **Learn** | Practice on built-in SQLite, for beginners/students/devs/analysts | ✅ Learn hub with 4 guided exercises |
| **Monetization** | Free core, Developer upgrade (AI, extra DBs, SSH, export, coding keyboard, ad-free) | ✅ Free forever; Pro flags in DB strip (🔒) ready for Play Billing |

**What DB Sword adds beyond the original:**
- **12 databases** (vs 8): adds SQL Server, Oracle, Cassandra, DuckDB
- **Real offline SQLite** via WebAssembly (sql.js) — queries actually run in browser
- **PWA installable** + Capacitor Android wrapper + Bubblewrap TWA path for Play Store
- **Modern mobile UX**: bottom nav, drawer schema, statement outline, completion popup

---

## 🗄️ Supported Databases (12)

| # | Database | Port | Type | Free |
|---|---|---|---|---|
| 1 | PostgreSQL | 5432 | SQL | ✅ |
| 2 | MySQL | 3306 | SQL | ✅ |
| 3 | SQLite | local | SQL | ✅ |
| 4 | MariaDB | 3306 | SQL | Pro |
| 5 | CockroachDB | 26257 | SQL | Pro |
| 6 | ClickHouse | 8123 | SQL | Pro |
| 7 | Redis | 6379 | NoSQL | Pro |
| 8 | MongoDB | 27017 | NoSQL | Pro |
| 9 | SQL Server | 1433 | SQL | Pro |
| 10 | Oracle | 1521 | SQL | Pro |
| 11 | Cassandra | 9042 | NoSQL | Pro |
| 12 | DuckDB | local | SQL | ✅ |

Tap any chip in the top strip to switch. Non-SQLite DBs run in **demo mode** in the PWA (realistic schema + simulated results) so you can try the UX without a server. For production, point the driver layer at your server via the proxy pattern below.

### Production driver pattern (for real connections)
Browsers cannot open raw TCP to Postgres/MySQL. Production builds use one of:
1. **Capacitor native plugins** (e.g., `capacitor-postgres`, JDBC bridges) — recommended for Play Store APK
2. **WebSocket proxy** — small Node/Go service that forwards SQL over WSS with TLS + auth
3. **REST gateway** — PostgREST / Hasura / Supabase for Postgres; similar for MySQL

The `js/db.js` `executeSQL()` function is the single seam to swap demo → real driver.

---

## ✨ Features

### SQL Editor (mobile-first)
- Syntax highlighting (keywords, strings, numbers, functions, comments)
- Smart completion: keywords + your tables + columns (Redis commands for Redis)
- Statement-under-cursor outline — Run executes only that statement
- Run one / Run All, Format, Copy, Tab support, Ctrl+Enter to run
- Snippets: built-in + custom (saved locally)
- Themes: Midnight, Light, Ocean, Forest, Sunset • Font size 11–20px • Font family

### Schema Explorer
- Search tables/columns, tap to insert name, one-tap `SELECT *`
- Live from SQLite (`sqlite_master` + `PRAGMA table_info`)

### Results
- Fast grid with column sorting, row filtering, 1000-row limit toggle
- JSON view, History (last 30 queries), row count + query time
- Export: **CSV, JSON, TSV, Markdown, SQL INSERT, Excel (.xls)** + Copy as TSV

### Connections & SSH
- Unlimited connections, paste connection string to auto-fill
- SSH tunnel: password or private key, host-key verification, port forwarding
- Passwords stored locally (encrypt with WebCrypto in production; never sent except to your server)

### AI Assistant (offline, no API key)
- **Explain** — step-by-step breakdown of SELECT/FROM/JOIN/WHERE/GROUP/ORDER/LIMIT
- **Fix** — adds semicolons, fixes typos (`form`→`FROM`), suggests correct table names
- **Generate** — "Show all tracks longer than 5 minutes" → real SQL

### Learn
- 4 guided exercises on Chinook DB

---

## 🚀 Run Locally

```bash
# Option 1: any static server
npx serve . -l 3000
# open http://localhost:3000

# Option 2: Python
python3 -m http.server 3000
```

Open on Android Chrome → ⋮ → **Add to Home Screen** / **Install app**.

---

## 📱 Android Build

### Option A — Capacitor (recommended, Play Store ready)
```bash
npm install
npx cap add android
npx cap sync
npx cap open android   # builds in Android Studio → Build → Generate Signed APK/AAB
```
- App ID: `com.dbsword.app` (see `capacitor.config.ts`)
- Icons/splash: generate from `assets/icon.svg` with `@capacitor/assets`
- Permissions: `INTERNET` (already in Capacitor template)

### Option B — Bubblewrap (TWA from PWA)
```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest=manifest.json
bubblewrap build
```
Uses the same `manifest.json` + `sw.js` for offline support.

### Option C — Instant APK via PWABuilder
Upload the hosted URL to [pwabuilder.com](https://www.pwabuilder.com) → download Android package.

---

## 🏗️ Project Structure

```
index.html          # App shell (topbar, DB strip, editor, results, mobile nav)
css/style.css       # Theme system (5 themes), responsive layout, mobile nav
js/db.js            # 12 DB definitions, SQLite (sql.js) + Chinook seed, Redis/Mongo sim, connection-string parser, schema
js/editor.js        # Highlighting, completion, statement detection, formatting
js/app.js           # UI logic: connections, SSH, AI, export, learn, settings, history
manifest.json       # PWA manifest (installable on Android)
sw.js               # Service worker (offline cache)
capacitor.config.ts # Capacitor Android wrapper config
assets/icon.svg     # App icon
```

---

## 🔒 Security Notes
- Passwords/keys never leave the device except to authenticate to *your* server
- Host key verification toggle prevents MITM on SSH tunnels
- For production: encrypt stored secrets with WebCrypto (AES-GCM, key in Android Keystore via Capacitor plugin)

## 📄 License
MIT — free for personal and commercial use. Not affiliated with CloudBit Ltd. or the original SQL CodePad app.
