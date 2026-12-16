package app.ambalert.core

/** Receives raw (still unverified) corridor messages exactly as published: a JSON text ending in `"sig":"..."}`. */
fun interface CorridorSink {
    fun onRawCorridor(raw: String, receivedMonoMs: Long)
}

/**
 * The subscription layer, kept behind an interface so the app does not care where corridors come from (task brief; docs/mvp_architecture.md section 1).
 *
 * Implementations in this prototype: [SimulationCorridorSource] (in-app synthetic ambulance, works with no backend).
 * NOT implemented yet (next step, needs the INTERNET permission, which this build deliberately does not declare):
 *  - MQTT: subscribe to `corridor/v1/<geohash5>` for [updateInterestCells] (the 3 x 3 block), QoS 0; backend/README.md "Pub/sub".
 *  - REST fallback: `GET /v1/corridors?cell=<geohash5>` no faster than once per second (backend/openapi.yaml).
 * Whatever the transport, the phone never sends its position: the only thing a source may learn is the coarse set of cells below.
 */
interface CorridorSource {
    val name: String
    fun start(sink: CorridorSink)
    fun stop()

    /** Coarse area to follow (geohash cells, normally the 3 x 3 block around the phone). A source with no network ignores this. */
    fun updateInterestCells(cells: Set<String>)
}
