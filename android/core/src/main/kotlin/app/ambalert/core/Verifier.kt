package app.ambalert.core

import com.google.crypto.tink.subtle.Ed25519Verify
import java.security.GeneralSecurityException
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

/** Public keys that may sign corridors, by key id. Format: the `keys` array of `GET /v1/keys` (RFC 8037 OKP JWK, `x` = raw 32-byte key, base64url). */
class KeyRing(keys: Map<String, ByteArray>) {
    private val verifiers: Map<String, Ed25519Verify> = keys.mapValues { Ed25519Verify(it.value) }
    val kids: Set<String> get() = verifiers.keys
    fun verifier(kid: String): Ed25519Verify? = verifiers[kid]
    val isEmpty: Boolean get() = verifiers.isEmpty()

    /** Copy with one extra key. Used only for the in-app simulator's throw-away key; never persisted. */
    fun plus(kid: String, rawPublicKey: ByteArray): KeyRing {
        val m = LinkedHashMap<String, ByteArray>(raw)
        m[kid] = rawPublicKey
        return KeyRing(m)
    }

    private val raw: Map<String, ByteArray> = keys.toMap()

    companion object {
        val EMPTY = KeyRing(emptyMap())

        /** Parse a key document. Entries that are not Ed25519 OKP keys with a 32-byte `x` are skipped (so a bad entry can only remove trust, never add it). */
        fun fromKeysJson(text: String): KeyRing {
            val doc = Wire.parseObject(text) ?: return EMPTY
            val arr = doc["keys"] as? JsonArray ?: return EMPTY
            val m = LinkedHashMap<String, ByteArray>()
            for (e in arr) {
                val o = e as? JsonObject ?: continue
                val kid = (o["kid"] as? JsonPrimitive)?.takeIf { it.isString }?.content ?: continue
                if ((o["kty"] as? JsonPrimitive)?.content != "OKP" || (o["crv"] as? JsonPrimitive)?.content != "Ed25519") continue
                val x = (o["x"] as? JsonPrimitive)?.takeIf { it.isString }?.content ?: continue
                val bytes = Wire.decodeB64Url(x) ?: continue
                if (bytes.size != 32) continue
                m[kid] = bytes
            }
            return KeyRing(m)
        }
    }
}

enum class RejectReason {
    MALFORMED, UNKNOWN_KEY, BAD_SIGNATURE, BAD_TTL, CLOCK_SKEW, EXPIRED, REPLAY, SYNTHETIC_MAP,
}

sealed interface Verdict {
    data class Ok(val corridor: Corridor) : Verdict
    data class Rejected(val reason: RejectReason) : Verdict
}

/**
 * Server time without trusting the phone's wall clock (architecture doc section 3, "Time sync": use a monotonic delta from the last server contact).
 * Each verified corridor says "the server's clock was t_ms when I was signed". A message that arrived with the least delay gives the best offset
 * `t_ms - monotonic_at_receipt`, so we keep the maximum seen. A later, delayed message then looks old instead of fresh.
 * Limit: the very first message cannot be checked for delay by this method alone; [VerifyConfig.maxWallSkewMs] bounds that case.
 */
class ServerClock {
    private var offsetMs: Long? = null

    fun observe(serverTMs: Long, recvMonoMs: Long) {
        val o = serverTMs - recvMonoMs
        if (offsetMs == null || o > offsetMs!!) offsetMs = o
    }

    /** Best estimate of the server clock now, or null if no corridor has been verified yet. */
    fun nowMs(monoMs: Long): Long? = offsetMs?.let { monoMs + it }
    fun reset() { offsetMs = null }
}

data class VerifyConfig(
    /** Privacy design: validity window of 60 s at most. */
    val maxTtlS: Int = 60,
    /**
     * Sanity bound between the phone's wall clock and the signed timestamp. Catches a captured old message replayed at first contact and a wildly wrong
     * phone clock; in both cases the app stays silent (fail silent). ESTIMATE: 30 s; backend allows 5 s future skew, we allow more for phone clock drift.
     */
    val maxWallSkewMs: Long = 30_000,
    /** Synthetic (invented-road) corridors are test data; accepted only when the simulator is running. */
    val allowSyntheticMap: Boolean = false,
    val maxTrackedVehicles: Int = 64,
)

/**
 * Phone-side port of `CorridorVerifier` in backend/src/matcher.js, plus the monotonic server clock. Fail-silent: any doubt returns Rejected.
 * Order: size/shape -> key -> signature -> parse of the *signed bytes* -> ttl -> wall-clock sanity -> expiry -> replay.
 */
class CorridorVerifier(
    @Volatile var keyRing: KeyRing,
    val clock: ServerClock = ServerClock(),
    @Volatile var config: VerifyConfig = VerifyConfig(),
) {
    private val lastSeq = object : LinkedHashMap<String, Long>(16, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Long>?) = size > config.maxTrackedVehicles
    }

    fun verify(raw: String, recvMonoMs: Long, wallNowMs: Long): Verdict {
        val parts = Wire.split(raw) ?: return Verdict.Rejected(RejectReason.MALFORMED)
        val obj = Wire.parseObject(parts.body) ?: return Verdict.Rejected(RejectReason.MALFORMED)
        val kid = (obj["kid"] as? JsonPrimitive)?.takeIf { it.isString }?.content ?: return Verdict.Rejected(RejectReason.MALFORMED)
        val verifier = keyRing.verifier(kid) ?: return Verdict.Rejected(RejectReason.UNKNOWN_KEY)
        try {
            verifier.verify(parts.signature, parts.body.toByteArray(Charsets.UTF_8))
        } catch (_: GeneralSecurityException) {
            return Verdict.Rejected(RejectReason.BAD_SIGNATURE)
        }
        // From here on the content is authentic; it is parsed from the signed bytes, not from any second parse of the full text.
        val c = Wire.parseCorridor(obj) ?: return Verdict.Rejected(RejectReason.MALFORMED)
        if (c.ttlS > config.maxTtlS) return Verdict.Rejected(RejectReason.BAD_TTL)
        if (c.isSynthetic && !config.allowSyntheticMap) return Verdict.Rejected(RejectReason.SYNTHETIC_MAP)
        if (c.tMs - wallNowMs > config.maxWallSkewMs || wallNowMs - c.tMs > c.ttlS * 1000L + config.maxWallSkewMs) {
            return Verdict.Rejected(RejectReason.CLOCK_SKEW)
        }
        clock.observe(c.tMs, recvMonoMs)
        val serverNow = clock.nowMs(recvMonoMs)!!
        if (serverNow >= c.expiresMs) return Verdict.Rejected(RejectReason.EXPIRED)
        val last = lastSeq[c.vehicle]
        if (last != null && c.seq <= last) return Verdict.Rejected(RejectReason.REPLAY)
        lastSeq[c.vehicle] = c.seq
        return Verdict.Ok(c)
    }
}
