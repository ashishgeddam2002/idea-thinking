package app.ambalert.core

import java.util.Base64
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.longOrNull

/**
 * Wire format of backend/src/sign.js: a JSON text whose LAST member is `"sig":"<base64url, 86 chars>"`.
 * The signed bytes are the received text with that member removed and the closing brace restored.
 * We slice the text and never re-serialise, so Node and Kotlin cannot disagree about number formatting.
 */
object Wire {
    private const val SIG_PREFIX = ",\"sig\":\""
    private const val SIG_B64_LEN = 86
    const val MAX_MESSAGE_CHARS = 65_536
    private val B64URL = Regex("^[A-Za-z0-9_-]+$")
    private val decoder = Base64.getUrlDecoder()

    class Split(val body: String, val signature: ByteArray)

    fun split(text: String): Split? {
        if (text.length > MAX_MESSAGE_CHARS) return null
        val idx = text.lastIndexOf(SIG_PREFIX)
        if (idx < 1) return null
        val tailStart = idx + SIG_PREFIX.length
        if (text.length != tailStart + SIG_B64_LEN + 2) return null
        if (!text.endsWith("\"}")) return null
        val b64 = text.substring(tailStart, tailStart + SIG_B64_LEN)
        if (!B64URL.matches(b64)) return null
        val sig = try { decoder.decode(b64) } catch (_: IllegalArgumentException) { return null }
        if (sig.size != 64) return null
        return Split(text.substring(0, idx) + "}", sig)
    }

    fun decodeB64Url(s: String): ByteArray? = try { decoder.decode(s) } catch (_: IllegalArgumentException) { null }

    fun parseObject(text: String): JsonObject? = try { Json.parseToJsonElement(text) as? JsonObject } catch (_: Exception) { null }

    // ---- strict corridor parsing (anything unexpected -> null -> the message is dropped) ----

    private fun JsonObject.num(k: String): Double? = (this[k] as? JsonPrimitive)?.takeIf { !it.isString }?.doubleOrNull?.takeIf { it.isFinite() }
    private fun JsonObject.int64(k: String): Long? = (this[k] as? JsonPrimitive)?.takeIf { !it.isString }?.longOrNull
    private fun JsonObject.str(k: String): String? = (this[k] as? JsonPrimitive)?.takeIf { it.isString }?.content
    private fun JsonObject.bool(k: String): Boolean? = (this[k] as? JsonPrimitive)?.takeIf { !it.isString }?.booleanOrNull

    private const val MAX_SEGMENTS = 200
    private const val MAX_GEOM_POINTS = 100

    fun parseCorridor(body: JsonObject): Corridor? {
        if (body.int64("v") != 1L) return null
        val kid = body.str("kid") ?: return null
        val vehicle = body.str("vehicle")?.takeIf { it.length in 1..32 } ?: return null
        val seq = body.int64("seq") ?: return null
        val tMs = body.int64("t_ms") ?: return null
        val ttl = body.int64("ttl_s") ?: return null
        if (ttl <= 0 || ttl > Int.MAX_VALUE) return null
        val state = try { RunState.valueOf(body.str("state") ?: return null) } catch (_: IllegalArgumentException) { return null }
        val siren = body.bool("siren") ?: return null
        val map = body.str("map")
        val posObj = body["pos"] as? JsonObject ?: return null
        val pos = AmbulancePos(
            lat = posObj.num("lat") ?: return null,
            lon = posObj.num("lon") ?: return null,
            speedMps = posObj.num("speed_mps") ?: return null,
            headingDeg = posObj.num("heading_deg") ?: return null,
        )
        val segArr = body["segments"] as? JsonArray ?: return null
        if (segArr.size > MAX_SEGMENTS) return null
        val segments = ArrayList<Segment>(segArr.size)
        for (e in segArr) segments += parseSegment(e) ?: return null
        return Corridor(kid, vehicle, seq, tMs, ttl.toInt(), state, siren, map, segments, pos)
    }

    private fun parseSegment(e: JsonElement): Segment? {
        val o = e as? JsonObject ?: return null
        val layerEl = o["layer"] ?: return null
        val layer: Int? = when (layerEl) {
            is JsonNull -> null
            is JsonPrimitive -> layerEl.takeIf { !it.isString }?.longOrNull?.toInt() ?: return null
            else -> return null
        }
        val geomArr = o["geom"] as? JsonArray ?: return null
        if (geomArr.size < 2 || geomArr.size > MAX_GEOM_POINTS) return null
        val geom = ArrayList<LatLon>(geomArr.size)
        for (p in geomArr) {
            val pa = p as? JsonArray ?: return null
            if (pa.size != 2) return null
            val la = (pa[0] as? JsonPrimitive)?.takeIf { !it.isString }?.doubleOrNull ?: return null
            val lo = (pa[1] as? JsonPrimitive)?.takeIf { !it.isString }?.doubleOrNull ?: return null
            if (la !in -90.0..90.0 || lo !in -180.0..180.0) return null
            geom += LatLon(la, lo)
        }
        val eta = o.num("eta_s") ?: return null
        return Segment(
            wayId = o.int64("way_id") ?: return null,
            layer = layer,
            dirDeg = o.num("dir") ?: return null,
            s0M = o.num("s0_m") ?: return null,
            s1M = o.num("s1_m") ?: return null,
            etaS = eta,
            etaEndS = o.num("eta_end_s") ?: eta, // older backends omit it: then no interpolation along the segment
            geom = geom,
        )
    }
}
