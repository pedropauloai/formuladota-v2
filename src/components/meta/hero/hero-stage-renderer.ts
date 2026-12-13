import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { isTinkerSceneProp } from "./hero-stage-policy";
import { configureReplayModelLoader } from "@/lib/dota/replay-3d/loader";

const modelUrl="/replay-3d-assets/models/v1/tinker.glbz";

function disposeModel(root:T.Object3D) {
  const materials=new Set<T.Material>(), textures=new Set<T.Texture>();
  root.traverse(node=>{
    const mesh=node as T.Mesh;
    if(!mesh.isMesh)return;
    mesh.geometry.dispose();
    for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]) materials.add(m);
    const skinned=node as T.SkinnedMesh;
    if(skinned.isSkinnedMesh)skinned.skeleton.dispose();
  });
  for(const m of materials){
    for(const v of Object.values(m)) if(v?.isTexture) textures.add(v);
    m.dispose();
  }
  for(const texture of textures)texture.dispose();
}

export interface HeroScene {
  turn(delta:number):void;
  reset():void;
  dispose():void;
}

export async function createTinkerScene(host:HTMLElement, signal:AbortSignal, onLost:()=>void):Promise<HeroScene> {
  const [res] = await Promise.all([fetch(modelUrl,{signal}), MeshoptDecoder.ready]);
  if(!res.ok)throw new Error("Modelo indisponível");
  let buffer=await res.arrayBuffer();
  const header=new Uint8Array(buffer);
  if(header[0]===0x1f&&header[1]===0x8b) {
    buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  configureReplayModelLoader(loader,T);
  const asset=await loader.parseAsync(buffer,"");
  if(signal.aborted){disposeModel(asset.scene);throw new DOMException("Abortado","AbortError")}

  let renderer:T.WebGLRenderer;
  try {
    renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  } catch(e) { disposeModel(asset.scene);throw e; }
  let frame=0,visible=true,stopped=false,ready=false,observer:ResizeObserver|undefined,visibility:IntersectionObserver|undefined;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const scene=new T.Scene(), actor=new T.Group(), camera=new T.PerspectiveCamera(30,1,0.1,50);
  const initialYaw=-0.36;
  let mixer:T.AnimationMixer|undefined;
  const canvas=renderer.domElement;

  const render=()=>{ if(!stopped && !signal.aborted && ready) renderer.render(scene,camera); };
  let last=0;
  const tick=(time:number)=>{
    frame=0;
    if(stopped||signal.aborted||!visible||document.hidden||reduced.matches||!mixer){last=0;return;}
    if(time-last>=29){
      mixer.update(last?Math.min((time-last)/1000,0.065):0);
      last=time;render();
    }
    frame=requestAnimationFrame(tick);
  };
  const schedule=()=>{
    if(stopped||!visible||document.hidden||reduced.matches||!mixer){cancelAnimationFrame(frame);frame=0;last=0;return;}
    if(!frame)frame=requestAnimationFrame(tick);
  };
  const dispose=()=>{
    if(stopped)return;
    stopped=true;cancelAnimationFrame(frame);
    observer?.disconnect();visibility?.disconnect();
    document.removeEventListener("visibilitychange",schedule);
    reduced.removeEventListener("change",schedule);
    signal.removeEventListener("abort",dispose);
    canvas.removeEventListener("webglcontextlost",lost);
    mixer?.stopAllAction();mixer?.uncacheRoot(asset.scene);
    disposeModel(asset.scene);renderer.renderLists.dispose();renderer.dispose();renderer.forceContextLoss();
    canvas.remove();
  };
  function lost(e:Event){ e.preventDefault();onLost();dispose(); }
  try{
    renderer.setClearColor(0x000000,0);
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.09;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    canvas.setAttribute("aria-hidden","true");
    canvas.addEventListener("webglcontextlost",lost);
    signal.addEventListener("abort",dispose,{once:true});
    scene.add(new T.HemisphereLight(0xc4f7f5,0x3d3022,2.1));
    const key=new T.DirectionalLight(0xffdfa9,2.4), rim=new T.DirectionalLight(0x6af9e7,2.05);
    key.position.set(-3,5,6);rim.position.set(4,2,-5);scene.add(key,rim);
    const bounce=new T.DirectionalLight(0x91b6ff,0.9);bounce.position.set(2,0.7,4);scene.add(bounce);
    asset.scene.updateMatrixWorld(true);
    const box=new T.Box3();
    asset.scene.traverse(node=>{
      if(!(node as T.Mesh).isMesh)return;
      if(isTinkerSceneProp(node.name)){node.visible=false;return;}
      box.expandByObject(node);
    });
    const size=box.getSize(new T.Vector3()), center=box.getCenter(new T.Vector3());
    if(box.isEmpty()||!Number.isFinite(size.y)||size.y<0.001)throw new Error("Modelo sem geometria");
    asset.scene.position.x-=center.x;asset.scene.position.y-=box.min.y;asset.scene.position.z-=center.z;
    actor.scale.setScalar(2.42/size.y);actor.rotation.y=initialYaw;actor.add(asset.scene);scene.add(actor);
    asset.scene.traverse(o=>{
      const m=(o as T.Mesh).material;
      for(const mat of (m ? Array.isArray(m)?m:[m] : [])){
        const standard=mat as T.MeshStandardMaterial;
        if(!standard.isMeshStandardMaterial)continue;
        if(standard.map){
          standard.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
          standard.emissive.set(0xf9f6ec);standard.emissiveMap=standard.map;standard.emissiveIntensity=0.08;
        }
        standard.metalness=Math.min(0.18,standard.metalness);standard.roughness=Math.max(0.56,standard.roughness);
      }
    });
    const idle=asset.animations.find(c=>c.name==="idle");
    if(idle){ mixer=new T.AnimationMixer(asset.scene);mixer.clipAction(idle).play();mixer.update(0); }
    const resize=()=>{
      const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
      camera.aspect=w/h;
      camera.position.set(0,1.55,Math.max(5.6,5.15/camera.aspect));
      camera.lookAt(0,1.24,0);camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);render();
    };
    host.appendChild(canvas);ready=true;resize();
    observer=new ResizeObserver(resize);observer.observe(host);
    visibility=new IntersectionObserver(([item])=>{visible=item?.isIntersecting??false;if(visible)render();schedule();},{rootMargin:"0px",threshold:0.01});
    visibility.observe(host);
    document.addEventListener("visibilitychange",schedule);
    reduced.addEventListener("change",schedule);
    schedule();
    return {turn(delta){actor.rotation.y+=delta;render();},reset(){actor.rotation.y=initialYaw;render();},dispose};
  } catch(e){dispose();throw e;}
}
