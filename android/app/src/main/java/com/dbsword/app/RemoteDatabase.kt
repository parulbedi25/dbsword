package com.dbsword.app

import android.util.Base64
import com.jcraft.jsch.HostKey
import com.jcraft.jsch.HostKeyRepository
import com.jcraft.jsch.JSch
import com.jcraft.jsch.Session
import java.net.URI
import java.net.URLDecoder
import java.security.MessageDigest
import java.sql.Connection
import java.sql.DriverManager
import java.util.Properties

internal data class RemoteConfig(
    val host: String, val port: Int, val database: String, val user: String, val password: String,
    val ssh: SshConfig?
)
internal data class SshConfig(
    val host: String, val port: Int, val user: String, val password: String,
    val privateKey: String, val fingerprint: String
)

/** URLs accept only a single host and database; JDBC options are intentionally rejected. */
internal fun parseRemoteUrl(input: String): RemoteConfig {
    val value = input.trim().removePrefix("jdbc:")
    val uri = URI(value)
    require(uri.scheme == "mysql" || uri.scheme == "mariadb") { "Use a mysql:// or mariadb:// URL." }
    require(uri.host != null && uri.rawQuery == null && uri.rawFragment == null) { "URL must contain one host and no query or fragment." }
    require(uri.port == -1 || uri.port in 1..65535) { "Invalid database port." }
    fun decode(value: String) = URLDecoder.decode(value.replace("+", "%2B"), "UTF-8")
    val auth = uri.rawUserInfo?.split(":", limit = 2) ?: emptyList()
    val database = decode(uri.rawPath?.removePrefix("/") ?: "")
    require(database.isNotEmpty() && !database.contains('/')) { "Specify one database in the URL." }
    return RemoteConfig(uri.host, if (uri.port == -1) 3306 else uri.port, database,
        auth.firstOrNull()?.let(::decode) ?: "", auth.getOrNull(1)?.let(::decode) ?: "", null)
}

/** One JDBC connection and, when requested, its exclusive SSH forward. */
internal class RemoteDatabase private constructor(private val connection: Connection, private val tunnel: Session?) : AutoCloseable {
    companion object {
        fun connect(config: RemoteConfig): RemoteDatabase {
            var session: Session? = null
            try {
                var host = config.host
                var port = config.port
                val ssh = config.ssh
                if (ssh != null) {
                    require(ssh.fingerprint.startsWith("SHA256:") && ssh.fingerprint.length > 7) { "Enter the SSH host's SHA256 fingerprint." }
                    val jsch = JSch()
                    jsch.hostKeyRepository = PinnedHostKey(ssh.fingerprint.trim())
                    if (ssh.privateKey.isNotBlank()) {
                        // The password field is the key passphrase when a key is supplied.
                        jsch.addIdentity("dbsword", ssh.privateKey.toByteArray(), null,
                            ssh.password.takeIf { it.isNotEmpty() }?.toByteArray())
                    }
                    session = jsch.getSession(ssh.user, ssh.host, ssh.port)
                    if (ssh.privateKey.isBlank()) session.setPassword(ssh.password)
                    session.setConfig("StrictHostKeyChecking", "yes")
                    session.connect(15000)
                    port = session.setPortForwardingL("127.0.0.1", 0, config.host, config.port)
                    host = "127.0.0.1"
                }
                Class.forName("org.mariadb.jdbc.Driver")
                val props = Properties().apply {
                    setProperty("user", config.user)
                    setProperty("password", config.password)
                    setProperty("connectTimeout", "15000")
                    setProperty("socketTimeout", "30000")
                    // Direct connections verify the database certificate and host. An SSH tunnel
                    // authenticates the bastion; its bastion-to-database leg is not TLS-protected.
                    setProperty("sslMode", if (ssh == null) "verify-full" else "disable")
                }
                val address = if (host.contains(':')) "[$host]" else host
                val db = java.net.URLEncoder.encode(config.database, "UTF-8").replace("+", "%20")
                val conn = DriverManager.getConnection("jdbc:mariadb://$address:$port/$db", props)
                return RemoteDatabase(conn, session)
            } catch (e: Exception) {
                session?.disconnect()
                throw e
            }
        }
    }

    fun execute(sql: String): Pair<String, String> = connection.createStatement().use { stmt ->
        stmt.maxRows = 501
        if (stmt.execute(sql)) {
            stmt.resultSet.use { rs ->
                val metadata = rs.metaData
                val cols = metadata.columnCount
                val lines = mutableListOf((1..cols).joinToString(" | ") { metadata.getColumnLabel(it) })
                var count = 0
                while (count < 500 && rs.next()) {
                    lines.add((1..cols).joinToString(" | ") { rs.getString(it) ?: "NULL" })
                    count++
                }
                val truncated = count == 500 && rs.next()
                Pair(lines.joinToString("\n"), "$count rows${if (truncated) " (first 500 shown)" else ""}")
            }
        } else Pair("Statement executed.", "${stmt.updateCount} rows affected")
    }

    fun schema(): String = connection.metaData.getTables(connection.catalog, null, "%", arrayOf("TABLE", "VIEW")).use { rs ->
        val names = mutableListOf<String>()
        while (rs.next()) names.add(rs.getString("TABLE_NAME"))
        names.joinToString("\n").ifEmpty { "No tables or views." }
    }
    override fun close() { try { connection.close() } finally { tunnel?.disconnect() } }
}

private class PinnedHostKey(private val fingerprint: String) : HostKeyRepository {
    override fun check(host: String?, key: ByteArray): Int {
        val digest = MessageDigest.getInstance("SHA-256").digest(key)
        val actual = "SHA256:" + Base64.encodeToString(digest, Base64.NO_WRAP or Base64.NO_PADDING)
        return if (MessageDigest.isEqual(actual.toByteArray(), fingerprint.toByteArray())) HostKeyRepository.OK else HostKeyRepository.CHANGED
    }
    override fun add(hostkey: HostKey?, ui: com.jcraft.jsch.UserInfo?) = Unit
    override fun remove(host: String?, type: String?) = Unit
    override fun remove(host: String?, type: String?, key: ByteArray?) = Unit
    override fun getKnownHostsRepositoryID(): String = "pinned SHA256 fingerprint"
    override fun getHostKey(): Array<HostKey> = emptyArray()
    override fun getHostKey(host: String?, type: String?): Array<HostKey> = emptyArray()
}
