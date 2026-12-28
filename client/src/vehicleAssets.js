import {SceneLoader,TransformNode,Material,PBRMaterial,Color3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import { ROAD_SURFACE_Y } from './sceneDimensions.js';
let assets;
export async function loadVehicleAssets(scene, root = '/models/car-concept/', model = 'CarConcept.gltf'){
 assets=await SceneLoader.LoadAssetContainerAsync(root,model,scene,undefined,'.gltf');
}
export function createDetailedVehicle(scene,{name='car',bodyColor=Color3.FromHexString('#c3d9cf'),alpha=1}={}){
 if(!assets)return null;
 const root=new TransformNode(name,scene);
 const copy=assets.instantiateModelsToScene(n=>`${name}_${n}`,alpha < 1,{doNotInstantiate:true});
 const pivot=new TransformNode(name+'_model',scene);pivot.parent=root;
 for(const n of copy.rootNodes)n.parent=pivot;
 for(const group of copy.animationGroups)group.stop();
 const meshes=pivot.getChildMeshes();
 const paint = new PBRMaterial(name + '_racePaint', scene);
 paint.albedoColor = bodyColor.toLinearSpace();
 paint.metallic = .12;
 paint.roughness = .42;
 for (const mesh of meshes) {
   mesh.isPickable = false;
   // The roof uses Paint 2, which dominates the chase camera. Share the
   // original trim and glass, and use one finish for both painted slots.
   const materialName = mesh.material?.name?.replace(name + '_', '') ?? '';
   if (/^Paint [12] /.test(materialName)) mesh.material = paint;
   if (alpha < 1 && mesh.material) {
     mesh.material.alpha = Math.min(mesh.material.alpha, alpha);
     mesh.material.transparencyMode = Material.MATERIAL_ALPHABLEND;
   }
 }
 // glTF has its own axis conversion. Determine orientation from the actual lamp geometry.
 const headlights=meshes.find(m=>m.name.includes('BodyHeadlights'));
 const taillights=meshes.find(m=>m.name.includes('BodyTaillights')&&!m.name.includes('Panels'));
 for(const m of meshes)m.computeWorldMatrix(true);
 if(headlights&&taillights&&headlights.getBoundingInfo().boundingBox.centerWorld.z<taillights.getBoundingInfo().boundingBox.centerWorld.z)pivot.rotation.y=Math.PI;
 for(const m of meshes)m.computeWorldMatrix(true);
 const bounds=pivot.getHierarchyBoundingVectors(true);const scale=4.55/(bounds.max.z-bounds.min.z);
 pivot.scaling.setAll(scale);pivot.position.set(-(bounds.min.x+bounds.max.x)/2*scale,ROAD_SURFACE_Y-bounds.min.y*scale,-(bounds.min.z+bounds.max.z)/2*scale);
 root.metadata={detailedVehicle:true,meshes};return root;
}
