package com.dbsword.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class RemoteUrlTest {
    @Test fun parsesMySqlUrl() {
        val result = parseRemoteUrl("jdbc:mysql://alice:p%40ss@db.example:3307/catalog")
        assertEquals("db.example", result.host)
        assertEquals(3307, result.port)
        assertEquals("catalog", result.database)
        assertEquals("alice", result.user)
        assertEquals("p@ss", result.password)
    }
    @Test fun defaultsPortAndPreservesPlus() {
        val result = parseRemoteUrl("mariadb://a+b@db.example/data")
        assertEquals(3306, result.port)
        assertEquals("a+b", result.user)
    }
    @Test fun rejectsOptionsAndMissingDatabase() {
        assertThrows(IllegalArgumentException::class.java) { parseRemoteUrl("mysql://db.example/data?sslMode=disable") }
        assertThrows(IllegalArgumentException::class.java) { parseRemoteUrl("mysql://db.example/") }
    }
}
