package app.ambalert.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class StringsTest {
    private val rightWords = listOf("right", "दाएं", "दाएँ", "दाईं", "दायें", "కుడి")

    @Test fun `no string ever says move right`() {
        for (lang in Language.entries) for (case in AlertCase.entries) {
            val texts = listOf(AlertStrings.voice(case, lang, 200), AlertStrings.banner(case, lang), AlertStrings.oneWord(case, lang))
            for (t in texts) for (w in rightWords) assertFalse(t.lowercase().contains(w), "'$t' contains '$w'")
        }
    }

    @Test fun `banners are at most five words and voice is present for every case and language`() {
        for (lang in Language.entries) for (case in AlertCase.entries) {
            assertTrue(AlertStrings.banner(case, lang).trim().split(Regex("\\s+")).size <= 5, "$lang $case")
            assertTrue(AlertStrings.voice(case, lang, 150).isNotBlank())
        }
    }

    @Test fun `left alerts carry the safety qualifier or a stop`() {
        assertTrue(AlertStrings.voice(AlertCase.MOVE_LEFT, Language.EN, 200).contains("if safe"))
        assertTrue(AlertStrings.voice(AlertCase.MOVE_LEFT, Language.HI, 200).contains("सुरक्षित हो तो"))
        assertTrue(AlertStrings.voice(AlertCase.MOVE_LEFT, Language.TE, 200).contains("వీలైతే"))
        assertEquals("Ambulance behind you, 200 metres. Move left if safe.", AlertStrings.voice(AlertCase.MOVE_LEFT, Language.EN, 200))
    }

    @Test fun `distance is rounded to 50 m with a floor of 50`() {
        assertEquals(200, AlertStrings.roundDistance(212.0))
        assertEquals(250, AlertStrings.roundDistance(226.0))
        assertEquals(50, AlertStrings.roundDistance(3.0))
    }

    @Test fun `default language follows the phone language`() {
        assertEquals(Language.HI, Language.fromPhoneLanguage("hi"))
        assertEquals(Language.TE, Language.fromPhoneLanguage("te"))
        assertEquals(Language.EN, Language.fromPhoneLanguage("ur"))
        assertEquals(Language.EN, Language.fromPhoneLanguage(null))
    }
}

/** Every simulator scenario end to end: signed corridor -> verify -> match -> events. */
class SimulationTest {
    @Test fun `every scenario produces exactly the expected alerts`() {
        for (sc in SimScenarios.ALL) {
            val r = SimHarness.run(sc)
            println("SCENARIO ${sc.id}: events=${r.events.map { "${it.tS}s:${it.event.case}" }} rejected=${r.rejected} last='${r.lastDecision}'")
            assertEquals(sc.expectedCases, r.cases, "${sc.id}: ${r.events} / ${r.lastDecision}")
        }
    }

    @Test fun `car scenario alerts inside the 30-60 s window`() {
        val r = SimHarness.run(SimScenarios.byId("car_moving")!!)
        val first = r.events.first().event
        assertTrue(first.ttaS!! in 30.0..60.0, "tta ${first.ttaS}")
        assertTrue(first.simulated)
    }

    @Test fun `forged scenario is rejected at the signature, not by geometry`() {
        val r = SimHarness.run(SimScenarios.byId("forged_signature")!!)
        assertTrue((r.rejected[RejectReason.BAD_SIGNATURE] ?: 0) > 0, r.rejected.toString())
        assertTrue(r.events.isEmpty())
    }

    @Test fun `layer unknown scenario alerts under the test policy`() {
        val r = SimHarness.run(SimScenarios.byId("layer_unknown")!!, MatchConfig(layerPolicy = LayerPolicy.ASSUME_GROUND))
        assertEquals(listOf(AlertCase.MOVE_LEFT, AlertCase.MOVE_LEFT_STOP, AlertCase.PASSED), r.cases)
    }

    @Test fun `simulator output is rejected by a verifier that does not trust the simulator key`() {
        val sc = SimScenarios.byId("car_moving")!!
        val runner = SimulationRunner(sc, 1_800_000_000_000L, 1_000L)
        val v = CorridorVerifier(KeyRing.fromKeysJson(TestKit.keysJson), config = VerifyConfig(allowSyntheticMap = true))
        val tick = generateSequence { runner.step() }.first { it.corridors.isNotEmpty() }
        assertEquals(RejectReason.UNKNOWN_KEY, (v.verify(tick.corridors[0], 1_000L, tick.wallMs) as Verdict.Rejected).reason)
    }
}
