package app.ambalert.core

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

/** Helpers to craft signed corridors and fixes for engine tests. A straight synthetic road along the x axis (east). */
object TestKit {
    const val WALL0 = 1_800_000_000_000L
    const val MONO0 = 100_000L
    val origin = LatLon(17.4, 78.45)
    fun at(x: Double, y: Double = 0.0): LatLon = Geo.offset(Geo.offset(origin, 90.0, x), 0.0, y)
    fun mono(tMs: Long) = MONO0 + (tMs - WALL0)

    class Rig(val signer: SimSigner = SimSigner("test-key"), val config: MatchConfig = MatchConfig(), vcfg: VerifyConfig = VerifyConfig(allowSyntheticMap = true)) {
        val engine = AlertEngine(CorridorVerifier(KeyRing.EMPTY.plus(signer.kid, signer.publicKey), config = vcfg), config)
        private var seq = 1L
        fun nextSeq() = seq++
    }

    /**
     * A signed corridor: ambulance at `ambX` on the x axis, going east (dir=+1) or west, constant speed, 100 m segments, lookahead clamp(60 v, 300, 800).
     * `ageMs` is how long before `nowWall` the corridor was cut.
     */
    fun corridor(
        rig: Rig, tMs: Long, vehicle: String = "AMB-1", ambX: Double, speed: Double = 20.0, dir: Int = 1, layer: Int? = 0, wayId: Long = 7,
        offsetY: Double = 0.0, state: String = "EMERGENCY_RUN", siren: Boolean = true, map: String? = "synthetic", ttl: Int = 10, seq: Long = rig.nextSeq(),
        kid: String = rig.signer.kid, withSegments: Boolean = true,
    ): String {
        val lookahead = (speed * 60.0).coerceIn(300.0, 800.0)
        val segs = ArrayList<JsonObject>()
        var s0 = 0.0
        while (withSegments && s0 < lookahead - 0.5) {
            val s1 = minOf(s0 + 100.0, lookahead)
            val p0 = at(ambX + dir * s0, offsetY); val p1 = at(ambX + dir * s1, offsetY)
            segs += buildJsonObject {
                put("way_id", wayId)
                if (layer == null) put("layer", kotlinx.serialization.json.JsonNull) else put("layer", layer)
                put("dir", if (dir > 0) 90 else 270)
                put("s0_m", s0.toInt()); put("s1_m", s1.toInt())
                put("eta_s", s0 / speed); put("eta_end_s", s1 / speed)
                put("geom", JsonArray(listOf(p0, p1).map { JsonArray(listOf(JsonPrimitive(it.lat), JsonPrimitive(it.lon))) }))
            }
            s0 = s1
        }
        val amb = at(ambX, offsetY)
        val body = buildJsonObject {
            put("v", 1); put("kid", kid); put("vehicle", vehicle); put("seq", seq)
            put("t", tMs / 1000); put("t_ms", tMs); put("ttl_s", ttl); put("state", state); put("siren", siren)
            if (map != null) put("map", map)
            put("lookahead_m", lookahead.toInt())
            put("segments", JsonArray(segs))
            put("pos", buildJsonObject { put("lat", amb.lat); put("lon", amb.lon); put("speed_mps", speed); put("heading_deg", if (dir > 0) 90.0 else 270.0) })
        }
        return rig.signer.sign(body)
    }

    /** Feed a corridor "received" at wall time tMs plus `delayMs`. */
    fun deliver(rig: Rig, raw: String, tMs: Long, delayMs: Long = 0): Verdict = rig.engine.onCorridor(raw, mono(tMs + delayMs), tMs + delayMs)

    fun fix(tMs: Long, x: Double, speed: Double? = 10.0, bearing: Double? = 90.0, accuracy: Double? = 5.0, layer: Int? = 0, y: Double = 0.0, bearingAcc: Double? = 10.0): Fix {
        val p = at(x, y)
        return Fix(mono(tMs), p.lat, p.lon, speed, bearing, bearingAcc, accuracy, layer)
    }

    // ---- backend fixtures (signed by backend/src/sign.js, SYNTHETIC roads) ----
    private fun resource(name: String): String = TestKit::class.java.getResource("/backend_fixtures/$name")!!.readText()
    val keysJson: String by lazy { resource("keys.json") }
    val backend: JsonObject by lazy { Json.parseToJsonElement(resource("corridors.json")).jsonObject }
    fun backendStep(i: Int): Pair<Long, String> = backend["steps"]!!.jsonArray[i].jsonObject.let { it["t_ms"]!!.jsonPrimitive.content.toLong() to it["raw"]!!.jsonPrimitive.content }
    fun backendEnded(): Pair<Long, String> = backend["ended"]!!.jsonObject.let { it["t_ms"]!!.jsonPrimitive.content.toLong() to it["raw"]!!.jsonPrimitive.content }
    fun backendPhone(name: String): LatLon = backend["phone_positions"]!!.jsonObject[name]!!.jsonObject.let { LatLon(it["lat"]!!.jsonPrimitive.content.toDouble(), it["lon"]!!.jsonPrimitive.content.toDouble()) }
}
