/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BackgroundModelType } from '../types';

interface ThreeBackgroundProps {
  modelType: BackgroundModelType;
  animationSpeed: number;
  wireframe: boolean;
  particleCount: number;
}

export const ThreeBackground: React.FC<ThreeBackgroundProps> = ({
  modelType,
  animationSpeed,
  wireframe,
  particleCount,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Detect software WebGL
    const isSoftwareGl = (() => {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // Scene, Camera, Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090a0f);
    scene.fog = new THREE.FogExp2(0x090a0f, 0.035);

    const camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / container.clientHeight,
      0.1,
      1000
    );
    camera.position.set(0, 2, 8);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x1a233a, 2.0);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x00f0ff, 3.5);
    dirLight.position.set(5, 8, 5);
    scene.add(dirLight);

    const pointLight = new THREE.PointLight(0xff007f, 4, 20);
    pointLight.position.set(-5, -2, -3);
    scene.add(pointLight);

    // Group for active 3D model
    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    // Build Model based on modelType
    const buildModel = () => {
      // Clear previous children
      while (modelGroup.children.length > 0) {
        const obj = modelGroup.children[0];
        modelGroup.remove(obj);
      }

      if (modelType === 'tech-ring') {
        // Futuristic sci-fi tech ring with particles
        const ringGeo = new THREE.TorusGeometry(3, 0.4, 32, 100);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0x00f0ff,
          metalness: 0.9,
          roughness: 0.1,
          wireframe: wireframe,
          emissive: 0x004466,
          emissiveIntensity: 0.5,
        });
        const mainRing = new THREE.Mesh(ringGeo, ringMat);
        mainRing.rotation.x = Math.PI / 3;
        modelGroup.add(mainRing);

        // Inner rotating rings
        const innerRingGeo = new THREE.TorusGeometry(2, 0.2, 24, 80);
        const innerRingMat = new THREE.MeshStandardMaterial({
          color: 0xff007f,
          metalness: 0.8,
          roughness: 0.2,
          wireframe: wireframe,
          emissive: 0x660033,
          emissiveIntensity: 0.6,
        });
        const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
        innerRing.rotation.y = Math.PI / 4;
        modelGroup.add(innerRing);

        // Central glowing core sphere
        const coreGeo = new THREE.SphereGeometry(1, 32, 32);
        const coreMat = new THREE.MeshStandardMaterial({
          color: 0x00ffff,
          roughness: 0.1,
          metalness: 0.5,
          emissive: 0x00ffff,
          emissiveIntensity: 0.8,
          wireframe: wireframe,
        });
        const core = new THREE.Mesh(coreGeo, coreMat);
        modelGroup.add(core);

        // Orbiting satellites
        for (let i = 0; i < 4; i++) {
          const satGeo = new THREE.OctahedronGeometry(0.3);
          const satMat = new THREE.MeshStandardMaterial({
            color: 0xffaa00,
            metalness: 0.9,
            roughness: 0.1,
            emissive: 0xaa5500,
            emissiveIntensity: 0.5,
          });
          const sat = new THREE.Mesh(satGeo, satMat);
          const angle = (i / 4) * Math.PI * 2;
          sat.position.set(Math.cos(angle) * 4, Math.sin(angle) * 2, Math.sin(angle) * 3);
          modelGroup.add(sat);
        }
      } else if (modelType === 'planet') {
        // Rotating low-poly planet with ring
        const planetGeo = new THREE.IcosahedronGeometry(2.5, 2);
        const planetMat = new THREE.MeshStandardMaterial({
          color: 0x2266aa,
          roughness: 0.6,
          metalness: 0.2,
          wireframe: wireframe,
          flatShading: true,
        });
        const planet = new THREE.Mesh(planetGeo, planetMat);
        modelGroup.add(planet);

        const ringGeo = new THREE.RingGeometry(3.2, 5, 32);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0x00f0ff,
          side: THREE.DoubleSide,
          roughness: 0.3,
          metalness: 0.8,
          wireframe: wireframe,
          transparent: true,
          opacity: 0.8,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2.5;
        modelGroup.add(ring);
      } else if (modelType === 'crystals') {
        // Abstract geometric crystal matrix
        for (let i = 0; i < 12; i++) {
          const height = 1.5 + Math.random() * 2;
          const crystalGeo = new THREE.ConeGeometry(0.5 + Math.random() * 0.5, height, 5);
          const crystalMat = new THREE.MeshPhysicalMaterial({
            color: i % 2 === 0 ? 0x00f0ff : 0xff00aa,
            roughness: 0.1,
            metalness: 0.1,
            transmission: 0.6,
            thickness: 1.2,
            wireframe: wireframe,
            emissive: i % 2 === 0 ? 0x004466 : 0x440033,
            emissiveIntensity: 0.4,
          });
          const crystal = new THREE.Mesh(crystalGeo, crystalMat);
          const angle = (i / 12) * Math.PI * 2;
          const radius = 2 + Math.random() * 1.5;
          crystal.position.set(Math.cos(angle) * radius, (Math.random() - 0.5) * 2, Math.sin(angle) * radius);
          crystal.rotation.set(Math.random() * 0.5, angle, Math.random() * 0.5);
          modelGroup.add(crystal);
        }
      } else if (modelType === 'cyber-grid') {
        // Floating cyberpunk grid & pillars
        const gridHelper = new THREE.GridHelper(15, 15, 0x00f0ff, 0xff007f);
        gridHelper.position.y = -2;
        modelGroup.add(gridHelper);

        const groupPillars = new THREE.Group();
        for (let x = -2; x <= 2; x++) {
          for (let z = -2; z <= 2; z++) {
            if (Math.abs(x) + Math.abs(z) === 0) continue;
            const h = 1 + Math.abs(x * z) * 0.8;
            const pGeo = new THREE.BoxGeometry(0.6, h, 0.6);
            const pMat = new THREE.MeshStandardMaterial({
              color: 0x112244,
              metalness: 0.8,
              roughness: 0.2,
              wireframe: wireframe,
              emissive: 0x00f0ff,
              emissiveIntensity: 0.3,
            });
            const pillar = new THREE.Mesh(pGeo, pMat);
            pillar.position.set(x * 1.8, -2 + h / 2, z * 1.8);
            groupPillars.add(pillar);
          }
        }
        modelGroup.add(groupPillars);
      }

      // Add Particles
      const particleGeo = new THREE.BufferGeometry();
      const count = Math.min(particleCount, 800);
      const positions = new Float32Array(count * 3);

      for (let i = 0; i < count * 3; i += 3) {
        positions[i] = (Math.random() - 0.5) * 15;
        positions[i + 1] = (Math.random() - 0.5) * 15;
        positions[i + 2] = (Math.random() - 0.5) * 15;
      }

      particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const particleMat = new THREE.PointsMaterial({
        size: 0.06,
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.7,
      });
      const particles = new THREE.Points(particleGeo, particleMat);
      modelGroup.add(particles);
    };

    buildModel();

    // Mouse / Touch interaction for rotation & zoom
    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - prevMouseX;
      const deltaY = e.clientY - prevMouseY;

      modelGroup.rotation.y += deltaX * 0.008;
      modelGroup.rotation.x += deltaY * 0.008;

      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onPointerUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.position.z = Math.max(3, Math.min(15, camera.position.z + e.deltaY * 0.005));
    };

    const domElem = renderer.domElement;
    domElem.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domElem.addEventListener('wheel', onWheel, { passive: false });

    // Animation loop
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();

      if (!isDragging) {
        modelGroup.rotation.y += 0.2 * animationSpeed * delta;
        modelGroup.rotation.z += 0.05 * animationSpeed * delta;
      }

      renderer.render(scene, camera);
    };

    animate();

    // Resize handler
    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      domElem.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domElem.removeEventListener('wheel', onWheel);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [modelType, animationSpeed, wireframe, particleCount]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-auto z-0 overflow-hidden"
      style={{ touchAction: 'none' }}
    />
  );
};
