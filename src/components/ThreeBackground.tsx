/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CharacterModelEntry, LightingPreset } from '../types';


export interface ThreeBackgroundHandle {
  captureCanvas: () => HTMLCanvasElement | null;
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
  resetSignal: number;
  triggerActionSignal: number;
  onAnimationsLoaded: (clipNames: string[], defaultClip: string) => void;
  onActionTriggered?: (clipName: string) => void;
}

interface LightRig {
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  renderer: THREE.WebGLRenderer;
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

  model.traverse((obj) => {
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
      resetSignal,
      triggerActionSignal,
      onAnimationsLoaded,
      onActionTriggered,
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
    });

    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const modelRootRef = useRef<THREE.Group | null>(null);
    const lightRigRef = useRef<LightRig | null>(null);
    const mixerRef = useRef<THREE.AnimationMixer | null>(null);
    const clipsRef = useRef<THREE.AnimationClip[]>([]);
    const currentActionRef = useRef<THREE.AnimationAction | null>(null);
    const idleActionRef = useRef<THREE.AnimationAction | null>(null);
    const baseNormalizedScaleRef = useRef<number>(1);
    const framedSizeRef = useRef<THREE.Vector3>(new THREE.Vector3(1.6, 3.2, 1.4));
    const turntableGroupRef = useRef<THREE.Group | null>(null);

    const isGreetingRef = useRef(true);
    const greetingTimerRef = useRef(0);
    const hasSpokenGreetingRef = useRef(false);

    const onAnimationsLoadedRef = useRef(onAnimationsLoaded);
    const onActionTriggeredRef = useRef(onActionTriggered);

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
    ]);

    useEffect(() => {
      onAnimationsLoadedRef.current = onAnimationsLoaded;
    }, [onAnimationsLoaded]);

    useEffect(() => {
      onActionTriggeredRef.current = onActionTriggered;
    }, [onActionTriggered]);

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
      }),
      []
    );

    const triggerInteractiveAction = useCallback(() => {
      const mixer = mixerRef.current;
      const clips = clipsRef.current;
      if (!mixer || clips.length === 0) return;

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
    }, []);

    const triggerInteractiveActionRef = useRef(triggerInteractiveAction);
    useEffect(() => {
      triggerInteractiveActionRef.current = triggerInteractiveAction;
    }, [triggerInteractiveAction]);

    // 1. Initialize True 4K Native Supersampled WebGLRenderer with PCFSoftShadowMap & Studio Lighting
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
      const isWallpaperMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('wallpaperMode') === '1';
      renderer.setClearColor(0x000000, 0);
      renderer.setSize(width, height);
      renderer.setPixelRatio(isWallpaperMode ? Math.min(window.devicePixelRatio, 2) : Math.max(window.devicePixelRatio, 3));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = isWallpaperMode ? 1.15 : 1.05;

      // Enable Crisp Soft Shadows
      renderer.shadowMap.enabled = true;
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

      // Subtle Glowing Ground Aura Ring beneath feet
      const auraGeo = new THREE.RingGeometry(0.8, 1.8, 64);
      const auraMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ff75a0'),
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const auraMesh = new THREE.Mesh(auraGeo, auraMat);
      auraMesh.rotation.x = -Math.PI / 2;
      auraMesh.position.set(0, -1.55, 0);
      auraMesh.receiveShadow = true;
      scene.add(auraMesh);

      lightRigRef.current = { hemi, key, fill, rim, renderer };

      const modelRoot = new THREE.Group();
      scene.add(modelRoot);
      modelRootRef.current = modelRoot;

      let isDragging = false;
      let downX = 0;
      let downY = 0;
      let prevPointerX = 0;
      let downTime = 0;

      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();

      const onPointerDown = (e: PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        downX = e.clientX;
        downY = e.clientY;
        prevPointerX = e.clientX;
        downTime = performance.now();
        isDragging = true;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!isDragging) return;
        e.stopPropagation();
        e.preventDefault();
        const dx = e.clientX - prevPointerX;
        prevPointerX = e.clientX;

        if (Math.abs(dx) > 0 && turntableGroupRef.current) {
          const deltaAngle = dx * 0.012;
          turntableGroupRef.current.rotation.y += deltaAngle;
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        const wasDragging = isDragging;
        isDragging = false;

        if (!wasDragging) return;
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
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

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
      let disposed = false;
      const clock = new THREE.Clock();

      const afterDraw = (fn: () => void) => {
        if (!isSoftwareGl) {
          rafId = requestAnimationFrame(fn);
          return;
        }
        const ch = new MessageChannel();
        ch.port1.onmessage = () => {
          if (!disposed) rafId = requestAnimationFrame(fn);
        };
        ch.port2.postMessage(null);
      };

      const tick = () => {
        if (disposed) return;
        const delta = Math.min(clock.getDelta(), 0.05);

        if (mixerRef.current) {
          mixerRef.current.timeScale = Math.max(liveConfigRef.current.animationSpeed, 0.1);
          mixerRef.current.update(delta);
        }

        // Handle welcoming hand-wave greeting animation
        if (isGreetingRef.current && modelRootRef.current) {
          greetingTimerRef.current += delta;
          const t = greetingTimerRef.current;
          const leftArm = modelRootRef.current.getObjectByName('LeftArm') || modelRootRef.current.getObjectByName('left_arm');
          const leftForeArm = modelRootRef.current.getObjectByName('LeftForeArm') || modelRootRef.current.getObjectByName('left_forearm');
          const leftHand = modelRootRef.current.getObjectByName('LeftHand') || modelRootRef.current.getObjectByName('left_hand');
          const head = modelRootRef.current.getObjectByName('Head') || modelRootRef.current.getObjectByName('head');

          if (t <= 2.5) {
            if (leftArm) {
              const rFactor = Math.min(1, t / 0.5);
              leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0.85 * rFactor, 0.12);
              leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, -0.35 * rFactor, 0.12);
            }
            if (leftForeArm) {
              const rFactor = Math.min(1, t / 0.5);
              leftForeArm.rotation.y = THREE.MathUtils.lerp(leftForeArm.rotation.y, 0.55 * rFactor, 0.12);
            }
            if (leftHand && t > 0.4) {
              const waveCycle = Math.sin((t - 0.4) * 14) * 0.5;
              leftHand.rotation.z = waveCycle;
            }
            if (head) {
              const nFactor = Math.min(1, t / 0.4);
              head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0.15 * nFactor, 0.12);
              head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, -0.05 * nFactor, 0.12);
            }


          } else {
            if (leftArm) {
              leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0, 0.08);
              leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, 0.08);
            }
            if (leftForeArm) {
              leftForeArm.rotation.y = THREE.MathUtils.lerp(leftForeArm.rotation.y, 0, 0.08);
            }
            if (leftHand) {
              leftHand.rotation.z = THREE.MathUtils.lerp(leftHand.rotation.z, 0, 0.08);
            }
            if (head) {
              head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0, 0.08);
              head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, 0, 0.08);
            }
            if (t > 3.2) {
              isGreetingRef.current = false;
            }
          }
        }

        // Pulsate hand flower / lotus vivid magical glow
        const elapsedSec = clock.getElapsedTime();
        if (turntableGroupRef.current) {
          const flowerPulse = 0.5 + 0.5 * Math.sin(elapsedSec * 3.5);
          turntableGroupRef.current.traverse((obj) => {
            const m = obj as THREE.Mesh;
            if (m.isMesh) {
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              for (const mat of mats) {
                if (mat && (mat as THREE.MeshStandardMaterial).roughness !== undefined) {
                  const sMat = mat as THREE.MeshStandardMaterial;
                  const mName = (m.name + ' ' + (sMat.name || '')).toLowerCase();
                  if (/flower|lotus|petal|weapon|hand|prop|item|accessory/i.test(mName)) {
                    sMat.emissive.setHex(0xff69b4);
                    sMat.emissiveIntensity = 0.6 + 0.6 * flowerPulse;
                  }
                }
              }
            }
          });
        }

        renderer.render(scene, camera);
        afterDraw(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        if (modelRootRef.current) {
          disposeObjectTree(modelRootRef.current);
        }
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

    // 2. Load GLB model with razor-sharp 4K unblurred textures (LinearFilter, LinearMipmapLinearFilter, mipMapBias = -1.0)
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

          model.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.frustumCulled = false;
              mesh.castShadow = true;
              mesh.receiveShadow = true;

              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const mat of mats) {
                if (mat && (mat as THREE.MeshStandardMaterial).roughness !== undefined) {
                  const stdMat = mat as THREE.MeshStandardMaterial;
                  stdMat.envMapIntensity = 1.6;

                  stdMat.bumpMap = null;
                  stdMat.roughnessMap = null;

                  const nameLower = (mesh.name + ' ' + (stdMat.name || '')).toLowerCase();
                  if (/flower|lotus|petal|gold|gem|crystal|ornament|accessory|hand|weapon|prop/i.test(nameLower)) {
                    stdMat.emissive.setHex(0xff69b4);
                    stdMat.emissiveIntensity = 0.95;
                  } else {
                    stdMat.emissiveIntensity = 0.0;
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
                      (tex as any).mipMapBias = -1.0;
                      tex.needsUpdate = true;
                    }
                  }
                }
              }
            }
          });

          const clips = gltf.animations ?? [];
          clipsRef.current = clips;
          const clipNames = clips.map((c, idx) => c.name || `Animation ${idx + 1}`);
          const initialClip = pickPreferredIdleClip(clips, liveConfigRef.current.activeAnimationClip);
          const defaultClipName = initialClip ? initialClip.name || clipNames[0] || '' : '';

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

          const box = computeCharacterBounds(model);
          const rawSize = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const safeHeight = Math.max(rawSize.y, 0.001);
          const targetHeight = 3.2;
          const baseScale = targetHeight / safeHeight;
          baseNormalizedScaleRef.current = baseScale;

          const turntableGroup = new THREE.Group();
          model.position.set(-center.x, -center.y, -center.z);
          turntableGroup.add(model);
          turntableGroup.scale.setScalar(baseScale * liveConfigRef.current.modelScale);
          turntableGroup.position.set(
            liveConfigRef.current.modelPosX,
            liveConfigRef.current.modelPosY,
            0
          );
          modelRoot.add(turntableGroup);
          turntableGroupRef.current = turntableGroup;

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

          // Trigger welcoming hand-wave greeting & voice on load
          isGreetingRef.current = true;
          greetingTimerRef.current = 0;
          hasSpokenGreetingRef.current = false;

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
      const modelRoot = modelRootRef.current;
      if (!modelRoot) return;
      const turntableGroup = modelRoot.children[0];
      if (turntableGroup) {
        turntableGroup.scale.setScalar(baseNormalizedScaleRef.current * modelScale);
        turntableGroup.position.set(modelPosX, modelPosY, 0);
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

    // 7. Reset camera framing & turntable rotation
    useEffect(() => {
      if (resetSignal === 0) return;
      if (cameraRef.current) {
        const pose = computePortraitCameraPose(cameraRef.current, framedSizeRef.current);
        cameraRef.current.position.copy(pose.position);
        cameraRef.current.lookAt(0, 0, 0);
      }
      if (turntableGroupRef.current) {
        turntableGroupRef.current.rotation.y = 0;
      }
    }, [resetSignal]);

    return (
      <div className="absolute inset-0 z-10 w-full h-full overflow-hidden">
        <div
          ref={mountRef}
          className="w-full h-full pointer-events-auto cursor-grab active:cursor-grabbing"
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
