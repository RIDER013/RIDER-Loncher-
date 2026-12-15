/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CharacterModelEntry,
  LightingPreset,
  OutfitThemeId,
  ShoesStyleId,
  StandingPoseId,
} from '../types';
import { buildOutfitAttachments, OutfitAttachmentRig } from '../three/outfitAttachments';

export interface ThreeBackgroundHandle {
  captureCanvas: () => HTMLCanvasElement | null;
  triggerWaveHi: () => void;
}

interface ThreeBackgroundProps {
  activeModelId: string;
  availableGlbModels: CharacterModelEntry[];
  animationSpeed: number;
  isPlayingAnimation: boolean;
  activeAnimationClip: string;
  tapToAnimate: boolean;
  autoRotate: boolean;
  modelScale: number;
  modelPosX: number;
  modelPosY: number;
  lightingPreset: LightingPreset;
  lightBrightness: number;
  standingPose: StandingPoseId;
  outfitTheme: OutfitThemeId;
  shoesStyle: ShoesStyleId;
  resetSignal: number;
  triggerActionSignal: number;
  onAnimationsLoaded: (clipNames: string[], defaultClip: string) => void;
  onActionTriggered?: (clipName: string) => void;
  onWaveHiStateChange?: (active: boolean) => void;
}

interface LightRig {
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  renderer: THREE.WebGLRenderer;
}

interface TrackedBone {
  node: THREE.Object3D;
  preProceduralQuat: THREE.Quaternion;
  hadProceduralEdit: boolean;
}

interface StyleShaderUniforms {
  uTime: { value: number };
  uOutfitBlend: { value: number };
  uOutfitPrimary: { value: THREE.Color };
  uOutfitSecondary: { value: THREE.Color };
  uOutfitAccent: { value: THREE.Color };
  uOutfitEmissiveA: { value: THREE.Color };
  uOutfitEmissiveB: { value: THREE.Color };
  uOutfitEmissiveStrength: { value: number };
  uOutfitRoughness: { value: number };
  uOutfitMetalness: { value: number };
  uOutfitTrimMetalness: { value: number };
  uOutfitRimStrength: { value: number };
  uSleekMorph: { value: number };
  uShoeBlend: { value: number };
  uShoePrimary: { value: THREE.Color };
  uShoeAccent: { value: THREE.Color };
  uShoeEmissive: { value: THREE.Color };
  uShoeEmissiveStrength: { value: number };
  uShoeRoughness: { value: number };
  uShoeMetalness: { value: number };
  uHairBlend: { value: number };
  uHairRoot: { value: THREE.Color };
  uHairTip: { value: THREE.Color };
  uHairHighlight: { value: THREE.Color };
  uHairEmissive: { value: THREE.Color };
  uHairEmissiveStrength: { value: number };
  uHairRoughness: { value: number };
  uHairMetalness: { value: number };
}

interface CachedCharacterRig {
  pelvis: TrackedBone | null;
  lowerSpine: TrackedBone | null;
  midSpine: TrackedBone | null;
  spine: TrackedBone | null;
  neck: TrackedBone | null;
  head: TrackedBone | null;
  leftShoulder: TrackedBone | null;
  leftArm: TrackedBone | null;
  leftForeArm: TrackedBone | null;
  leftHand: TrackedBone | null;
  rightShoulder: TrackedBone | null;
  rightArm: TrackedBone | null;
  rightForeArm: TrackedBone | null;
  rightHand: TrackedBone | null;
  rightFingers: TrackedBone[];
  leftThigh: TrackedBone | null;
  leftCalf: TrackedBone | null;
  leftFoot: TrackedBone | null;
  rightThigh: TrackedBone | null;
  rightCalf: TrackedBone | null;
  rightFoot: TrackedBone | null;
  flowerMaterials: THREE.MeshStandardMaterial[];
  styleUniforms: StyleShaderUniforms[];
  outfitAttachments: OutfitAttachmentRig | null;
}

interface OutfitPresetConfig {
  blend: number;
  primary: number;
  secondary: number;
  accent: number;
  emissiveA: number;
  emissiveB: number;
  emissiveStrength: number;
  roughness: number;
  metalness: number;
  trimMetalness: number;
  rimStrength: number;
  sleekMorph: number;
  flowerEmissive: number;
}

interface ShoesPresetConfig {
  blend: number;
  primary: number;
  accent: number;
  emissive: number;
  emissiveStrength: number;
  roughness: number;
  metalness: number;
}

interface HairPresetConfig {
  blend: number;
  root: number;
  tip: number;
  highlight: number;
  emissive: number;
  emissiveStrength: number;
  roughness: number;
  metalness: number;
}

const OUTFIT_PRESETS: Record<OutfitThemeId, OutfitPresetConfig> = {
  lotus_princess: {
    blend: 0.0,
    primary: 0xf9a8d4,
    secondary: 0xffe4e6,
    accent: 0xfbbf24,
    emissiveA: 0xff69b4,
    emissiveB: 0xfde047,
    emissiveStrength: 0.0,
    roughness: 0.48,
    metalness: 0.12,
    trimMetalness: 0.65,
    rimStrength: 0.0,
    sleekMorph: 0.0,
    flowerEmissive: 0xff69b4,
  },
  royal_crimson: {
    blend: 1.0,
    primary: 0x7c0b22,
    secondary: 0x430613,
    accent: 0xf7c948,
    emissiveA: 0xb91c1c,
    emissiveB: 0xf59e0b,
    emissiveStrength: 0.24,
    roughness: 0.62,
    metalness: 0.14,
    trimMetalness: 0.92,
    rimStrength: 0.35,
    sleekMorph: 0.0,
    flowerEmissive: 0xf59e0b,
  },
};

const SHOES_PRESETS: Record<ShoesStyleId, ShoesPresetConfig> = {
  classic_gold: {
    blend: 0.0,
    primary: 0xf59e0b,
    accent: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveStrength: 0.0,
    roughness: 0.32,
    metalness: 0.72,
  },
  neon_cyber: {
    blend: 1.0,
    primary: 0x0d111c,
    accent: 0x00f0ff,
    emissive: 0x00f0ff,
    emissiveStrength: 1.45,
    roughness: 0.26,
    metalness: 0.62,
  },
  crystal_white: {
    blend: 1.0,
    primary: 0xf4f8ff,
    accent: 0xbae6fd,
    emissive: 0xe0f2fe,
    emissiveStrength: 0.45,
    roughness: 0.14,
    metalness: 0.48,
  },
  obsidian_black: {
    blend: 1.0,
    primary: 0x090b10,
    accent: 0x94a3b8,
    emissive: 0x334155,
    emissiveStrength: 0.14,
    roughness: 0.2,
    metalness: 0.86,
  },
};

const DEFAULT_HAIR_PRESET: HairPresetConfig = {
  blend: 0.0,
  root: 0x3c2924,
  tip: 0x4a332c,
  highlight: 0x8b6759,
  emissive: 0x2a1b17,
  emissiveStrength: 0.0,
  roughness: 0.44,
  metalness: 0.08,
};

const POSE_GAZE_PRESETS: Record<
  StandingPoseId,
  {
    headYaw: number;
    headPitch: number;
    headRoll: number;
    neckYaw: number;
    neckPitch: number;
    neckRoll: number;
  }
> = {
  default: {
    headYaw: 0.0,
    headPitch: 0.06,
    headRoll: 0.0,
    neckYaw: 0.0,
    neckPitch: 0.02,
    neckRoll: 0.0,
  },
  simple: {
    // Straight eye-level BGMI lobby direct gaze facing the user calmly (never looking upward)
    headYaw: 0.34,
    headPitch: 0.08,
    headRoll: -0.04,
    neckYaw: 0.24,
    neckPitch: 0.04,
    neckRoll: -0.02,
  },
  hand_on_hip: {
    // Stylish slight head tilt looking warmly toward the user
    headYaw: 0.15,
    headPitch: 0.08,
    headRoll: -0.2,
    neckYaw: 0.05,
    neckPitch: 0.03,
    neckRoll: -0.06,
  },
  crossed_arms: {
    // Cool chin-down intense gaze straight at the user
    headYaw: -0.11,
    headPitch: 0.22,
    headRoll: 0.09,
    neckYaw: -0.04,
    neckPitch: 0.08,
    neckRoll: 0.03,
  },
};

// Natural BGMI-style lobby look-around sequence (calm eye-level contact with subtle organic side glances)
const SIMPLE_LOBBY_LOOK_STEPS = [
  { duration: 3.6, yaw: 0.0, pitch: 0.0, roll: 0.0 },
  { duration: 2.0, yaw: 0.22, pitch: 0.015, roll: -0.04 },
  { duration: 3.8, yaw: 0.0, pitch: 0.0, roll: 0.0 },
  { duration: 2.0, yaw: -0.21, pitch: 0.02, roll: 0.04 },
  { duration: 3.2, yaw: 0.02, pitch: 0.005, roll: -0.02 },
  { duration: 1.8, yaw: -0.14, pitch: 0.025, roll: 0.025 },
  { duration: 3.4, yaw: 0.0, pitch: 0.0, roll: 0.0 },
  { duration: 1.8, yaw: 0.15, pitch: 0.03, roll: -0.025 },
] as const;

// Reusable module-scope math scratch objects (zero GC allocations inside render loop)
const _charWorldQuat = new THREE.Quaternion();
const _parentWorldQuat = new THREE.Quaternion();
const _boneWorldQuat = new THREE.Quaternion();
const _rotQuat = new THREE.Quaternion();
const _alignQuat = new THREE.Quaternion();
const _blendQuat = new THREE.Quaternion();
const _worldAxis = new THREE.Vector3();
const _elbowPos = new THREE.Vector3();
const _handPos = new THREE.Vector3();
const _foreDir = new THREE.Vector3();
const _desiredForeDir = new THREE.Vector3();
const _palmNow = new THREE.Vector3();
const _targetPalm = new THREE.Vector3();
const _proj1 = new THREE.Vector3();
const _proj2 = new THREE.Vector3();
const _crossTmp = new THREE.Vector3();

// Additional scratch objects for standing poses & color lerping
const _torsoLeft = new THREE.Vector3();
const _torsoUp = new THREE.Vector3();
const _torsoFwd = new THREE.Vector3();
const _lShPos = new THREE.Vector3();
const _rShPos = new THREE.Vector3();
const _pelvisPos = new THREE.Vector3();
const _poseTargetDir = new THREE.Vector3();
const _poseTargetPoint = new THREE.Vector3();
const _aimP0 = new THREE.Vector3();
const _aimP1 = new THREE.Vector3();
const _aimCurDir = new THREE.Vector3();
const _invCharWorldQuat = new THREE.Quaternion();
const _headWorldPos = new THREE.Vector3();
const _headNdc = new THREE.Vector3();
const _tapOnCharPlane = new THREE.Vector3();
const _camToHeadDir = new THREE.Vector3();
const _tapLookDir = new THREE.Vector3();
const _targetColorTmp = new THREE.Color();

const _CHAR_AXIS_X = new THREE.Vector3(1, 0, 0);
const _CHAR_AXIS_Y = new THREE.Vector3(0, 1, 0);
const _CHAR_AXIS_Z = new THREE.Vector3(0, 0, 1);
const _CHAR_AXIS_NEG_Z = new THREE.Vector3(0, 0, -1);
const _CHAR_AXIS_ARM_ROLL = new THREE.Vector3(-0.92, 0.3, 0.22).normalize();
const _LOCAL_PALM_Y = new THREE.Vector3(0, 1, 0);

function makeTrackedBone(node: THREE.Object3D | null): TrackedBone | null {
  if (!node) return null;
  return {
    node,
    preProceduralQuat: node.quaternion.clone(),
    hadProceduralEdit: false,
  };
}

function restoreTrackedBone(bone: TrackedBone | null) {
  if (!bone || !bone.hadProceduralEdit) return;
  bone.node.quaternion.copy(bone.preProceduralQuat);
  bone.hadProceduralEdit = false;
}

function beginTrackedBoneEdit(bone: TrackedBone | null) {
  if (!bone || bone.hadProceduralEdit) return;
  bone.preProceduralQuat.copy(bone.node.quaternion);
  bone.hadProceduralEdit = true;
}

/**
 * Rotates a bone around an axis expressed in the character's turntable space
 * (+X = viewer right / char left, +Y = up, +Z = forward toward viewer).
 * Works identically on 3ds Max Bip001, Mixamo, and standard Y-up rigs.
 */
function rotateBoneInCharacterSpace(
  bone: TrackedBone | null,
  charWorldQuat: THREE.Quaternion,
  charAxis: THREE.Vector3,
  angle: number
) {
  if (!bone || Math.abs(angle) < 1e-5) return;
  beginTrackedBoneEdit(bone);

  const node = bone.node;
  if (node.parent) {
    node.parent.updateMatrixWorld(true);
    node.parent.getWorldQuaternion(_parentWorldQuat);
  } else {
    _parentWorldQuat.identity();
  }
  node.updateMatrixWorld(false);
  node.getWorldQuaternion(_boneWorldQuat);

  _worldAxis.copy(charAxis).applyQuaternion(charWorldQuat).normalize();
  _rotQuat.setFromAxisAngle(_worldAxis, angle);

  node.quaternion
    .copy(_parentWorldQuat)
    .invert()
    .multiply(_rotQuat)
    .multiply(_boneWorldQuat);
  node.updateMatrixWorld(false);
}

/**
 * Rotates a bone around an arbitrary world-space unit axis by `angle` radians.
 */
function rotateBoneWorldAxis(
  bone: TrackedBone | null,
  worldAxis: THREE.Vector3,
  angle: number
) {
  if (!bone || Math.abs(angle) < 1e-5) return;
  beginTrackedBoneEdit(bone);

  const node = bone.node;
  if (node.parent) {
    node.parent.updateMatrixWorld(true);
    node.parent.getWorldQuaternion(_parentWorldQuat);
  } else {
    _parentWorldQuat.identity();
  }
  node.updateMatrixWorld(false);
  node.getWorldQuaternion(_boneWorldQuat);

  _rotQuat.setFromAxisAngle(worldAxis, angle);
  node.quaternion
    .copy(_parentWorldQuat)
    .invert()
    .multiply(_rotQuat)
    .multiply(_boneWorldQuat);
  node.updateMatrixWorld(false);
}

/**
 * Smoothly aims a limb bone so the segment (bone -> childBone) aligns with `desiredWorldDir`.
 * Handles 3ds Max Biped, Mixamo, and standard rigs identically without gimbal lock.
 */
function aimBoneTowardDirection(
  bone: TrackedBone | null,
  childBone: TrackedBone | null,
  desiredWorldDir: THREE.Vector3,
  weight: number
) {
  if (!bone || !childBone || weight < 0.001) return;
  const clampedW = Math.min(1, Math.max(0, weight));
  bone.node.updateMatrixWorld(true);
  bone.node.getWorldPosition(_aimP0);
  childBone.node.getWorldPosition(_aimP1);
  _aimCurDir.copy(_aimP1).sub(_aimP0);
  if (_aimCurDir.lengthSq() < 1e-6 || desiredWorldDir.lengthSq() < 1e-6) return;
  _aimCurDir.normalize();

  _alignQuat.setFromUnitVectors(_aimCurDir, desiredWorldDir);
  _blendQuat.identity().slerp(_alignQuat, clampedW);

  beginTrackedBoneEdit(bone);
  if (bone.node.parent) {
    bone.node.parent.getWorldQuaternion(_parentWorldQuat);
  } else {
    _parentWorldQuat.identity();
  }
  bone.node.getWorldQuaternion(_boneWorldQuat);
  bone.node.quaternion
    .copy(_parentWorldQuat)
    .invert()
    .multiply(_blendQuat)
    .multiply(_boneWorldQuat);
  bone.node.updateMatrixWorld(true);
}

/**
 * Builds a torso-relative world direction: a * torsoLeft + b * torsoUp + c * torsoFwd.
 */
function setTorsoDir(out: THREE.Vector3, a: number, b: number, c: number): THREE.Vector3 {
  return out
    .set(0, 0, 0)
    .addScaledVector(_torsoLeft, a)
    .addScaledVector(_torsoUp, b)
    .addScaledVector(_torsoFwd, c)
    .normalize();
}

function findBoneNode(
  root: THREE.Object3D,
  exactNames: string[],
  fallbackRegex: RegExp,
  excludeRegex?: RegExp
): THREE.Object3D | null {
  for (const name of exactNames) {
    const found = root.getObjectByName(name);
    if (found) return found;
  }

  let matchedBone: THREE.Object3D | null = null;
  let matchedAny: THREE.Object3D | null = null;
  const lowerNames = exactNames.map((n) => n.toLowerCase());

  root.traverse((obj) => {
    if (matchedBone) return;
    const name = obj.name || '';
    const lower = name.toLowerCase();
    if (excludeRegex && excludeRegex.test(name)) return;

    const isBone = (obj as THREE.Bone).isBone === true;
    if (lowerNames.includes(lower)) {
      if (isBone) {
        matchedBone = obj;
      } else if (!matchedAny) {
        matchedAny = obj;
      }
      return;
    }

    if (fallbackRegex.test(name)) {
      if (isBone && !matchedBone) {
        matchedBone = obj;
      } else if (!matchedAny) {
        matchedAny = obj;
      }
    }
  });

  return matchedBone ?? matchedAny;
}

/**
 * Computes per-vertex region weights (x=outfit, y=hair, z=shoes, w=skinGuard) on the
 * character's body SkinnedMesh using actual skeleton bone weights + vertical height.
 * Keeps Maya's separate face mesh completely untouched and protects bare skin regions.
 */
function attachRegionMaskAttribute(mesh: THREE.Mesh): boolean {
  const geom = mesh.geometry;
  if (!geom || !geom.getAttribute('position')) return false;

  const posAttr = geom.getAttribute('position');
  const count = posAttr.count;
  const regionData = new Float32Array(count * 4);
  const skirtTailData = new Float32Array(count);

  const skinned = mesh as THREE.SkinnedMesh;
  const skinIndexAttr = geom.getAttribute('skinIndex');
  const skinWeightAttr = geom.getAttribute('skinWeight');
  const bones = skinned.isSkinnedMesh && skinned.skeleton ? skinned.skeleton.bones : null;

  if (bones && skinIndexAttr && skinWeightAttr) {
    // 0=skin/ignore, 1=hair, 2=shoe, 3=calf(low-Y shoe), 4=pureDress, 5=torsoSleeve(skinGuard)
    // skirtClass: 0=none, 1=upper skirt flare (sleek tuck), 2=detached princess train/ribbons (hide in sleek mode)
    const boneClass = new Uint8Array(bones.length);
    const skirtClass = new Uint8Array(bones.length);

    for (let j = 0; j < bones.length; j++) {
      const bName = (bones[j]?.name || '').toLowerCase();
      if (/head|hair|ponytail|bang/.test(bName) && !/headbox/.test(bName)) {
        boneClass[j] = 1;
      } else if (/^bone0(?:0\d|1[0-5])/.test(bName)) {
        boneClass[j] = 1;
      } else if (/foot|toe|ankle|heel|shoe|boot/.test(bName)) {
        boneClass[j] = 2;
      } else if (/calf|shin|lowerleg/.test(bName)) {
        boneClass[j] = 3;
      } else if (/^bone0(?:1[6-9]|2\d|30)/.test(bName) || /skirt|ribbon|dress|cape|cloth|sash/.test(bName)) {
        boneClass[j] = 4;
        if (/^bone0(?:18|19|20|23|24|27|29|30)/.test(bName)) {
          skirtClass[j] = 2; // Long back train, side lotus petals, front hanging sash
        } else if (/^bone0(?:17|22|26|28)/.test(bName)) {
          skirtClass[j] = 1; // Upper skirt flare around hips
        }
      } else if (/pelvis|spine|chest|clavicle|shoulder|upperarm|forearm/.test(bName)) {
        boneClass[j] = 5;
      } else {
        boneClass[j] = 0;
      }
    }

    for (let i = 0; i < count; i++) {
      const y = posAttr.getY(i);
      let outfitW = 0;
      let hairW = 0;
      let shoeW = 0;
      let skinGuardW = 0;
      let tailW = 0;
      let flareW = 0;

      for (let k = 0; k < 4; k++) {
        const w = skinWeightAttr.getComponent(i, k);
        if (w <= 0.0001) continue;
        const jIdx = Math.round(skinIndexAttr.getComponent(i, k));
        const cls = boneClass[jIdx] ?? 0;

        if (cls === 1) {
          hairW += w;
          skinGuardW += w * 0.55;
        } else if (cls === 2) {
          shoeW += w;
          skinGuardW += w * 0.4;
        } else if (cls === 3) {
          const bootHeightBlend = 1.0 - THREE.MathUtils.smoothstep(y, 0.16, 0.25);
          shoeW += w * bootHeightBlend;
          skinGuardW += w * bootHeightBlend * 0.7;
        } else if (cls === 4) {
          outfitW += w;
          const sc = skirtClass[jIdx] ?? 0;
          if (sc === 2) tailW += w;
          else if (sc === 1) flareW += w;
        } else if (cls === 5) {
          outfitW += w;
          skinGuardW += w;
        }
      }

      const o = i * 4;
      regionData[o] = Math.min(1, outfitW);
      regionData[o + 1] = Math.min(1, hairW);
      regionData[o + 2] = Math.min(1, shoeW);
      regionData[o + 3] = Math.min(1, skinGuardW);
      // 0..0.45 = upper flare tuck, 0.55..1.0 = trailing princess dress train/ribbons
      skirtTailData[i] = Math.min(1, tailW + flareW * 0.42);
    }
  } else {
    geom.computeBoundingBox();
    const minY = geom.boundingBox ? geom.boundingBox.min.y : 0;
    const maxY = geom.boundingBox ? geom.boundingBox.max.y : 1.65;
    const span = Math.max(maxY - minY, 0.001);

    for (let i = 0; i < count; i++) {
      const ny = (posAttr.getY(i) - minY) / span;
      const o = i * 4;
      const shoeW = 1.0 - THREE.MathUtils.smoothstep(ny, 0.09, 0.15);
      const hairW = THREE.MathUtils.smoothstep(ny, 0.84, 0.90);
      const outfitW = Math.max(0, 1.0 - shoeW - hairW);
      regionData[o] = outfitW;
      regionData[o + 1] = hairW;
      regionData[o + 2] = shoeW;
      regionData[o + 3] = 0.85;
      skirtTailData[i] = 0;
    }
  }

  geom.setAttribute('aRegionMask', new THREE.BufferAttribute(regionData, 4));
  geom.setAttribute('aSkirtTail', new THREE.BufferAttribute(skirtTailData, 1));
  return true;
}

function createStyleUniforms(
  outfit: OutfitThemeId,
  shoes: ShoesStyleId
): StyleShaderUniforms {
  const o = OUTFIT_PRESETS[outfit] ?? OUTFIT_PRESETS.lotus_princess;
  const s = SHOES_PRESETS[shoes] ?? SHOES_PRESETS.classic_gold;
  const h = DEFAULT_HAIR_PRESET;

  return {
    uTime: { value: 0 },
    uOutfitBlend: { value: o.blend },
    uOutfitPrimary: { value: new THREE.Color(o.primary) },
    uOutfitSecondary: { value: new THREE.Color(o.secondary) },
    uOutfitAccent: { value: new THREE.Color(o.accent) },
    uOutfitEmissiveA: { value: new THREE.Color(o.emissiveA) },
    uOutfitEmissiveB: { value: new THREE.Color(o.emissiveB) },
    uOutfitEmissiveStrength: { value: o.emissiveStrength },
    uOutfitRoughness: { value: o.roughness },
    uOutfitMetalness: { value: o.metalness },
    uOutfitTrimMetalness: { value: o.trimMetalness },
    uOutfitRimStrength: { value: o.rimStrength },
    uSleekMorph: { value: o.sleekMorph },
    uShoeBlend: { value: s.blend },
    uShoePrimary: { value: new THREE.Color(s.primary) },
    uShoeAccent: { value: new THREE.Color(s.accent) },
    uShoeEmissive: { value: new THREE.Color(s.emissive) },
    uShoeEmissiveStrength: { value: s.emissiveStrength },
    uShoeRoughness: { value: s.roughness },
    uShoeMetalness: { value: s.metalness },
    uHairBlend: { value: h.blend },
    uHairRoot: { value: new THREE.Color(h.root) },
    uHairTip: { value: new THREE.Color(h.tip) },
    uHairHighlight: { value: new THREE.Color(h.highlight) },
    uHairEmissive: { value: new THREE.Color(h.emissive) },
    uHairEmissiveStrength: { value: h.emissiveStrength },
    uHairRoughness: { value: h.roughness },
    uHairMetalness: { value: h.metalness },
  };
}

/**
 * Extends Maya's MeshStandardMaterial with real-time PBR Outfit, Shoes, and Hair shaders
 * plus sleek silhouette morphing for fitted 3D outfits (Cyber Neon & Shadow Stealth).
 */
function attachCharacterStyleShader(
  material: THREE.MeshStandardMaterial,
  uniforms: StyleShaderUniforms
) {
  material.customProgramCacheKey = () => 'rider_maya_pbr_style_v2';

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aRegionMask;
attribute float aSkirtTail;
varying vec4 vRegionMask;
varying float vSkirtTail;
varying float vModelY;
uniform float uSleekMorph;
`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vRegionMask = aRegionMask;
vSkirtTail = aSkirtTail;
vModelY = position.y;
// Smoothly tuck flared princess skirt panels inward when Cyber Neon or Shadow Stealth bodysuit is active
if (uSleekMorph > 0.001 && aSkirtTail > 0.05) {
  float tuck = clamp(aSkirtTail * 1.4, 0.0, 1.0) * uSleekMorph;
  transformed.x *= mix(1.0, 0.72, tuck);
  transformed.z *= mix(1.0, 0.72, tuck);
}
`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vRegionMask;
varying float vSkirtTail;
varying float vModelY;

uniform float uTime;
uniform float uOutfitBlend;
uniform vec3 uOutfitPrimary;
uniform vec3 uOutfitSecondary;
uniform vec3 uOutfitAccent;
uniform vec3 uOutfitEmissiveA;
uniform vec3 uOutfitEmissiveB;
uniform float uOutfitEmissiveStrength;
uniform float uOutfitRoughness;
uniform float uOutfitMetalness;
uniform float uOutfitTrimMetalness;
uniform float uOutfitRimStrength;
uniform float uSleekMorph;

uniform float uShoeBlend;
uniform vec3 uShoePrimary;
uniform vec3 uShoeAccent;
uniform vec3 uShoeEmissive;
uniform float uShoeEmissiveStrength;
uniform float uShoeRoughness;
uniform float uShoeMetalness;

uniform float uHairBlend;
uniform vec3 uHairRoot;
uniform vec3 uHairTip;
uniform vec3 uHairHighlight;
uniform vec3 uHairEmissive;
uniform float uHairEmissiveStrength;
uniform float uHairRoughness;
uniform float uHairMetalness;
`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
// Hide wide floating princess dress train & lotus ribbons for sleek Cyber Neon / Shadow Stealth silhouettes
if (uSleekMorph > 0.45 && vSkirtTail > 0.56) {
  discard;
}

vec3 riderOrigLin = diffuseColor.rgb;
vec3 riderSrgb = pow(max(riderOrigLin, vec3(0.0001)), vec3(1.0 / 2.2));
float riderLuma = dot(riderSrgb, vec3(0.299, 0.587, 0.114));
float riderMaxC = max(riderSrgb.r, max(riderSrgb.g, riderSrgb.b));
float riderMinC = min(riderSrgb.r, min(riderSrgb.g, riderSrgb.b));
float riderSat = (riderMaxC - riderMinC) / max(riderMaxC, 0.001);

// Warm peach anime skin detector (protects neck, arms, face-edge & ankles)
float riderWarmTone = smoothstep(0.02, 0.08, riderSrgb.r - riderSrgb.g)
  * smoothstep(0.03, 0.10, riderSrgb.g - riderSrgb.b)
  * smoothstep(0.56, 0.72, riderSrgb.r)
  * (1.0 - smoothstep(0.30, 0.44, riderSrgb.r - riderSrgb.b))
  * (1.0 - smoothstep(0.20, 0.30, riderSrgb.r - riderSrgb.g));
float riderSkinGuard = clamp(riderWarmTone * vRegionMask.w, 0.0, 1.0);

// Gold trim / metallic ornament detector
float riderGoldTrim = smoothstep(0.42, 0.62, riderSrgb.r)
  * smoothstep(0.28, 0.48, riderSrgb.g)
  * smoothstep(0.18, 0.34, riderSrgb.r - riderSrgb.b)
  * smoothstep(0.10, 0.24, riderSrgb.g - riderSrgb.b)
  * smoothstep(0.28, 0.52, riderSat);

float riderDarkBand = 1.0 - smoothstep(0.24, 0.52, riderLuma);

float riderOutfitMask = clamp(vRegionMask.x * (1.0 - riderSkinGuard * 0.94), 0.0, 1.0);
float riderHairMask = clamp(vRegionMask.y * (1.0 - riderSkinGuard * 0.92), 0.0, 1.0);
float riderShoeMask = clamp(vRegionMask.z * (1.0 - riderSkinGuard * 0.85), 0.0, 1.0);

// 1. Outfit / Clothes Theme
if (uOutfitBlend > 0.001 && riderOutfitMask > 0.001) {
  float fabricDetail = clamp(0.45 + riderLuma * 0.92, 0.32, 1.32);
  vec3 clothBase = mix(uOutfitPrimary, uOutfitSecondary, riderDarkBand * 0.65) * fabricDetail;
  vec3 trimCol = uOutfitAccent * (0.62 + riderLuma * 0.82);
  vec3 outfitCol = mix(clothBase, trimCol, riderGoldTrim);
  diffuseColor.rgb = mix(diffuseColor.rgb, outfitCol, riderOutfitMask * uOutfitBlend);
}

// 2. Shoes & Footwear Style
if (uShoeBlend > 0.001 && riderShoeMask > 0.001) {
  float shoeDetail = clamp(0.42 + riderLuma * 0.95, 0.30, 1.35);
  vec3 shoeBase = uShoePrimary * shoeDetail;
  vec3 shoeTrim = uShoeAccent * (0.65 + riderLuma * 0.78);
  vec3 shoeCol = mix(shoeBase, shoeTrim, max(riderGoldTrim, smoothstep(0.55, 0.82, riderLuma) * 0.45));
  diffuseColor.rgb = mix(diffuseColor.rgb, shoeCol, riderShoeMask * uShoeBlend);
}

// 3. Hairstyle Color & Highlights (vertical root-to-tip ombre + silk highlights)
if (uHairBlend > 0.001 && riderHairMask > 0.001) {
  float hairOmbre = clamp((1.58 - vModelY) / 0.38, 0.0, 1.0);
  float strandDetail = clamp(0.48 + riderLuma * 0.88, 0.36, 1.28);
  vec3 hairGrad = mix(uHairRoot, uHairTip, smoothstep(0.08, 0.92, hairOmbre)) * strandDetail;
  float silkSheen = smoothstep(0.32, 0.70, riderLuma) * 0.42;
  vec3 hairCol = mix(hairGrad, uHairHighlight, silkSheen);
  diffuseColor.rgb = mix(diffuseColor.rgb, hairCol, riderHairMask * uHairBlend);
}
`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
if (uOutfitBlend > 0.001 && riderOutfitMask > 0.001) {
  float targetR = mix(uOutfitRoughness, 0.22, riderGoldTrim);
  roughnessFactor = mix(roughnessFactor, targetR, riderOutfitMask * uOutfitBlend);
}
if (uShoeBlend > 0.001 && riderShoeMask > 0.001) {
  roughnessFactor = mix(roughnessFactor, uShoeRoughness, riderShoeMask * uShoeBlend);
}
if (uHairBlend > 0.001 && riderHairMask > 0.001) {
  roughnessFactor = mix(roughnessFactor, uHairRoughness, riderHairMask * uHairBlend);
}
`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
if (uOutfitBlend > 0.001 && riderOutfitMask > 0.001) {
  float targetM = mix(uOutfitMetalness, uOutfitTrimMetalness, riderGoldTrim);
  metalnessFactor = mix(metalnessFactor, targetM, riderOutfitMask * uOutfitBlend);
}
if (uShoeBlend > 0.001 && riderShoeMask > 0.001) {
  metalnessFactor = mix(metalnessFactor, uShoeMetalness, riderShoeMask * uShoeBlend);
}
if (uHairBlend > 0.001 && riderHairMask > 0.001) {
  metalnessFactor = mix(metalnessFactor, uHairMetalness, riderHairMask * uHairBlend);
}
`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float riderFresnel = pow(1.0 - clamp(abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 2.35);

// Outfit neon trim / velvet & metallic rim glow
if (uOutfitBlend > 0.001 && riderOutfitMask > 0.001) {
  float neonWave = 0.5 + 0.5 * sin(vModelY * 6.5 - uTime * 2.4);
  vec3 neonMix = mix(uOutfitEmissiveA, uOutfitEmissiveB, neonWave);
  float trimGlow = riderGoldTrim * uOutfitEmissiveStrength;
  float rimGlow = riderFresnel * uOutfitRimStrength * 0.55;
  totalEmissiveRadiance += neonMix * (trimGlow + rimGlow) * riderOutfitMask * uOutfitBlend;
}

// Shoes cyber / crystal glow
if (uShoeBlend > 0.001 && riderShoeMask > 0.001) {
  float shoePulse = 0.8 + 0.2 * sin(uTime * 3.0);
  float shoeEdge = max(riderGoldTrim, riderFresnel * 0.65);
  totalEmissiveRadiance += uShoeEmissive * uShoeEmissiveStrength * shoeEdge * shoePulse * riderShoeMask * uShoeBlend;
}

// Hair highlight / cyber rim sheen
if (uHairBlend > 0.001 && riderHairMask > 0.001) {
  float hairGlowBand = (0.35 + 0.65 * riderFresnel) * uHairEmissiveStrength;
  totalEmissiveRadiance += uHairEmissive * hairGlowBand * riderHairMask * uHairBlend;
}
`
      );
  };

  material.needsUpdate = true;
}

const LIGHTING_PRESETS: Record<
  LightingPreset,
  {
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    fillColor: number;
    fillIntensity: number;
    rimColor: number;
    rimIntensity: number;
    exposure: number;
  }
> = {
  studio: {
    hemiSky: 0xf8fafc,
    hemiGround: 0x334155,
    hemiIntensity: 2.3,
    keyColor: 0xffe4b5,
    keyIntensity: 3.6,
    fillColor: 0xe0f2fe,
    fillIntensity: 2.0,
    rimColor: 0xff75a0,
    rimIntensity: 3.2,
    exposure: 1.05,
  },
  golden: {
    hemiSky: 0xffedd5,
    hemiGround: 0x3b1f2b,
    hemiIntensity: 2.2,
    keyColor: 0xffc978,
    keyIntensity: 3.6,
    fillColor: 0xfda4af,
    fillIntensity: 1.8,
    rimColor: 0xfde047,
    rimIntensity: 3.4,
    exposure: 1.06,
  },
  cyber: {
    hemiSky: 0xcffafe,
    hemiGround: 0x311042,
    hemiIntensity: 2.2,
    keyColor: 0x67e8f9,
    keyIntensity: 3.6,
    fillColor: 0xf0abfc,
    fillIntensity: 2.2,
    rimColor: 0xff75a0,
    rimIntensity: 3.6,
    exposure: 1.04,
  },
  moonlight: {
    hemiSky: 0xdbeafe,
    hemiGround: 0x0f172a,
    hemiIntensity: 2.1,
    keyColor: 0xc7d2fe,
    keyIntensity: 3.4,
    fillColor: 0x93c5fd,
    fillIntensity: 1.9,
    rimColor: 0x38bdf8,
    rimIntensity: 3.4,
    exposure: 1.0,
  },
};

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of materials) {
        const stdMat = mat as THREE.MeshStandardMaterial;
        stdMat.map?.dispose();
        stdMat.normalMap?.dispose();
        stdMat.roughnessMap?.dispose();
        stdMat.metalnessMap?.dispose();
        stdMat.emissiveMap?.dispose();
        stdMat.aoMap?.dispose();
        stdMat.alphaMap?.dispose();
        mat.dispose();
      }
    }
  });
}

function pickPreferredIdleClip(
  clips: THREE.AnimationClip[],
  requestedClip: string
): THREE.AnimationClip | null {
  if (clips.length === 0) return null;
  if (requestedClip) {
    const exact = clips.find((c, idx) => (c.name || `Animation ${idx + 1}`) === requestedClip);
    if (exact) return exact;
  }
  const idleClip = clips.find((c) => /idle/i.test(c.name));
  return idleClip ?? clips[0];
}

function computeCharacterBounds(model: THREE.Object3D): THREE.Box3 {
  model.updateMatrixWorld(true);
  const bodyBox = new THREE.Box3();
  let foundBodyMesh = false;

  model.traverseVisible((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (/fx|effect|particle|glow|ring|shadow/i.test(mesh.name)) return;
    const meshBox = new THREE.Box3().setFromObject(mesh);
    if (!meshBox.isEmpty()) {
      bodyBox.union(meshBox);
      foundBodyMesh = true;
    }
  });

  if (foundBodyMesh && !bodyBox.isEmpty()) {
    return bodyBox;
  }
  return new THREE.Box3().setFromObject(model);
}

function computePortraitCameraPose(
  camera: THREE.PerspectiveCamera,
  framedSize: THREE.Vector3
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const vFovRad = THREE.MathUtils.degToRad(camera.fov);
  const aspect = Math.max(camera.aspect, 0.35);
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);

  const fitHeightDist = (framedSize.y * 0.5) / Math.tan(vFovRad / 2) / 0.68;
  const fitWidthDist = (framedSize.x * 0.5) / Math.tan(hFovRad / 2) / 0.8;
  const distance = Math.max(fitHeightDist, fitWidthDist, 2.8) + framedSize.z * 0.45;

  return {
    position: new THREE.Vector3(0, 0.05, distance),
    target: new THREE.Vector3(0, 0.0, 0),
  };
}

export const ThreeBackground = forwardRef<ThreeBackgroundHandle, ThreeBackgroundProps>(
  (
    {
      activeModelId,
      availableGlbModels,
      animationSpeed,
      isPlayingAnimation,
      activeAnimationClip,
      tapToAnimate,
      autoRotate,
      modelScale,
      modelPosX,
      modelPosY,
      lightingPreset,
      lightBrightness,
      standingPose,
      outfitTheme,
      shoesStyle,
      resetSignal,
      triggerActionSignal,
      onAnimationsLoaded,
      onActionTriggered,
      onWaveHiStateChange,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const [loadProgress, setLoadProgress] = useState<number | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const liveConfigRef = useRef({
      animationSpeed,
      isPlayingAnimation,
      activeAnimationClip,
      tapToAnimate,
      autoRotate,
      modelScale,
      modelPosX,
      modelPosY,
      standingPose,
      outfitTheme,
      shoesStyle,
    });

    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const modelRootRef = useRef<THREE.Group | null>(null);
    const floatTiltGroupRef = useRef<THREE.Group | null>(null);
    const turntableGroupRef = useRef<THREE.Group | null>(null);
    const lightRigRef = useRef<LightRig | null>(null);
    const mixerRef = useRef<THREE.AnimationMixer | null>(null);
    const clipsRef = useRef<THREE.AnimationClip[]>([]);
    const currentActionRef = useRef<THREE.AnimationAction | null>(null);
    const idleActionRef = useRef<THREE.AnimationAction | null>(null);
    const baseNormalizedScaleRef = useRef<number>(1);
    const framedSizeRef = useRef<THREE.Vector3>(new THREE.Vector3(1.6, 3.2, 1.4));
    const characterRigRef = useRef<CachedCharacterRig | null>(null);

    // Procedural animation states (mutated inside rAF with zero GC allocations)
    const poseWeightsRef = useRef({
      simple: standingPose === 'simple' ? 1 : 0,
      handOnHip: standingPose === 'hand_on_hip' ? 1 : 0,
      crossedArms: standingPose === 'crossed_arms' ? 1 : 0,
    });

    const initialGaze = POSE_GAZE_PRESETS[standingPose] ?? POSE_GAZE_PRESETS.default;
    const poseGazeRef = useRef({
      headYaw: initialGaze.headYaw,
      headPitch: initialGaze.headPitch,
      headRoll: initialGaze.headRoll,
      neckYaw: initialGaze.neckYaw,
      neckPitch: initialGaze.neckPitch,
      neckRoll: initialGaze.neckRoll,
    });

    const simpleLookRef = useRef({
      stepIndex: 0,
      stepElapsed: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
    });

    // Tap / press-and-hold screen look-at gaze state (hover stays disabled)
    const tapLookRef = useRef({
      active: false,
      pressing: false,
      holdRemaining: 0,
      ndcX: 0,
      ndcY: 0,
      weight: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
    });

    const waveHiRef = useRef({
      active: false,
      elapsed: 0,
      duration: 2.05,
    });

    const turntableStateRef = useRef({
      targetY: 0,
      currentY: 0,
      velocityY: 0,
    });

    const onAnimationsLoadedRef = useRef(onAnimationsLoaded);
    const onActionTriggeredRef = useRef(onActionTriggered);
    const onWaveHiStateChangeRef = useRef(onWaveHiStateChange);

    useEffect(() => {
      liveConfigRef.current = {
        animationSpeed,
        isPlayingAnimation,
        activeAnimationClip,
        tapToAnimate,
        autoRotate,
        modelScale,
        modelPosX,
        modelPosY,
        standingPose,
        outfitTheme,
        shoesStyle,
      };
    }, [
      animationSpeed,
      isPlayingAnimation,
      activeAnimationClip,
      tapToAnimate,
      autoRotate,
      modelScale,
      modelPosX,
      modelPosY,
      standingPose,
      outfitTheme,
      shoesStyle,
    ]);

    useEffect(() => {
      onAnimationsLoadedRef.current = onAnimationsLoaded;
    }, [onAnimationsLoaded]);

    useEffect(() => {
      onActionTriggeredRef.current = onActionTriggered;
    }, [onActionTriggered]);

    useEffect(() => {
      onWaveHiStateChangeRef.current = onWaveHiStateChange;
    }, [onWaveHiStateChange]);

    const startWaveHiPose = useCallback(() => {
      waveHiRef.current.active = true;
      waveHiRef.current.elapsed = 0;
      onWaveHiStateChangeRef.current?.(true);
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        captureCanvas: () => {
          const renderer = rendererRef.current;
          const scene = sceneRef.current;
          const camera = cameraRef.current;
          if (!renderer || !scene || !camera) return null;
          renderer.render(scene, camera);
          return renderer.domElement;
        },
        triggerWaveHi: startWaveHiPose,
      }),
      [startWaveHiPose]
    );

    const triggerInteractiveAction = useCallback(() => {
      const mixer = mixerRef.current;
      const clips = clipsRef.current;
      if (!mixer || clips.length === 0) {
        startWaveHiPose();
        return;
      }

      const actionClip =
        clips.find((c) => /action|attack|skill|dance|wave/i.test(c.name)) ??
        clips.find((c) => c !== currentActionRef.current?.getClip()) ??
        clips[0];

      if (!actionClip) return;

      const nextAction = mixer.clipAction(actionClip);
      nextAction.reset();
      nextAction.setLoop(THREE.LoopOnce, 1);
      nextAction.clampWhenFinished = false;
      nextAction.setEffectiveWeight(1);
      nextAction.play();

      if (currentActionRef.current && currentActionRef.current !== nextAction) {
        currentActionRef.current.crossFadeTo(nextAction, 0.25, true);
      }
      currentActionRef.current = nextAction;
      onActionTriggeredRef.current?.(actionClip.name || 'Action');
    }, [startWaveHiPose]);

    const triggerInteractiveActionRef = useRef(triggerInteractiveAction);
    useEffect(() => {
      triggerInteractiveActionRef.current = triggerInteractiveAction;
    }, [triggerInteractiveAction]);

    // 1. Initialize WebGLRenderer with PCFSoftShadowMap & Studio Lighting
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        try {
          const canvas = document.createElement('canvas');
          const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
          if (!gl) return true;
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param));
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        } catch {
          return true;
        }
      })();

      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);

      const scene = new THREE.Scene();
      scene.background = null;
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 150);
      camera.position.set(0, 0.05, 5.5);
      camera.lookAt(0, 0, 0);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      const isWallpaperMode =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('wallpaperMode') === '1';
      renderer.setClearColor(0x000000, 0);
      renderer.setSize(width, height);
      renderer.setPixelRatio(
        isSoftwareGl
          ? 1
          : isWallpaperMode
            ? Math.min(window.devicePixelRatio, 2)
            : Math.max(window.devicePixelRatio, 3)
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = isWallpaperMode ? 1.15 : 1.05;

      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      rendererRef.current = renderer;
      container.appendChild(renderer.domElement);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmrem.dispose();

      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 2.3);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xffe4b5, 3.6);
      key.position.set(3.0, 5.0, 6.0);
      key.castShadow = true;
      key.shadow.mapSize.width = 2048;
      key.shadow.mapSize.height = 2048;
      key.shadow.bias = -0.0001;
      scene.add(key);

      const fill = new THREE.DirectionalLight(0xe0f2fe, 2.0);
      fill.position.set(-3.8, 2.2, 4.2);
      scene.add(fill);

      const rim = new THREE.DirectionalLight(0xff75a0, 3.2);
      rim.position.set(-2.0, 4.0, -5.0);
      scene.add(rim);

      lightRigRef.current = { hemi, key, fill, rim, renderer };

      const modelRoot = new THREE.Group();
      scene.add(modelRoot);
      modelRootRef.current = modelRoot;

      let isRotating = false;
      let isMouseTapCandidate = false;
      let downX = 0;
      let downY = 0;
      let prevRotateX = 0;
      let prevMoveTime = 0;
      let downTime = 0;
      const activeTouches = new Map<number, { x: number; y: number }>();

      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();

      const getTouchCentroidX = (): number => {
        let sumX = 0;
        activeTouches.forEach((pt) => {
          sumX += pt.x;
        });
        return activeTouches.size > 0 ? sumX / activeTouches.size : prevRotateX;
      };

      const applyHorizontalDrag = (dx: number) => {
        if (Math.abs(dx) < 0.01) return;
        const now = performance.now();
        const dtMs = Math.max(now - prevMoveTime, 8);
        prevMoveTime = now;
        const deltaAngle = dx * 0.0115;
        const ts = turntableStateRef.current;
        ts.targetY += deltaAngle;
        const instVel = (deltaAngle / dtMs) * 16.666;
        ts.velocityY = THREE.MathUtils.lerp(ts.velocityY, THREE.MathUtils.clamp(instVel, -0.18, 0.18), 0.45);
      };

      const setTapLookFromClient = (clientX: number, clientY: number, isPressing: boolean) => {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const tl = tapLookRef.current;
        tl.ndcX = THREE.MathUtils.clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1.1, 1.1);
        tl.ndcY = THREE.MathUtils.clamp(-((clientY - rect.top) / rect.height) * 2 + 1, -1.1, 1.1);
        tl.active = true;
        tl.pressing = isPressing;
        tl.holdRemaining = 2.6;
      };

      const isFormInputTarget = (target: EventTarget | null): boolean => {
        if (!(target instanceof HTMLElement)) return false;
        const tag = target.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      };

      const onContextMenu = (e: MouseEvent) => {
        e.preventDefault();
      };

      const onPointerDown = (e: PointerEvent) => {
        e.stopPropagation();

        if (e.pointerType === 'mouse') {
          if (e.button === 2) {
            // Desktop 360° smooth horizontal rotation ONLY when holding Right Mouse Button
            e.preventDefault();
            isRotating = true;
            isMouseTapCandidate = false;
            prevRotateX = e.clientX;
            prevMoveTime = performance.now();
            turntableStateRef.current.velocityY = 0;
            try {
              renderer.domElement.setPointerCapture(e.pointerId);
            } catch {
              // Ignore capture failures
            }
          } else if (e.button === 0) {
            // Left click / press-and-hold makes Maya look toward the tapped or held spot on screen
            isRotating = false;
            isMouseTapCandidate = true;
            downX = e.clientX;
            downY = e.clientY;
            downTime = performance.now();
            setTapLookFromClient(e.clientX, e.clientY, true);
          }
          return;
        }

        // Mobile touch: tap/hold makes Maya look toward the touched spot; horizontal drag rotates smoothly
        e.preventDefault();
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        isRotating = true;
        prevRotateX = getTouchCentroidX();
        prevMoveTime = performance.now();
        turntableStateRef.current.velocityY = 0;
        if (activeTouches.size === 1) {
          downX = e.clientX;
          downY = e.clientY;
          downTime = performance.now();
          setTapLookFromClient(e.clientX, e.clientY, true);
        } else {
          tapLookRef.current.pressing = false;
        }
      };

      const onCanvasPointerMove = (e: PointerEvent) => {
        if (e.pointerType === 'mouse') {
          // While holding Left Mouse Button, smoothly follow the pressed position
          if (tapLookRef.current.pressing && !isRotating) {
            if ((e.buttons & 1) === 0) {
              tapLookRef.current.pressing = false;
            } else {
              setTapLookFromClient(e.clientX, e.clientY, true);
            }
          }
          if (!isRotating) return;
          // Ensure Right Mouse Button (bitmask 2) is still held
          if ((e.buttons & 2) === 0) {
            isRotating = false;
            return;
          }
          e.stopPropagation();
          e.preventDefault();
          const dx = e.clientX - prevRotateX;
          prevRotateX = e.clientX;
          applyHorizontalDrag(dx);
          return;
        }

        if (!activeTouches.has(e.pointerId)) return;
        e.stopPropagation();
        e.preventDefault();
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const movedDist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (activeTouches.size === 1 && movedDist <= 12) {
          // Pressing & holding on a spot without dragging keeps Maya looking at that spot
          setTapLookFromClient(e.clientX, e.clientY, true);
          return;
        }
        tapLookRef.current.pressing = false;
        const centroidX = getTouchCentroidX();
        const dx = centroidX - prevRotateX;
        prevRotateX = centroidX;
        applyHorizontalDrag(dx);
      };

      const onWindowPointerDown = (e: PointerEvent) => {
        if (e.target === renderer.domElement || isFormInputTarget(e.target)) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        setTapLookFromClient(e.clientX, e.clientY, true);
      };

      const onWindowPointerMove = (e: PointerEvent) => {
        if (e.pointerType === 'mouse') {
          if (tapLookRef.current.pressing && !isRotating && e.target !== renderer.domElement) {
            if ((e.buttons & 1) === 0) {
              tapLookRef.current.pressing = false;
            } else {
              setTapLookFromClient(e.clientX, e.clientY, true);
            }
          }
          if (!isRotating || e.target === renderer.domElement) return;
          if ((e.buttons & 2) === 0) {
            isRotating = false;
            return;
          }
          const dx = e.clientX - prevRotateX;
          prevRotateX = e.clientX;
          applyHorizontalDrag(dx);
          return;
        }

        if (tapLookRef.current.pressing && e.target !== renderer.domElement) {
          setTapLookFromClient(e.clientX, e.clientY, true);
        }
      };

      const onWindowPointerUp = (e: PointerEvent) => {
        if (e.pointerType === 'mouse') {
          if (e.button === 2) {
            isRotating = false;
          } else if (e.button === 0) {
            tapLookRef.current.pressing = false;
          }
        } else {
          tapLookRef.current.pressing = false;
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        e.stopPropagation();

        if (e.pointerType === 'mouse') {
          if (e.button === 2) {
            e.preventDefault();
            isRotating = false;
            try {
              renderer.domElement.releasePointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
            return;
          }

          if (e.button === 0) {
            tapLookRef.current.pressing = false;
          }

          if (e.button === 0 && isMouseTapCandidate) {
            isMouseTapCandidate = false;
            const elapsed = performance.now() - downTime;
            const totalDx = e.clientX - downX;
            const totalDy = e.clientY - downY;
            if (Math.hypot(totalDx, totalDy) <= 10 && elapsed <= 320) {
              const rect = renderer.domElement.getBoundingClientRect();
              pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

              raycaster.setFromCamera(pointerNdc, camera);
              const hits = raycaster.intersectObjects(modelRoot.children, true);
              if (hits.length > 0) {
                triggerInteractiveActionRef.current();
              }
            }
          }
          return;
        }

        const wasSingleTouch = activeTouches.size === 1;
        activeTouches.delete(e.pointerId);
        if (activeTouches.size > 0) {
          prevRotateX = getTouchCentroidX();
          return;
        }
        isRotating = false;
        tapLookRef.current.pressing = false;

        if (wasSingleTouch) {
          const elapsed = performance.now() - downTime;
          const totalDx = e.clientX - downX;
          const totalDy = e.clientY - downY;
          if (Math.hypot(totalDx, totalDy) <= 12 && elapsed <= 320) {
            const rect = renderer.domElement.getBoundingClientRect();
            pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

            raycaster.setFromCamera(pointerNdc, camera);
            const hits = raycaster.intersectObjects(modelRoot.children, true);
            if (hits.length > 0) {
              triggerInteractiveActionRef.current();
            }
          }
        }
      };

      const onPointerCancel = (e: PointerEvent) => {
        activeTouches.delete(e.pointerId);
        if (activeTouches.size === 0) {
          isRotating = false;
          isMouseTapCandidate = false;
          tapLookRef.current.pressing = false;
        } else {
          prevRotateX = getTouchCentroidX();
        }
      };

      renderer.domElement.addEventListener('contextmenu', onContextMenu);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onCanvasPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerCancel);
      window.addEventListener('pointerdown', onWindowPointerDown, { passive: true });
      window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
      window.addEventListener('pointerup', onWindowPointerUp, { passive: true });

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(Math.round(entry.contentRect.width), 1);
        const h = Math.max(Math.round(entry.contentRect.height), 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      let rafId = 0;
      let softwareTimerId = 0;
      let disposed = false;
      const clock = new THREE.Clock();

      const afterDraw = (fn: () => void) => {
        if (!isSoftwareGl) {
          rafId = requestAnimationFrame(fn);
          return;
        }
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              softwareTimerId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              softwareTimerId = window.setTimeout(() => {
                if (!disposed) rafId = requestAnimationFrame(fn);
              }, 80);
            }
          };
          softwareTimerId = window.setTimeout(poll, 5);
        } else {
          softwareTimerId = window.setTimeout(() => {
            if (!disposed) rafId = requestAnimationFrame(fn);
          }, 80);
        }
      };

      const tick = () => {
        if (disposed) return;
        const delta = Math.min(clock.getDelta(), 0.05);
        const elapsedSec = clock.getElapsedTime();
        const rig = characterRigRef.current;
        const cfg = liveConfigRef.current;

        // 1. Restore pre-procedural bone quaternions before AnimationMixer advances
        if (rig) {
          restoreTrackedBone(rig.pelvis);
          restoreTrackedBone(rig.lowerSpine);
          restoreTrackedBone(rig.midSpine);
          restoreTrackedBone(rig.spine);
          restoreTrackedBone(rig.neck);
          restoreTrackedBone(rig.head);
          restoreTrackedBone(rig.leftShoulder);
          restoreTrackedBone(rig.leftArm);
          restoreTrackedBone(rig.leftForeArm);
          restoreTrackedBone(rig.leftHand);
          restoreTrackedBone(rig.rightShoulder);
          restoreTrackedBone(rig.rightArm);
          restoreTrackedBone(rig.rightForeArm);
          restoreTrackedBone(rig.rightHand);
          restoreTrackedBone(rig.leftThigh);
          restoreTrackedBone(rig.leftCalf);
          restoreTrackedBone(rig.leftFoot);
          restoreTrackedBone(rig.rightThigh);
          restoreTrackedBone(rig.rightCalf);
          restoreTrackedBone(rig.rightFoot);
          for (let i = 0; i < rig.rightFingers.length; i++) {
            restoreTrackedBone(rig.rightFingers[i]);
          }
        }

        // 2. Advance embedded GLB skeletal animation
        if (mixerRef.current) {
          mixerRef.current.timeScale = Math.max(cfg.animationSpeed, 0.1);
          mixerRef.current.update(delta);
        }

        // 3. Smoothly damp standing pose blend weights & pose-specific gaze angles
        const pw = poseWeightsRef.current;
        pw.simple = THREE.MathUtils.damp(
          pw.simple,
          cfg.standingPose === 'simple' ? 1 : 0,
          6.5,
          delta
        );
        pw.handOnHip = THREE.MathUtils.damp(
          pw.handOnHip,
          cfg.standingPose === 'hand_on_hip' ? 1 : 0,
          6.5,
          delta
        );
        pw.crossedArms = THREE.MathUtils.damp(
          pw.crossedArms,
          cfg.standingPose === 'crossed_arms' ? 1 : 0,
          6.5,
          delta
        );

        const targetGaze = POSE_GAZE_PRESETS[cfg.standingPose] ?? POSE_GAZE_PRESETS.default;
        const gaze = poseGazeRef.current;
        gaze.headYaw = THREE.MathUtils.damp(gaze.headYaw, targetGaze.headYaw, 6.0, delta);
        gaze.headPitch = THREE.MathUtils.damp(gaze.headPitch, targetGaze.headPitch, 6.0, delta);
        gaze.headRoll = THREE.MathUtils.damp(gaze.headRoll, targetGaze.headRoll, 6.0, delta);
        gaze.neckYaw = THREE.MathUtils.damp(gaze.neckYaw, targetGaze.neckYaw, 6.0, delta);
        gaze.neckPitch = THREE.MathUtils.damp(gaze.neckPitch, targetGaze.neckPitch, 6.0, delta);
        gaze.neckRoll = THREE.MathUtils.damp(gaze.neckRoll, targetGaze.neckRoll, 6.0, delta);

        // Advance organic BGMI-style lobby look-around cycle while Simple Pose is active
        const simpleLook = simpleLookRef.current;
        if (pw.simple > 0.05) {
          simpleLook.stepElapsed += delta;
          const activeStep = SIMPLE_LOBBY_LOOK_STEPS[simpleLook.stepIndex];
          if (simpleLook.stepElapsed >= activeStep.duration) {
            simpleLook.stepElapsed -= activeStep.duration;
            simpleLook.stepIndex = (simpleLook.stepIndex + 1) % SIMPLE_LOBBY_LOOK_STEPS.length;
          }
          const curStep = SIMPLE_LOBBY_LOOK_STEPS[simpleLook.stepIndex];
          simpleLook.yaw = THREE.MathUtils.damp(simpleLook.yaw, curStep.yaw, 2.9, delta);
          simpleLook.pitch = THREE.MathUtils.damp(simpleLook.pitch, curStep.pitch, 2.9, delta);
          simpleLook.roll = THREE.MathUtils.damp(simpleLook.roll, curStep.roll, 2.9, delta);
        } else {
          simpleLook.stepElapsed = 0;
          simpleLook.stepIndex = 0;
          simpleLook.yaw = THREE.MathUtils.damp(simpleLook.yaw, 0, 5.0, delta);
          simpleLook.pitch = THREE.MathUtils.damp(simpleLook.pitch, 0, 5.0, delta);
          simpleLook.roll = THREE.MathUtils.damp(simpleLook.roll, 0, 5.0, delta);
        }

        // Advance tap / press-and-hold screen look-at blend weight
        const tapLook = tapLookRef.current;
        if (tapLook.active && !tapLook.pressing) {
          tapLook.holdRemaining -= delta;
          if (tapLook.holdRemaining <= 0) {
            tapLook.active = false;
            tapLook.holdRemaining = 0;
          }
        }
        tapLook.weight = THREE.MathUtils.damp(
          tapLook.weight,
          tapLook.active ? 1 : 0,
          tapLook.active ? 9.0 : 3.2,
          delta
        );

        // 4. Compute friendly Right-Arm "Wave Hi" pose envelope (no body spin)
        let waveWeight = 0;
        let waveSwing = 0;
        let glowBoost = 0;

        const wave = waveHiRef.current;
        if (wave.active) {
          wave.elapsed += delta;
          const t = wave.elapsed;
          const rampIn = THREE.MathUtils.smoothstep(t, 0.0, 0.38);
          const rampOut = 1 - THREE.MathUtils.smoothstep(t, 1.58, wave.duration);
          waveWeight = rampIn * rampOut;

          // Exactly 2 crisp friendly hand waves during the raised-arm window
          const waveU = THREE.MathUtils.clamp((t - 0.32) / 1.28, 0, 1);
          const swingEnv =
            THREE.MathUtils.smoothstep(waveU, 0.0, 0.12) *
            (1 - THREE.MathUtils.smoothstep(waveU, 0.88, 1.0));
          waveSwing = Math.sin(waveU * Math.PI * 4) * swingEnv;
          glowBoost = waveWeight * 0.35;

          if (t >= wave.duration) {
            wave.active = false;
            wave.elapsed = 0;
            onWaveHiStateChangeRef.current?.(false);
          }
        }

        // Smoothly damp 360° horizontal rotation when dragging left/right with right-click or touch
        if (turntableGroupRef.current) {
          const ts = turntableStateRef.current;
          if (!isRotating && Math.abs(ts.velocityY) > 0.0001) {
            ts.targetY += ts.velocityY * (delta * 60) * 0.55;
            ts.velocityY *= Math.exp(-7.5 * delta);
            if (Math.abs(ts.velocityY) < 0.0001) {
              ts.velocityY = 0;
            }
          }
          ts.currentY = THREE.MathUtils.damp(ts.currentY, ts.targetY, 12.0, delta);
          turntableGroupRef.current.rotation.y = ts.currentY;
        }

        // 5. Keep Maya firmly grounded on the floor with ZERO hover tilt wobble
        if (floatTiltGroupRef.current) {
          floatTiltGroupRef.current.position.set(cfg.modelPosX, cfg.modelPosY, 0);
          floatTiltGroupRef.current.rotation.set(0, 0, 0);
        }

        // 6. Grounded Standing Poses + Dynamic Pose Gaze + Right-Arm "Wave Hi" + 3D Outfit Geometry
        if (rig && turntableGroupRef.current) {
          turntableGroupRef.current.updateMatrixWorld(true);
          turntableGroupRef.current.getWorldQuaternion(_charWorldQuat);

          // Compute live torso frame from actual shoulder positions so all standing poses match city_idle orientation cleanly
          _torsoUp.copy(_CHAR_AXIS_Y).applyQuaternion(_charWorldQuat).normalize();
          if (rig.leftArm && rig.rightArm) {
            rig.leftArm.node.getWorldPosition(_lShPos);
            rig.rightArm.node.getWorldPosition(_rShPos);
            _torsoLeft.copy(_lShPos).sub(_rShPos);
            // Project onto horizontal plane so torsoLeft is perpendicular to torsoUp
            _torsoLeft.addScaledVector(_torsoUp, -_torsoLeft.dot(_torsoUp));
            if (_torsoLeft.lengthSq() > 1e-6) {
              _torsoLeft.normalize();
            } else {
              _torsoLeft.copy(_CHAR_AXIS_X).applyQuaternion(_charWorldQuat).normalize();
            }
          } else {
            _torsoLeft.copy(_CHAR_AXIS_X).applyQuaternion(_charWorldQuat).normalize();
          }
          _torsoFwd.crossVectors(_torsoLeft, _torsoUp).normalize();

          // Right-arm pose factor smoothly yields to Wave Hi so she waves cleanly from any standing pose
          const rightArmFree = 1.0 - waveWeight;

          // --- 6A. SIMPLE POSE (BGMI-style grounded lobby stance + natural idle breathing & look-around) ---
          if (pw.simple > 0.002) {
            const w = pw.simple;
            const lobbyBreath = Math.sin(elapsedSec * 1.65); // Calm ~3.8s resting breath cycle
            const lobbySway = Math.sin(elapsedSec * 0.72);   // Subtle grounded weight shift

            // Square Maya forward toward the user (+Z) in a relaxed, natural BGMI lobby stance
            rotateBoneInCharacterSpace(rig.pelvis, _charWorldQuat, _CHAR_AXIS_Y, -0.70 * w);

            // Recompute live torso basis after squaring pelvis so limbs align cleanly forward
            if (rig.leftArm && rig.rightArm) {
              rig.leftArm.node.updateMatrixWorld(true);
              rig.rightArm.node.updateMatrixWorld(true);
              rig.leftArm.node.getWorldPosition(_lShPos);
              rig.rightArm.node.getWorldPosition(_rShPos);
              _torsoLeft.copy(_lShPos).sub(_rShPos);
              _torsoLeft.addScaledVector(_torsoUp, -_torsoLeft.dot(_torsoUp));
              if (_torsoLeft.lengthSq() > 1e-6) {
                _torsoLeft.normalize();
              } else {
                _torsoLeft.copy(_CHAR_AXIS_X).applyQuaternion(_charWorldQuat).normalize();
              }
              _torsoFwd.crossVectors(_torsoLeft, _torsoUp).normalize();
            }

            // Grounded balanced BGMI lobby stance on legs with flat planted feet
            rotateBoneWorldAxis(rig.leftThigh, _torsoFwd, -0.055 * w);
            rotateBoneWorldAxis(rig.leftFoot, _torsoFwd, 0.055 * w);
            rotateBoneWorldAxis(rig.rightThigh, _torsoFwd, 0.055 * w);
            rotateBoneWorldAxis(rig.rightFoot, _torsoFwd, -0.055 * w);

            // Subtle natural idle torso breathing & gentle weight shift (upright, never leaning back)
            rotateBoneWorldAxis(rig.lowerSpine, _torsoFwd, lobbySway * 0.018 * w);
            rotateBoneWorldAxis(rig.midSpine, _torsoLeft, (0.012 + lobbyBreath * 0.014) * w);
            rotateBoneWorldAxis(rig.spine, _torsoLeft, (0.01 + lobbyBreath * 0.018) * w);
            const activeSpineLookYaw =
              simpleLook.yaw * (1 - tapLook.weight) + tapLook.yaw * tapLook.weight;
            rotateBoneWorldAxis(
              rig.spine,
              _torsoUp,
              activeSpineLookYaw * 0.14 * w * (1 - waveWeight)
            );

            // Soft breathing lift on clavicles/shoulders
            rotateBoneWorldAxis(rig.leftShoulder, _torsoFwd, lobbyBreath * 0.024 * w);
            if (rightArmFree > 0.002) {
              rotateBoneWorldAxis(rig.rightShoulder, _torsoFwd, -lobbyBreath * 0.024 * w * rightArmFree);
            }

            // Relaxed BGMI lobby unarmed arms: natural hip clearance, soft elbow bend & subtle breath sway
            const armBreath = lobbyBreath * 0.018;
            const armSway = Math.sin(elapsedSec * 0.72 + 0.55) * 0.016;
            aimBoneTowardDirection(
              rig.leftArm,
              rig.leftForeArm,
              setTorsoDir(_poseTargetDir, 0.21 + armBreath, -0.97, 0.05 + armSway),
              w
            );
            aimBoneTowardDirection(
              rig.leftForeArm,
              rig.leftHand,
              setTorsoDir(_poseTargetDir, 0.07 + armBreath * 0.5, -0.95, 0.25 + armSway),
              w
            );

            if (rightArmFree > 0.002) {
              const rw = w * rightArmFree;
              aimBoneTowardDirection(
                rig.rightArm,
                rig.rightForeArm,
                setTorsoDir(_poseTargetDir, -0.21 - armBreath, -0.97, 0.05 - armSway),
                rw
              );
              aimBoneTowardDirection(
                rig.rightForeArm,
                rig.rightHand,
                setTorsoDir(_poseTargetDir, -0.07 - armBreath * 0.5, -0.95, 0.25 - armSway),
                rw
              );
            }
          }

          // --- 6B. HAND ON HIP (Stylish casual pose, left hand resting cleanly on left hip) ---
          if (pw.handOnHip > 0.002) {
            const w = pw.handOnHip;
            const calmBreath = Math.sin(elapsedSec * 1.65) * 0.014;
            // Subtle stylish hip & spine sway + soft resting breath
            rotateBoneWorldAxis(rig.lowerSpine, _torsoFwd, 0.07 * w);
            rotateBoneWorldAxis(rig.midSpine, _torsoLeft, calmBreath * w);
            rotateBoneWorldAxis(rig.spine, _torsoFwd, -0.08 * w);
            rotateBoneWorldAxis(rig.spine, _torsoUp, 0.06 * w);
            rotateBoneWorldAxis(rig.spine, _torsoLeft, calmBreath * 1.15 * w);

            // Left upper arm angled stylishly outward so elbow pops clean
            aimBoneTowardDirection(
              rig.leftArm,
              rig.leftForeArm,
              setTorsoDir(_poseTargetDir, 0.78, -0.58, -0.18),
              w
            );

            // Aim left forearm straight back onto her left hip waist (zero clipping)
            if (rig.pelvis && rig.leftForeArm && rig.leftHand) {
              rig.pelvis.node.updateMatrixWorld(true);
              rig.pelvis.node.getWorldPosition(_pelvisPos);
              rig.leftForeArm.node.updateMatrixWorld(true);
              rig.leftForeArm.node.getWorldPosition(_elbowPos);

              _poseTargetPoint
                .copy(_pelvisPos)
                .addScaledVector(_torsoLeft, 0.145)
                .addScaledVector(_torsoUp, 0.055)
                .addScaledVector(_torsoFwd, 0.045);

              _poseTargetDir.copy(_poseTargetPoint).sub(_elbowPos);
              if (_poseTargetDir.lengthSq() > 1e-6) {
                _poseTargetDir.normalize();
                aimBoneTowardDirection(rig.leftForeArm, rig.leftHand, _poseTargetDir, w);
              }
              rotateBoneWorldAxis(rig.leftHand, _torsoFwd, 0.35 * w);
            }

            // Relaxed right arm poise at side (yields smoothly to Wave Hi)
            if (rightArmFree > 0.002) {
              const rw = w * rightArmFree;
              aimBoneTowardDirection(
                rig.rightArm,
                rig.rightForeArm,
                setTorsoDir(_poseTargetDir, -0.3, -0.94, 0.08),
                rw
              );
              aimBoneTowardDirection(
                rig.rightForeArm,
                rig.rightHand,
                setTorsoDir(_poseTargetDir, -0.16, -0.88, 0.44),
                rw
              );
            }
          }

          // --- 6C. CROSSED ARMS (Cool attitude pose with arms folded across chest) ---
          if (pw.crossedArms > 0.002) {
            const w = pw.crossedArms;
            const calmBreath = Math.sin(elapsedSec * 1.65) * 0.014;
            // Cool slight lean back, soft resting breath & relaxed grounded stance
            rotateBoneWorldAxis(rig.midSpine, _torsoLeft, calmBreath * w);
            rotateBoneWorldAxis(rig.spine, _torsoLeft, (-0.05 + calmBreath * 1.1) * w);
            rotateBoneWorldAxis(rig.leftThigh, _torsoFwd, -0.07 * w);
            rotateBoneWorldAxis(rig.leftFoot, _torsoFwd, 0.07 * w);
            rotateBoneWorldAxis(rig.rightThigh, _torsoFwd, 0.07 * w);
            rotateBoneWorldAxis(rig.rightFoot, _torsoFwd, -0.07 * w);

            // Left arm brought forward & folded smoothly across lower ribcage
            rotateBoneWorldAxis(rig.leftShoulder, _torsoUp, 0.12 * w);
            aimBoneTowardDirection(
              rig.leftArm,
              rig.leftForeArm,
              setTorsoDir(_poseTargetDir, 0.24, -0.80, 0.55),
              w
            );
            aimBoneTowardDirection(
              rig.leftForeArm,
              rig.leftHand,
              setTorsoDir(_poseTargetDir, -0.94, 0.12, 0.32),
              w
            );

            // Right arm folded slightly above & in front of left forearm (yields cleanly to Wave Hi)
            if (rightArmFree > 0.002) {
              const rw = w * rightArmFree;
              rotateBoneWorldAxis(rig.rightShoulder, _torsoUp, -0.12 * rw);
              aimBoneTowardDirection(
                rig.rightArm,
                rig.rightForeArm,
                setTorsoDir(_poseTargetDir, -0.24, -0.76, 0.60),
                rw
              );
              aimBoneTowardDirection(
                rig.rightForeArm,
                rig.rightHand,
                setTorsoDir(_poseTargetDir, 0.92, 0.20, 0.34),
                rw
              );
            }
          }

          // --- 6D. Dynamic Pose-Specific Gaze + Tap/Hold Screen Look-At + BGMI Lobby Look-Around ---
          const subtleLivingBreathYaw = Math.sin(elapsedSec * 0.55) * 0.022 * (1 - waveWeight);
          const gazeKeep = 1 - waveWeight * 0.72;

          // Compute exact 3D head-to-screen-tap look direction (only on tap or press-and-hold; never on hover)
          if (tapLook.weight > 0.002 && rig.head) {
            rig.head.node.updateMatrixWorld(true);
            rig.head.node.getWorldPosition(_headWorldPos);
            _headNdc.copy(_headWorldPos).project(camera);

            _tapOnCharPlane.set(tapLook.ndcX, tapLook.ndcY, _headNdc.z).unproject(camera);
            _camToHeadDir.copy(camera.position).sub(_headWorldPos);
            if (_camToHeadDir.lengthSq() > 1e-6) {
              _camToHeadDir.normalize();
            } else {
              _camToHeadDir.set(0, 0, 1);
            }

            _invCharWorldQuat.copy(_charWorldQuat).invert();
            _tapLookDir
              .copy(_tapOnCharPlane)
              .sub(_headWorldPos)
              .addScaledVector(_camToHeadDir, 2.2)
              .applyQuaternion(_invCharWorldQuat);

            const facingFactor = THREE.MathUtils.smoothstep(_tapLookDir.z, -0.35, 0.25);
            const safeForwardZ = Math.max(_tapLookDir.z, 0.45);
            const horizDist = Math.hypot(_tapLookDir.x, safeForwardZ);

            const desiredTapYaw = THREE.MathUtils.clamp(
              Math.atan2(_tapLookDir.x, safeForwardZ) * 0.92 * facingFactor,
              -0.66,
              0.66
            );
            const desiredTapPitch = THREE.MathUtils.clamp(
              Math.atan2(-_tapLookDir.y, horizDist) * 0.78 * facingFactor,
              -0.2,
              0.46
            );
            const desiredTapRoll = THREE.MathUtils.clamp(-desiredTapYaw * 0.14, -0.09, 0.09);

            tapLook.yaw = THREE.MathUtils.damp(tapLook.yaw, desiredTapYaw, 10.5, delta);
            tapLook.pitch = THREE.MathUtils.damp(tapLook.pitch, desiredTapPitch, 10.5, delta);
            tapLook.roll = THREE.MathUtils.damp(tapLook.roll, desiredTapRoll, 9.5, delta);
          } else {
            tapLook.yaw = THREE.MathUtils.damp(tapLook.yaw, 0, 5.0, delta);
            tapLook.pitch = THREE.MathUtils.damp(tapLook.pitch, 0, 5.0, delta);
            tapLook.roll = THREE.MathUtils.damp(tapLook.roll, 0, 5.0, delta);
          }

          const tapGazeBlend = tapLook.weight * gazeKeep;
          const simpleLookWeight = pw.simple * gazeKeep * (1 - tapLook.weight);
          const lookMicroYaw = Math.sin(elapsedSec * 1.15) * 0.014;
          const lookMicroPitch = Math.sin(elapsedSec * 1.65 - 0.5) * 0.012;
          const liveLookYaw = (simpleLook.yaw + lookMicroYaw) * simpleLookWeight + tapLook.yaw * tapGazeBlend;
          const liveLookPitch = (simpleLook.pitch + lookMicroPitch) * simpleLookWeight + tapLook.pitch * tapGazeBlend;
          const liveLookRoll = simpleLook.roll * simpleLookWeight + tapLook.roll * tapGazeBlend;

          // Subtle upper-torso follow toward tapped/held side in non-simple poses too
          if (tapGazeBlend > 0.002 && pw.simple < 0.99) {
            rotateBoneInCharacterSpace(
              rig.spine,
              _charWorldQuat,
              _CHAR_AXIS_Y,
              tapLook.yaw * 0.12 * tapGazeBlend * (1 - pw.simple)
            );
          }

          rotateBoneInCharacterSpace(
            rig.spine,
            _charWorldQuat,
            _CHAR_AXIS_Z,
            -0.035 * waveWeight
          );

          rotateBoneInCharacterSpace(
            rig.neck,
            _charWorldQuat,
            _CHAR_AXIS_Y,
            gaze.neckYaw * gazeKeep + liveLookYaw * 0.38
          );
          rotateBoneInCharacterSpace(
            rig.neck,
            _charWorldQuat,
            _CHAR_AXIS_X,
            gaze.neckPitch * gazeKeep + liveLookPitch * 0.34
          );
          rotateBoneInCharacterSpace(
            rig.neck,
            _charWorldQuat,
            _CHAR_AXIS_Z,
            gaze.neckRoll * gazeKeep + liveLookRoll * 0.3
          );

          rotateBoneInCharacterSpace(
            rig.head,
            _charWorldQuat,
            _CHAR_AXIS_Y,
            gaze.headYaw * gazeKeep +
              liveLookYaw * 0.62 +
              subtleLivingBreathYaw * (1 - pw.simple) * (1 - tapLook.weight) -
              0.06 * waveWeight
          );
          rotateBoneInCharacterSpace(
            rig.head,
            _charWorldQuat,
            _CHAR_AXIS_X,
            gaze.headPitch * gazeKeep + liveLookPitch * 0.66 + 0.01 * waveWeight
          );
          rotateBoneInCharacterSpace(
            rig.head,
            _charWorldQuat,
            _CHAR_AXIS_Z,
            gaze.headRoll * gazeKeep + liveLookRoll * 0.7 + 0.11 * waveWeight
          );

          // --- 6E. Right Arm & Hand friendly "Wave Hi" pose ---
          if (waveWeight > 0.001 && rig.rightArm && rig.rightForeArm && rig.rightHand) {
            rotateBoneInCharacterSpace(
              rig.rightShoulder,
              _charWorldQuat,
              _CHAR_AXIS_NEG_Z,
              0.24 * waveWeight
            );

            rotateBoneInCharacterSpace(
              rig.rightArm,
              _charWorldQuat,
              _CHAR_AXIS_NEG_Z,
              1.95 * waveWeight
            );
            rotateBoneInCharacterSpace(
              rig.rightArm,
              _charWorldQuat,
              _CHAR_AXIS_Y,
              0.32 * waveWeight
            );
            rotateBoneInCharacterSpace(
              rig.rightArm,
              _charWorldQuat,
              _CHAR_AXIS_ARM_ROLL,
              -0.35 * waveWeight
            );

            rig.rightArm.node.updateMatrixWorld(true);
            rig.rightForeArm.node.getWorldPosition(_elbowPos);
            rig.rightHand.node.getWorldPosition(_handPos);
            _foreDir.copy(_handPos).sub(_elbowPos);

            if (_foreDir.lengthSq() > 1e-6) {
              _foreDir.normalize();
              _desiredForeDir
                .set(-0.14 + waveSwing * 0.26, 0.96, 0.24)
                .normalize()
                .applyQuaternion(_charWorldQuat);

              _alignQuat.setFromUnitVectors(_foreDir, _desiredForeDir);
              _blendQuat.identity().slerp(_alignQuat, waveWeight);

              beginTrackedBoneEdit(rig.rightForeArm);
              if (rig.rightForeArm.node.parent) {
                rig.rightForeArm.node.parent.getWorldQuaternion(_parentWorldQuat);
              } else {
                _parentWorldQuat.identity();
              }
              rig.rightForeArm.node.getWorldQuaternion(_boneWorldQuat);
              rig.rightForeArm.node.quaternion
                .copy(_parentWorldQuat)
                .invert()
                .multiply(_blendQuat)
                .multiply(_boneWorldQuat);
              rig.rightForeArm.node.updateMatrixWorld(true);

              rig.rightHand.node.getWorldQuaternion(_boneWorldQuat);
              _palmNow.copy(_LOCAL_PALM_Y).applyQuaternion(_boneWorldQuat);
              _targetPalm.copy(_CHAR_AXIS_Z).applyQuaternion(_charWorldQuat);

              _proj1.copy(_palmNow).addScaledVector(_desiredForeDir, -_palmNow.dot(_desiredForeDir));
              _proj2
                .copy(_targetPalm)
                .addScaledVector(_desiredForeDir, -_targetPalm.dot(_desiredForeDir));

              if (_proj1.lengthSq() > 1e-6 && _proj2.lengthSq() > 1e-6) {
                _proj1.normalize();
                _proj2.normalize();
                _crossTmp.crossVectors(_proj1, _proj2);
                const twistAngle = Math.atan2(
                  _desiredForeDir.dot(_crossTmp),
                  THREE.MathUtils.clamp(_proj1.dot(_proj2), -1, 1)
                );
                rotateBoneWorldAxis(rig.rightForeArm, _desiredForeDir, twistAngle * 0.5 * waveWeight);
                rotateBoneWorldAxis(rig.rightHand, _desiredForeDir, twistAngle * 0.5 * waveWeight);
              }
            }

            rotateBoneInCharacterSpace(
              rig.rightHand,
              _charWorldQuat,
              _CHAR_AXIS_Z,
              -waveSwing * 0.38 * waveWeight
            );

            for (let i = 0; i < rig.rightFingers.length; i++) {
              const f = rig.rightFingers[i];
              beginTrackedBoneEdit(f);
              f.node.rotation.z -= 0.14 * waveWeight;
            }
          }

          // --- 7. Smoothly transition Outfit, Shoes, and Hair PBR Shader Uniforms ---
          const outfitPreset = OUTFIT_PRESETS[cfg.outfitTheme] ?? OUTFIT_PRESETS.lotus_princess;
          const shoesPreset = SHOES_PRESETS[cfg.shoesStyle] ?? SHOES_PRESETS.classic_gold;
          const hairPreset = DEFAULT_HAIR_PRESET;
          const colorLerpAlpha = 1 - Math.exp(-7.5 * delta);

          for (let i = 0; i < rig.styleUniforms.length; i++) {
            const u = rig.styleUniforms[i];
            u.uTime.value = elapsedSec;

            // Outfit
            u.uOutfitBlend.value = THREE.MathUtils.damp(u.uOutfitBlend.value, outfitPreset.blend, 7.5, delta);
            u.uOutfitPrimary.value.lerp(_targetColorTmp.setHex(outfitPreset.primary), colorLerpAlpha);
            u.uOutfitSecondary.value.lerp(_targetColorTmp.setHex(outfitPreset.secondary), colorLerpAlpha);
            u.uOutfitAccent.value.lerp(_targetColorTmp.setHex(outfitPreset.accent), colorLerpAlpha);
            u.uOutfitEmissiveA.value.lerp(_targetColorTmp.setHex(outfitPreset.emissiveA), colorLerpAlpha);
            u.uOutfitEmissiveB.value.lerp(_targetColorTmp.setHex(outfitPreset.emissiveB), colorLerpAlpha);
            u.uOutfitEmissiveStrength.value = THREE.MathUtils.damp(
              u.uOutfitEmissiveStrength.value,
              outfitPreset.emissiveStrength,
              7.5,
              delta
            );
            u.uOutfitRoughness.value = THREE.MathUtils.damp(
              u.uOutfitRoughness.value,
              outfitPreset.roughness,
              7.5,
              delta
            );
            u.uOutfitMetalness.value = THREE.MathUtils.damp(
              u.uOutfitMetalness.value,
              outfitPreset.metalness,
              7.5,
              delta
            );
            u.uOutfitTrimMetalness.value = THREE.MathUtils.damp(
              u.uOutfitTrimMetalness.value,
              outfitPreset.trimMetalness,
              7.5,
              delta
            );
            u.uOutfitRimStrength.value = THREE.MathUtils.damp(
              u.uOutfitRimStrength.value,
              outfitPreset.rimStrength,
              7.5,
              delta
            );
            u.uSleekMorph.value = THREE.MathUtils.damp(
              u.uSleekMorph.value,
              outfitPreset.sleekMorph,
              8.0,
              delta
            );

            // Shoes
            u.uShoeBlend.value = THREE.MathUtils.damp(u.uShoeBlend.value, shoesPreset.blend, 7.5, delta);
            u.uShoePrimary.value.lerp(_targetColorTmp.setHex(shoesPreset.primary), colorLerpAlpha);
            u.uShoeAccent.value.lerp(_targetColorTmp.setHex(shoesPreset.accent), colorLerpAlpha);
            u.uShoeEmissive.value.lerp(_targetColorTmp.setHex(shoesPreset.emissive), colorLerpAlpha);
            u.uShoeEmissiveStrength.value = THREE.MathUtils.damp(
              u.uShoeEmissiveStrength.value,
              shoesPreset.emissiveStrength,
              7.5,
              delta
            );
            u.uShoeRoughness.value = THREE.MathUtils.damp(
              u.uShoeRoughness.value,
              shoesPreset.roughness,
              7.5,
              delta
            );
            u.uShoeMetalness.value = THREE.MathUtils.damp(
              u.uShoeMetalness.value,
              shoesPreset.metalness,
              7.5,
              delta
            );

            // Hair
            u.uHairBlend.value = THREE.MathUtils.damp(u.uHairBlend.value, hairPreset.blend, 7.0, delta);
            u.uHairRoot.value.lerp(_targetColorTmp.setHex(hairPreset.root), colorLerpAlpha);
            u.uHairTip.value.lerp(_targetColorTmp.setHex(hairPreset.tip), colorLerpAlpha);
            u.uHairHighlight.value.lerp(_targetColorTmp.setHex(hairPreset.highlight), colorLerpAlpha);
            u.uHairEmissive.value.lerp(_targetColorTmp.setHex(hairPreset.emissive), colorLerpAlpha);
            u.uHairEmissiveStrength.value = THREE.MathUtils.damp(
              u.uHairEmissiveStrength.value,
              hairPreset.emissiveStrength,
              7.0,
              delta
            );
            u.uHairRoughness.value = THREE.MathUtils.damp(
              u.uHairRoughness.value,
              hairPreset.roughness,
              7.0,
              delta
            );
            u.uHairMetalness.value = THREE.MathUtils.damp(
              u.uHairMetalness.value,
              hairPreset.metalness,
              7.0,
              delta
            );
          }

          // --- 8. Update 3D Outfit Clothing Geometry Attachments (Royal Crimson Cape & Collar) ---
          if (rig.outfitAttachments) {
            rig.outfitAttachments.update(cfg.outfitTheme, elapsedSec, delta);
          }

          // --- 9. Harmonize & pulsate floating lotus flower prop with active outfit theme ---
          if (rig.flowerMaterials.length > 0) {
            const flowerPulse = 0.5 + 0.5 * Math.sin(elapsedSec * 3.5);
            const intensity = 0.6 + 0.6 * flowerPulse + glowBoost;
            _targetColorTmp.setHex(outfitPreset.flowerEmissive);
            for (let i = 0; i < rig.flowerMaterials.length; i++) {
              rig.flowerMaterials[i].emissive.lerp(_targetColorTmp, colorLerpAlpha);
              rig.flowerMaterials[i].emissiveIntensity = intensity;
            }
          }
        }

        renderer.render(scene, camera);
        afterDraw(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        window.clearTimeout(softwareTimerId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('contextmenu', onContextMenu);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onCanvasPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
        window.removeEventListener('pointerdown', onWindowPointerDown);
        window.removeEventListener('pointermove', onWindowPointerMove);
        window.removeEventListener('pointerup', onWindowPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        if (modelRootRef.current) {
          disposeObjectTree(modelRootRef.current);
        }
        characterRigRef.current = null;
        floatTiltGroupRef.current = null;
        turntableGroupRef.current = null;
        mixerRef.current = null;
        currentActionRef.current = null;
        idleActionRef.current = null;
        clipsRef.current = [];
        lightRigRef.current = null;
        sceneRef.current = null;
        rendererRef.current = null;
        envRT.dispose();
        renderer.dispose();
        if (container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Auto-trigger friendly 2-wave "Wave Hi" greeting whenever the phone wakes up from screen-off or app resumes
    useEffect(() => {
      let lastAutoWaveAt = 0;
      let wasHidden = document.visibilityState === 'hidden';

      const triggerGreetingOnWake = () => {
        if (!characterRigRef.current) return;
        const now = performance.now();
        if (now - lastAutoWaveAt < 900) return;
        lastAutoWaveAt = now;
        startWaveHiPose();
      };

      const onVisibilityChange = () => {
        if (document.visibilityState === 'hidden') {
          wasHidden = true;
          return;
        }
        if (document.visibilityState === 'visible' && wasHidden) {
          wasHidden = false;
          triggerGreetingOnWake();
        }
      };

      const onPageShow = (e: PageTransitionEvent) => {
        if (e.persisted) {
          wasHidden = false;
          triggerGreetingOnWake();
        }
      };

      const onNativeWake = () => {
        wasHidden = false;
        triggerGreetingOnWake();
      };

      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('pageshow', onPageShow);
      document.addEventListener('resume', onNativeWake);
      window.addEventListener('rider-screen-wake', onNativeWake);

      return () => {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('pageshow', onPageShow);
        document.removeEventListener('resume', onNativeWake);
        window.removeEventListener('rider-screen-wake', onNativeWake);
      };
    }, [startWaveHiPose]);

    // 2. Load GLB model with crisp textures + region-masked customization shaders
    useEffect(() => {
      const modelRoot = modelRootRef.current;
      if (!modelRoot) return;

      let cancelled = false;
      let activeMixer: THREE.AnimationMixer | null = null;
      let onMixerFinished: ((e: { action: THREE.AnimationAction }) => void) | null = null;

      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
      }
      currentActionRef.current = null;
      idleActionRef.current = null;
      clipsRef.current = [];
      characterRigRef.current = null;
      floatTiltGroupRef.current = null;
      turntableGroupRef.current = null;

      while (modelRoot.children.length > 0) {
        const child = modelRoot.children[0];
        modelRoot.remove(child);
        disposeObjectTree(child);
      }

      const glbEntry =
        availableGlbModels.find((m) => m.id === activeModelId) ?? availableGlbModels[0];

      if (!glbEntry) {
        setLoadProgress(null);
        setLoadError('No .glb character model available.');
        onAnimationsLoadedRef.current([], '');
        return;
      }

      setLoadError(null);
      setLoadProgress(5);

      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');

      const loader = new GLTFLoader();
      loader.setDRACOLoader(dracoLoader);

      loader.load(
        glbEntry.url,
        (gltf) => {
          dracoLoader.dispose();
          if (cancelled) {
            disposeObjectTree(gltf.scene);
            return;
          }

          const model = gltf.scene;
          const renderer = rendererRef.current;
          const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 16;
          const flowerMaterials: THREE.MeshStandardMaterial[] = [];
          const styleUniforms: StyleShaderUniforms[] = [];
          const styledMaterials = new Set<THREE.MeshStandardMaterial>();
          const cfg = liveConfigRef.current;

          model.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.frustumCulled = false;
              mesh.castShadow = true;
              mesh.receiveShadow = true;

              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              const meshNameLower = mesh.name.toLowerCase();
              const isFaceMesh = /high3|face|eye|mouth|lash/i.test(meshNameLower);
              const isFxPropMesh = /fx|hehua|flower|lotus|petal|particle|glow/i.test(meshNameLower);

              let hasRegionMask = false;
              if (!isFaceMesh && !isFxPropMesh) {
                hasRegionMask = attachRegionMaskAttribute(mesh);
              }

              for (const mat of mats) {
                if (mat && (mat as THREE.MeshStandardMaterial).roughness !== undefined) {
                  const stdMat = mat as THREE.MeshStandardMaterial;
                  stdMat.envMapIntensity = 1.6;

                  stdMat.bumpMap = null;
                  stdMat.roughnessMap = null;

                  const nameLower = (mesh.name + ' ' + (stdMat.name || '')).toLowerCase();
                  if (
                    /flower|lotus|hehua|petal|gold|gem|crystal|ornament|accessory|hand|weapon|prop/i.test(
                      nameLower
                    )
                  ) {
                    const outfitPreset =
                      OUTFIT_PRESETS[cfg.outfitTheme] ?? OUTFIT_PRESETS.lotus_princess;
                    stdMat.emissive.setHex(outfitPreset.flowerEmissive);
                    stdMat.emissiveIntensity = 0.95;
                    if (
                      /flower|lotus|hehua|petal|weapon|hand|prop|item|accessory/i.test(nameLower) &&
                      !flowerMaterials.includes(stdMat)
                    ) {
                      flowerMaterials.push(stdMat);
                    }
                  } else {
                    stdMat.emissiveIntensity = 0.0;
                  }

                  // Attach Outfit / Shoes / Hair PBR shader to the body/clothes/hair/shoes mesh only (keeps face pristine)
                  if (hasRegionMask && !styledMaterials.has(stdMat)) {
                    const uniforms = createStyleUniforms(
                      cfg.outfitTheme,
                      cfg.shoesStyle
                    );
                    attachCharacterStyleShader(stdMat, uniforms);
                    styledMaterials.add(stdMat);
                    styleUniforms.push(uniforms);
                  }

                  const textures = [
                    stdMat.map,
                    stdMat.emissiveMap,
                    stdMat.roughnessMap,
                    stdMat.metalnessMap,
                    stdMat.normalMap,
                  ];

                  for (const tex of textures) {
                    if (tex) {
                      tex.colorSpace = THREE.SRGBColorSpace;
                      tex.anisotropy = maxAniso;
                      tex.minFilter = THREE.LinearMipmapLinearFilter;
                      tex.magFilter = THREE.LinearFilter;
                      tex.generateMipmaps = true;
                      (tex as unknown as { mipMapBias: number }).mipMapBias = -1.0;
                      tex.needsUpdate = true;
                    }
                  }
                }
              }
            }
          });

          // Resolve full skeleton bones in rest/bind pose BEFORE AnimationMixer advances
          // so 3D outfit geometry mounts calibrate cleanly to Maya's symmetrical character space
          const pelvisNode = findBoneNode(
            model,
            ['Bip001 Pelvis_04', 'Bip001 Pelvis', 'Pelvis', 'Hips', 'mixamorigHips'],
            /(^|[\s_.-])(?:pelvis|hips)($|[\s_.-]|\d)/i
          );
          const lowerSpineNode = findBoneNode(
            model,
            ['Bip001 Spine_05', 'Bip001 Spine', 'Spine', 'mixamorigSpine'],
            /(^|[\s_.-])spine($|[\s_.-]|_05)/i,
            /spine1|spine2/i
          );
          const midSpineNode = findBoneNode(
            model,
            ['Bip001 Spine1_014', 'Bip001 Spine1', 'Spine1', 'mixamorigSpine1'],
            /spine1/i
          );
          const spineNode = findBoneNode(
            model,
            [
              'Bip001 Spine2_015',
              'Bip001 Spine1_014',
              'Bip001 Spine2',
              'Spine2',
              'Spine1',
              'Spine',
              'UpperChest',
              'Chest',
              'mixamorigSpine2',
            ],
            /spine2|spine1|upperchest|chest|spine/i
          );
          const neckNode = findBoneNode(
            model,
            ['Bip001 Neck_016', 'Bip001 Neck', 'Neck', 'neck', 'mixamorigNeck'],
            /(^|[\s_.-])neck($|[\s_.-]|\d)/i
          );
          const headNode = findBoneNode(
            model,
            ['Bip001 Head_017', 'Bip001 Head', 'Head', 'head', 'mixamorigHead'],
            /(^|[\s_.-])head($|[\s_.-]|\d)/i,
            /hair|eye|ear|brow|jaw|accessory|ornament|headbox|top|end/i
          );
          const leftShoulderNode = findBoneNode(
            model,
            [
              'Bip001 L Clavicle_033',
              'Bip001 L Clavicle',
              'LeftShoulder',
              'left_shoulder',
              'mixamorigLeftShoulder',
            ],
            /(?:left|[\s_.-]l[\s_.-]).*(?:shoulder|clavicle)/i
          );
          const leftArmNode = findBoneNode(
            model,
            [
              'Bip001 L UpperArm_034',
              'Bip001 L UpperArm',
              'LeftArm',
              'left_arm',
              'mixamorigLeftArm',
            ],
            /(?:left|[\s_.-]l[\s_.-]).*(?:upperarm|arm)/i,
            /forearm|lower/i
          );
          const leftForeArmNode = findBoneNode(
            model,
            [
              'Bip001 L Forearm_035',
              'Bip001 L Forearm',
              'LeftForeArm',
              'left_forearm',
              'mixamorigLeftForeArm',
            ],
            /(?:left|[\s_.-]l[\s_.-]).*(?:forearm|lowerarm)/i
          );
          const leftHandNode = findBoneNode(
            model,
            [
              'Bip001 L Hand_036',
              'Bip001 L Hand',
              'LeftHand',
              'left_hand',
              'mixamorigLeftHand',
            ],
            /(?:left|[\s_.-]l[\s_.-]).*hand/i,
            /finger|thumb|index|middle|ring|pinky/i
          );
          const rightShoulderNode = findBoneNode(
            model,
            [
              'Bip001 R Clavicle_052',
              'Bip001 R Clavicle',
              'RightShoulder',
              'right_shoulder',
              'mixamorigRightShoulder',
            ],
            /(?:right|[\s_.-]r[\s_.-]).*(?:shoulder|clavicle)/i
          );
          const rightArmNode = findBoneNode(
            model,
            [
              'Bip001 R UpperArm_053',
              'Bip001 R UpperArm',
              'RightArm',
              'right_arm',
              'mixamorigRightArm',
            ],
            /(?:right|[\s_.-]r[\s_.-]).*(?:upperarm|arm)/i,
            /forearm|lower/i
          );
          const rightForeArmNode = findBoneNode(
            model,
            [
              'Bip001 R Forearm_054',
              'Bip001 R Forearm',
              'RightForeArm',
              'right_forearm',
              'mixamorigRightForeArm',
            ],
            /(?:right|[\s_.-]r[\s_.-]).*(?:forearm|lowerarm)/i
          );
          const rightHandNode = findBoneNode(
            model,
            [
              'Bip001 R Hand_055',
              'Bip001 R Hand',
              'RightHand',
              'right_hand',
              'mixamorigRightHand',
            ],
            /(?:right|[\s_.-]r[\s_.-]).*hand/i,
            /finger|thumb|index|middle|ring|pinky/i
          );
          const leftThighNode = findBoneNode(
            model,
            ['Bip001 L Thigh_06', 'Bip001 L Thigh', 'LeftUpLeg', 'mixamorigLeftUpLeg'],
            /(?:left|[\s_.-]l[\s_.-]).*(?:thigh|upleg)/i
          );
          const leftCalfNode = findBoneNode(
            model,
            ['Bip001 L Calf_07', 'Bip001 L Calf', 'LeftLeg', 'mixamorigLeftLeg'],
            /(?:left|[\s_.-]l[\s_.-]).*(?:calf|shin|lowerleg)/i
          );
          const leftFootNode = findBoneNode(
            model,
            ['Bip001 L Foot_08', 'Bip001 L Foot', 'LeftFoot', 'mixamorigLeftFoot'],
            /(?:left|[\s_.-]l[\s_.-]).*foot/i,
            /toe/i
          );
          const rightThighNode = findBoneNode(
            model,
            ['Bip001 R Thigh_010', 'Bip001 R Thigh', 'RightUpLeg', 'mixamorigRightUpLeg'],
            /(?:right|[\s_.-]r[\s_.-]).*(?:thigh|upleg)/i
          );
          const rightCalfNode = findBoneNode(
            model,
            ['Bip001 R Calf_011', 'Bip001 R Calf', 'RightLeg', 'mixamorigRightLeg'],
            /(?:right|[\s_.-]r[\s_.-]).*(?:calf|shin|lowerleg)/i
          );
          const rightFootNode = findBoneNode(
            model,
            ['Bip001 R Foot_012', 'Bip001 R Foot', 'RightFoot', 'mixamorigRightFoot'],
            /(?:right|[\s_.-]r[\s_.-]).*foot/i,
            /toe/i
          );

          // Start idle animation and compute exact character bounds BEFORE attaching outfit cape/gear
          // so Maya's grounded position and camera framing stay 100% consistent across all outfits
          const clips = gltf.animations ?? [];
          clipsRef.current = clips;
          const clipNames = clips.map((c, idx) => c.name || `Animation ${idx + 1}`);
          const initialClip = pickPreferredIdleClip(clips, liveConfigRef.current.activeAnimationClip);
          const defaultClipName = initialClip ? initialClip.name || clipNames[0] || '' : '';

          // Mount Royal Crimson 3D cape/collar attachment in exact rest/bind pose FIRST
          const outfitAttachments = buildOutfitAttachments(
            model,
            {
              pelvis: pelvisNode,
              lowerSpine: lowerSpineNode,
              spine: spineNode,
              neck: neckNode,
              head: headNode,
              leftArm: leftArmNode,
              leftForeArm: leftForeArmNode,
              rightArm: rightArmNode,
              rightForeArm: rightForeArmNode,
              leftThigh: leftThighNode,
              rightThigh: rightThighNode,
            },
            cfg.outfitTheme
          );

          // Temporarily hide outfit kits while computing Maya's exact grounded base bounding box
          const setAttachmentsTempHidden = (hidden: boolean) => {
            const allGroups = [...outfitAttachments.crimsonGroups];
            for (let i = 0; i < allGroups.length; i++) {
              allGroups[i].visible = !hidden;
            }
          };

          if (clips.length > 0 && initialClip) {
            const mixer = new THREE.AnimationMixer(model);
            activeMixer = mixer;
            mixerRef.current = mixer;

            const idleAction = mixer.clipAction(initialClip);
            idleAction.setLoop(THREE.LoopRepeat, Infinity);
            idleAction.play();
            mixer.update(0.016);
            currentActionRef.current = idleAction;
            idleActionRef.current = idleAction;

            onMixerFinished = (e) => {
              const fallbackIdle = idleActionRef.current;
              if (fallbackIdle && e.action !== fallbackIdle) {
                fallbackIdle.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).play();
                e.action.crossFadeTo(fallbackIdle, 0.35, true);
                currentActionRef.current = fallbackIdle;
              }
            };
            mixer.addEventListener('finished', onMixerFinished);
          }

          onAnimationsLoadedRef.current(clipNames, defaultClipName);

          setAttachmentsTempHidden(true);
          const box = computeCharacterBounds(model);
          outfitAttachments.update(cfg.outfitTheme, 0, 0.016);

          const rawSize = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const safeHeight = Math.max(rawSize.y, 0.001);
          const targetHeight = 3.2;
          const baseScale = targetHeight / safeHeight;
          baseNormalizedScaleRef.current = baseScale;

          // Hierarchy: modelRoot -> floatTiltGroup (grounded position, scale) -> turntableGroup (360° right-drag/touch swipe) -> model
          const floatTiltGroup = new THREE.Group();
          const turntableGroup = new THREE.Group();
          model.position.set(-center.x, -center.y, -center.z);
          turntableGroup.add(model);
          floatTiltGroup.add(turntableGroup);

          floatTiltGroup.scale.setScalar(baseScale * liveConfigRef.current.modelScale);
          floatTiltGroup.position.set(
            liveConfigRef.current.modelPosX,
            liveConfigRef.current.modelPosY,
            0
          );
          modelRoot.add(floatTiltGroup);
          floatTiltGroupRef.current = floatTiltGroup;
          turntableGroupRef.current = turntableGroup;

          // Cache right-arm fingers for natural open-palm wave
          const rightFingers: TrackedBone[] = [];
          model.traverse((obj) => {
            if (
              (obj as THREE.Bone).isBone &&
              /(?:r|right)[\s_.-]*finger[1-4](?:$|[\s_.-]|\d)/i.test(obj.name)
            ) {
              const tracked = makeTrackedBone(obj);
              if (tracked) rightFingers.push(tracked);
            }
          });

          // Cache full skeleton rig once on load
          characterRigRef.current = {
            pelvis: makeTrackedBone(pelvisNode),
            lowerSpine: makeTrackedBone(lowerSpineNode),
            midSpine: makeTrackedBone(midSpineNode),
            spine: makeTrackedBone(spineNode),
            neck: makeTrackedBone(neckNode),
            head: makeTrackedBone(headNode),
            leftShoulder: makeTrackedBone(leftShoulderNode),
            leftArm: makeTrackedBone(leftArmNode),
            leftForeArm: makeTrackedBone(leftForeArmNode),
            leftHand: makeTrackedBone(leftHandNode),
            rightShoulder: makeTrackedBone(rightShoulderNode),
            rightArm: makeTrackedBone(rightArmNode),
            rightForeArm: makeTrackedBone(rightForeArmNode),
            rightHand: makeTrackedBone(rightHandNode),
            rightFingers,
            leftThigh: makeTrackedBone(leftThighNode),
            leftCalf: makeTrackedBone(leftCalfNode),
            leftFoot: makeTrackedBone(leftFootNode),
            rightThigh: makeTrackedBone(rightThighNode),
            rightCalf: makeTrackedBone(rightCalfNode),
            rightFoot: makeTrackedBone(rightFootNode),
            flowerMaterials,
            styleUniforms,
            outfitAttachments,
          };

          const scaledSize = new THREE.Vector3(
            Math.max(rawSize.x * baseScale, 1.0),
            Math.max(rawSize.y * baseScale, 2.2),
            Math.max(rawSize.z * baseScale, 1.0)
          );
          framedSizeRef.current.copy(scaledSize);

          if (cameraRef.current) {
            const pose = computePortraitCameraPose(cameraRef.current, scaledSize);
            cameraRef.current.position.copy(pose.position);
            cameraRef.current.lookAt(0, 0, 0);
          }

          // Trigger welcoming right-hand "Wave Hi" greeting once on load
          waveHiRef.current.active = true;
          waveHiRef.current.elapsed = 0;
          onWaveHiStateChangeRef.current?.(true);

          setLoadProgress(null);
          setLoadError(null);
        },
        (progressEvent) => {
          if (cancelled) return;
          if (progressEvent.total > 0) {
            const pct = Math.min(99, Math.round((progressEvent.loaded / progressEvent.total) * 100));
            setLoadProgress(pct);
          }
        },
        () => {
          dracoLoader.dispose();
          if (cancelled) return;
          setLoadProgress(null);
          setLoadError(`Could not load ${glbEntry.fileName}`);
          onAnimationsLoadedRef.current([], '');
        }
      );

      return () => {
        cancelled = true;
        if (activeMixer && onMixerFinished) {
          activeMixer.removeEventListener('finished', onMixerFinished);
        }
      };
    }, [activeModelId, availableGlbModels]);

    // 3. Switch looping animation clip smoothly with crossfade
    useEffect(() => {
      const mixer = mixerRef.current;
      const clips = clipsRef.current;
      if (!mixer || clips.length === 0) return;

      const targetClip = pickPreferredIdleClip(clips, activeAnimationClip);
      if (!targetClip) return;

      const nextAction = mixer.clipAction(targetClip);
      idleActionRef.current = nextAction;
      if (currentActionRef.current === nextAction) return;

      nextAction.reset().setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(1).play();
      if (currentActionRef.current) {
        currentActionRef.current.crossFadeTo(nextAction, 0.35, true);
      }
      currentActionRef.current = nextAction;
    }, [activeAnimationClip]);

    // 4. Live-update character scale & X/Y position without reloading GLB
    useEffect(() => {
      const floatTiltGroup = floatTiltGroupRef.current;
      if (floatTiltGroup) {
        floatTiltGroup.scale.setScalar(baseNormalizedScaleRef.current * modelScale);
        floatTiltGroup.position.set(modelPosX, modelPosY, 0);
      }
    }, [modelScale, modelPosX, modelPosY]);

    // 5. Live-update studio lighting preset & balanced exposure
    useEffect(() => {
      const rig = lightRigRef.current;
      if (!rig) return;
      const preset = LIGHTING_PRESETS[lightingPreset] ?? LIGHTING_PRESETS.studio;
      const mult = Math.max(0.4, Math.min(2.0, lightBrightness));

      rig.hemi.color.setHex(preset.hemiSky);
      rig.hemi.groundColor.setHex(preset.hemiGround);
      rig.hemi.intensity = preset.hemiIntensity * mult;

      rig.key.color.setHex(preset.keyColor);
      rig.key.intensity = preset.keyIntensity * mult;

      rig.fill.color.setHex(preset.fillColor);
      rig.fill.intensity = preset.fillIntensity * mult;

      rig.rim.color.setHex(preset.rimColor);
      rig.rim.intensity = preset.rimIntensity * mult;

      rig.renderer.toneMappingExposure = preset.exposure * mult;
    }, [lightingPreset, lightBrightness]);

    // 6. Trigger one-shot action animation when user presses action signal
    useEffect(() => {
      if (triggerActionSignal === 0) return;
      triggerInteractiveActionRef.current();
    }, [triggerActionSignal]);

    // 7. Reset camera framing and turntable rotation
    useEffect(() => {
      if (resetSignal === 0) return;
      if (cameraRef.current) {
        const pose = computePortraitCameraPose(cameraRef.current, framedSizeRef.current);
        cameraRef.current.position.copy(pose.position);
        cameraRef.current.lookAt(0, 0, 0);
      }
      turntableStateRef.current.targetY = 0;
      turntableStateRef.current.velocityY = 0;
      tapLookRef.current.active = false;
      tapLookRef.current.pressing = false;
      tapLookRef.current.holdRemaining = 0;
      waveHiRef.current.active = false;
      waveHiRef.current.elapsed = 0;
      onWaveHiStateChangeRef.current?.(false);
    }, [resetSignal]);

    return (
      <div className="absolute inset-0 z-10 w-full h-full overflow-hidden">
        <div
          ref={mountRef}
          className="w-full h-full pointer-events-auto cursor-default"
          style={{ touchAction: 'none' }}
        />

        {loadProgress !== null && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="px-4 py-3 rounded-2xl bg-slate-950/75 border border-white/15 text-slate-100 flex items-center gap-3 shadow-xl">
              <div className="w-4 h-4 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
              <span className="text-xs font-medium tracking-wide">
                Loading 3D character {loadProgress}%
              </span>
            </div>
          </div>
        )}

        {(loadError || contextLost) && (
          <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 flex justify-center pointer-events-none">
            <div className="px-4 py-3 rounded-2xl bg-slate-950/85 border border-amber-400/30 text-amber-200 text-xs text-center shadow-xl">
              {contextLost ? 'Restoring 3D graphics context...' : loadError}
            </div>
          </div>
        )}
      </div>
    );
  }
);

ThreeBackground.displayName = 'ThreeBackground';
