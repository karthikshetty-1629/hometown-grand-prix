# City driving playtest

## Offline playtest on one computer

With the existing client and server dependencies and cached San Jose data, run from the repository root:

```sh
npm run build:offline --prefix client
node server/index.js --offline
```

Open `http://127.0.0.1:3173` in two windows. Choose **Try Downtown → SJSU**, host via **Challenge a friend**, then enter the code using **Join room** in the second window. This mode uses one loopback listener for both the client and API. The build and server skip dotenv. The browser uses the page origin even if a different API address was previously saved. The build uses fallback fonts and a same-origin resource policy. Attribution links are intentional external destinations, so leave them unopened during an offline playtest.

The mode uses cached map data and the existing local traffic and police simulation. Live traffic refresh and Claude are disabled. Rooms reset on server restart, and creating a route writes a local chunk as usual. Both players must use the same computer. Stop the server with Ctrl-C. The regular startup and client build retain their defaults.

With the offline server running, run `node --test server/tests/offline-smoke.test.js` to check the page, disabled endpoints, cached preset route, and two-player sync. It creates a local test route and room.

Offline rebuilds keep older hashed bundles in `client/dist-offline/assets` so open pages can finish lazy imports. Reload both windows after a successful build to load the latest client. Avoid opening a new page while a build is writing files. Generated bundles accumulate in that directory. Clean the generated output only after closing playtest windows and then rebuild before opening them again.

Open http://localhost:5173 with the API server on port 3001.

- Choose **Try Downtown → SJSU**, or choose two map points, then **Start race**.
- **Free drive** only needs a starting point and has no finish condition.
- Profile names and garage paint are saved locally on the device. This is not account authentication.
- Use WASD/arrows to drive, V to change camera. Phone-sized screens and touch devices expose steering, brake/reverse, accelerator, and camera controls.
- Hold above 110% of the estimated limit for 3 seconds to trigger pursuit. Stop for 3 seconds to accept a +10-second citation, or stay more than 45 m from the patrol while driving below the limit for 10 seconds to escape.
- Property collisions add 5 seconds. Pedestrian collisions add 20 seconds and dispatch an ambulance; major property impacts also dispatch it. A cooldown prevents per-frame penalties.
- Finish a race without an active pursuit. Penalties count toward elapsed time. A successful reset adds 5 seconds. If the start is occupied, reset waits for another button press after it clears.

## Two-player rooms

Select a race route, choose **Challenge a friend**, then **Create race room**. The game shows a six-character room code. A second browser/device on the same API server can use **Join room**. Both players load the same track and get a five-second countdown. Opponent position and paint are synchronized; results compare elapsed time including penalties. Rooms are in memory and disappear when the API server restarts.

To test locally, use the offline URL above or open two windows at `http://localhost:5173` with the regular dev setup. Put both windows side by side to watch remote motion. Room polling runs independently of rendering, with a slower target interval when hidden and an immediate sync on visibility changes when no request is pending. Chrome can still throttle or freeze hidden pages, including windows in other full-screen spaces. **Waiting for your friend’s updates…** means the server last heard from the other player more than eight seconds ago. The room keeps its scheduled start through a visibility change. Hidden pages may miss the displayed countdown and skip simulation frames, so use visible windows for meaningful timing comparisons. The cars start in tandem slots, with the guest ahead of the host. Different garage paint makes them easier to distinguish.

For a phone on the same Wi-Fi, open the computer's LAN address at port 5173. The web client uses that hostname at port 3001 for its API. `localhost` on a phone means the phone itself. Native Capacitor builds keep the existing server-address setup screen.

## Checking a race route

The gray map draws physical streets in both directions. The highlighted line and distance come from the same directed planner the server runs again when creating a race. A preview only checks the selected, ordered pair of snapped road nodes. It does not create a track or room or refresh traffic. While it is pending, unreachable, or shorter than 30 m, solo start and room hosting are unavailable. Changing or clearing a point removes the old preview. Joining an existing room and the free-drive fallback work as before.

For a manual check, choose **Try Downtown → SJSU** and wait for **Route ready** and **1,468 m**. The preview should take the South Market branch allowed by the cached graph and continue via San Salvador. Reset or reselect a point while checking to confirm the old line disappears. Near South 11th and East William, the snapped pair **37.333663, −121.874413** → **37.333710, −121.874124** should preview about **545 m**. Reverse the clicks and check for about **36 m**. The map still snaps to cached nodes, so check the displayed coordinates. For a rejected direction, try South 1st from **37.328248, −121.884626** to **37.327996, −121.884443**. The reverse order should show about **32 m**.

Use the updated offline client and API together for this check. The preview follows the cached graph's approximate direction and access rules. It does not verify real-world driving legality or require a driver to stick to the suggested route.

Explicit `oneway` values take precedence over the roundabout default. `yes`, `1`, and `true` follow OSM way order, `-1` reverses it, and `no`, `0`, and `false` allow both directions. A roundabout without a recognized override still defaults to forward only. An untagged circular junction keeps the two-way game fallback, with its real direction unknown. This fixes a latent precedence bug. The current snapshot has no roundabout with an explicit two-way override. Conditional directions and turn restrictions are unverified, and the graph does not infer restrictions from road shapes or lane arrows.

In one read-only Chrome check, Downtown → SJSU showed **Route ready** and **1,468 m** along the updated path. Reset removed the line. The pair **37.333756, −121.890796** → **37.333270, −121.890297** showed a **631 m** detour. On South First, **37.328248, −121.884626** → **37.327954, −121.884413** showed no route and disabled **Start**. Reversing that pair showed **38 m** and **Route ready**. The nearby pair **37.327922, −121.884390** → **37.327954, −121.884413** showed the under-30 m error and disabled **Start**. No race or room was created. These observations cover the picker only. Real-world legality, race launch, and multiplayer remain unverified by this check.

## Starting positions and reset

Point-to-point races can move a start away from a crosswalk or junction within the first 55 m of the directed route. Clearance uses the rendered stripes, an estimated junction buffer, road width, building footprints, and distance from the finish. The car stays on the same side of the road and moves inward if the road narrows. Free drive and already-clear starts keep their previous placement. If no clear candidate fits, the previous solo spawn or tandem grid may still be in a junction. A route with no usable grid asks for another start.

The guest starts at least 5.5 m ahead of the host. A successful reset returns the car to its assigned slot and adds five seconds. If the client detects that the slot is occupied, reset leaves the car in place with no penalty. Ambient traffic starts away from reserved slots. Approximate clearances and delayed updates can still allow overlaps. Older solo ghosts may start behind the new spawn and include that extra stretch in their times. Finish and checkpoint locations stay the same.

In a manual loopback check of Downtown → SJSU, the solo car appeared on-road and clear of the visible crossing. After a brief drive, reset returned it to the start and added five seconds. Both cars in a local two-window room appeared separated in tandem and clear of visible stripes. The windows were viewed separately.

In a separate loopback preset room, the host stayed in place with **Start occupied** while the guest was roughly at the host's start. After the guest moved farther away, reset returned the host to its slot and added five seconds. This was one approximate occupancy scenario. Moving or stale actors and other routes remain untested. Intermittent road-surface disappearance or flicker was also observed in overhead view during that run. The cause is unverified.

For a visual check, launch the preset solo, press **V** for the overhead view, and check that the car is beyond the initial crosswalk. Drive forward a short distance and reset when the slot is clear. In two windows, create a fresh room and check both tandem positions and resets. To verify the cached preset without opening a listener, run `node --test server/tests/cached-start.test.js`.

### Overhead rendering retest

Two symptoms were reported in a two-window preset race: jagged ground-colored patches over the asphalt while markings and cars remained visible, and occasional whole-scene black flashes. The asphalt top is 7.5 cm above the ground. A modeled 16-bit perspective depth buffer can give both surfaces the same depth at overhead distances with the old 0.1 m near plane. The overhead camera now uses a 1 m near plane for finer depth separation. Chase and driver retain 0.1 m, the far plane stays at 1,400 m, and the meshes retain their positions. The browser's actual depth precision during the report is unknown.

Adaptive resolution now resizes the canvas before drawing the next frame. Previously it resized just after drawing, which could discard that frame's drawing buffer. This is a separate possible explanation for whole-scene flashes. GPU or browser context loss, compositor behavior, and other causes remain unverified.

Compare a pre-change recording or a still-open pre-change client with a freshly reloaded build. Use the same window sizes and **Try Downtown → SJSU**. Press **V** once from chase, pause at the South Market start, then drive the first block at low speed. Repeat with one visible window, then with two side-by-side visible windows in a fresh room. Count the ground-colored patches separately from black flashes, and note the displayed FPS and any console context-loss warning. A flash during a resize or an FPS drop is useful timing evidence.

At the same viewport size, the pre-reload page briefly showed a large beige patch during a chase-to-overhead transition at South Market, then the road appeared dark again. After reloading the updated build, sampled frames showed dark pavement during two chase-to-overhead transitions and a roughly 27 m solo drive. No black flash was noticed, and the FPS display ranged from about 20–37. In a fresh two-client loopback room, the guest saw both cars, switched to overhead, and drove roughly 15 m with the host window open. Sampled frames showed dark pavement, with no full-scene flash noticed and about 24–39 FPS. These brief, unrecorded observations did not cover every frame. They do not establish that either symptom is fixed, what caused it, or what depth precision WebGL used.

## Scope and limitations

The driving view uses the locally bundled original Concept GT for players and ghosts. Its tires align with the flat road surface. Ambient traffic uses lighter procedural cars. Rendered footpaths and pedestrian routes share clipping based on the full path width, with space for curbs, so some paths stop or disappear where cached geometry leaves too little clearance. Cached building footprints and road centerlines can still conflict. Remote-car interpolation, traffic turns, collisions, and the flat terrain can still produce visual intersections. Road widths, curb placement, facade appearance, and terrain elevation remain approximations.

Closed OSM ways explicitly tagged `highway=pedestrian` and `area=yes` stay in the cached map but are excluded from the linear footpath feed. The game no longer traces plaza perimeters as raised sidewalk strips or sends pedestrians around those outlines. Separately mapped sidewalks remain available for rendering and walking, and missing or ambiguous area tags keep the existing path behavior. Plaza interiors do not yet get a paved surface or pedestrian routing from the area polygon, and genuine linear paths can still overlap at shared edges or junctions.

### Walkway audit (mesh-plan geometry)

Use the cached Downtown → SJSU preset and the clipped runs from `safeWalkways`. Recreate the renderer's 1.6 m-wide rectangular strips, keeping segments longer than 0.1 m whose midpoints fall within 50 m of the route. Compare strips from different runs by bounding box, then intersect their polygons in plan view and count pairs over 0.01 m². Match the runs back to ways retained in the cached footpath feed and compare their node IDs.

Of 41 bounding-box candidates, 23 strip pairs overlapped at shared cached nodes. There were 9 end-to-end joins, 10 branches into a through path, and 4 pairs where both ways continued through the node. No pair shared a mapped edge. The largest intersection was about 1.32 m². No paths were removed because trimming strips at these connections could leave a pavement gap or interrupt a walking route. This was a check of rendered footprints in plan view. It provides neither surveyed dimensions nor a browser check for visible defects.

For a visual check, press **V** for overhead on the preset. Look near South Market and Park Avenue (37.331921, −121.890103), where sidewalk ways `1472554985` and `832753630` meet. Continue along South Market, turn left onto San Salvador, and follow it east to South 7th. The sidewalk corner (37.333173, −121.879573) joins ways `1473485875` and `547322530`. Farther north on South 7th (37.333463, −121.879793), woodchip footway `1078087685` branches from sidewalk `547322530`.

The hood, roof, and painted panels use the driver's garage color. If both room members submit the same color, the guest gets a contrasting paint for that race. This can happen when two windows share browser storage. The local replay ghost is translucent blue.

Ambient traffic checks approximate car-sized rectangles for the local racer and the latest displayed remote pose. It stops before a blocked move and relocates a car that is already intersecting a racer to a clear spawn farther away. Each browser still simulates its own ambient cars, so their positions can differ between windows. Network delay, player motion between frames, and the period before the countdown ends can still produce brief overlaps. The checks cover ambient traffic and racers. Ghosts remain non-interactive, and police and ambulance behavior is unchanged.

The traffic checks are bounded by the number of ambient cars and racers. Painted panels share one material per vehicle, and unpainted materials are reused across vehicles. Two windows still render separate city scenes with detailed cars. These changes leave the mesh count intact, and no two-window frame-rate improvement has been measured.

If a traffic car has no clear respawn edge, it stays hidden and retries after two seconds of local simulation time. At most one hidden car retries per simulation update, using the current racer positions and the same building clearance. It can remain hidden until an eligible edge opens up. Traffic relocation can still look abrupt, and retries pause when the local simulation stops.

This is a local playable prototype. San Jose is the only installed city. Worldwide neighborhood search/download, authentication, cloud matchmaking, authoritative multiplayer/anti-cheat, full right-of-way and player red-light enforcement, crash damage, and production iOS/Android signing are not implemented. Police/emergency vehicles follow the directed road graph; their dispatch and driving behavior remain simplified. Pedestrians populate the vicinity of the starting area. Signal timing and estimated road-class limits are game approximations.

Player cars use the licensed CarConcept asset. Traffic, responders, pedestrians, and building details use procedural meshes. Facade detail is added within 800 m of the start. The city uses existing OpenStreetMap-derived geometry with simplified rendering. Native device performance and app-store builds need dedicated testing.

## Validation

`npm run build --prefix client`

`node --test client/tests/*.test.js`

API smoke checks cover route creation, room membership/capacity, state synchronization, and synchronized start. Browser checks cover the dashboard, route launch, and 390 px mobile layout.

## Map-grounded rendering update

Ambient cars request braking on red or yellow only for a rendered signal with an exact incoming edge. The cached node needs an explicit forward or backward tag and two neighbors on the same eligible road way, with a legal incoming direction. Detached nodes, junctions with multiple candidate ways, ambiguous direction, and stop signs remain visual only. A resolved head faces its incoming approach, but its pole is still an estimated curb placement. Along the cached preset corridor (within 50 m of the route), 23 of 32 signal nodes resolve, and 20 of those survive the existing pole placement and spacing checks.

The cached snapshot has 329 signal nodes. Of these, 170 use `traffic_signals:direction` and none use bare `direction` alone or alongside it. The resolver leaves direction-only signals visual-only because that fallback would resolve no additional cached nodes. If both keys are present and disagree, the signal also stays visual-only.

The 24-second lamp cycle runs separately in each window. An ambient car requests braking only while the matched control node is more than 3 m and less than 16 m ahead along its approach. It can roll through when braking starts too late or the request expires near the node. There are no surveyed stop lines, turn-specific phases, synchronized multiplayer signals, or player penalties for crossing red or passing a stop sign.

For a visual check, use the Downtown → SJSU preset and press **V** for overhead. Near South Market at 37.333118, −121.890552, watch for a car on the tagged approach to signal `370190451` (way `28411123`). Farther along the preset, signal `9797599122` on East San Salvador at 37.330617, −121.884797 has a backward-only approach on two-way `1058060840`. Observe both directions through a lamp cycle if traffic appears. Keep the player clear of the approach where possible, since cars also yield to nearby vehicles. Traffic spawning, queues, and the local lamp clock can affect what is visible.

In one solo loopback run on the updated build, a nearby lamp visibly changed from red to green, and the HUD reported simulated vehicles yielding at signals. No identifiable ambient car was observed on the tagged approach, so approach-specific braking remains unverified in this browser check.

Lane paint honors an explicit OSM `lane_markings=no`. Missing marking tags keep the existing road-class and equal-spacing approximation, including the old center-divider rule when there is no directional split to interpret. Where positive forward/backward counts add up to the tagged total, the divider marks the boundary between the opposing groups. The counts are translated from OSM way order into the rendered segment order. One-way streets have no opposing divider. Shared center lanes, incomplete or inconsistent counts, and ambiguous direction suppress lane stripes on the affected segment. Junction clearance still applies. Stripe spacing, widths, colors, and dashed or solid styles remain rendering approximations. No turn arrows are generated from the lane tags.

The October 4 rendering revision replaces inferred signal-at-every-junction placement with a cached Overpass snapshot: 8,519 elements, including 329 traffic-signal nodes, 1,778 crossing nodes, 338 tree nodes, and road/footway geometry. The runtime uses 4,850 in-bounds road segments, including 1,514 one-way segments and 1,703 with tagged speed limits. It preserves directed routing and renders speed in mph, marking heuristic limits `est.`.

Signal poles are derived offsets from mapped control nodes and pass shared road/building clearance checks. Only mapped trees with sufficient clearance are rendered. Sidewalk runs are clipped away from roads/buildings. Crosswalks come from mapped crossing nodes; lane markings are suppressed in junctions. Decorative race gates, checkpoint poles, invented building columns/spires, and traffic-overlay strips are removed from free drive.

The player uses the CC-BY-4.0 Khronos CarConcept model with physically based materials; nearby traffic uses exterior-only versions. There are up to ten simulated lane-following cars and twenty-eight animated pedestrians walking safe sidewalk paths around the start. Cars yield to other vehicles and simulated signal phases; vehicle impacts add eight seconds. Responders follow the directed road graph. These are simulated actors, not live tracked people or vehicles. Precise signal timing, hardware positions, missing limits/widths, and building textures are not surveyed data. See `/credits.html` for attribution and limitations.

Tests: `node --test client/tests/*.test.js`. Geometry tests cover junction clearance, clipping paths at roads, footprint clearance, and right-hand/one-way traffic lanes.

## Driving smoothness, curbs, guidance and loading (October 4)
- Corrected static batching: geometry is grouped by 160m tile AND shared material, with one submesh per batch. The earlier multi-material merge retained a draw call for each source piece.
- Replaced city-wide camera triangle picking with nearby footprint checks. Road lookup uses the existing spatial index; HUD and signal updates are throttled. Adaptive resolution only steps down below 26 FPS.
- Optimized the concept car from 213,347 to 32,282 triangles and 11.42 MB to 3.75 MB using glTF Transform. Original license remains in model credits.
- Raised curb meshes follow exposed road boundaries, with junction openings. Swept collision checks prevent crossing road edges, include front/rear body clearance, and permit sliding along curbs.
- Routes now retain their directed graph path. Navigation shows next left/right, distance, wrong-way/off-route feedback, and minimap route chevrons. Off-route guidance asks the driver to return; automatic rerouting is not implemented.
- Branded animated loading screen uses actual preparation milestones and exposes an error retry button.
- Validation: production build passes (existing large bundle warning); 14 unit tests pass; route/room smoke checks pass. The actual Downtown/SJSU spawn moved 12 m through the new collision function without obstruction.
- Browser preview measured 30–31 FPS after batching, versus 6–11 FPS during the initial pre-batching test. This is a stationary player with animated city traffic in the in-app browser, not a physical iOS/Android driving benchmark. Keyboard acceleration input was exercised; sustained manual driving on target phones still needs testing.
- Screenshots: loading-preview.png and smooth-driving-preview.png.
