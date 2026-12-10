package com.dbsword.app

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.os.SystemClock
import android.text.InputType
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.CheckBox
import android.widget.Toast
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors

/** Native SQLite and remote MySQL/MariaDB SQL editor. */
class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var helper: SampleDatabase
    private lateinit var editor: EditText
    private lateinit var results: TextView
    private lateinit var status: TextView
    private lateinit var runButton: Button
    private lateinit var connectionLabel: TextView
    // Accessed only on the worker thread.
    private var remote: RemoteDatabase? = null
    private val background = Color.rgb(15, 23, 42)
    private val foreground = Color.rgb(226, 232, 240)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        helper = SampleDatabase(this)
        window.statusBarColor = background
        window.navigationBarColor = background
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(12), dp(16), dp(12))
            setBackgroundColor(this@MainActivity.background)
        }
        root.addView(label("DB Sword", 24f).apply { setTypeface(null, Typeface.BOLD) })
        root.addView(label("Native Kotlin • Free & ad-free", 13f))
        connectionLabel = label("Local SQLite sample", 13f).apply {
            setTextColor(Color.rgb(251, 191, 36))
            setPadding(0, dp(12), 0, dp(8))
        }
        root.addView(connectionLabel)
        root.addView(Button(this).apply { text = "Connect MySQL / MariaDB"; setOnClickListener { showConnectionForm() } })
        val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        runButton = Button(this).apply { text = "Run SQL"; setOnClickListener { runQuery() } }
        actions.addView(runButton, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        actions.addView(Button(this).apply { text = "Schema"; setOnClickListener { showSchema() } },
            LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        root.addView(actions)
        editor = EditText(this).apply {
            setText("SELECT * FROM Artist LIMIT 10;")
            setTextColor(this@MainActivity.foreground)
            setHintTextColor(Color.LTGRAY)
            setBackgroundColor(Color.rgb(30, 41, 59))
            setPadding(dp(12), dp(12), dp(12), dp(12))
            textSize = 15f
            typeface = Typeface.MONOSPACE
            gravity = Gravity.TOP or Gravity.START
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
        }
        root.addView(editor, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(190)))
        status = label("Ready", 13f).apply { setPadding(0, dp(12), 0, dp(8)) }
        root.addView(status)
        results = label("Run a query to see results.", 13f).apply { typeface = Typeface.MONOSPACE; setTextIsSelectable(true) }
        val horizontal = HorizontalScrollView(this).apply { addView(results) }
        val scroll = ScrollView(this).apply { addView(horizontal) }
        root.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        setContentView(root)
    }

    private fun runQuery() {
        val sql = editor.text.toString().trim()
        if (sql.isEmpty()) { status.text = "Enter a SQL statement."; return }
        runButton.isEnabled = false
        status.text = "Running…"
        worker.execute {
            val start = SystemClock.elapsedRealtime()
            val output = try {
                if (remote != null) remote!!.execute(sql) else {
                val db = helper.writableDatabase
                // rawQuery accepts SELECT and SQLite PRAGMA queries. All other statements are executed once.
                if (sql.matches(Regex("(?is)^\\s*(SELECT|WITH|PRAGMA|EXPLAIN)\\b.*"))) {
                    db.rawQuery(sql, null).use { cursor ->
                        val lines = mutableListOf(cursor.columnNames.joinToString(" | "))
                        var count = 0
                        while (count < 500 && cursor.moveToNext()) {
                            lines.add((0 until cursor.columnCount).joinToString(" | ") { i ->
                                if (cursor.isNull(i)) "NULL" else if (cursor.getType(i) == android.database.Cursor.FIELD_TYPE_BLOB) "[BLOB]" else cursor.getString(i)
                            })
                            count++
                        }
                        val truncated = count == 500 && cursor.moveToNext()
                        Pair(lines.joinToString("\n"), "$count rows${if (truncated) " (first 500 shown)" else ""}")
                    }
                } else {
                    db.execSQL(sql)
                    Pair("Statement executed.", "Complete")
                }
                }
            } catch (e: Exception) { Pair(e.message ?: "Query failed", "Error") }
            val elapsed = SystemClock.elapsedRealtime() - start
            runOnUiThread {
                if (!isFinishing && !isDestroyed) {
                    results.text = output.first
                    status.text = "${output.second} • ${elapsed} ms"
                    runButton.isEnabled = true
                }
            }
        }
    }

    private fun showSchema() {
        worker.execute {
            val schema = try {
                if (remote != null) remote!!.schema() else helper.readableDatabase.rawQuery("SELECT name, sql FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name", null).use { cursor ->
                    val entries = mutableListOf<String>()
                    while (cursor.moveToNext()) entries.add("${cursor.getString(0)}\n${cursor.getString(1) ?: ""}")
                    entries.joinToString("\n\n").ifEmpty { "No tables or views." }
                }
            } catch (e: Exception) { e.message ?: "Unable to load schema" }
            runOnUiThread { if (!isFinishing && !isDestroyed) AlertDialog.Builder(this).setTitle("Schema").setMessage(schema).setPositiveButton("Close", null).show() }
        }
    }

    private fun showConnectionForm() {
        val form = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20), dp(8), dp(20), dp(8)) }
        fun field(hintText: String, secret: Boolean = false, multiline: Boolean = false): EditText {
            val field = EditText(this).apply {
                hint = hintText
                inputType = if (secret) InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
                    else if (multiline) InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    else InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
                if (multiline) { minLines = 3; maxLines = 6 }
            }
            form.addView(field)
            return field
        }
        form.addView(TextView(this).apply { text = "Use fields or a URL (mysql://user:password@host:3306/database). URL overrides host, port, database and any credentials it contains. No options or multiple hosts." })
        val url = field("Connection URL (optional)")
        val host = field("Database host")
        val port = field("Database port (default 3306)")
        val database = field("Database name")
        val user = field("Database user")
        val password = field("Database password", secret = true)
        val useSsh = CheckBox(this).apply { text = "Connect via SSH tunnel" }
        form.addView(useSsh)
        form.addView(TextView(this).apply { text = "Direct connections require a trusted TLS certificate and matching hostname. SSH verifies the pinned host fingerprint; the SSH server-to-database leg is not encrypted by this app." })
        val sshHost = field("SSH host")
        val sshPort = field("SSH port (default 22)")
        val sshUser = field("SSH user")
        val fingerprint = field("SSH host SHA256 fingerprint (required)")
        val sshPassword = field("SSH password or private key passphrase", secret = true)
        val sshKey = field("SSH private key PEM (optional)", multiline = true)
        val scroll = ScrollView(this).apply { addView(form) }
        val dialog = AlertDialog.Builder(this).setTitle("MySQL / MariaDB")
            .setView(scroll).setNegativeButton("Cancel", null)
            .setNeutralButton("Use local SQLite") { _, _ ->
                worker.execute {
                    try { remote?.close() } catch (_: Exception) { }
                    remote = null
                    runOnUiThread { if (!isFinishing && !isDestroyed) { connectionLabel.text = "Local SQLite sample"; status.text = "Local SQLite selected" } }
                }
            }
            .setPositiveButton("Connect", null).create()
        dialog.setOnShowListener {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                try {
                    fun value(field: EditText) = field.text.toString().trim()
                    fun portNumber(field: EditText, default: Int): Int {
                        val text = value(field)
                        val number = if (text.isEmpty()) default else text.toIntOrNull() ?: throw IllegalArgumentException("Port must be a number.")
                        require(number in 1..65535) { "Port must be between 1 and 65535." }
                        return number
                    }
                    val base = if (value(url).isNotEmpty()) parseRemoteUrl(value(url)) else RemoteConfig(
                        value(host), portNumber(port, 3306), value(database), value(user), password.text.toString(), null)
                    val config = base.copy(
                        user = base.user.ifEmpty { value(user) },
                        password = base.password.ifEmpty { password.text.toString() },
                        ssh = if (useSsh.isChecked) SshConfig(value(sshHost), portNumber(sshPort, 22), value(sshUser),
                            sshPassword.text.toString(), sshKey.text.toString(), value(fingerprint)) else null)
                    require(config.host.isNotEmpty() && config.database.isNotEmpty() && config.user.isNotEmpty()) { "Host, database and user are required." }
                    config.ssh?.let { require(it.host.isNotEmpty() && it.user.isNotEmpty() && it.fingerprint.isNotEmpty()) { "SSH host, user and fingerprint are required." } }
                    dialog.dismiss()
                    status.text = "Connecting…"
                    worker.execute {
                        try {
                            val next = RemoteDatabase.connect(config)
                            try { remote?.close() } catch (_: Exception) { }
                            remote = next
                            runOnUiThread { if (!isFinishing && !isDestroyed) { connectionLabel.text = "MySQL / MariaDB • ${config.host}:${config.port}/${config.database}"; status.text = "Connected" } }
                        } catch (e: Exception) {
                            runOnUiThread { if (!isFinishing && !isDestroyed) { status.text = "Connection failed; previous connection unchanged"; Toast.makeText(this, "Connection failed. Check host, credentials, TLS and SSH fingerprint.", Toast.LENGTH_LONG).show() } }
                        }
                    }
                } catch (e: Exception) { Toast.makeText(this, e.message ?: "Invalid connection", Toast.LENGTH_LONG).show() }
            }
        }
        dialog.show()
    }

    private fun label(value: String, size: Float) = TextView(this).apply { text = value; textSize = size; setTextColor(this@MainActivity.foreground) }
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
    override fun onDestroy() { worker.execute { try { remote?.close() } catch (_: Exception) { }; helper.close() }; worker.shutdown(); super.onDestroy() }
}

private class SampleDatabase(context: Context) : SQLiteOpenHelper(context, "dbsword-sample.db", null, 1) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE Artist (ArtistId INTEGER PRIMARY KEY, Name TEXT NOT NULL)")
        db.execSQL("INSERT INTO Artist VALUES (1, 'AC/DC'), (2, 'Accept'), (3, 'Aerosmith'), (4, 'Alanis Morissette'), (5, 'Alice In Chains')")
        db.execSQL("CREATE TABLE Album (AlbumId INTEGER PRIMARY KEY, Title TEXT NOT NULL, ArtistId INTEGER REFERENCES Artist(ArtistId))")
        db.execSQL("INSERT INTO Album VALUES (1, 'For Those About To Rock', 1), (2, 'Balls to the Wall', 2), (3, 'Big Ones', 3)")
    }
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit
}
