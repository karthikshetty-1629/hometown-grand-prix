import './dashboard.css';
import { createRoutePreview } from './routePreview.js';
export const driveSession = { mode: 'race', color: localStorage.getItem('hgp-color') || '#d5fc51', name: localStorage.getItem('hgp-name') || 'Local driver', room: null };
const carArt = `<svg class="car-art" viewBox="0 0 260 140" aria-label="Sport coupe illustration"><defs><linearGradient id="paint" x2="0" y2="1"><stop stop-color="#e2fb9e"/><stop offset="1" stop-color="#718c38"/></linearGradient></defs><ellipse cx="133" cy="111" rx="104" ry="14" fill="#080c09"/><path d="M23 81 52 65 88 32 160 30 204 64 235 77 235 100 27 104Z" fill="url(#paint)"/><path d="m65 62 29-24 60-1 33 27Z" fill="#243830"/><path d="m122 37 4 26" stroke="#adc57a" stroke-width="5"/><path d="m24 82 210-3M90 69l-1 26M170 69l7 26" stroke="#536732" fill="none"/><path d="m205 77 28 3-2 9-24-1" fill="#f1fbd9"/><circle cx="66" cy="101" r="20" fill="#0a100c"/><circle cx="66" cy="101" r="11" fill="#8b978b"/><circle cx="193" cy="100" r="20" fill="#0a100c"/><circle cx="193" cy="100" r="11" fill="#8b978b"/></svg>`;
export function dialog(title, body) {
 const el=document.createElement('div');el.className='dialog-backdrop';el.innerHTML=`<section class="dialog-card" role="dialog" aria-modal="true" aria-label="${title}"><button class="close" aria-label="Close">×</button><div class="eyebrow">Hometown Grand Prix</div><h2>${title}</h2>${body}</section>`;document.body.append(el);el.querySelector('.close').onclick=()=>el.remove();el.addEventListener('click',e=>{if(e.target===el)el.remove()});el.addEventListener('keydown',e=>{if(e.key==='Escape')el.remove()});el.querySelector('input,button')?.focus();return el;
}
export async function api(base,path,body){const r=await fetch(base+path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw new Error(d.error||'Server unavailable');return d;}
export function showRoutePicker(base,container){return new Promise((resolve,reject)=>init(base,container,resolve).catch(reject));}
async function init(base,c,resolve){
 document.getElementById('city-loading').hidden=true;
 c.innerHTML=`<header class="topbar"><div class="brand"><span class="brand-mark">H/G</span><div>HOMETOWN<small>GRAND PRIX</small></div></div><nav class="topnav" aria-label="Main navigation"><button class="selected" id="explore-nav">Explore</button><button id="garage-nav">Garage</button><button id="friends-nav">Play with friends</button></nav><button class="profile-button" id="profile"><span class="avatar">↗</span><span id="driver-label"></span></button></header>
 <main class="dashboard"><section class="intro"><div><div class="eyebrow">Your streets. Your starting line.</div><h1>The city is yours.</h1><p>Real streets. Open roads. A different way home.</p></div><div class="online-badge"><i></i> Local playtest <span style="color:#60715d"> / </span> San Jose</div></section>
 <div class="layout"><section class="map-card"><div class="map-toolbar"><div><h2>San Jose, California <span style="color:#788775">⌄</span></h2><small>Downtown & SJSU · United States</small></div><button class="text-button" id="change-city">Change city ↗</button></div><div class="map-wrap"><canvas id="city-map" aria-label="San Jose street map. Click to choose start and finish."></canvas><div class="map-caption" id="map-caption">↗ &nbsp; Choose two points. Make it your race.</div><div class="compass">N<br>↑</div><div class="map-credit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors</div></div><div class="map-foot"><span><span class="legend-dot"></span> Start <span class="legend-dot" style="background:#f3f7e9"></span> Finish <span class="legend-dot" style="background:#63854e"></span> Suggested route</span><span><strong id="route-distance">—</strong> <span id="map-meta">Loading streets</span></span></div></section>
 <aside class="side-card"><h2>Make your next move</h2><div class="subtle">A quick escape or a little competition?</div><div class="mode-switch"><button id="mode-drive">Free drive</button><button id="mode-race" class="active">Race route</button></div><label class="field-label">YOUR ROUTE</label><div class="point"><i></i><span id="start-label">Choose a starting point</span></div><div class="route-connector"></div><div class="point finish"><i></i><span id="end-label">Choose your destination</span></div><div class="route-actions"><button class="text-button" id="preset">Try Downtown → SJSU</button><button class="text-button" id="reset">Reset</button></div><div class="rule-list"><div class="field-label">THE CITY PLAYS BY ITS RULES</div><div class="rule-row"><span>◈ &nbsp; Police pursuit</span><span>ACTIVE</span></div><div class="rule-row"><span>✚ &nbsp; Emergency response</span><span>ACTIVE</span></div><div class="rule-row"><span>◷ &nbsp; Traffic penalties</span><span>+ TIME</span></div></div><button class="primary" id="launch" disabled><span>Start race</span><span>↗</span></button><p class="route-status" id="route-status" aria-live="polite">Loading your neighborhood…</p><div class="subtle" style="font-size:9px">Mapped streets · simulated city life</div></aside></div>
 <div class="bottom-grid"><section class="feature-card garage-card"><div class="eyebrow">01 / Your garage</div><h3>Concept GT</h3><p>Detailed body. Real materials.<br>Ready for your neighborhood.</p><button class="text-button" id="garage-open">Customize ride ↗</button>${carArt}</section><section class="feature-card"><div class="eyebrow">02 / Better together</div><h3>Same streets. Real rivalry.</h3><p>Pick the finish line. Share a room.<br>See who takes the smarter route.</p><button class="text-button" id="room-open">Challenge a friend ↗</button></section><section class="feature-card"><div class="eyebrow">03 / Drive with intention</div><h3>Fast isn’t always first.</h3><p>Keep it clean. Violations add time.<br>Lose the pursuit before you finish.</p><button class="text-button" id="rules-open">Know the rules ↗</button></section></div><footer class="dashboard-footer"><span>BUILT AROUND THE PLACES YOU KNOW.</span><span>LOCAL PROTOTYPE &nbsp; / &nbsp; <a href="/credits.html" target="_blank" rel="noopener" style="color:inherit">Map & model credits ↗</a></span></footer></main>`;
 const q=s=>c.querySelector(s),canvas=q('#city-map'),ctx=canvas.getContext('2d'),status=q('#route-status');
 q('#driver-label').textContent=driveSession.name;
 q('#profile').onclick=()=>{const d=dialog('Your driver profile',`<p class="subtle">Saved on this device. Online account sign-in is not connected yet.</p><label class="field-label" for="profile-name">DRIVER NAME</label><input id="profile-name" maxlength="24" placeholder="Choose a driver name"><button class="primary" id="save-profile">Save profile →</button>`);d.querySelector('input').value=driveSession.name;d.querySelector('#save-profile').onclick=()=>{driveSession.name=d.querySelector('input').value.trim()||'Local driver';localStorage.setItem('hgp-name',driveSession.name);q('#driver-label').textContent=driveSession.name;d.remove()}};
 const garage=()=>{const d=dialog('Make it yours.',`<p class="subtle">Concept GT · 49 mph top speed · detailed glTF body</p><div style="height:145px;position:relative">${carArt}</div><label class="field-label">BODY PAINT</label><div class="swatches"></div><p class="subtle">Your paint follows you into the city and friend races.</p>`);for(const color of ['#d5fc51','#e56d50','#75bfe1','#ede8d9','#6e71c9']){const b=document.createElement('button');b.style.background=color;b.setAttribute('aria-label',`Paint ${color}`);b.classList.toggle('active',color===driveSession.color);b.onclick=()=>{driveSession.color=color;localStorage.setItem('hgp-color',color);d.querySelectorAll('.swatches button').forEach(x=>x.classList.toggle('active',x===b))};d.querySelector('.swatches').append(b)}};
 q('#garage-open').onclick=q('#garage-nav').onclick=garage;
 q('#explore-nav').onclick=()=>q('#city-map').scrollIntoView({behavior:'smooth',block:'center'});
 q('#change-city').onclick=()=>dialog('Start with San Jose.',`<p class="subtle">Downtown San Jose is installed and playable, including the streets around SJSU.</p><div class="room-row">San Jose, California <span class="tag" style="float:right">INSTALLED</span></div><p class="subtle">More neighborhoods need imported road, building, and traffic-rule data. Worldwide map downloads are not available in this local build.</p>`);
 q('#rules-open').onclick=()=>dialog('Own the road. Know the rules.',`<p class="subtle">Stay above the estimated speed limit for 3 seconds and a patrol pursues you. Stop for 3 seconds to pull over (+10 seconds), or create distance and drive clean for 10 seconds to escape.</p><p class="subtle">Building impacts add 5 seconds. Pedestrian collisions add 20 seconds and dispatch an ambulance. Emergency vehicles and pedestrians are simplified simulations.</p><p class="subtle">A race finishes only when you reach your destination without an active pursuit. Lowest elapsed time plus penalties wins. Friend races are local, client-trusted prototypes, not ranked competition.</p>`);
 let net;try{net=await api(base,'/api/world/roadnetwork')}catch(e){status.textContent='Could not load San Jose. Check that the API server is running, then reload.';status.classList.add('error');throw e}
 const nodes=net.nodes,byId=new Map(nodes.map(n=>[n.id,n])),adj=new Map();for(const [a,b]of net.edges){if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a)}
 const minLat=Math.min(...nodes.map(n=>n.lat)),maxLat=Math.max(...nodes.map(n=>n.lat)),minLon=Math.min(...nodes.map(n=>n.lon)),maxLon=Math.max(...nodes.map(n=>n.lon));
 let start=null,end=null,path=[],busy=false,roomHostButton;
 const preview = createRoutePreview(async pair => {
   const route = await api(base, '/api/routes/preview?' + new URLSearchParams(pair));
   if (!Array.isArray(route.pathIds) || route.pathIds.some(id => !byId.has(id))) {
     throw new Error('Preview streets did not match this map. Reload and try again.');
   }
   return route;
 }, render);
 function nearest(lat,lon){return nodes.reduce((best,n)=>(n.lat-lat)**2+(n.lon-lon)**2<(best.lat-lat)**2+(best.lon-lon)**2?n:best)}
 function project(n){const w=canvas.clientWidth,h=canvas.clientHeight,cos=Math.cos(minLat*Math.PI/180),scale=Math.min((w-60)/((maxLon-minLon)*cos),(h-50)/(maxLat-minLat));return [w/2+(n.lon-(minLon+maxLon)/2)*cos*scale,h/2-(n.lat-(minLat+maxLat)/2)*scale]}
 function updateSelection() {
   void preview.select(start?.id, end?.id);
 }
 function draw(){const w=canvas.clientWidth,h=canvas.clientHeight;canvas.width=w*devicePixelRatio;canvas.height=h*devicePixelRatio;ctx.scale(devicePixelRatio,devicePixelRatio);ctx.fillStyle='#151e19';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#202c24';ctx.lineWidth=1;for(let x=0;x<w;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let y=0;y<h;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
 ctx.lineWidth=2;ctx.strokeStyle='#39473a';ctx.beginPath();for(const[a,b]of net.edges){const p=project(byId.get(a)),v=project(byId.get(b));ctx.moveTo(...p);ctx.lineTo(...v)}ctx.stroke();
 if(path.length){ctx.strokeStyle='#d5fc51';ctx.lineWidth=3;ctx.shadowColor='#d5fc51';ctx.shadowBlur=9;ctx.beginPath();path.forEach((n,i)=>{const p=project(n);i?ctx.lineTo(...p):ctx.moveTo(...p)});ctx.stroke();ctx.shadowBlur=0}
 ctx.font='600 10px "DM Sans",sans-serif';ctx.fillStyle='#8a9a82';for(const[txt,lat,lon]of [['DOWNTOWN',37.335,-121.893],['SAN JOSE STATE',37.3352,-121.881],['SOFA DISTRICT',37.328,-121.887]]){const p=project({lat,lon});if(p[0]>0&&p[0]<w&&p[1]>20&&p[1]<h)ctx.fillText(txt,...p)}
 for(const[n,label,color]of [[start,'A','#d5fc51'],[end,'B','#edf5e1']])if(n){const[x,y]=project(n);ctx.fillStyle=color+'22';ctx.beginPath();ctx.arc(x,y,20,0,Math.PI*2);ctx.fill();ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill();ctx.fillStyle='#162013';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(label,x,y+4);ctx.textAlign='left'}
 }
 function render() {
   const state = preview.state;
   const ready = preview.readyFor(start?.id, end?.id);
   const race = driveSession.mode === 'race';
   path = ready ? state.route.pathIds.map(id => byId.get(id)) : [];
   draw();
   q('#start-label').textContent = start ? `${start.lat.toFixed(6)}, ${start.lon.toFixed(6)}` : 'Choose a starting point';
   q('#end-label').textContent = end ? `${end.lat.toFixed(6)}, ${end.lon.toFixed(6)}` : race ? 'Choose your destination' : 'Open exploration · no finish';
   q('#launch').disabled = busy || !start || (race && !ready);
   if (roomHostButton?.isConnected) roomHostButton.disabled = busy || !ready;
   q('#launch span').textContent = race ? 'Start race' : 'Enter free drive';
   q('#route-distance').textContent = ready ? `${state.route.length_m.toLocaleString()} m` : '—';
   status.classList.toggle('error', !!end && state.status === 'error' && !busy);
   status.textContent = busy ? 'Preparing the city…'
     : !start ? 'Tap a street to set your start, or try the SJSU route.'
     : !end ? (race ? 'Choose a finish on the map.' : 'You’re ready to explore.')
     : state.status === 'pending' ? 'Checking the selected route…'
     : state.status === 'error' ? state.message
     : ready ? 'Route ready.' : 'Choose a finish on the map.';
   q('#map-caption').textContent = !start ? '↗  Choose your starting point'
     : !end && race ? '⚑  Now choose your finish line' : '↗  Your streets. Your route.';
 }
 new ResizeObserver(draw).observe(canvas.parentElement);q('#map-meta').textContent='· real street network';
 canvas.onclick=e=>{if(busy)return;const r=canvas.getBoundingClientRect();const point=nodes.reduce((best,n)=>{const p=project(n),b=project(best);return Math.hypot(p[0]-e.clientX+r.left,p[1]-e.clientY+r.top)<Math.hypot(b[0]-e.clientX+r.left,b[1]-e.clientY+r.top)?n:best});if(!start||end||driveSession.mode==='drive'){start=point;end=null}else if(point.id!==start.id)end=point;updateSelection()};
 q('#preset').onclick=()=>{if(busy)return;start=nearest(37.3337,-121.8907);end=nearest(37.3347,-121.8815);updateSelection()};q('#reset').onclick=()=>{if(busy)return;start=end=null;updateSelection()};for(const mode of ['drive','race'])q('#mode-'+mode).onclick=()=>{if(busy)return;driveSession.mode=mode;q('#mode-drive').classList.toggle('active',mode==='drive');q('#mode-race').classList.toggle('active',mode==='race');updateSelection()};

 const createTrack = pair => api(base, '/api/routes', pair);
 async function createDrive() {
   if (!start) throw new Error('Choose a start on the map first.');
   let finish = end;
   if (!finish) {
     const reachable = [start.id], seen = new Set(reachable);
     for (let i = 0; i < reachable.length && reachable.length < 60; i++) {
       for (const n of adj.get(reachable[i]) || []) if (!seen.has(n)) {
         seen.add(n);
         reachable.push(n);
       }
     }
     finish = byId.get(reachable[reachable.length - 1]);
     if (!finish) throw new Error('Choose a different starting street.');
   }
   return createTrack({ startNodeId: start.id, endNodeId: finish.id });
 }
 q('#launch').onclick = async () => {
   if (q('#launch').disabled) return;
   busy = true;
   render();
   try {
     const race = driveSession.mode === 'race';
     const track = race ? await preview.launch(start?.id, end?.id, createTrack) : await createDrive();
     driveSession.hasDestination = !!end;
     resolve(track.chunk_id);
   } catch (error) {
     busy = false;
     render();
     status.textContent = error.message;
     status.classList.add('error');
   }
 };
 const rooms = () => {
   if (busy) return;
   const d=dialog('Meet at the starting line.',`<p class="subtle">Choose a route and wait for its preview to be ready before hosting. Share the room code with a friend using this same server. Two drivers per race.</p><button class="primary" id="host-room">Create race room ↗</button><label class="field-label" for="join-code">OR JOIN A FRIEND</label><input id="join-code" maxlength="6" placeholder="6-character room code"><button class="primary" id="join-room">Join room →</button><p class="subtle" id="room-status" aria-live="polite"></p>`);
   const msg = d.querySelector('#room-status');
   const joinButton = d.querySelector('#join-room');
   roomHostButton = d.querySelector('#host-room');
   render();
   const enter = async host => {
     if (busy || (host && !preview.readyFor(start?.id, end?.id))) return;
     busy = true;
     joinButton.disabled = true;
     render();
     msg.textContent = 'Connecting…';
     const driver = { name: driveSession.name, color: driveSession.color };
     try {
       const data = host
         ? await preview.launch(start?.id, end?.id, createTrack, trackId =>
           api(base, '/api/rooms', { trackId, ...driver }))
         : await api(base, `/api/rooms/${encodeURIComponent(d.querySelector('input').value.trim().toUpperCase())}/join`, driver);
       driveSession.room = data;
       driveSession.mode = 'race';
       d.remove();
       resolve(data.trackId);
     } catch (error) {
       busy = false;
       joinButton.disabled = false;
       render();
       msg.textContent = error.message;
     }
   };
   roomHostButton.onclick = () => enter(true);
   joinButton.onclick = () => enter(false);
 };
 q('#room-open').onclick = q('#friends-nav').onclick = rooms;
 render();
}
