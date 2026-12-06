import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeToonMat } from './toonStyle.js';

export function createPianoBench(pianoRoot, gradientMap) {
  const bench = new THREE.Group();
  bench.position.set(0, -4.2, 6.46);
  bench.scale.set(1.67, 1.72, 1.65);
  pianoRoot.add(bench);

  const ivory = makeToonMat('#fbf3e4', gradientMap, { transparent: true });
  const gold = makeToonMat('#d8ab5b', gradientMap, { transparent: true });
  const upholstery = makeToonMat('#dfbd98', gradientMap, { transparent: true });
  const materials = [ivory, gold, upholstery];

  const frame = new THREE.Mesh(new RoundedBoxGeometry(2.55, 0.22, 1.22, 2, 0.06), ivory);
  frame.position.y = 1.12;
  const trim = new THREE.Mesh(new RoundedBoxGeometry(2.57, 0.08, 1.24, 2, 0.04), gold);
  trim.position.y = 1.23;
  const cushion = new THREE.Mesh(new RoundedBoxGeometry(2.48, 0.24, 1.15, 3, 0.10), upholstery);
  cushion.position.y = 1.37;
  bench.add(frame, trim, cushion);

  const legGeometry = new THREE.CylinderGeometry(0.15, 0.095, 1.08, 8);
  const footGeometry = new THREE.CylinderGeometry(0.103, 0.096, 0.12, 8);
  for (const x of [-0.98, 0.98]) {
    for (const z of [-0.43, 0.43]) {
      const leg = new THREE.Mesh(legGeometry, ivory);
      leg.position.set(x, 0.55, z);
      const foot = new THREE.Mesh(footGeometry, gold);
      foot.position.set(x, 0.06, z);
      bench.add(leg, foot);
    }
  }

  let opacity = 1;
  return {
    update(dt, show) {
      const target = show ? 1 : 0;
      if (opacity === target) return;
      const change = Math.min(Math.abs(target - opacity), dt * 4);
      opacity += show ? change : -change;
      bench.visible = opacity > 0;
      for (const material of materials) material.opacity = opacity;
    }
  };
}
