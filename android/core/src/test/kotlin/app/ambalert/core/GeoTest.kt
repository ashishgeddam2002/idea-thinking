package app.ambalert.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

class GeoTest {
    @Test fun `one degree of latitude is 111195 m like the backend`() {
        assertEquals(111_195.0, Geo.distanceM(LatLon(17.0, 78.0), LatLon(18.0, 78.0)), 5.0)
    }

    @Test fun `bearing east is 90 and north is 0`() {
        assertEquals(90.0, Geo.bearingDeg(LatLon(17.4, 78.45), LatLon(17.4, 78.46)), 0.1)
        assertEquals(0.0, Geo.bearingDeg(LatLon(17.4, 78.45), LatLon(17.41, 78.45)), 0.1)
    }

    @Test fun `angle difference wraps around north`() {
        assertEquals(20.0, Geo.angleDiffDeg(350.0, 10.0), 1e-9)
        assertEquals(180.0, Geo.angleDiffDeg(0.0, 180.0), 1e-9)
        assertEquals(0.0, Geo.angleDiffDeg(90.0, 450.0), 1e-9)
    }

    @Test fun `offset then distance round trips`() {
        val a = LatLon(17.4, 78.45)
        val b = Geo.offset(a, 37.0, 500.0)
        assertEquals(500.0, Geo.distanceM(a, b), 0.5)
        assertEquals(37.0, Geo.bearingDeg(a, b), 0.2)
    }

    @Test fun `nearest point on a polyline gives lateral distance and fraction`() {
        val a = TestKit.at(0.0); val b = TestKit.at(100.0)
        val hit = assertNotNull(Geo.nearestOnPolyline(TestKit.at(25.0, 12.0), listOf(a, b)))
        assertEquals(12.0, hit.distM, 0.3)
        assertEquals(0.25, hit.fraction, 0.01)
        assertEquals(100.0, hit.totalM, 0.3)
    }

    @Test fun `points beyond the ends clamp to the end`() {
        val hit = assertNotNull(Geo.nearestOnPolyline(TestKit.at(150.0), listOf(TestKit.at(0.0), TestKit.at(100.0))))
        assertEquals(50.0, hit.distM, 0.5)
        assertEquals(1.0, hit.fraction, 1e-6)
    }

    @Test fun `a one-point polyline has no hit`() {
        assertEquals(null, Geo.nearestOnPolyline(TestKit.at(0.0), listOf(TestKit.at(0.0))))
    }

    @Test fun `geohash matches the backend implementation`() {
        // expected values printed by backend/src/geo.js (node): geohashEncode(17.4, 78.45, 5) = tepfc, geohashEncode(57.64911, 10.40744, 9) = u4pruydqq
        assertEquals("tepfc", Geohash.encode(17.4, 78.45, 5))
        assertEquals("u4pruydqq", Geohash.encode(57.64911, 10.40744, 9))
    }

    @Test fun `neighbourhood is the same nine cells the backend lists`() {
        // backend geohashNeighbourhood('tepfc') (node) = tepf8 tepf9 tepfb tepfc tepfd tepff tepg0 tepg1 tepg4
        val n = Geohash.neighbourhood(17.4, 78.45)
        assertEquals(9, n.size)
        assertEquals(setOf("tepf8", "tepf9", "tepfb", "tepfc", "tepfd", "tepff", "tepg0", "tepg1", "tepg4"), n)
        assertTrue("tepfc" in n)
    }
}
