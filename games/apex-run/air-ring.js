// Local +X is the direction of travel. Keep the inner edge at the scoring radius.
export function buildAirRing(T, group, gate) {
  const r = gate.ring.radius, accent = gate.finish ? 0xffb51d : 0x24eaff;
  const band = (radius, thickness, color) => {
    const mesh = new T.Mesh(new T.TorusGeometry(radius, thickness, 10, 96),
      new T.MeshBasicMaterial({color, toneMapped:false}));
    mesh.rotation.y = Math.PI / 2;
    group.add(mesh);
  };
  band(r + .52, .49, 0x101c30);
  band(r + .12, .12, accent);
  band(r + .98, .1, accent);
  // One mesh for the illuminated sectors or two concentric rows of checks.
  const vertices = [], colors = [];
  const count = gate.finish ? 48 : 32;
  const point = (angle, radius, color) => {
    vertices.push(-.51, Math.sin(angle)*radius, Math.cos(angle)*radius);
    colors.push(color.r,color.g,color.b);
  };
  for (let i=0; i<count; i++) {
    for (let row=0; row<(gate.finish ? 2 : 1); row++) {
      if (!gate.finish && i%4 === 3) continue;
      const color = new T.Color(gate.finish ? ((i+row)%2 ? 0xffffff : 0x111728) : i%4 ? accent : 0xffffff);
      const a=i*2*Math.PI/count, b=(i+(gate.finish ? 1 : .84))*2*Math.PI/count;
      const width=gate.finish ? .32 : .48, inner=r+.22+row*width, outer=inner+width;
      point(a,inner,color); point(a,outer,color); point(b,outer,color);
      point(a,inner,color); point(b,outer,color); point(b,inner,color);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors,3));
  group.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})));
  group.userData.radius = r;
}
