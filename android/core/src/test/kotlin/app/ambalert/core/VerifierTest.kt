package app.ambalert.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertTrue

class VerifierTest {
    private fun backendVerifier(allowSynthetic: Boolean = true) =
        CorridorVerifier(KeyRing.fromKeysJson(TestKit.keysJson), config = VerifyConfig(allowSyntheticMap = allowSynthetic))

    private fun verify(v: CorridorVerifier, raw: String, tMs: Long, delayMs: Long = 0) = v.verify(raw, TestKit.mono(tMs + delayMs), tMs + delayMs)
    private fun reason(v: Verdict) = (v as Verdict.Rejected).reason

    // ---- messages produced by the real Node backend code ----

    @Test fun `Kotlin verifies corridors signed by the Node backend`() {
        val v = backendVerifier()
        for (i in 0..3) {
            val (t, raw) = TestKit.backendStep(i)
            val r = verify(v, raw, t)
            assertIs<Verdict.Ok>(r, "step $i: $r")
            assertEquals("AMB-017", r.corridor.vehicle)
            assertEquals(RunState.EMERGENCY_RUN, r.corridor.state)
            assertTrue(r.corridor.segments.isNotEmpty())
            assertTrue(r.corridor.isSynthetic)
        }
    }

    @Test fun `ended message from the backend parses with no segments`() {
        val v = backendVerifier()
        val (t0, raw0) = TestKit.backendStep(0); verify(v, raw0, t0)
        val (t, raw) = TestKit.backendEnded()
        val r = assertIs<Verdict.Ok>(verify(v, raw, t))
        assertEquals(RunState.ENDED, r.corridor.state)
        assertEquals(0, r.corridor.segments.size)
        assertEquals(false, r.corridor.siren)
    }

    @Test fun `synthetic map corridors are rejected unless the simulator allows them`() {
        val (t, raw) = TestKit.backendStep(0)
        assertEquals(RejectReason.SYNTHETIC_MAP, reason(verify(backendVerifier(allowSynthetic = false), raw, t)))
    }

    @Test fun `a tampered body fails the signature`() {
        val (t, raw) = TestKit.backendStep(0)
        val forged = raw.replace("AMB-017", "AMB-018")
        assertEquals(RejectReason.BAD_SIGNATURE, reason(verify(backendVerifier(), forged, t)))
    }

    @Test fun `a signature moved onto another body fails`() {
        val (t0, a) = TestKit.backendStep(0)
        val (_, b) = TestKit.backendStep(1)
        val sigA = a.substringAfterLast(",\"sig\":\"")
        val bodyB = b.substringBeforeLast(",\"sig\":\"")
        assertEquals(RejectReason.BAD_SIGNATURE, reason(verify(backendVerifier(), bodyB + ",\"sig\":\"" + sigA, t0)))
    }

    @Test fun `unknown key id is rejected before anything else`() {
        val (t, raw) = TestKit.backendStep(0)
        val v = CorridorVerifier(KeyRing.EMPTY, config = VerifyConfig(allowSyntheticMap = true))
        assertEquals(RejectReason.UNKNOWN_KEY, reason(verify(v, raw, t)))
    }

    @Test fun `a different key under the same id fails`() {
        val (t, raw) = TestKit.backendStep(0)
        val other = SimSigner("fixture-key-1")
        val v = CorridorVerifier(KeyRing.EMPTY.plus("fixture-key-1", other.publicKey), config = VerifyConfig(allowSyntheticMap = true))
        assertEquals(RejectReason.BAD_SIGNATURE, reason(verify(v, raw, t)))
    }

    @Test fun `replaying the same message or an older sequence is rejected`() {
        val v = backendVerifier()
        val (t0, a) = TestKit.backendStep(0)
        val (t1, b) = TestKit.backendStep(1)
        assertIs<Verdict.Ok>(verify(v, a, t0))
        assertEquals(RejectReason.REPLAY, reason(verify(v, a, t0)))
        assertIs<Verdict.Ok>(verify(v, b, t1))
        assertEquals(RejectReason.REPLAY, reason(verify(v, a, t1)), "older seq after newer")
    }

    @Test fun `malformed input is rejected`() {
        val v = backendVerifier()
        val (t, raw) = TestKit.backendStep(0)
        for (bad in listOf("", "{}", "not json", raw.dropLast(1), raw + "\n", raw + " ", raw.replace(",\"sig\":\"", ",\"sih\":\""), "x".repeat(70_000))) {
            assertEquals(RejectReason.MALFORMED, reason(verify(v, bad, t)), "input starting ${bad.take(20)}")
        }
    }

    @Test fun `key document parsing keeps only valid Ed25519 keys`() {
        val ring = KeyRing.fromKeysJson(TestKit.keysJson)
        assertEquals(setOf("fixture-key-1"), ring.kids)
        val junk = """{"keys":[{"kid":"a","kty":"RSA","crv":"Ed25519","x":"AAAA"},{"kid":"b","kty":"OKP","crv":"Ed25519","x":"AAAA"},{"kty":"OKP","crv":"Ed25519","x":"ZfMvq-DjleEPvkm93IihoZezN3ruFGMOcDb0iVLIH9w"}]}"""
        assertTrue(KeyRing.fromKeysJson(junk).isEmpty)
        assertTrue(KeyRing.fromKeysJson("not json").isEmpty)
    }

    // ---- freshness rules, crafted with the in-app signer ----

    @Test fun `ttl above 60 s is rejected`() {
        val rig = TestKit.Rig()
        val raw = TestKit.corridor(rig, TestKit.WALL0, ambX = -500.0, ttl = 120)
        assertEquals(RejectReason.BAD_TTL, reason(rig.engine.verifier.verify(raw, TestKit.MONO0, TestKit.WALL0)))
    }

    @Test fun `a message from the future or from long ago by the wall clock is rejected`() {
        val rig = TestKit.Rig()
        val raw = TestKit.corridor(rig, TestKit.WALL0, ambX = -500.0)
        assertEquals(RejectReason.CLOCK_SKEW, reason(rig.engine.verifier.verify(raw, TestKit.MONO0, TestKit.WALL0 - 31_000)), "phone clock 31 s behind")
        val raw2 = TestKit.corridor(rig, TestKit.WALL0, ambX = -500.0)
        assertEquals(RejectReason.CLOCK_SKEW, reason(rig.engine.verifier.verify(raw2, TestKit.MONO0, TestKit.WALL0 + 41_000)), "older than ttl + skew")
    }

    @Test fun `a delayed message is expired by the monotonic server clock even when the wall clock looks fine`() {
        val rig = TestKit.Rig()
        val first = TestKit.corridor(rig, TestKit.WALL0, ambX = -500.0)
        assertIs<Verdict.Ok>(rig.engine.verifier.verify(first, TestKit.MONO0, TestKit.WALL0))
        // Second corridor cut 2 s later but delivered 14 s late: age on arrival is 12 s > ttl 10 s.
        val second = TestKit.corridor(rig, TestKit.WALL0 + 2_000, ambX = -460.0)
        val r = rig.engine.verifier.verify(second, TestKit.MONO0 + 14_000, TestKit.WALL0 + 14_000)
        assertEquals(RejectReason.EXPIRED, reason(r))
    }

    @Test fun `server clock keeps the best offset`() {
        val c = ServerClock()
        assertEquals(null, c.nowMs(5))
        c.observe(1_000, 100)
        c.observe(1_500, 700) // delayed: smaller offset, ignored
        assertEquals(1_000 - 100 + 900, c.nowMs(900))
    }
}
