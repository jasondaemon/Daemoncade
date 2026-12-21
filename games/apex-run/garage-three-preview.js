import {prizeCar} from "./field-car.js?v=2";
import {dressBody} from "./livery.js?v=1";
import {createRaceCarVisual,createStaticCarVisual} from "./car-visual-adapter.js?v=0.6.0-tour";

const FLOOR_Y=-.62;

export function groundPreview(THREE,root){
  // The static Formula asset has its origin at the tires, while the other
  // models pivot around the chassis. Measure actual vertices after scaling.
  const bounds=new THREE.Box3().setFromObject(root,true);
  if(!bounds.isEmpty())root.position.y+=FLOOR_Y-bounds.min.y;
}

export function createThreeGaragePreview({THREE,GLTFLoader,quality="high"}){
  let host,renderer,scene,camera,car,frame=0,reducedMotion=false,currentUrl=null,lastFrame=performance.now(),showroomTime=0;const cache=new Map();
  const loader=new GLTFLoader();
  function load(url){if(!cache.has(url))cache.set(url,loader.loadAsync(url));return cache.get(url)}
  function render(now=performance.now()){if(!renderer)return;const delta=Math.min(.05,Math.max(0,(now-lastFrame)/1000));lastFrame=now;if(car&&!reducedMotion){showroomTime+=delta;car.root.rotation.y+=delta*.22;if(car.setWheelState)for(let index=0;index<4;index++)car.setWheelState(index,{steering:index<2?Math.sin(showroomTime*.7)*.12:0,rotation:showroomTime*1.8})}renderer.render(scene,camera);frame=requestAnimationFrame(render)}
  function resize(width=host?.clientWidth||640,height=host?.clientHeight||360,dpr=globalThis.devicePixelRatio||1){if(!renderer)return;renderer.setPixelRatio(Math.min(dpr,quality==="high"?2:1.25));renderer.setSize(Math.max(1,width),Math.max(1,height),false);camera.aspect=Math.max(1,width)/Math.max(1,height);camera.updateProjectionMatrix();renderer.render(scene,camera)}
  return{
    async mount(element,options={}){host=element;reducedMotion=Boolean(options.reducedMotion);scene=new THREE.Scene();scene.background=new THREE.Color(0x09151a);camera=new THREE.PerspectiveCamera(35,1,.1,100);camera.position.set(6.2,2.8,6.2);camera.lookAt(0,.55,0);renderer=new THREE.WebGLRenderer({antialias:quality!=="low",alpha:false,powerPreference:"high-performance"});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=quality==="high";renderer.shadowMap.type=THREE.PCFShadowMap;host.querySelector(".silhouette")?.remove();host.prepend(renderer.domElement);scene.add(new THREE.HemisphereLight(0xbceeff,0x182125,2.3));const key=new THREE.DirectionalLight(0xffffff,3.2);key.position.set(5,8,4);key.castShadow=renderer.shadowMap.enabled;scene.add(key);const floor=new THREE.Mesh(new THREE.CircleGeometry(7,64),new THREE.MeshStandardMaterial({color:0x13262d,roughness:.76,metalness:.08}));floor.rotation.x=-Math.PI/2;floor.position.y=FLOOR_Y;floor.receiveShadow=true;scene.add(floor);resize();lastFrame=performance.now();if(!reducedMotion)frame=requestAnimationFrame(render)},
    async show({asset,palette,signal}){if(asset.status!=="ready"||!asset.url)return null;const field=asset.raceAdapter==="field",loaded=field?null:await load(asset.url);if(signal?.aborted)return null;car?.root.removeFromParent();car?.dispose();const authoredWheels=!field&&(Boolean(asset.raceProfile)||["WheelFrontL","WheelFrontR","WheelRearL","WheelRearR"].every(name=>loaded.scene.getObjectByName(name)));car=field?prizeCar(THREE,asset.prize):authoredWheels?createRaceCarVisual({THREE,sourceScene:loaded.scene,palette,targetLength:4.55,profile:asset.raceProfile}):createStaticCarVisual({THREE,sourceScene:loaded.scene,palette,targetLength:4.55});if(authoredWheels){
      let number=1;
      try{number=Math.min(99,Math.max(1,Math.round(Number(localStorage.getItem("apex-run:number"))||1)))}catch{}
      dressBody(THREE,car,palette,number,asset.raceProfile);
    }
    showroomTime=0;currentUrl=asset.url;scene.add(car.root);
    if(authoredWheels)for(let index=0;index<4;index++)car.setWheelState(index,{});
    car.root.rotation.y=-.45;
    groundPreview(THREE,car.root);
    host.dataset.previewLoaded=asset.url;delete host.dataset.previewError;resize();return{url:currentUrl,metrics:car.metrics}},
    resize,
    dispose(){cancelAnimationFrame(frame);car?.dispose();renderer?.dispose();renderer?.domElement?.remove();cache.clear();car=null;renderer=null;scene=null;camera=null;host=null;currentUrl=null},
  };
}
