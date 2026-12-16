package app.ambalert.core

import com.google.crypto.tink.subtle.Ed25519Sign
import java.util.Base64
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/*
 * In-app SIMULATOR. Everything here is SYNTHETIC: an invented straight road, an invented ambulance ("SIM-001") and an invented driver track.
 * Corridors are signed with a throw-away key generated in memory when a simulation starts, so the real verification path (signature, TTL, replay,
 * clock) is exercised. That key is never stored and is not in the app's key ring outside a running simulation. Every simulated alert is labelled DEMO.
 * The invented road is laid out near 17.4 N, 78.45 E only so that geohash cells and distances look familiar; it is not a real road.
 */

/** Signs wire messages the same way backend/src/sign.js does: append `,"sig":"<base64url>"` as the last member of the exact signed text. */
class SimSigner(val kid: String = "sim-ephemeral") {
    private val keyPair = Ed25519Sign.KeyPair.newKeyPair()
    private val signer = Ed25519Sign(keyPair.privateKey)
    val publicKey: ByteArray get() = keyPair.publicKey

    fun sign(body: JsonObject): String {
        val text = body.toString()
        val sig = signer.sign(text.toByteArray(Charsets.UTF_8))
        return text.dropLast(1) + ",\"sig\":\"" + Base64.getUrlEncoder().withoutPadding().encodeToString(sig) + "\"}"
    }
}

data class SimScenario(
    val id: String,
    val title: String,
    val description: String,
    /** What the app should do, in words (shown in the UI and checked by tests). */
    val expectation: String,
    /** The alert cases expected, in order. Empty = the app must stay silent. */
    val expectedCases: List<AlertCase>,
    val driverStartX: Double,
    /** Driver speed in m/s at second t. */
    val driverSpeed: (Int) -> Double,
    val driverLayer: Int? = 0,
    val ambulanceStartX: Double,
    val ambulanceSpeedMps: Double,
    /** +1 = ambulance drives east (same way as the driver), -1 = west (head-on). */
    val ambulanceDirection: Int = 1,
    /** Sideways offset of the ambulance's road in metres (negative = south). */
    val ambulanceOffsetY: Double = 0.0,
    val ambulanceLayer: Int = 0,
    val ambulanceWayId: Long = 9_100_001,
    /** Sign corridors with a key the verifier does not trust. */
    val forged: Boolean = false,
    /** The ambulance feed goes silent after this many seconds (lost connection). */
    val feedStopsAtS: Int? = null,
    val maxDurationS: Int = 130,
)

object SimScenarios {
    val ALL: List<SimScenario> = listOf(
        SimScenario(
            id = "car_moving",
            title = "Car in moving traffic",
            description = "You drive east at 36 km/h. A synthetic ambulance comes up behind at 79 km/h.",
            expectation = "Alert 'move left if safe' at 30-60 s away, then 'move left and stop' under 100 m, then 'passed'.",
            expectedCases = listOf(AlertCase.MOVE_LEFT, AlertCase.MOVE_LEFT_STOP, AlertCase.PASSED),
            driverStartX = 0.0, driverSpeed = { 10.0 },
            ambulanceStartX = -900.0, ambulanceSpeedMps = 22.0,
        ),
        SimScenario(
            id = "gridlock",
            title = "Stuck in a queue",
            description = "You move briefly, then stop in a queue. The ambulance comes up behind at 54 km/h.",
            expectation = "Alert 'stay where you are' (stopped for over 10 s), never 'move left and stop', then 'passed'.",
            expectedCases = listOf(AlertCase.STAY_PUT, AlertCase.PASSED),
            driverStartX = 0.0, driverSpeed = { t -> if (t < 6) 6.0 else 0.0 },
            ambulanceStartX = -1000.0, ambulanceSpeedMps = 15.0,
        ),
        SimScenario(
            id = "feed_lost",
            title = "Connection lost mid-alert",
            description = "Same as the car scenario, but the corridor feed stops 6 s after the first alert.",
            expectation = "One alert, then silence: no 'passed', no repeat (stale alerts are dropped silently).",
            expectedCases = listOf(AlertCase.MOVE_LEFT),
            driverStartX = 0.0, driverSpeed = { 10.0 },
            ambulanceStartX = -780.0, ambulanceSpeedMps = 22.0,
            feedStopsAtS = 6,
        ),
        SimScenario(
            id = "parallel_road",
            title = "Ambulance on a parallel road",
            description = "The ambulance drives the same way on a road 45 m south of you.",
            expectation = "Silence. (A road only 15-20 m away cannot be told apart without a map on the phone: known limit.)",
            expectedCases = emptyList(),
            driverStartX = 0.0, driverSpeed = { 10.0 },
            ambulanceStartX = -900.0, ambulanceSpeedMps = 22.0,
            ambulanceOffsetY = -45.0, ambulanceWayId = 9_100_002,
        ),
        SimScenario(
            id = "opposite_direction",
            title = "Ambulance coming head-on",
            description = "The ambulance drives toward you on the same road (a contra-flow run).",
            expectation = "Silence (alert spec case 7: no alert in the pilot).",
            expectedCases = emptyList(),
            driverStartX = 0.0, driverSpeed = { 10.0 },
            ambulanceStartX = 900.0, ambulanceSpeedMps = 22.0, ambulanceDirection = -1,
        ),
        SimScenario(
            id = "flyover_layer",
            title = "Ambulance on the flyover above you",
            description = "The ambulance's corridor is on layer 1 (flyover). You are on the road underneath (layer 0).",
            expectation = "Silence: different layers never match.",
            expectedCases = emptyList(),
            driverStartX = 0.0, driverSpeed = { 10.0 },
            ambulanceStartX = -900.0, ambulanceSpeedMps = 22.0, ambulanceLayer = 1,
        ),
        SimScenario(
            id = "layer_unknown",
            title = "Phone does not know its layer (real GPS)",
            description = "Like the car scenario, but the phone cannot tell whether it is on a flyover, as with real GPS.",
            expectation = "Silence under the strict policy (alert spec: layer unknown means no alert). Switch the test option on to see the alert.",
            expectedCases = emptyList(),
            driverStartX = 0.0, driverSpeed = { 10.0 }, driverLayer = null,
            ambulanceStartX = -900.0, ambulanceSpeedMps = 22.0,
        ),
        SimScenario(
            id = "forged_signature",
            title = "Forged corridor",
            description = "A fake ambulance corridor signed with a key the app does not trust.",
            expectation = "Silence: the signature check fails and the message is dropped.",
            expectedCases = emptyList(),
            driverStartX = 0.0, driverSpeed = { 10.0 },
            ambulanceStartX = -900.0, ambulanceSpeedMps = 22.0,
            forged = true,
        ),
    )

    fun byId(id: String): SimScenario? = ALL.firstOrNull { it.id == id }
}

/** One second of simulated world: the corridor messages "received" this second (maybe none) and the driver's GPS fix. */
data class SimTick(val tS: Int, val monoMs: Long, val wallMs: Long, val corridors: List<String>, val fix: Fix, val finished: Boolean)

/** Steps a scenario one second at a time. Call [step] in order. */
class SimulationRunner(
    val scenario: SimScenario,
    private val baseWallMs: Long,
    private val baseMonoMs: Long,
    val signer: SimSigner = SimSigner(),
) {
    /** The key the verifier must trust for this run (the forged scenario signs with another key under the same kid, on purpose). */
    val trustedKid: String get() = signer.kid
    val trustedPublicKey: ByteArray get() = signer.publicKey

    private val forger = if (scenario.forged) SimSigner(signer.kid) else null
    private val origin = LatLon(17.4000, 78.4500) // invented road; see file comment
    private var t = -1
    private var driverX = scenario.driverStartX
    private var seq = baseWallMs
    private var endedSent = false
    private var endedAtS = Int.MAX_VALUE

    private fun ambulanceX(tS: Int) = scenario.ambulanceStartX + scenario.ambulanceDirection * scenario.ambulanceSpeedMps * tS
    private fun at(x: Double, y: Double): LatLon = Geo.offset(Geo.offset(origin, 90.0, x), 0.0, y)
    private fun r5(d: Double) = Math.round(d * 1e5) / 1e5

    fun step(): SimTick {
        t += 1
        val driverSpeed = scenario.driverSpeed(t)
        if (t > 0) driverX += scenario.driverSpeed(t - 1)
        val mono = baseMonoMs + t * 1000L
        val wall = baseWallMs + t * 1000L
        val corridors = ArrayList<String>(1)
        val feedOn = scenario.feedStopsAtS == null || t <= scenario.feedStopsAtS
        if (feedOn && !endedSent) {
            if (t % 2 == 0) corridors += sign(corridorJson(wall, ended = false))
            val passedBy = scenario.ambulanceDirection * (ambulanceX(t) - driverX)
            if (passedBy > 150.0) { corridors += sign(corridorJson(wall, ended = true)); endedSent = true; endedAtS = t }
        }
        val here = at(driverX, 0.0)
        val moving = driverSpeed >= 2.0
        val fix = Fix(
            monoMs = mono, lat = here.lat, lon = here.lon, speedMps = driverSpeed,
            bearingDeg = if (moving) 90.0 else null, // a real GPS gives no bearing when (almost) stationary
            bearingAccuracyDeg = if (moving) 10.0 else null,
            accuracyM = 5.0,
            layer = scenario.driverLayer,
        )
        val lostFeedDone = scenario.feedStopsAtS != null && t >= scenario.feedStopsAtS + 25
        val finished = t >= scenario.maxDurationS || (endedSent && t >= endedAtS + 4) || lostFeedDone
        return SimTick(t, mono, wall, corridors, fix, finished)
    }

    private fun corridorJson(wallMs: Long, ended: Boolean): JsonObject {
        val x = ambulanceX(t)
        val dirSign = scenario.ambulanceDirection
        val heading = if (dirSign > 0) 90.0 else 270.0
        val v = scenario.ambulanceSpeedMps
        val lookahead = (v * 60.0).coerceIn(300.0, 800.0) // backend: speed x 60 s, clamped to 300-800 m
        val segments = ArrayList<JsonObject>()
        var s0 = 0.0
        while (!ended && s0 < lookahead - 0.5) {
            val s1 = minOf(s0 + 100.0, lookahead)
            val p0 = at(x + dirSign * s0, scenario.ambulanceOffsetY)
            val p1 = at(x + dirSign * s1, scenario.ambulanceOffsetY)
            segments += buildJsonObject {
                put("way_id", scenario.ambulanceWayId)
                put("layer", scenario.ambulanceLayer)
                put("layer_src", "default")
                put("bridge", scenario.ambulanceLayer == 1)
                put("tunnel", false)
                put("oneway", true)
                put("dir", heading.toInt())
                put("s0_m", s0.toInt())
                put("s1_m", s1.toInt())
                put("eta_s", Math.round(s0 / v * 10) / 10.0)
                put("eta_end_s", Math.round(s1 / v * 10) / 10.0)
                put("geom", JsonArray(listOf(p0, p1).map { JsonArray(listOf(JsonPrimitive(r5(it.lat)), JsonPrimitive(r5(it.lon)))) }))
            }
            s0 = s1
        }
        val amb = at(x, scenario.ambulanceOffsetY)
        return buildJsonObject {
            put("v", 1)
            put("kid", signer.kid)
            put("vehicle", "SIM-001")
            put("seq", ++seq)
            put("t", wallMs / 1000)
            put("t_ms", wallMs)
            put("ttl_s", 10)
            put("state", if (ended) "ENDED" else "EMERGENCY_RUN")
            put("siren", !ended)
            put("map", "synthetic")
            put("lookahead_m", if (ended) 0 else lookahead.toInt())
            put("segments", JsonArray(segments))
            put("pos", buildJsonObject {
                put("lat", r5(amb.lat)); put("lon", r5(amb.lon)); put("speed_mps", v); put("heading_deg", heading)
            })
        }
    }

    private fun sign(o: JsonObject): String = (forger ?: signer).sign(o)
}

/** A [CorridorSource] fed by a [SimulationRunner]. The driver's fix is returned by [advance]; corridors go to the sink like any real source. */
class SimulationCorridorSource(private val runner: SimulationRunner) : CorridorSource {
    override val name: String get() = "Simulator (synthetic, DEMO)"
    private var sink: CorridorSink? = null
    override fun start(sink: CorridorSink) { this.sink = sink }
    override fun stop() { sink = null }
    override fun updateInterestCells(cells: Set<String>) { /* no network: nothing to subscribe to */ }

    /** Advance one second: deliver the corridors to the sink, return the tick (with the driver's fix). */
    fun advance(): SimTick {
        val tick = runner.step()
        tick.corridors.forEach { sink?.onRawCorridor(it, tick.monoMs) }
        return tick
    }
}

/** Runs a whole scenario through a fresh [AlertEngine] with no audio and no real time. Used by the unit tests and the app's self-test. */
object SimHarness {
    data class TimedEvent(val tS: Int, val event: AlertEvent)
    data class Result(val scenario: SimScenario, val events: List<TimedEvent>, val rejected: Map<RejectReason, Int>, val lastDecision: String) {
        val cases: List<AlertCase> get() = events.map { it.event.case }
        val passed: Boolean get() = cases == scenario.expectedCases
    }

    fun run(scenario: SimScenario, config: MatchConfig = MatchConfig(), baseWallMs: Long = 1_800_000_000_000L, baseMonoMs: Long = 50_000L): Result {
        val runner = SimulationRunner(scenario, baseWallMs, baseMonoMs)
        val keys = KeyRing.EMPTY.plus(runner.trustedKid, runner.trustedPublicKey)
        val engine = AlertEngine(CorridorVerifier(keys, config = VerifyConfig(allowSyntheticMap = true)), config)
        val rejected = HashMap<RejectReason, Int>()
        val source = SimulationCorridorSource(runner)
        source.start { raw, mono ->
            val v = engine.onCorridor(raw, mono, baseWallMs + (mono - baseMonoMs))
            if (v is Verdict.Rejected) rejected.merge(v.reason, 1, Int::plus)
        }
        val out = ArrayList<TimedEvent>()
        while (true) {
            val tick = source.advance()
            out += engine.onFix(tick.fix, tick.monoMs).map { TimedEvent(tick.tS, it) }
            if (tick.finished) break
        }
        return Result(scenario, out, rejected, engine.lastDecision)
    }
}
