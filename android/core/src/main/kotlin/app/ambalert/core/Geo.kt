package app.ambalert.core

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

data class LatLon(val lat: Double, val lon: Double)

/** Small-area geometry. Distances are tens to hundreds of metres, so a local flat projection is accurate enough (error well under 1 m). */
object Geo {
    /** Same sphere radius as the backend (111,195 m per degree), so both sides measure the same distances. */
    const val EARTH_R_M = 6_371_000.0
    const val M_PER_DEG = EARTH_R_M * PI / 180.0

    private fun rad(d: Double) = d * PI / 180.0

    fun distanceM(a: LatLon, b: LatLon): Double {
        val dLat = rad(b.lat - a.lat)
        val dLon = rad(b.lon - a.lon)
        val h = sin(dLat / 2) * sin(dLat / 2) + cos(rad(a.lat)) * cos(rad(b.lat)) * sin(dLon / 2) * sin(dLon / 2)
        return 2 * EARTH_R_M * asin(min(1.0, sqrt(h)))
    }

    /** Initial bearing a -> b in degrees clockwise from north, [0, 360). */
    fun bearingDeg(a: LatLon, b: LatLon): Double {
        val dLon = rad(b.lon - a.lon)
        val y = sin(dLon) * cos(rad(b.lat))
        val x = cos(rad(a.lat)) * sin(rad(b.lat)) - sin(rad(a.lat)) * cos(rad(b.lat)) * cos(dLon)
        return (atan2(y, x) * 180.0 / PI + 360.0) % 360.0
    }

    /** Smallest absolute difference between two compass angles, [0, 180]. */
    fun angleDiffDeg(a: Double, b: Double): Double {
        val d = abs(a - b) % 360.0
        return if (d > 180.0) 360.0 - d else d
    }

    /** Point `distM` metres from `from` along compass bearing `bearing` (flat approximation, fine below a few km). */
    fun offset(from: LatLon, bearing: Double, distM: Double): LatLon {
        val dNorth = distM * cos(rad(bearing))
        val dEast = distM * sin(rad(bearing))
        return LatLon(from.lat + dNorth / M_PER_DEG, from.lon + dEast / (M_PER_DEG * cos(rad(from.lat))))
    }

    class PolylineHit(val distM: Double, val alongM: Double, val totalM: Double) {
        /** Position along the polyline, 0 at its first point, 1 at its last. */
        val fraction: Double get() = if (totalM > 0.0) (alongM / totalM).coerceIn(0.0, 1.0) else 0.0
    }

    /** Nearest point of a polyline to `p`: lateral distance and distance along the line. Null if the line has fewer than 2 points. */
    fun nearestOnPolyline(p: LatLon, geom: List<LatLon>): PolylineHit? {
        if (geom.size < 2) return null
        val kx = M_PER_DEG * cos(rad(p.lat))
        val ky = M_PER_DEG
        fun x(q: LatLon) = (q.lon - p.lon) * kx
        fun y(q: LatLon) = (q.lat - p.lat) * ky
        var total = 0.0
        for (i in 1 until geom.size) total += hypot(x(geom[i]) - x(geom[i - 1]), y(geom[i]) - y(geom[i - 1]))
        var best = Double.MAX_VALUE
        var bestAlong = 0.0
        var acc = 0.0
        for (i in 1 until geom.size) {
            val ax = x(geom[i - 1]); val ay = y(geom[i - 1]); val bx = x(geom[i]); val by = y(geom[i])
            val dx = bx - ax; val dy = by - ay
            val len2 = dx * dx + dy * dy
            val t = if (len2 > 0.0) max(0.0, min(1.0, -(ax * dx + ay * dy) / len2)) else 0.0 // p is the origin
            val d = hypot(ax + t * dx, ay + t * dy)
            val segLen = sqrt(len2)
            if (d < best) { best = d; bestAlong = acc + t * segLen }
            acc += segLen
        }
        return PolylineHit(best, bestAlong, total)
    }
}

/** Geohash cells for the pub/sub topics (`corridor/v1/<geohash5>`). Only used to tell a corridor source which coarse area to follow. */
object Geohash {
    private const val ALPHABET = "0123456789bcdefghjkmnpqrstuvwxyz"

    fun encode(lat: Double, lon: Double, precision: Int = 5): String {
        var latLo = -90.0; var latHi = 90.0; var lonLo = -180.0; var lonHi = 180.0
        val sb = StringBuilder()
        var bit = 0; var ch = 0; var even = true
        while (sb.length < precision) {
            if (even) {
                val mid = (lonLo + lonHi) / 2
                if (lon >= mid) { ch = ch * 2 + 1; lonLo = mid } else { ch *= 2; lonHi = mid }
            } else {
                val mid = (latLo + latHi) / 2
                if (lat >= mid) { ch = ch * 2 + 1; latLo = mid } else { ch *= 2; latHi = mid }
            }
            even = !even
            if (++bit == 5) { sb.append(ALPHABET[ch]); bit = 0; ch = 0 }
        }
        return sb.toString()
    }

    /** Cell bounds as (latLo, latHi, lonLo, lonHi). */
    fun bounds(cell: String): DoubleArray {
        var latLo = -90.0; var latHi = 90.0; var lonLo = -180.0; var lonHi = 180.0
        var even = true
        for (c in cell) {
            val v = ALPHABET.indexOf(c)
            require(v >= 0) { "bad geohash character" }
            for (b in 4 downTo 0) {
                val on = (v shr b) and 1 == 1
                if (even) { val mid = (lonLo + lonHi) / 2; if (on) lonLo = mid else lonHi = mid }
                else { val mid = (latLo + latHi) / 2; if (on) latLo = mid else latHi = mid }
                even = !even
            }
        }
        return doubleArrayOf(latLo, latHi, lonLo, lonHi)
    }

    /** The cell and its 8 neighbours (privacy design: subscribe to the 3 x 3 block so the cell does not pinpoint the phone). */
    fun neighbourhood(lat: Double, lon: Double, precision: Int = 5): Set<String> {
        val b = bounds(encode(lat, lon, precision))
        val h = b[1] - b[0]; val w = b[3] - b[2]
        val cLat = (b[0] + b[1]) / 2; val cLon = (b[2] + b[3]) / 2
        val out = linkedSetOf<String>()
        for (dy in -1..1) for (dx in -1..1) {
            val la = (cLat + dy * h).coerceIn(-89.999999, 89.999999)
            var lo = cLon + dx * w
            if (lo >= 180.0) lo -= 360.0
            if (lo < -180.0) lo += 360.0
            out += encode(la, lo, precision)
        }
        return out
    }
}
