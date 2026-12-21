export function naturalLightingProfile(trackId="summit-circuit"){
  if(trackId==="alpine-sprint")return Object.freeze({exposure:.88,hemisphere:1.05,sun:2.35,rim:.18});
  return Object.freeze({exposure:.96,hemisphere:1.45,sun:3,rim:.8});
}

// Grass is a collision slab only. The terrain mesh supplies the ground skin.
export function renderTrackBox(trackId,box){
  return box.surface!=="grass";
}
