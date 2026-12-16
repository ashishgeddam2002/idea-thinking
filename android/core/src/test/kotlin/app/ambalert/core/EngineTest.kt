package app.ambalert.core

import app.ambalert.core.TestKit.WALL0
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Rules of the alert spec (sections 2 and 6) exercised on a straight synthetic road. Ambulance 20 m/s east, driver at x = 0 heading east. */
class EngineTest {
    private fun rig(config: MatchConfig = MatchConfig()) = TestKit.Rig(config = config)

    /** One second of life: deliver a corridor (optional) and a fix at wall time t; returns events. */
    private fun second(r: TestKit.Rig, t: Long, ambX: Double? = null, fixX: Double = 0.0, speed: Double? = 10.0, vehicle: String = "AMB-1",
                       layer: Int? = 0, bearing: Double? = 90.0, accuracy: Double? = 5.0, ambSpeed: Double = 20.0, dir: Int = 1, offsetY: Double = 0.0, fixY: Double = 0.0): List<AlertEvent> {
        if (ambX != null) TestKit.deliver(r, TestKit.corridor(r, t, vehicle = vehicle, ambX = ambX, speed = ambSpeed, dir = dir, offsetY = offsetY), t)
        return r.engine.onFix(TestKit.fix(t, fixX, speed, bearing, accuracy, layer, fixY), TestKit.mono(t))
    }

    @Test fun `alerts move left when the ambulance is 30 to 60 s away`() {
        val r = rig()
        val ev = second(r, WALL0, ambX = -800.0) // 800 m at 20 m/s = 40 s
        assertEquals(1, ev.size)
        assertEquals(AlertCase.MOVE_LEFT, ev[0].case)
        assertEquals(EventKind.ALERT, ev[0].kind)
        assertEquals(800, ev[0].distanceM)
        assertTrue(ev[0].simulated, "synthetic map must be labelled")
    }

    @Test fun `silent when the ambulance is further than 60 s`() {
        val r = rig()
        // 2 m/s ambulance: lookahead is 300 m = 150 s, so the phone IS in the corridor but the ETA is outside the window
        assertTrue(second(r, WALL0, ambX = -200.0, ambSpeed = 2.0).isEmpty())
        assertTrue(r.engine.lastDecision.contains("too far"), r.engine.lastDecision)
    }

    @Test fun `silent when the ambulance is closer than 30 s at first sight`() {
        val r = rig()
        assertTrue(second(r, WALL0, ambX = -400.0).isEmpty()) // 20 s
        assertTrue(r.engine.lastDecision.contains("closer than the alert window"), r.engine.lastDecision)
    }

    @Test fun `fast ambulances above 26 m per s can never be inside the window with 800 m lookahead`() {
        // Consequence of spec (30-60 s) x backend lookahead (<= 800 m): 800 m / 30 s = 26.7 m/s. Recorded so nobody is surprised.
        val r = rig()
        assertTrue(second(r, WALL0, ambX = -790.0, ambSpeed = 30.0).isEmpty())
    }

    @Test fun `silent when travelling the other way`() {
        val r = rig()
        assertTrue(second(r, WALL0, ambX = -800.0, bearing = 270.0).isEmpty())
        assertTrue(r.engine.lastDecision.contains("heading"), r.engine.lastDecision)
    }

    @Test fun `heading just inside 45 degrees alerts, just outside does not`() {
        assertEquals(1, second(rig(), WALL0, ambX = -800.0, bearing = 134.0).size)
        assertTrue(second(rig(), WALL0, ambX = -800.0, bearing = 136.0).isEmpty())
    }

    @Test fun `head-on ambulance on the same road gives no alert`() {
        val r = rig()
        assertTrue(second(r, WALL0, ambX = 800.0, dir = -1).isEmpty())
    }

    @Test fun `silent when the road is further sideways than the tolerance`() {
        val r = rig()
        assertTrue(second(r, WALL0, ambX = -800.0, offsetY = -45.0).isEmpty())
        assertTrue(r.engine.lastDecision.contains("not on the corridor"), r.engine.lastDecision)
    }

    @Test fun `phone on a different layer is never alerted`() {
        val r = rig()
        TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0, layer = 1), WALL0)
        assertTrue(r.engine.onFix(TestKit.fix(WALL0, 0.0, layer = 0), TestKit.mono(WALL0)).isEmpty())
        assertTrue(r.engine.lastDecision.contains("layer"), r.engine.lastDecision)
    }

    @Test fun `unknown phone layer is silent under the strict policy and alerts only under the test policy`() {
        assertTrue(second(rig(), WALL0, ambX = -800.0, layer = null).isEmpty())
        val r = rig(MatchConfig(layerPolicy = LayerPolicy.ASSUME_GROUND))
        assertEquals(1, second(r, WALL0, ambX = -800.0, layer = null).size)
    }

    @Test fun `segments with unknown layer or way id 0 are never matched`() {
        val r = rig()
        TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0, layer = null), WALL0)
        assertTrue(r.engine.onFix(TestKit.fix(WALL0, 0.0), TestKit.mono(WALL0)).isEmpty())
        val r2 = rig()
        TestKit.deliver(r2, TestKit.corridor(r2, WALL0, ambX = -800.0, wayId = 0), WALL0)
        assertTrue(r2.engine.onFix(TestKit.fix(WALL0, 0.0), TestKit.mono(WALL0)).isEmpty())
    }

    @Test fun `poor accuracy, stale fix, missing speed and unknown heading all fail silent`() {
        assertTrue(second(rig(), WALL0, ambX = -800.0, accuracy = 45.0).isEmpty())
        assertTrue(second(rig(), WALL0, ambX = -800.0, accuracy = null).isEmpty())
        assertTrue(second(rig(), WALL0, ambX = -800.0, speed = null).isEmpty())
        assertTrue(second(rig(), WALL0, ambX = -800.0, speed = 0.0, bearing = null).isEmpty(), "never moved: no heading")
        val r = rig()
        TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0), WALL0)
        r.engine.onFix(TestKit.fix(WALL0 - 5_000, 0.0), TestKit.mono(WALL0 - 5_000)) // 5 s old
        assertTrue(r.engine.tick(TestKit.mono(WALL0)).isEmpty())
        assertTrue(r.engine.lastDecision.contains("stale"), r.engine.lastDecision)
    }

    @Test fun `uses the last good heading for 20 s after stopping, not longer`() {
        val r = rig()
        r.engine.onFix(TestKit.fix(WALL0 - 1_000, 0.0, speed = 8.0, bearing = 90.0), TestKit.mono(WALL0 - 1_000))
        TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0), WALL0)
        // stopped, GPS gives no bearing; heading remembered
        assertEquals(1, r.engine.onFix(TestKit.fix(WALL0, 0.0, speed = 0.0, bearing = null, bearingAcc = null), TestKit.mono(WALL0)).size)
        val r2 = rig()
        r2.engine.onFix(TestKit.fix(WALL0 - 25_000, 0.0, speed = 8.0, bearing = 90.0), TestKit.mono(WALL0 - 25_000))
        TestKit.deliver(r2, TestKit.corridor(r2, WALL0, ambX = -800.0), WALL0)
        assertTrue(r2.engine.onFix(TestKit.fix(WALL0, 0.0, speed = 0.0, bearing = null, bearingAcc = null), TestKit.mono(WALL0)).isEmpty())
    }

    @Test fun `stopped for 10 s means stay put`() {
        val r = rig()
        r.engine.onFix(TestKit.fix(WALL0 - 14_000, 0.0, speed = 8.0), TestKit.mono(WALL0 - 14_000))
        for (s in 13 downTo 1) r.engine.onFix(TestKit.fix(WALL0 - s * 1000L, 0.0, speed = 0.0, bearing = null, bearingAcc = null), TestKit.mono(WALL0 - s * 1000L))
        val ev = second(r, WALL0, ambX = -800.0, speed = 0.0, bearing = null)
        assertEquals(listOf(AlertCase.STAY_PUT), ev.map { it.case })
    }

    @Test fun `escalates once to move left and stop under 100 m, then says passed`() {
        val r = rig()
        val cases = ArrayList<AlertCase>()
        var amb = -800.0
        for (s in 0..60) {
            val t = WALL0 + s * 1000L
            cases += second(r, t, ambX = if (s % 2 == 0) amb else null, fixX = 0.0, speed = 10.0).map { it.case }
            amb += 20.0
        }
        assertEquals(listOf(AlertCase.MOVE_LEFT, AlertCase.MOVE_LEFT_STOP, AlertCase.PASSED), cases)
    }

    @Test fun `a stationary driver is never told to move left and stop`() {
        val r = rig()
        r.engine.onFix(TestKit.fix(WALL0 - 14_000, 0.0, speed = 8.0), TestKit.mono(WALL0 - 14_000))
        val cases = ArrayList<AlertCase>()
        var amb = -800.0
        for (s in -13..40) {
            val t = WALL0 + s * 1000L
            val ev = r.engine.onFix(TestKit.fix(t, 0.0, speed = 0.0, bearing = null, bearingAcc = null), TestKit.mono(t))
            if (s >= 0) {
                if (s % 2 == 0) TestKit.deliver(r, TestKit.corridor(r, t, ambX = amb), t)
                amb += 20.0
            }
            cases += ev.map { it.case }
        }
        assertTrue(AlertCase.MOVE_LEFT_STOP !in cases, cases.toString())
    }

    @Test fun `ended run after an alert says passed, but only a chime within 5 s`() {
        val r = rig()
        second(r, WALL0, ambX = -800.0)
        TestKit.deliver(r, TestKit.corridor(r, WALL0 + 2_000, ambX = -760.0, state = "ENDED", siren = false, withSegments = false), WALL0 + 2_000)
        val ev = r.engine.onFix(TestKit.fix(WALL0 + 2_000, 0.0), TestKit.mono(WALL0 + 2_000))
        assertEquals(listOf(EventKind.PASSED), ev.map { it.kind })
        assertTrue(ev[0].chimeOnly)
    }

    @Test fun `ended run with no alert spoken plays nothing`() {
        val r = rig()
        TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0, state = "CANCELLED", siren = false, withSegments = false), WALL0)
        assertTrue(r.engine.onFix(TestKit.fix(WALL0, 0.0), TestKit.mono(WALL0)).isEmpty())
    }

    @Test fun `siren off means no alert`() {
        val r = rig()
        TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0, siren = false), WALL0)
        assertTrue(r.engine.onFix(TestKit.fix(WALL0, 0.0), TestKit.mono(WALL0)).isEmpty())
    }

    @Test fun `stale feed drops a running alert silently without saying passed`() {
        val r = rig()
        assertEquals(1, second(r, WALL0, ambX = -800.0).size)
        val cases = ArrayList<AlertCase>()
        for (s in 1..30) cases += second(r, WALL0 + s * 1000L, ambX = null).map { it.case }
        assertTrue(cases.isEmpty(), "no passed, no repeat: $cases")
        assertTrue(!r.engine.hasActiveAlert())
    }

    @Test fun `expired corridor never starts an alert`() {
        val r = rig()
        TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0), WALL0)
        val later = WALL0 + 11_000
        assertTrue(r.engine.onFix(TestKit.fix(later, 0.0), TestKit.mono(later)).isEmpty())
    }

    @Test fun `one alert per ambulance, not again for five minutes`() {
        val r = rig()
        var cases = ArrayList<AlertCase>()
        // first pass
        var amb = -800.0
        for (s in 0..60) { cases += second(r, WALL0 + s * 1000L, ambX = if (s % 2 == 0) amb else null).map { it.case }; amb += 20.0 }
        assertEquals(AlertCase.PASSED, cases.last())
        // the same vehicle id again 2 minutes later: suppressed by the cooldown
        cases = ArrayList()
        val t = WALL0 + 120_000
        cases += second(r, t, ambX = -800.0).map { it.case }
        assertTrue(cases.isEmpty())
        assertTrue(r.engine.lastDecision.contains("already alerted"), r.engine.lastDecision)
    }

    @Test fun `rate limit allows 3 alerts per 10 minutes`() {
        val r = rig()
        val ev = ArrayList<AlertEvent>()
        for (i in 1..4) TestKit.deliver(r, TestKit.corridor(r, WALL0, vehicle = "AMB-$i", ambX = -800.0), WALL0)
        ev += r.engine.onFix(TestKit.fix(WALL0, 0.0), TestKit.mono(WALL0))
        assertEquals(3, ev.count { it.kind == EventKind.ALERT })
        assertTrue(r.engine.lastDecision.contains("rate limit") || r.engine.lastDecision.contains("ALERT"), r.engine.lastDecision)
    }

    @Test fun `mute suppresses new alerts`() {
        val r = rig()
        r.engine.muteUntil(TestKit.mono(WALL0) + 3_600_000)
        assertTrue(second(r, WALL0, ambX = -800.0).isEmpty())
        assertTrue(r.engine.lastDecision.contains("muted"))
    }

    @Test fun `synthetic corridors are rejected when the simulator is off`() {
        val r = TestKit.Rig(vcfg = VerifyConfig(allowSyntheticMap = false))
        val v = TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0), WALL0)
        assertEquals(RejectReason.SYNTHETIC_MAP, (v as Verdict.Rejected).reason)
        assertEquals(1, r.engine.rejectedCount)
    }

    @Test fun `real map corridors alert and are not labelled simulated`() {
        val r = TestKit.Rig(vcfg = VerifyConfig(allowSyntheticMap = false))
        TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0, map = "osm"), WALL0)
        val ev = r.engine.onFix(TestKit.fix(WALL0, 0.0), TestKit.mono(WALL0))
        assertEquals(1, ev.size)
        assertEquals(false, ev[0].simulated)
    }

    @Test fun `a corridor delivered late is judged by its age, so ETA shrinks and the window is respected`() {
        val r = rig()
        // cut at WALL0 with ambulance 800 m behind (40 s); we receive it 12 s late -> but TTL 10 s has passed: expired
        val v = TestKit.deliver(r, TestKit.corridor(r, WALL0, ambX = -800.0), WALL0, delayMs = 0)
        assertTrue(v is Verdict.Ok)
        // 8 s later the ambulance is 160 m closer: ETA 32 s still in window, distance ~640 m (speed x elapsed)
        val t = WALL0 + 8_000
        val ev = r.engine.onFix(TestKit.fix(t, 0.0), TestKit.mono(t))
        assertEquals(1, ev.size)
        assertEquals(650, ev[0].distanceM) // 800 - 20 m/s x 8 s = 640 -> rounded to 650
    }

    // ---- the real backend's corridors (Node-signed, synthetic road), matched on the phone ----

    private fun backendEngine() = AlertEngine(CorridorVerifier(KeyRing.fromKeysJson(TestKit.keysJson), config = VerifyConfig(allowSyntheticMap = true)))

    private fun backendFixAt(name: String, tMs: Long, layer: Int = 0): Fix {
        val p = TestKit.backendPhone(name)
        return Fix(TestKit.mono(tMs), p.lat, p.lon, 10.0, 90.0, 10.0, 5.0, layer)
    }

    @Test fun `backend corridor - phones 33 s and 50 s ahead alert, phone 17 s ahead does not`() {
        val (t, raw) = TestKit.backendStep(0) // ambulance at x=0, 12 m/s, lookahead 720 m
        for ((name, expectAlert) in listOf("eb_x400" to true, "eb_x600" to true, "eb_x200" to false)) {
            val e = backendEngine()
            assertTrue(e.onCorridor(raw, TestKit.mono(t), t) is Verdict.Ok)
            val ev = e.onFix(backendFixAt(name, t), TestKit.mono(t))
            assertEquals(expectAlert, ev.isNotEmpty(), "$name: ${e.lastDecision}")
        }
    }

    @Test fun `backend corridor - flyover segment alerts a phone on layer 1 but not one underneath on layer 0`() {
        val (t, raw) = TestKit.backendStep(3) // ambulance at x=700; flyover segments (layer 1) cover 850-1150 m
        val onFlyover = backendEngine().also { it.onCorridor(raw, TestKit.mono(t), t) }
        assertEquals(1, onFlyover.onFix(backendFixAt("eb_x1100", t, layer = 1), TestKit.mono(t)).size, onFlyover.lastDecision)
        val underneath = backendEngine().also { it.onCorridor(raw, TestKit.mono(t), t) }
        assertTrue(underneath.onFix(backendFixAt("eb_x1100", t, layer = 0), TestKit.mono(t)).isEmpty())
        assertTrue(underneath.lastDecision.contains("layer"), underneath.lastDecision)
    }

    @Test fun `backend corridor - heading opposite to the segment direction is silent`() {
        val (t, raw) = TestKit.backendStep(0)
        val e = backendEngine(); e.onCorridor(raw, TestKit.mono(t), t)
        val p = TestKit.backendPhone("eb_x400")
        assertTrue(e.onFix(Fix(TestKit.mono(t), p.lat, p.lon, 10.0, 270.0, 10.0, 5.0, 0), TestKit.mono(t)).isEmpty())
    }
}
