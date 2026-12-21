import * as THREE from "../vendor/three/three.module.min.js";
export class DrivingEffects {
  constructor(group) {
    this.dust = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      40,
    );
    // A soft disc at each wheel, aligned with the road and angled toward the chase camera.
    this.dust.material.forceSinglePass = true;
    this.dust.material.defines = { USE_UV: "" };
    this.dust.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <alphatest_fragment>",
        "diffuseColor.a *= 1.0-smoothstep(0.0,0.5,length(vUv-0.5));",
      );
    };
    this.sparks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.035, 0.035, 0.29),
      new THREE.MeshBasicMaterial({ color: 0xffcd62 }),
      18,
    );
    this.skids = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.18, 0.012, 1),
      new THREE.MeshBasicMaterial({ color: 0x101218, transparent: true, opacity: 0.28, depthWrite: false }),
      80,
    );
    for (const m of [this.dust, this.skids, this.sparks]) {
      m.userData.owned = true;
      m.frustumCulled = false;
      m.count = 0;
      group.add(m);
    }
    this.puffs = [];
    this.marks = [];
    this.last = 0;
    this.pose = new THREE.Object3D();
  }
  update(run, point, reduced, active) {
    const now = run.time,
      p = run.player,
      angle = point.heading + (p.headingError || 0);
    if (reduced || run.car?.hover) {
      this.dust.count = this.skids.count = this.sparks.count = 0;
      return;
    }
    if (run.impactAt >= 0 && this.hit !== run.impactAt) {
      this.hit = run.impactAt;
      this.origin = {
        x: point.x - Math.sin(angle) * run.impactSide,
        z: point.y + Math.cos(angle) * run.impactSide,
        angle,
      };
    }
    const t = now - this.hit;
    this.sparks.count = t >= 0 && t < 0.34 ? Math.min(18, Math.max(0, Math.ceil(run.impactPower * 18))) : 0;
    for (let i = 0; i < this.sparks.count; i++) {
      const a = this.origin.angle + Math.sin(i * 17) * 0.52,
        d = t * (4 + i * 0.72);
      this.pose.position.set(
        this.origin.x - Math.cos(a) * d,
        0.32 + t * (i % 6) - 6 * t * t,
        this.origin.z - Math.sin(a) * d,
      );
      this.pose.rotation.set(0, Math.PI / 2 - a, 0);
      this.pose.scale.setScalar(1 - t / 0.34);
      this.pose.updateMatrix();
      this.sparks.setMatrixAt(i, this.pose.matrix);
    }
    this.sparks.instanceMatrix.needsUpdate = true;
    if (active && now - this.last > 0.055 && p.speed > 8) {
      this.last = now;
      const x = point.x - Math.cos(angle) * 1.7,
        z = point.y - Math.sin(angle) * 1.7;
      if (Math.abs(p.x) > 0.92 || p.slipping || run.weather === "rain") {
        for (const side of [-1, 1]) {
          this.puffs.push({
            x: x - Math.sin(angle) * side * 0.74,
            z: z + Math.cos(angle) * side * 0.74,
            angle,
            t: now,
            dirt: Math.abs(p.x) > 0.92,
          });
          if (this.puffs.length > 40) this.puffs.shift();
        }
      }
      if (p.slipping && Math.abs(p.steering) > 0.25)
        for (const side of [-1, 1]) {
          this.marks.push({
            x: x - Math.sin(angle) * side * 0.75,
            z: z + Math.cos(angle) * side * 0.75,
            t: now,
            angle,
          });
          if (this.marks.length > 80) this.marks.shift();
        }
    }
    this.puffs = this.puffs.filter((p) => now - p.t < 1.2);
    this.dust.count = this.puffs.length;
    this.puffs.forEach((p, i) => {
      const age = now - p.t;
      this.pose.position.set(p.x, age * 0.6 + 0.2, p.z);
      this.pose.rotation.set(-1.06, -Math.PI / 2 - p.angle, 0, "YXZ");
      const radius = (0.36 + age * 1.7) * (1 - age / 1.2);
      this.pose.scale.set(radius, radius * 2.7, 1);
      this.pose.updateMatrix();
      this.dust.setMatrixAt(i, this.pose.matrix);
      this.dust.setColorAt(i, new THREE.Color(p.dirt ? 0xf5ba76 : 0xffffff));
    });
    this.marks = this.marks.filter((p) => now - p.t < 12);
    this.skids.count = this.marks.length;
    this.marks.forEach((p, i) => {
      this.pose.position.set(p.x, 0.055, p.z);
      this.pose.rotation.set(0, Math.PI / 2 - p.angle, 0);
      this.pose.scale.set(1, 1, 2.4);
      this.pose.updateMatrix();
      this.skids.setMatrixAt(i, this.pose.matrix);
    });
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
    this.dust.instanceMatrix.needsUpdate = this.skids.instanceMatrix.needsUpdate = true;
  }
}
