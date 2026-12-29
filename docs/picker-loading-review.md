# Picker loading review

**Integration on hold.** The project [road picker](../server/routes/world.js#L17) and [route preview](../server/routes/customTrack.js#L18) both call the [full loader](../server/world/worldData.js#L23). It starts three world-file reads together, then reads the detailed snapshot and caches the completed world.

A disposable prototype shared a cached road stage between these GETs and deferred separate building and footpath files until full loading. It still processed snapshot paths. [Race creation](../server/routes/customTrack.js#L30) still needs the full world. The prototype, fixtures and guards were outside the repository and may no longer exist. This checkpoint alone cannot reproduce the runs.

## Limited evidence

| Disposable fixture suite | Reported result | Scope |
| --- | --- | --- |
| Road loader | One run, 8/8 accepted, 0.1222 s, 51.36 MiB child peak RSS | In-memory graph loading, shared reads, fallback and recovery |
| GET handler shim | One separate run, 8/8 accepted, 0.1386 s, 51.22 MiB child peak RSS | Picker and preview payloads, validation and error forwarding |

In each run, the guard’s strict TAP parser accepted the eight expected names in order and the success summary. Raw TAP was not retained. Independent capture confirmed normal wrapper exit 0 matching the complete JSON report, empty wrapper stderr and EOF on both pipes. Each report recorded a reaped child with exit 0. Elapsed times and peak resident memory (RSS) describe only these local fixture observations.

Neither run establishes production data consistency, performance savings, a hard aggregate memory bound or guaranteed cleanup after abnormal failure. The mixed-generation issue remains open. For this investigation, candidate integration, [checklist 1b](downtown-sjsu-visual-checklist.md), builds, servers and visual checks remain on hold.

## Data consistency

The [pipeline copies three files sequentially](../data-pipeline/08_copy_world_data.py#L23) and the [snapshot writer](../data-pipeline/fetch_city_details.py#L9) runs separately. Even the current reads can overlap an update. In the candidate, a later full load or scene retry can combine older cached roads with newer buildings and fallback paths. A scene failure leaves the successful road stage cached.

**Proposed, unenforced contract.** Verify the complete input set, including snapshot presence or absence, before startup. Keep it immutable for the server lifetime. Retry transient failures only with unchanged inputs. For repairs or replacements, stop readers, verify the complete set and restart before reuse. Restart clears process caches but cannot prove a common OSM vintage.

## Proposed picker error contract

The original [Express 4](../server/package.json#L14) picker already returns a rejected promise on loader failure without forwarding it. This gap predates the candidate. Preserve picker success as `{ nodes, edges }`, preview success as `{ startNodeId, endNodeId, pathIds, length_m }`, and preview validation errors as HTTP 400 with `{ error }`. Keep preview’s `Cache-Control: no-store` on both responses.

**Disposable draft only.** The prototype picker and preview caught loader failures and synchronous response-construction errors. They forwarded ordinary errors unchanged via `next(error)` once and replaced other thrown values with a generic Error before forwarding. The repository [preview already forwards errors](../server/routes/customTrack.js#L25). The picker change and normalization remain unintegrated.

The in-memory shim recorded handler calls and bypassed [Express dispatch](../server/index.js#L30). Its simulated JSON failure occurred before transmission. Actual middleware handling, partial writes, final HTTP status, headers, response body and request completion remain unverified.
