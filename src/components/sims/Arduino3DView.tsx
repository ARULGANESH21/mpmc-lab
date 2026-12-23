import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArduinoSimState } from '../../engines/simArduino';
import { CircuitComponentDef } from '../../types/lab';
import { detectSoftwareWebGL } from './threeUtils';

interface Arduino3DViewProps {
  simState: ArduinoSimState;
  components: CircuitComponentDef[];
}

export const Arduino3DView: React.FC<Arduino3DViewProps> = ({ simState, components }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const dynamicRef = useRef<{
    ledMats: Map<string, THREE.MeshStandardMaterial>;
    servoArm?: THREE.Group;
    motorRotor?: THREE.Mesh;
    lcdTex?: THREE.CanvasTexture;
    lcdCanvas?: HTMLCanvasElement;
    requestRender?: () => void;
  }>({ ledMats: new Map() });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const isSoftwareGl = detectSoftwareWebGL();
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 300);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a101d');
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 50);
    camera.position.set(0.5, 4.6, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight('#cffafe', '#0f172a', 1.2));
    const key = new THREE.DirectionalLight('#fff', 1.9);
    key.position.set(4, 7, 5);
    scene.add(key);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.target.set(0.2, 0.2, 0);
    controls.update();

    let frameId = 0;
    let disposed = false;
    const requestRender = () => {
      if (disposed) return;
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        if (!disposed) {
          controls.update();
          renderer.render(scene, camera);
        }
      });
    };
    dynamicRef.current.requestRender = requestRender;
    controls.addEventListener('change', requestRender);

    // Anti-static bench mat
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.1, 4.2),
      new THREE.MeshStandardMaterial({ color: '#111d30', roughness: 0.85 })
    );
    mat.position.y = -0.05;
    scene.add(mat);

    // Arduino Uno R3 PCB
    const unoGroup = new THREE.Group();
    unoGroup.position.set(-1.6, 0, 0);
    const unoPcb = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.1, 1.75),
      new THREE.MeshStandardMaterial({ color: '#0e7490', roughness: 0.45, metalness: 0.2 })
    );
    unoPcb.position.y = 0.05;
    const usb = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.36, 0.48),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 })
    );
    usb.position.set(-0.98, 0.26, -0.35);
    const atmega = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.14, 0.32),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.65 })
    );
    atmega.position.set(0.2, 0.16, 0.3);
    unoGroup.add(unoPcb, usb, atmega);
    scene.add(unoGroup);

    // White Breadboard
    const bb = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.18, 1.9),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.72 })
    );
    bb.position.set(1.5, 0.09, 0);
    scene.add(bb);

    // Render placed components in 3D space
    dynamicRef.current.ledMats.clear();
    components.forEach((comp, idx) => {
      const x = 0.4 + (idx % 3) * 0.95;
      const z = idx < 3 ? -0.45 : 0.45;
      if (comp.type.startsWith('led-')) {
        const col = comp.type === 'led-red' ? '#ef4444' : comp.type === 'led-green' ? '#22c55e' : '#38bdf8';
        const lmat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.1, roughness: 0.2 });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), lmat);
        bulb.position.set(x, 0.35, z);
        scene.add(bulb);
        dynamicRef.current.ledMats.set(comp.id, lmat);
      } else if (comp.type === 'servo') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.34), new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.4 }));
        base.position.set(x, 0.38, z);
        const armGroup = new THREE.Group();
        armGroup.position.set(x, 0.62, z);
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.12), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }));
        horn.position.x = 0.22;
        armGroup.add(horn);
        scene.add(base, armGroup);
        dynamicRef.current.servoArm = armGroup;
      } else if (comp.type === 'dc-motor') {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 20), new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.28 }));
        can.position.set(x, 0.38, z);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35 }));
        blade.position.set(x, 0.64, z);
        scene.add(can, blade);
        dynamicRef.current.motorRotor = blade;
      } else if (comp.type === 'lcd16x2') {
        const lc = document.createElement('canvas');
        lc.width = 256;
        lc.height = 96;
        const ltex = new THREE.CanvasTexture(lc);
        ltex.colorSpace = THREE.SRGBColorSpace;
        dynamicRef.current.lcdCanvas = lc;
        dynamicRef.current.lcdTex = ltex;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 0.72), new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.45 }));
        frame.position.set(1.5, 0.29, -0.55);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.56), new THREE.MeshBasicMaterial({ map: ltex }));
        scr.rotation.x = -Math.PI / 2;
        scr.position.set(1.5, 0.405, -0.55);
        scene.add(frame, scr);
      } else {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.32), new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 }));
        box.position.set(x, 0.3, z);
        scene.add(box);
      }
    });

    requestRender();

    const ro = new ResizeObserver(() => {
      const nw = Math.max(container.clientWidth, 320);
      const nh = Math.max(container.clientHeight, 300);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      ro.disconnect();
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [components]);

  useEffect(() => {
    const d = dynamicRef.current;
    const anyGlow = Math.max(0, ...Object.values(simState.ledBrightness));
    d.ledMats.forEach((mat) => {
      mat.emissiveIntensity = 0.08 + anyGlow * 2.2;
    });
    if (d.servoArm) {
      d.servoArm.rotation.y = ((simState.servoAngle - 90) * Math.PI) / 180;
    }
    if (d.motorRotor) {
      d.motorRotor.rotation.y += (simState.dcMotorSpeed / 255) * 0.8;
    }
    if (d.lcdCanvas && d.lcdTex) {
      const ctx = d.lcdCanvas.getContext('2d')!;
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(0, 0, 256, 96);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(simState.lcdLines[0].slice(0, 16), 12, 36);
      ctx.fillText(simState.lcdLines[1].slice(0, 16), 12, 68);
      d.lcdTex.needsUpdate = true;
    }
    d.requestRender?.();
  }, [simState]);

  return (
    <div className="relative rounded-xl border border-[#1e2d4a] bg-[#0a101d] overflow-hidden">
      <div ref={mountRef} className="w-full h-[380px]" data-testid="arduino-3d-canvas" />
      <div className="absolute top-2.5 left-3 px-2.5 py-1 rounded-md bg-[#0b1220]/90 border border-[#1e2d4a] text-[11px] font-mono text-cyan-300">
        3D Preview · Drag to orbit · Scroll to zoom
      </div>
    </div>
  );
};
