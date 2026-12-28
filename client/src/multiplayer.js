import { Color3 } from '@babylonjs/core';
import { createCarMesh } from './carMesh.js';
import { roomPaint } from './roomPaint.js';
import { api, driveSession } from './routePicker.js';
import { sampleRemoteMotion, updateRemoteMotion } from './multiplayerMotion.js';
import { opponentUpdatesAreStale, startRoomPolling } from './roomPolling.js';
export class Multiplayer {
 constructor(base,scene){this.base=base;this.room=driveSession.room;this.opponents=new Map();this.motion=new Map();this.scene=scene;this.started=!this.room;this.latest=null;this.finished=null;this.busy=false;this.banner=document.createElement('div');this.banner.className='race-banner';this.banner.hidden=true;document.body.append(this.banner);this.offset=0;this.error='';}
 connect(initialState) {
   if (!this.room) return;
   this.latest = initialState;
   startRoomPolling(() => this.sync());
 }
 async sync(){if(this.busy||!this.room)return;this.busy=true;try{const d=await api(this.base,`/api/rooms/${this.room.code}/sync`,{token:this.room.token,ready:true,state:this.latest,finished:this.finished});const now=Date.now();this.offset=d.serverNow-now;this.data=d;this.lastSuccess=now;this.error='';for(const p of d.players){if(p.id===this.room.playerId)continue;let mesh=this.opponents.get(p.id);if(!mesh){mesh=createCarMesh(this.scene,{name:'opponent-'+p.id,bodyColor:Color3.FromHexString(roomPaint(d.players,p.id))});mesh.setEnabled(false);this.opponents.set(p.id,mesh)}if(p.state){mesh.setEnabled(true);this.motion.set(p.id,updateRemoteMotion(this.motion.get(p.id),p.state,now))}}}catch(e){this.error=e.message}finally{this.busy=false}}
 racerPoses() {
   return Array.from(this.opponents.values()).filter(mesh => mesh.isEnabled()).map(mesh => ({
     x: mesh.position.x, z: mesh.position.z, rot: mesh.rotation.y * 180 / Math.PI,
   }));
 }
 update(state){if(!this.room)return;this.latest=state;const now=Date.now();for(const[id,mesh]of this.opponents){const pose=sampleRemoteMotion(this.motion.get(id),now);if(pose){mesh.position.set(pose.x,0,pose.z);mesh.rotation.y=pose.rot*Math.PI/180}}const start=this.data?.startAt;this.started=!!start&&now+this.offset>=start;this.banner.hidden=this.started&&!this.finished&&!this.error;if(!this.started){this.banner.hidden=false;this.banner.textContent=this.error?`Connection lost · ${this.error}`:start?`Race starts in ${Math.max(1,Math.ceil((start-now-this.offset)/1000))}`:`Room ${this.room.code} · Waiting for your friend to load…`}
 if(opponentUpdatesAreStale(this.data,this.room.playerId)&&this.started&&!this.finished){this.banner.hidden=false;this.banner.textContent='Waiting for your friend’s updates…'}
 if(this.error){this.banner.hidden=false;this.banner.textContent='Connection lost. Trying to reconnect…'}
 if(this.finished&&this.data){this.banner.hidden=false;const players=this.data.players;if(players.every(p=>p.finished!==null)){const sorted=[...players].sort((a,b)=>a.finished-b.finished);this.banner.replaceChildren();const title=document.createElement('div');title.textContent=sorted[0].finished===sorted[1].finished?'A tie!':`${sorted[0].name} wins`;this.banner.append(title);for(const p of sorted){const row=document.createElement('p');row.style.fontSize='18px';row.textContent=`${p.name} · ${p.finished.toFixed(2)}s including penalties`;this.banner.append(row)}}else this.banner.textContent=`Finished · ${this.finished.toFixed(2)}s · waiting for your friend…`}
 }
}
