import {titles} from "./championship.js?v=2";
import {fullTour} from "./tour.js?v=8";
import {ACHIEVEMENTS,CAR_CATALOG,achievementUnlocked,carAssetReady,carUnlocked,cosmeticUnlocked,resolveSelection} from "./car-catalog.js?v=0.6.0-tour12";
import {achievementProgress,createGarageState,garageCompatibility,migrateGarage,saveGarage,selectGarageItem} from "./garage-progression.js?v=0.6.0-tour12";
import {GaragePreviewHost} from "./garage-preview-contract.js?v=0.6.0-tour";
import {createThreeGaragePreview} from "./garage-three-preview.js?v=0.6.0-tour12";
import {createGarageStorage} from "./garage-storage.js?v=0.6.0-tour";
import {resolveTrack} from "./track-catalog.js?v=0.6.0-tour9";
import {carryDevelopmentRoster,developmentRosterAccess} from "./development-roster.js?v=0.6.0-tour";
import * as THREE from "../vendor/three/three.module.min.js";
import {GLTFLoader} from "../vendor/three/addons/loaders/GLTFLoader.js";

const $=id=>document.getElementById(id),storage=createGarageStorage(),access={...developmentRosterAccess(),cupsWon:titles(fullTour,storage).length},preview=new GaragePreviewHost(createThreeGaragePreview({THREE,GLTFLoader}));let state=migrateGarage(storage).state,viewCar=resolveSelection(state,access).car,viewCosmetic=resolveSelection(state,access).cosmetic;
const query=new URLSearchParams(location.search),returnPage=query.get("return")==="test.html"&&storage.isIsolated?"test.html":"./",returnUrl=new URL(returnPage,location.href),returnTrack=resolveTrack(query.get("track"));if(query.has("track"))returnUrl.searchParams.set("track",returnTrack.id);if(storage.isIsolated){returnUrl.searchParams.set("testStorage",query.get("testStorage"));if(returnPage==="test.html")returnUrl.searchParams.set("qaDrive","1")}carryDevelopmentRoster(returnUrl,access);document.querySelector("header a").href=returnUrl.href;if(access.development)document.querySelector("header p").textContent="Development roster enabled. Achievement progress is still recorded, but every prepared car and livery is selectable.";
const prizePreview=CAR_CATALOG.find(c=>c.cupTarget&&c.id===query.get("prize"));
if(prizePreview){
  viewCar=prizePreview;viewCosmetic=viewCar.cosmetics[0];
  returnUrl.searchParams.set("cups","1");document.querySelector("header a").href=returnUrl.href;
  document.querySelector("header a").textContent="Return to cups";
}
function carLock(car){
  if(!car.cupTarget)return lockCopy(car.unlock);
  if(access.cupsWon>=car.cupTarget)return "CUP REWARD · UNLOCKED";
  return access.development?"DEVELOPMENT ACCESS":access.cupsWon+" / "+car.cupTarget+" CUPS WON";
}
await preview.mount($("garage-preview"),{reducedMotion:matchMedia("(prefers-reduced-motion: reduce)").matches});
const announce=text=>{$("garage-status").textContent="";requestAnimationFrame(()=>$("garage-status").textContent=text)};
function lockCopy(unlock){if(!unlock)return"AVAILABLE";const achievement=ACHIEVEMENTS.find(item=>item.id===unlock);return achievementUnlocked(state,unlock)?"UNLOCKED":access.development?"DEVELOPMENT ACCESS":`LOCKED · ${achievement?.name||unlock}`}
function keyboardBrowse(event,buttons){if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;event.preventDefault();const current=buttons.indexOf(event.currentTarget),next=event.key==="Home"?0:event.key==="End"?buttons.length-1:(current+(event.key==="ArrowRight"?1:-1)+buttons.length)%buttons.length;buttons[next].focus();buttons[next].click()}
function cardButton(label,pressed,onClick){const button=document.createElement("button");button.type="button";button.className="card";button.setAttribute("aria-pressed",String(pressed));button.setAttribute("aria-label",label);button.addEventListener("click",onClick);return button}
function appendCard(host,button){const item=document.createElement("li");item.append(button);host.append(item)}
function renderCars(){const host=$("cars"),buttons=[];host.replaceChildren();for(const car of CAR_CATALOG.filter(carAssetReady)){const button=cardButton(`${car.name}. ${car.description}`,car.id===viewCar.id,()=>{viewCar=car;viewCosmetic=car.cosmetics.find(item=>cosmeticUnlocked(state,item,access))||null;render()});button.innerHTML=`<span class="eyebrow">${car.category}</span><strong>${car.name}</strong><p>${car.description}</p><span class="lock">${carLock(car)}</span>`;appendCard(host,button);buttons.push(button)}buttons.forEach(button=>button.addEventListener("keydown",event=>keyboardBrowse(event,buttons)))}
function renderLiveries(){const host=$("liveries"),buttons=[];host.replaceChildren();if(!viewCar.cosmetics.length){const item=document.createElement("li");item.textContent="No selectable liveries until this licensed asset is prepared.";host.append(item);return}for(const cosmetic of viewCar.cosmetics){const button=cardButton(`${cosmetic.name}. ${cosmetic.description}`,cosmetic.id===viewCosmetic?.id,()=>{viewCosmetic=cosmetic;render()});button.style.setProperty("--one",cosmetic.palette.primary);button.style.setProperty("--two",cosmetic.palette.secondary);button.style.setProperty("--three",cosmetic.palette.accent);button.innerHTML=`<span class="swatch"></span><strong>${cosmetic.name}</strong><p>${cosmetic.description}</p><span class="lock">${viewCar.cupTarget?carLock(viewCar):lockCopy(cosmetic.unlock)}</span>`;appendCard(host,button);buttons.push(button)}buttons.forEach(button=>button.addEventListener("keydown",event=>keyboardBrowse(event,buttons)))}
function renderAchievements(){const host=$("achievement-list");host.replaceChildren();for(const achievement of ACHIEVEMENTS){const progress=achievementProgress(state,achievement.id),item=document.createElement("article");item.className=`achievement${progress.complete?" complete":""}`;item.innerHTML=`<div><strong>${achievement.name}</strong><p>${achievement.description}</p></div><div><progress max="${progress.target}" value="${progress.value}" aria-label="${achievement.name}: ${progress.value} of ${progress.target}"></progress><small>${progress.complete?"COMPLETE":`${progress.value} / ${progress.target}`}</small></div>`;host.append(item)}}
async function render(){renderCars();renderLiveries();renderAchievements();$("selected-category").textContent=viewCar.category;$("selected-name").textContent=viewCar.name;$("selected-description").textContent=viewCosmetic?`${viewCar.description} Selected livery: ${viewCosmetic.name}.`:viewCar.description;$("selected-license").textContent=viewCar.asset.status==="ready"?`${viewCar.asset.license} · ${viewCar.asset.credit}`:"Asset pending license-safe preparation; preview only.";$("preview-note").textContent=viewCar.asset.status==="ready"?"3D VEHICLE PREVIEW":"LOCKED PREVIEW · NO ASSET LOADED";const compatible=garageCompatibility(state).compatible,equipped=resolveSelection(state,access),canEquip=compatible&&carUnlocked(state,viewCar,access)&&cosmeticUnlocked(state,viewCosmetic,access),isEquipped=equipped.car.id===viewCar.id&&equipped.cosmetic.id===viewCosmetic?.id;$("equip").disabled=!canEquip||isEquipped;$("equip").textContent=!compatible?"Newer save detected":isEquipped?"Equipped":canEquip?"Equip":"Locked";$("reset-garage").disabled=!compatible;try{await preview.show({car:viewCar,cosmetic:viewCosmetic})}catch(error){$("garage-preview").dataset.previewError=error?.message||"preview failed";$("preview-note").textContent="3D PREVIEW UNAVAILABLE";announce("The 3D vehicle preview could not be loaded.")}}
$("equip").addEventListener("click",()=>{const result=selectGarageItem(state,{carId:viewCar.id,cosmeticId:viewCosmetic?.id},access);state=result.state;if(result.selected){const saved=saveGarage(storage,state);announce(saved?`${viewCar.name}, ${viewCosmetic.name} equipped.`:"Equipped for this session; storage is unavailable.")}render()});
const resetDialog=$("reset-confirm");$("reset-garage").addEventListener("click",()=>{resetDialog.showModal();$("reset-cancel").focus()});$("reset-cancel").addEventListener("click",()=>resetDialog.close());$("reset-apply").addEventListener("click",()=>{const next=createGarageState();next.meta.legacyMigrationComplete=true;if(!saveGarage(storage,next)){resetDialog.close();announce("Garage reset failed because storage is unavailable. Progress was not changed.");return}state=next;viewCar=resolveSelection(state,access).car;viewCosmetic=resolveSelection(state,access).cosmetic;resetDialog.close();announce("Garage progress reset. Race records were preserved.");render()});
addEventListener("beforeunload",()=>preview.dispose());await render();

const numberField=$("number");
if(numberField){
 try{numberField.value=localStorage.getItem("apex-run:number")||"1"}catch{}
 numberField.onchange=()=>{
  numberField.value=Math.max(1,Math.min(99,Math.round(+numberField.value||1)));
  try{localStorage.setItem("apex-run:number",numberField.value)}catch{announce("Unable to save number")}
 }
}
