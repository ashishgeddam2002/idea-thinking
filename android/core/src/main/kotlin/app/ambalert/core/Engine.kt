package app.ambalert.core

/** What to do when the phone does not know whether it is on a flyover (alert spec 2: "If the layer is unknown, do not alert"). */
enum class LayerPolicy {
    /** Spec-literal: unknown phone layer means silence. A phone with no map index never knows its layer, so with real GPS this never alerts on its own. */
    STRICT,

    /** TEST ONLY (walking tests on flat ground): treat an unknown phone layer as ground level (0). Wrong on and under flyovers. */
    ASSUME_GROUND,
}

/** All thresholds in one place. Values from the spec are marked (spec); the rest are ESTIMATES to be tuned in the pilot. */
data class MatchConfig(
    val headingTolDeg: Double = 45.0, // (spec) heading within 45 degrees of the segment direction
    val ttaMinS: Double = 30.0, // (spec) time to arrival 30-60 s
    val ttaMaxS: Double = 60.0,
    val maxFixAgeMs: Long = 3_000, // ESTIMATE: a fix older than this is not "now"; fail silent
    val maxAccuracyM: Double = 30.0, // ESTIMATE: worse than this -> prefer silence
    val minHeadingSpeedMps: Double = 2.0, // ESTIMATE: phone bearing is meaningless below walking pace
    val maxBearingAccuracyDeg: Double = 30.0, // ESTIMATE
    val headingMemoryMs: Long = 20_000, // ESTIMATE: use the last good heading for this long after stopping (queue, signal)
    val lateralBaseM: Double = 8.0, // lateral tolerance = accuracy + base, clamped (ESTIMATE; no map index on the phone to do better)
    val lateralMinM: Double = 12.0,
    val lateralMaxM: Double = 30.0,
    val gridlockSpeedMps: Double = 5.0 / 3.6, // (spec case 4) under 5 km/h ...
    val gridlockWindowMs: Long = 10_000, // ... for 10 s
    val closeDistanceM: Double = 100.0, // (spec case 5)
    val rateLimitCount: Int = 3, // (spec section 6) at most 3 alerts per 10 minutes (ESTIMATE in the spec)
    val rateLimitWindowMs: Long = 600_000,
    val vehicleCooldownMs: Long = 300_000, // ESTIMATE: "one alert per driver per ambulance" without a run id: ignore the same vehicle for 5 min after an alert ends
    val staleGraceMs: Long = 5_000, // (architecture doc) 5 s grace on the phone's staleness check, for an alert already running
    val endGraceMs: Long = 3_000, // ESTIMATE: tolerate GPS jitter before ending a running alert
    val passedTtaS: Double = 15.0, // ESTIMATE: if the ambulance was this close when the match was lost, say "passed"
    val chimeOnlyPassedMs: Long = 5_000, // (spec case 6)
    val layerPolicy: LayerPolicy = LayerPolicy.STRICT,
)

/**
 * The phone-side decision logic (docs/mvp_architecture.md section 2, docs/alert_message_spec.md sections 2 and 6). Pure Kotlin, no Android classes,
 * no I/O, no clock of its own: every call passes the monotonic time. The driver's position goes in through [onFix] and never leaves this object.
 *
 * Principle: prefer silence when unsure. Every doubt (stale fix, poor accuracy, unknown heading or layer, expired or unverifiable corridor,
 * wrong direction, outside the 30-60 s window) results in no alert.
 *
 * Not thread-safe: call from one thread (the service's main handler).
 */
class AlertEngine(
    val verifier: CorridorVerifier,
    var config: MatchConfig = MatchConfig(),
) {
    private class Stored(val corridor: Corridor, val recvMonoMs: Long)

    private class Session(
        val vehicle: String,
        val startedMonoMs: Long,
        var case: AlertCase,
        var lastTtaS: Double,
        var lastDistM: Double,
        var lastMatchMonoMs: Long,
        var escalated: Boolean,
        var simulated: Boolean,
    )

    private val latest = LinkedHashMap<String, Stored>()
    private val sessions = LinkedHashMap<String, Session>()
    private val cooldownUntil = HashMap<String, Long>()
    private val alertStarts = ArrayDeque<Long>()
    private val speeds = ArrayDeque<Pair<Long, Double>>() // (monoMs, speed) of recent fixes, for the gridlock test
    private var headingDeg: Double? = null
    private var headingMonoMs: Long = Long.MIN_VALUE
    private var lastFix: Fix? = null
    private var muteUntilMonoMs: Long = Long.MIN_VALUE

    /** Why the engine is silent or what it last decided, for the on-screen diagnostics. Contains no coordinates. */
    var lastDecision: String = "no corridor received yet"
        private set
    val rejectedCount: Int get() = rejected
    private var rejected = 0
    var lastRejectReason: RejectReason? = null
        private set

    fun muteUntil(monoMs: Long) { muteUntilMonoMs = monoMs }
    fun hasActiveAlert(): Boolean = sessions.isNotEmpty()

    /** Feed a raw corridor message (MQTT payload or REST item). Verified, then kept as the latest for its vehicle. */
    fun onCorridor(raw: String, recvMonoMs: Long, wallNowMs: Long): Verdict {
        val v = verifier.verify(raw, recvMonoMs, wallNowMs)
        when (v) {
            is Verdict.Rejected -> { rejected++; lastRejectReason = v.reason; lastDecision = "rejected corridor: ${v.reason.name.lowercase()}" }
            is Verdict.Ok -> latest[v.corridor.vehicle] = Stored(v.corridor, recvMonoMs)
        }
        return v
    }

    /** New location fix. Returns the alert events to present now (usually empty). */
    fun onFix(fix: Fix, nowMonoMs: Long): List<AlertEvent> {
        lastFix = fix
        fix.speedMps?.let { s ->
            speeds.addLast(fix.monoMs to s)
            while (speeds.isNotEmpty() && fix.monoMs - speeds.first().first > config.gridlockWindowMs * 3) speeds.removeFirst()
            if (s >= config.minHeadingSpeedMps) {
                val b = fix.bearingDeg
                val acc = fix.bearingAccuracyDeg
                if (b != null && (acc == null || acc <= config.maxBearingAccuracyDeg)) { headingDeg = b; headingMonoMs = fix.monoMs }
            }
        }
        return evaluate(nowMonoMs)
    }

    /** Call about once a second even without fixes, so expiry and staleness are handled when GPS is lost. */
    fun tick(nowMonoMs: Long): List<AlertEvent> = evaluate(nowMonoMs)

    fun reset() {
        latest.clear(); sessions.clear(); cooldownUntil.clear(); alertStarts.clear(); speeds.clear()
        headingDeg = null; lastFix = null; verifier.clock.reset()
        lastDecision = "reset"
    }

    // ---------------------------------------------------------------------------------------------------------------

    private class Usable(val pos: LatLon, val heading: Double, val speedMps: Double, val layer: Int, val accuracyM: Double, val gridlock: Boolean)

    /** Returns usable fix data or a reason string. */
    /** @param relaxedHeading true when tracking an alert that is already running: the remembered heading then stays valid while the vehicle is stopped. */
    private fun usableFix(nowMono: Long, relaxedHeading: Boolean = false): Pair<Usable?, String> {
        val f = lastFix ?: return null to "no location fix yet"
        if (nowMono - f.monoMs > config.maxFixAgeMs) return null to "location fix is stale"
        val acc = f.accuracyM ?: return null to "location accuracy unknown"
        if (acc > config.maxAccuracyM) return null to "location accuracy too poor (${acc.toInt()} m)"
        val speed = f.speedMps ?: return null to "speed unknown"
        val moving = speed >= config.minHeadingSpeedMps
        val heading = if (moving && f.bearingDeg != null && (f.bearingAccuracyDeg ?: 0.0) <= config.maxBearingAccuracyDeg) {
            f.bearingDeg
        } else if (relaxedHeading && headingDeg != null || nowMono - headingMonoMs <= config.headingMemoryMs) {
            headingDeg
        } else {
            null
        } ?: return null to "heading unknown (not moving)"
        val layer = f.layer ?: if (config.layerPolicy == LayerPolicy.ASSUME_GROUND) 0 else return null to "layer unknown (no alert, per spec)"
        val gridlock = isGridlock(nowMono)
        return Usable(f.position, heading, speed, layer, acc, gridlock) to ""
    }

    private fun isGridlock(nowMono: Long): Boolean {
        val window = speeds.filter { nowMono - it.first <= config.gridlockWindowMs }
        if (window.size < 2) return false
        if (window.first().first - (nowMono - config.gridlockWindowMs) > 1_500) return false // fixes do not cover the whole 10 s
        return window.all { it.second < config.gridlockSpeedMps }
    }

    private sealed interface Match {
        class Hit(val tta: Double, val distAheadM: Double) : Match
        class Miss(val reason: String, val stage: Int, val tta: Double? = null) : Match
    }

    /**
     * @param enforceWindow true for a new alert (ETA must be 30-60 s). A running alert only needs the ambulance not to have passed yet:
     * the ETA keeps shrinking below 30 s while the alert is active, which must not end it.
     */
    private fun match(c: Corridor, u: Usable, serverNowMs: Long, enforceWindow: Boolean): Match {
        var best: Match.Miss = Match.Miss("no usable segment", 0)
        var bestHit: Pair<Segment, Geo.PolylineHit>? = null
        var layerBlocked = false
        val tol = (u.accuracyM + config.lateralBaseM).coerceIn(config.lateralMinM, config.lateralMaxM)
        for (seg in c.segments) {
            if (seg.wayId == 0L || seg.layer == null) { best = maxMiss(best, Match.Miss("segment has unknown way or layer", 1)); continue }
            val hit = Geo.nearestOnPolyline(u.pos, seg.geom) ?: continue
            if (hit.distM > tol) { best = maxMiss(best, Match.Miss("not on the corridor (${hit.distM.toInt()} m off)", 3)); continue }
            if (Geo.angleDiffDeg(u.heading, seg.dirDeg) > config.headingTolDeg) { best = maxMiss(best, Match.Miss("heading differs from the corridor direction", 4)); continue }
            if (seg.layer != u.layer) { layerBlocked = true; continue } // right place and direction, wrong level: flyover above or underpass below
            if (bestHit == null || hit.distM < bestHit.second.distM) bestHit = seg to hit
        }
        if (bestHit == null) return if (layerBlocked) Match.Miss("different layer (flyover or underpass)", 5) else best
        val (seg, hit) = bestHit
        val elapsedS = (serverNowMs - c.tMs) / 1000.0
        val tta = seg.etaS + hit.fraction * (seg.etaEndS - seg.etaS) - elapsedS
        if (tta <= 0.0) return Match.Miss("ambulance already passed this point", TTA_STAGE, tta)
        if (enforceWindow) {
            if (tta > config.ttaMaxS) return Match.Miss("ambulance too far (${tta.toInt()} s away)", TTA_STAGE, tta)
            if (tta < config.ttaMinS) return Match.Miss("ambulance closer than the alert window (${tta.toInt()} s)", TTA_STAGE, tta)
        }
        val dist = (seg.s0M + hit.fraction * (seg.s1M - seg.s0M) - c.pos.speedMps * elapsedS).coerceAtLeast(0.0)
        return Match.Hit(tta, dist)
    }

    private companion object { const val TTA_STAGE = 6 }

    private fun maxMiss(a: Match.Miss, b: Match.Miss) = if (b.stage > a.stage) b else a

    private fun evaluate(nowMono: Long): List<AlertEvent> {
        val events = ArrayList<AlertEvent>(2)
        val serverNow = verifier.clock.nowMs(nowMono)
        if (serverNow == null) return events
        val (usable, unusableWhy) = usableFix(nowMono)
        val (usableRunning, _) = if (sessions.isNotEmpty()) usableFix(nowMono, relaxedHeading = true) else usable to ""
        var decision: String? = null

        // drop corridors that are far past expiry
        latest.entries.removeAll { serverNow >= it.value.corridor.expiresMs + config.staleGraceMs + 60_000 }

        for ((vehicle, stored) in latest) {
            val c = stored.corridor
            val session = sessions[vehicle]
            val running = c.state == RunState.EMERGENCY_RUN && c.siren

            if (!running) {
                // run ended, cancelled, or siren off: "passed" only if an alert was already spoken, otherwise nothing
                if (session != null) events += endSession(session, nowMono, announce = true)
                decision = decision ?: "$vehicle: run ended or siren off"
                continue
            }
            val expired = serverNow >= c.expiresMs
            if (expired) {
                if (session != null && serverNow >= c.expiresMs + config.staleGraceMs) {
                    endSession(session, nowMono, announce = false) // lost the feed: drop silently (spec section 6.5)
                    decision = decision ?: "$vehicle: corridor stale, alert dropped silently"
                } else if (session == null) {
                    decision = decision ?: "$vehicle: corridor expired"
                }
                continue
            }
            val u = if (session != null) usableRunning else usable
            if (u == null) {
                decision = decision ?: "silent: $unusableWhy"
                continue
            }
            val m = match(c, u, serverNow, enforceWindow = session == null)
            if (session == null) {
                when (m) {
                    is Match.Miss -> decision = decision ?: "$vehicle: silent, ${m.reason}"
                    is Match.Hit -> {
                        val why = suppressedReason(vehicle, nowMono)
                        if (why != null) { decision = decision ?: "$vehicle: silent, $why"; continue }
                        val case = when {
                            u.gridlock -> AlertCase.STAY_PUT
                            m.distAheadM < config.closeDistanceM && u.speedMps >= config.gridlockSpeedMps -> AlertCase.MOVE_LEFT_STOP
                            else -> AlertCase.MOVE_LEFT
                        }
                        alertStarts.addLast(nowMono)
                        sessions[vehicle] = Session(vehicle, nowMono, case, m.tta, m.distAheadM, nowMono, case == AlertCase.MOVE_LEFT_STOP, c.isSynthetic)
                        events += AlertEvent(EventKind.ALERT, case, vehicle, AlertStrings.roundDistance(m.distAheadM), m.tta, c.isSynthetic, nowMono)
                        decision = "$vehicle: ALERT ${case.name} (${m.tta.toInt()} s, ${m.distAheadM.toInt()} m)"
                    }
                }
            } else {
                when (m) {
                    is Match.Hit -> {
                        session.lastTtaS = m.tta; session.lastDistM = m.distAheadM; session.lastMatchMonoMs = nowMono
                        if (!session.escalated && session.case == AlertCase.MOVE_LEFT && m.distAheadM < config.closeDistanceM && u.speedMps >= config.gridlockSpeedMps) {
                            session.escalated = true
                            session.case = AlertCase.MOVE_LEFT_STOP
                            events += AlertEvent(EventKind.ESCALATE, AlertCase.MOVE_LEFT_STOP, vehicle, null, m.tta, session.simulated, nowMono)
                        }
                        decision = decision ?: "$vehicle: alert running (${m.tta.toInt()} s, ${m.distAheadM.toInt()} m)"
                    }
                    is Match.Miss -> {
                        val passedNow = m.stage == TTA_STAGE && (m.tta ?: 1.0) <= 0.0
                        val lost = nowMono - session.lastMatchMonoMs >= config.endGraceMs
                        if (passedNow || lost) {
                            events += endSession(session, nowMono, announce = session.lastTtaS <= config.passedTtaS || passedNow)
                            decision = "$vehicle: alert ended (${m.reason})"
                        } else {
                            decision = decision ?: "$vehicle: alert running, brief mismatch (${m.reason})"
                        }
                    }
                }
            }
        }
        if (decision != null) lastDecision = decision
        else if (latest.isEmpty()) lastDecision = "no corridor received yet"
        return events
    }

    private fun suppressedReason(vehicle: String, nowMono: Long): String? {
        if (nowMono < muteUntilMonoMs) return "muted"
        val cd = cooldownUntil[vehicle]
        if (cd != null && nowMono < cd) return "already alerted for this ambulance"
        while (alertStarts.isNotEmpty() && nowMono - alertStarts.first() > config.rateLimitWindowMs) alertStarts.removeFirst()
        if (alertStarts.size >= config.rateLimitCount) return "rate limit (${config.rateLimitCount} alerts per ${config.rateLimitWindowMs / 60_000} min)"
        return null
    }

    private fun endSession(s: Session, nowMono: Long, announce: Boolean): List<AlertEvent> {
        sessions.remove(s.vehicle)
        cooldownUntil[s.vehicle] = nowMono + config.vehicleCooldownMs
        if (!announce) return emptyList()
        val chime = nowMono - s.startedMonoMs < config.chimeOnlyPassedMs
        return listOf(AlertEvent(EventKind.PASSED, AlertCase.PASSED, s.vehicle, null, null, s.simulated, nowMono, chimeOnly = chime))
    }
}
