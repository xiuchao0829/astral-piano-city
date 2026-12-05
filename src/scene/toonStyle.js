import * as THREE from 'three';

/**
 * 创建 3 阶硬边界 Cel Shading 纹理
 */
export function createToonGradientMap(steps = [115, 200, 255]) {
  const data = new Uint8Array(steps.length * 4);
  for (let i = 0; i < steps.length; i++) {
    const v = steps[i];
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 快捷创建带绘本轮廓参数的 MeshToonMaterial
 */
export function makeToonMat(color, gradientMap, opts = {}) {
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide
  });

  if (opts.noOutline || opts.transparent) {
    mat.userData.outlineParameters = { visible: false };
  } else {
    mat.userData.outlineParameters = {
      thickness: opts.outlineThickness ?? 0.0042,
      color: opts.outlineColor ?? [0.15, 0.11, 0.2],
      alpha: opts.outlineAlpha ?? 0.88,
      visible: true
    };
  }
  return mat;
}
