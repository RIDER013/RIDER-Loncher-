/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { OutfitThemeId } from '../types';

export interface OutfitAttachmentBoneRefs {
  pelvis: THREE.Object3D | null;
  lowerSpine: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  leftForeArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  rightForeArm: THREE.Object3D | null;
  leftThigh: THREE.Object3D | null;
  rightThigh: THREE.Object3D | null;
}

interface DynamicClothMesh {
  mesh: THREE.Mesh;
  basePositions: Float32Array;
  phaseOffset: number;
  amplitude: number;
  speed: number;
}

export interface OutfitAttachmentRig {
  crimsonGroups: THREE.Group[];
  clothMeshes: DynamicClothMesh[];
  weights: {
    crimson: number;
  };
  update: (activeOutfit: OutfitThemeId, elapsedSec: number, delta: number) => void;
}

const _tmpRootQuat = new THREE.Quaternion();
const _tmpBoneQuat = new THREE.Quaternion();

/**
 * Creates a child Group mounted on `bone` whose local axes match Maya's character rest frame:
 * +X = Maya's Left, +Y = Up, +Z = Forward (toward viewer), -Z = Back.
 * Must be called while the model is in its rest/bind pose (before AnimationMixer advances).
 */
function createCharSpaceMount(
  bone: THREE.Object3D,
  modelRoot: THREE.Object3D,
  name: string
): THREE.Group {
  modelRoot.updateMatrixWorld(true);
  modelRoot.getWorldQuaternion(_tmpRootQuat);
  bone.getWorldQuaternion(_tmpBoneQuat);

  const mount = new THREE.Group();
  mount.name = name;
  mount.quaternion.copy(_tmpBoneQuat).invert().multiply(_tmpRootQuat);
  bone.add(mount);
  return mount;
}

/**
 * Builds a high-resolution curved cloth strip/cape BufferGeometry with natural folds
 * and stores its rest vertex positions for smooth wind-wave animation.
 */
function createDrapedClothGeometry(options: {
  topWidth: number;
  bottomWidth: number;
  length: number;
  widthSegments: number;
  heightSegments: number;
  archDepth: number;
  backFlare: number;
  pleatCount: number;
  pleatDepth: number;
  goldHemStart?: number;
}): { geometry: THREE.BufferGeometry; basePositions: Float32Array } {
  const {
    topWidth,
    bottomWidth,
    length,
    widthSegments,
    heightSegments,
    archDepth,
    backFlare,
    pleatCount,
    pleatDepth,
    goldHemStart,
  } = options;

  const cols = widthSegments + 1;
  const rows = heightSegments + 1;
  const vertexCount = cols * rows;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = goldHemStart !== undefined ? new Float32Array(vertexCount * 3) : null;

  const baseColor = new THREE.Color(0x6e091d);
  const trimColor = new THREE.Color(0xf6c94c);

  let ptr = 0;
  let uvPtr = 0;
  let colPtr = 0;

  for (let iy = 0; iy < rows; iy++) {
    const v = iy / heightSegments;
    const halfW = THREE.MathUtils.lerp(topWidth * 0.5, bottomWidth * 0.5, Math.pow(v, 0.85));
    const y = -v * length;

    for (let ix = 0; ix < cols; ix++) {
      const u = ix / widthSegments;
      const s = (u - 0.5) * 2;

      const x = s * halfW;
      const shoulderWrap = (1 - s * s) * archDepth * (1 - v * 0.45);
      const flareZ = -v * backFlare - Math.pow(v, 1.8) * 0.09;
      const pleat = Math.cos(s * Math.PI * pleatCount) * pleatDepth * Math.pow(v, 0.9);
      const z = -shoulderWrap + flareZ + pleat;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;

      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;

      if (colors && goldHemStart !== undefined) {
        const isEdge = u < 0.06 || u > 0.94 || v > goldHemStart;
        const c = isEdge ? trimColor : baseColor;
        colors[colPtr++] = c.r;
        colors[colPtr++] = c.g;
        colors[colPtr++] = c.b;
      }
    }
  }

  const indices: number[] = [];
  for (let iy = 0; iy < heightSegments; iy++) {
    for (let ix = 0; ix < widthSegments; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return { geometry, basePositions: new Float32Array(positions) };
}

function enableShadows(group: THREE.Object3D) {
  group.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
    }
  });
}

/**
 * Builds and attaches the Royal Crimson 3D clothing geometry kit onto Maya's skeleton bones:
 * Draped royal velvet cape/cloak with gold hem + ornate standing golden royal collar & clasps.
 */
export function buildOutfitAttachments(
  modelRoot: THREE.Object3D,
  bones: OutfitAttachmentBoneRefs,
  initialOutfit: OutfitThemeId
): OutfitAttachmentRig {
  const crimsonGroups: THREE.Group[] = [];
  const clothMeshes: DynamicClothMesh[] = [];

  const royalGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf7c948,
    roughness: 0.2,
    metalness: 0.94,
    envMapIntensity: 2.0,
  });
  const royalRubyMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.25,
    envMapIntensity: 2.1,
  });
  const royalCapeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.1,
    side: THREE.DoubleSide,
    envMapIntensity: 1.2,
  });
  const royalVelvetInnerMat = new THREE.MeshStandardMaterial({
    color: 0x6a091b,
    roughness: 0.76,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  // ROYAL CRIMSON KIT: Draped Royal Velvet Cape/Cloak + Ornate Golden Collar
  if (bones.spine) {
    const royalMount = createCharSpaceMount(bones.spine, modelRoot, 'RoyalCrimsonMount');
    const royalGroup = new THREE.Group();

    const collarGroup = new THREE.Group();
    collarGroup.position.set(0, 0.115, -0.022);

    const collarProfile = [
      new THREE.Vector2(0.088, 0.0),
      new THREE.Vector2(0.116, 0.048),
      new THREE.Vector2(0.148, 0.115),
      new THREE.Vector2(0.158, 0.158),
    ];
    const collarVelvetGeo = new THREE.LatheGeometry(
      collarProfile,
      24,
      Math.PI * 0.68,
      Math.PI * 1.64
    );
    const collarVelvet = new THREE.Mesh(collarVelvetGeo, royalVelvetInnerMat);
    collarGroup.add(collarVelvet);

    const rimArcPoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const angle = Math.PI * 0.68 + t * Math.PI * 1.64;
      const archLift = Math.sin(t * Math.PI) * 0.026;
      rimArcPoints.push(
        new THREE.Vector3(Math.sin(angle) * 0.158, 0.158 + archLift, Math.cos(angle) * 0.158)
      );
    }
    const goldRim = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimArcPoints), 28, 0.011, 8, false),
      royalGoldMat
    );
    collarGroup.add(goldRim);

    const gorgetGeo = new THREE.TorusGeometry(0.108, 0.014, 10, 28);
    gorgetGeo.rotateX(Math.PI / 2);
    gorgetGeo.scale(1.18, 1.0, 0.96);
    const gorget = new THREE.Mesh(gorgetGeo, royalGoldMat);
    gorget.position.set(0, 0.008, 0.02);
    collarGroup.add(gorget);

    for (const side of [-1, 1]) {
      const brooch = new THREE.Group();
      brooch.position.set(side * 0.115, 0.014, 0.072);
      const bezel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.027, 0.014, 12).rotateX(Math.PI / 2),
        royalGoldMat
      );
      const ruby = new THREE.Mesh(new THREE.OctahedronGeometry(0.015, 1), royalRubyMat);
      ruby.scale.set(1, 1.15, 0.55);
      ruby.position.z = 0.008;
      brooch.add(bezel, ruby);
      collarGroup.add(brooch);
    }

    const claspChainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.112, 0.012, 0.076),
      new THREE.Vector3(-0.048, -0.024, 0.128),
      new THREE.Vector3(0.0, -0.036, 0.136),
      new THREE.Vector3(0.048, -0.024, 0.128),
      new THREE.Vector3(0.112, 0.012, 0.076),
    ]);
    const claspChain = new THREE.Mesh(
      new THREE.TubeGeometry(claspChainCurve, 22, 0.0055, 8, false),
      royalGoldMat
    );
    collarGroup.add(claspChain);
    royalGroup.add(collarGroup);

    const capeData = createDrapedClothGeometry({
      topWidth: 0.34,
      bottomWidth: 0.88,
      length: 1.14,
      widthSegments: 22,
      heightSegments: 26,
      archDepth: 0.075,
      backFlare: 0.24,
      pleatCount: 3.5,
      pleatDepth: 0.026,
      goldHemStart: 0.91,
    });
    const capeMesh = new THREE.Mesh(capeData.geometry, royalCapeMat);
    capeMesh.position.set(0, 0.125, -0.075);
    royalGroup.add(capeMesh);
    clothMeshes.push({
      mesh: capeMesh,
      basePositions: capeData.basePositions,
      phaseOffset: 0.0,
      amplitude: 0.042,
      speed: 2.1,
    });

    enableShadows(royalGroup);
    royalMount.add(royalGroup);
    crimsonGroups.push(royalGroup);
  }

  const weights = {
    crimson: initialOutfit === 'royal_crimson' ? 1 : 0,
  };

  const applyGroupScale = (groups: THREE.Group[], w: number) => {
    const visible = w > 0.01;
    const s = 0.72 + 0.28 * w;
    for (let i = 0; i < groups.length; i++) {
      groups[i].visible = visible;
      if (visible) {
        groups[i].scale.setScalar(s);
      }
    }
  };

  applyGroupScale(crimsonGroups, weights.crimson);

  const update = (activeOutfit: OutfitThemeId, elapsedSec: number, delta: number) => {
    weights.crimson = THREE.MathUtils.damp(
      weights.crimson,
      activeOutfit === 'royal_crimson' ? 1 : 0,
      8.5,
      delta
    );

    applyGroupScale(crimsonGroups, weights.crimson);

    for (let i = 0; i < clothMeshes.length; i++) {
      const item = clothMeshes[i];
      if (!item.mesh.parent?.visible) continue;
      const posAttr = item.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const uvAttr = item.mesh.geometry.getAttribute('uv') as THREE.BufferAttribute;
      const base = item.basePositions;
      const count = posAttr.count;
      const phase = elapsedSec * item.speed + item.phaseOffset;

      for (let vIdx = 0; vIdx < count; vIdx++) {
        const u = uvAttr.getX(vIdx);
        const v = uvAttr.getY(vIdx);
        const flexibility = v * v;
        const b3 = vIdx * 3;
        const waveZ =
          Math.sin(v * 5.2 - phase + u * 2.4) * item.amplitude * flexibility +
          Math.cos(u * 4.5 + phase * 0.7) * (item.amplitude * 0.35) * flexibility;
        const waveX = Math.sin(v * 3.6 - phase * 0.85) * (item.amplitude * 0.45) * flexibility;

        posAttr.setXYZ(vIdx, base[b3] + waveX, base[b3 + 1], base[b3 + 2] + waveZ);
      }
      posAttr.needsUpdate = true;
      item.mesh.geometry.computeVertexNormals();
    }
  };

  return {
    crimsonGroups,
    clothMeshes,
    weights,
    update,
  };
}
