import * as T from "../vendor/three/three.module.min.js";
import { trackPoint } from "./world-track.js?v=39";

// A single indexed figure shared by the stands. Each ring describes height,
// half-width, half-depth and fore/aft offset. Positive Z faces the track.
function figure() {
  const position = [],
    indices = [],
    colors = [],
    parts = [];
  const skin = 1,
    shirt = 2,
    hair = 3,
    cap = 4;
  function shape(x, material, rings, n = 6, arm = 0) {
    const tint = new T.Color(material > 4 ? material : 0xffffff);
    const start = position.length / 3;
    for (const [j, [y, w, d, z = 0]] of rings.entries()) {
      for (let k = 0; k < n; k++) {
        const a = (k * 2 * Math.PI) / n;
        position.push(x + w * Math.sin(a), y, z + d * Math.cos(a));
        const shade = (0.76 + 0.17 * Math.cos(a) + 0.07 * Math.sin(a)) * (j === 0 ? 0.68 : 1);
        colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
        parts.push(material > 4 ? 0 : material, arm);
        if (j) {
          const i = start + j * n + k,
            b = start + j * n + ((k + 1) % n);
          indices.push(i - n, b - n, i, b - n, b, i);
        }
      }
    }
    const last = start + n * (rings.length - 1);
    for (let i = 1; i < n - 1; i++)
      indices.push(start, start + i + 1, start + i, last, last + i, last + i + 1);
  }
  for (const side of [-1, 1]) {
    const x = side * 0.105;
    shape(
      x,
      0xf5f1df,
      [
        [0, 0.084, 0.15, 0.042],
        [0.089, 0.076, 0.115, 0.03],
      ],
      5,
    );
    shape(
      x,
      0x243453,
      [
        [0.075, 0.068, 0.075],
        [0.45, 0.081, 0.092, 0.035],
        [0.78, 0.086, 0.098],
      ],
      5,
    );
    // Short sleeves and bent forearms pivot from the shoulder.
    shape(
      side * 0.235,
      shirt,
      [
        [1.18, 0.09, 0.104],
        [1.33, 0.083, 0.085, 0.03],
        [1.43, 0.072, 0.079, 0.065],
      ],
      6,
      side,
    );
    shape(
      side * 0.235,
      skin,
      [
        [1.4, 0.06, 0.062, 0.06],
        [1.53, 0.058, 0.062, 0.11],
        [1.77, 0.042, 0.047, 0.063],
      ],
      5,
      side,
    );
    shape(
      side * 0.235,
      skin,
      [
        [1.755, 0.046, 0.05, 0.065],
        [1.84, 0.066, 0.047, 0.058],
        [1.91, 0.046, 0.035, 0.05],
      ],
      6,
      side,
    );
    shape(
      side * 0.235,
      0xfff9dc,
      [
        [1.705, 0.051, 0.05, 0.075],
        [1.752, 0.049, 0.05, 0.067],
      ],
      5,
      side,
    );
  }
  shape(
    0,
    shirt,
    [
      [0.74, 0.22, 0.165],
      [0.99, 0.193, 0.138],
      [1.22, 0.253, 0.165],
      [1.3, 0.173, 0.13],
    ],
    8,
  );
  shape(
    0,
    0xfff9df,
    [
      [1.07, 0.22, 0.156],
      [1.115, 0.232, 0.163],
    ],
    8,
  );
  shape(
    0,
    skin,
    [
      [1.29, 0.083, 0.091],
      [1.39, 0.085, 0.092],
    ],
    6,
  );
  shape(
    0,
    skin,
    [
      [1.34, 0.078, 0.098, 0.038],
      [1.437, 0.154, 0.153, 0.012],
      [1.59, 0.167, 0.155],
      [1.69, 0.12, 0.115],
    ],
    10,
  );
  shape(
    0,
    hair,
    [
      [1.52, 0.17, 0.142, -0.044],
      [1.61, 0.181, 0.182],
      [1.69, 0.158, 0.151],
      [1.735, 0.089, 0.096],
    ],
    10,
  );
  for (const side of [-1, 1]) {
    shape(
      0.061 * side,
      0x1c1622,
      [
        [1.467, 0.018, 0.018, 0.156],
        [1.51, 0.019, 0.017, 0.156],
      ],
      5,
    );
    shape(
      0.152 * side,
      skin,
      [
        [1.427, 0.03, 0.036],
        [1.506, 0.033, 0.034],
      ],
      5,
    );
  }
  shape(
    0,
    0x521e21,
    [
      [1.385, 0.03, 0.013, 0.165],
      [1.417, 0.055, 0.017, 0.166],
    ],
    6,
  );
  shape(
    0,
    0xfffbf2,
    [
      [1.41, 0.043, 0.01, 0.178],
      [1.42, 0.053, 0.01, 0.178],
    ],
    6,
  );
  shape(
    0,
    cap,
    [
      [1.597, 0.196, 0.196],
      [1.71, 0.174, 0.176],
      [1.78, 0.089, 0.097],
    ],
    8,
  );
  shape(
    0,
    cap,
    [
      [1.597, 0.168, 0.138, 0.143],
      [1.624, 0.17, 0.14, 0.143],
    ],
    8,
  );
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  for (const [key, data, size] of [
    ["position", position, 3],
    ["color", colors, 3],
    ["part", parts, 2],
  ])
    geometry.setAttribute(key, new T.Float32BufferAttribute(data, size));
  return geometry;
}

export function grandstands(group, track) {
  const geometry = figure(),
    material = new T.MeshBasicMaterial({ vertexColors: true });
  const clock = { value: 0 };
  // Skinning stays on the GPU. A frozen clock keeps the same range of poses.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.cheerTime = clock;
    shader.vertexShader =
      `
      attribute vec2 part;
      attribute vec3 shirtColor,skinColor,hairColor;
      attribute vec4 fan;
      uniform float cheerTime;
    ` +
      shader.vertexShader
        .replace(
          "#include <color_vertex>",
          `
      #include <color_vertex>
      if(part.x==1.)vColor.rgb*=skinColor;
      if(part.x==2.||part.x==4.)vColor.rgb*=shirtColor;
      if(part.x==3.)vColor.rgb*=hairColor;
    `,
        )
        .replace(
          "#include <begin_vertex>",
          `
      #include <begin_vertex>
      float beat=cheerTime*fan.y+fan.x;
      if(part.x==4.&&fan.w<.65)transformed=vec3(0.,1.63,0.);
      if(part.y!=0.){
        vec3 shoulder=vec3(part.y*.225,1.25,0.);
        vec3 v=transformed-shoulder;
        bool raised=fan.w>.78||(fan.w>.22&&part.y*sign(fan.x-3.14)>0.);
        float lift=raised?.28+.22*cos(beat*1.3):2.77+.16*sin(beat);
        float wave=raised?.22*sin(beat*1.6+part.y)-part.y*.07:-part.y*.085;
        v.yz=mat2(cos(lift),sin(lift),-sin(lift),cos(lift))*v.yz;
        v.xy=mat2(cos(wave),sin(wave),-sin(wave),cos(wave))*v.xy;
        transformed=v+shoulder;
      }
      float jump=fract(beat*.159155);
      float flight=clamp((jump-.13)/.49,0.,1.);
      float crouch=max(0.,1.-abs(jump-.085)/.085)+max(0.,1.-abs(jump-.66)/.08);
      transformed.y+=fan.z*(4.*flight*(1.-flight)-.3*crouch*clamp(position.y/.88,0.,1.));
      transformed.x+=.023*sin(beat)*position.y;
    `,
        );
  };
  const fans = new T.InstancedMesh(geometry, material, 240);
  const shirtColor = [],
    skinColor = [],
    hairColor = [],
    fan = [];
  let seed = 1973;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function choose(out, colors) {
    new T.Color(colors[Math.floor(random() * colors.length)]).toArray(out, out.length);
  }
  const pose = new T.Object3D();
  let i = 0;
  for (const side of [-1, 1])
    for (let row = 0; row < 4; row++)
      for (let seat = 0; seat < 30; seat++) {
        const p = trackPoint(track, 10 + seat + (row % 2) * 0.4, (13 + row) * side);
        pose.position.set(p.x, 1 + row * 0.68, p.y);
        pose.rotation.y = -p.heading + (side > 0 ? Math.PI : 0) + side * (0.34 + random() * 0.57);
        pose.scale.setScalar(0.78 + random() * 0.24);
        pose.updateMatrix();
        fans.setMatrixAt(i++, pose.matrix);
        choose(shirtColor, [0xff4023, 0x00aeec, 0xffbd26, 0x9974ef, 0xfff5dc, 0x09c39c, 0xec286a, 0x263954]);
        choose(skinColor, [0xffc79d, 0xf3ac78, 0xc37b51, 0x8b4e36, 0x683d32]);
        choose(hairColor, [0x2b1c18, 0x572e20, 0x201921, 0xe3a849, 0xb84a1d]);
        fan.push(
          random() * Math.PI * 2,
          4 + random() * 2.4,
          random() < 0.36 ? 0.16 + random() * 0.16 : 0,
          random(),
        );
      }
  for (const [key, data, size] of [
    ["shirtColor", shirtColor, 3],
    ["skinColor", skinColor, 3],
    ["hairColor", hairColor, 3],
    ["fan", fan, 4],
  ])
    geometry.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(data), size));
  fans.name = "Grandstand fans";
  fans.userData.owned = true;
  group.add(fans);
  return (run, reduced) => {
    const s = run.player.z % run.route.length;
    fans.visible = s < 90 || s > run.route.length - 150;
    clock.value = reduced ? 0 : run.time - run.countdown;
  };
}
