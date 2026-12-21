// Sky follows the camera so stars keep their bearings over long crossings.
// The ribbons are sampled in direction space and stay continuous at north.
const sky = `
uniform vec3 horizon, top, ground, sunDirection;
uniform float night;
varying vec3 ray;
void main() {
  vec3 d = normalize(ray);
  float h = max(0.,d.y);
  vec3 c = mix(horizon,top,smoothstep(0.,.62,h));
  float alignment = max(dot(d,sunDirection),0.);
  if(night > .5){
    vec2 p=d.xz/(1.+h);
    float bend=.24+.08*sin(7.*p.x+3.*p.y)+.044*sin(12.*p.y-9.*p.x);
    float band=h-bend;
    float curtain=smoothstep(-.024,.014,band)*exp(-max(band,0.)*11.);
    float folds=.66+.2*sin(86.*p.x+58.*p.y)+.14*sin(150.*p.x-88.*p.y);
    c+=mix(vec3(.03,.58,.46),vec3(.35,.14,.7),smoothstep(-.04,.12,band))*curtain*folds;
    vec2 uv=p*104.;
    vec3 rnd=fract(floor(uv).xyx*vec3(.1031,.1030,.0973));
    rnd+=dot(rnd,rnd.yzx+33.33);
    float intensity=fract((rnd.x+rnd.y)*rnd.z);
    float r=length(fract(uv)-.5);
    float star=(1.-smoothstep(.025,.085+min(.18,fwidth(r)),r))*smoothstep(.942,1.,intensity);
    c+=vec3(.73,.85,1.)*(star*smoothstep(.05,.22,h)+pow(alignment,120.)*.2);
  }else{
    c+=vec3(.42,.18,.07)*pow(alignment,8.);
    float w=h+.009*sin(d.x*11.+d.z*4.)+.004*cos(21.*d.z);
    float streaks=smoothstep(.62,1.,sin(49.*w)+.25*cos(105.*w));
    c+=vec3(.14,.07,.05)*streaks*(.55+.45*sin(13.*d.x+5.*d.z))*smoothstep(.0,.14,h)*(1.-smoothstep(.22,.47,h));
  }
  c=mix(c,vec3(1.,.94,.82),smoothstep(.99935,.99952,alignment));
  gl_FragColor=vec4(mix(ground,c,smoothstep(-.14,.02,d.y)),1.);
}`;

export function tourSky(T,scene,event){
  const night=event.tier===3;
  const dusk=['tour-5','tour-10','tour-11','tour-15','tour-21'].includes(event.id);
  if(!night&&!dusk)return;
  scene.traverse(m=>{
    if(m.isDirectionalLight)m.color.set(night?0xbecaff:0xffdfbc);
    const u=m.material?.uniforms;
    if(!u?.top || !u.horizon || !u.sunDirection || !u.ground)return;
    u.top.value.set(night?0x101334:0x4357a2);
    u.horizon.value.set(night?0x9655bd:0xffba73);
    u.ground.value.set(night?0x313168:0xcb716c);
    u.night={value:Number(night)};
    m.material.vertexShader=`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;}`;
    m.material.fragmentShader=sky;
    m.material.needsUpdate=true;
  });
  scene.fog=new T.FogExp2(night?0x394671:0xefaaa1,night?.00145:.00084);
}
