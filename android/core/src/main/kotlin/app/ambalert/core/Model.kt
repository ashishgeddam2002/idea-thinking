package app.ambalert.core

enum class RunState { EMERGENCY_RUN, ENDED, CANCELLED }

data class AmbulancePos(val lat: Double, val lon: Double, val speedMps: Double, val headingDeg: Double)

/** One road segment ahead of the ambulance (docs: backend/openapi.yaml, schema Segment). `layer == null` or `wayId == 0` means "unknown": never alert on it. */
data class Segment(
    val wayId: Long,
    val layer: Int?,
    val dirDeg: Double,
    val s0M: Double,
    val s1M: Double,
    val etaS: Double,
    val etaEndS: Double,
    val geom: List<LatLon>,
)

/** A verified corridor. Only produced by [CorridorVerifier]; never built from unsigned input. */
data class Corridor(
    val kid: String,
    val vehicle: String,
    val seq: Long,
    val tMs: Long,
    val ttlS: Int,
    val state: RunState,
    val siren: Boolean,
    val map: String?,
    val segments: List<Segment>,
    val pos: AmbulancePos,
) {
    val expiresMs: Long get() = tMs + ttlS * 1000L
    /** The backend marks invented test roads with map = "synthetic"; those must never alert real people. */
    val isSynthetic: Boolean get() = map == "synthetic"
}

/** A phone location fix, already converted to the monotonic clock. `layer == null` means the phone does not know whether it is on a flyover. */
data class Fix(
    val monoMs: Long,
    val lat: Double,
    val lon: Double,
    val speedMps: Double?,
    val bearingDeg: Double?,
    val bearingAccuracyDeg: Double?,
    val accuracyM: Double?,
    val layer: Int?,
) {
    val position: LatLon get() = LatLon(lat, lon)
}

enum class AlertCase { MOVE_LEFT, STAY_PUT, MOVE_LEFT_STOP, PASSED }

enum class EventKind { ALERT, ESCALATE, PASSED }

/** What the output layer must present. Contains no location. */
data class AlertEvent(
    val kind: EventKind,
    val case: AlertCase,
    val vehicle: String,
    val distanceM: Int?,
    val ttaS: Double?,
    /** True when the corridor came from the in-app simulator or a synthetic backend map (label it in the UI). */
    val simulated: Boolean,
    val atMonoMs: Long,
    /** For PASSED within 5 s of the alert: a chime only, no speech (alert spec case 6). */
    val chimeOnly: Boolean = false,
)
