import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { Sim8051State } from '../../engines/sim8051';
import { TRAINER_8051_SPECS } from '../../data/modulesMeta';
import { detectSoftwareWebGL, isWebGLAvailable } from './threeUtils';

interface Trainer80513DProps {
  simState: Sim8051State;
  highlightedIds?: string[];
  onToggleSwitch: (bit: number) => void;
  onCaptureReady?: (captureFn: () => string | null) => void;
}

function drawLcdCanvas(canvas: HTMLCanvasElement, line1: string, line2: string) {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f3d28';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#1f6f4a';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = '#9ef7c4';
  ctx.font = 'bold 28px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1.padEnd(16, ' ').slice(0, 16), 18, 42);
  ctx.fillText(line2.padEnd(16, ' ').slice(0, 16), 18, 86);
}

function drawSegCanvas(canvas: HTMLCanvasElement, value: number) {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 78px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hex = (value & 0xff).toString(16).toUpperCase().padStart(2, '0');
  ctx.fillText(hex, canvas.width / 2, canvas.height / 2 + 4);
}

function makePcbLabelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f3828';
  ctx.fillRect(0, 0, 512, 360);
  // Subtle copper traces
  ctx.strokeStyle = 'rgba(16,185,129,0.22)';
  ctx.lineWidth = 2;
  for (let i = 16; i < 512; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 360);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(226,232,240,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 488, 336);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('AT89C51 VIRTUAL TRAINER KIT', 26, 36);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#86efac';
  ctx.fillText('11.0592 MHz', 180, 260);
  ctx.fillText('PORT 1 LEDs', 340, 250);
  ctx.fillText('P0-P3 HEADERS', 28, 332);
  ctx.fillText('UART MAX232', 350, 332);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Trainer80513D: React.FC<Trainer80513DProps> = ({
  simState,
  highlightedIds = [],
  onToggleSwitch,
  onCaptureReady
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string>(highlightedIds[0] ?? 'mcu');
  const [showControls, setShowControls] = useState(true);
  const [webglOk, setWebglOk] = useState(true);

  const refs = useRef<{
    leds: THREE.MeshStandardMaterial[];
    switches: THREE.Mesh[];
    lcdCanvas?: HTMLCanvasElement;
    lcdTex?: THREE.CanvasTexture;
    segCanvas?: HTMLCanvasElement;
    segTex?: THREE.CanvasTexture;
    rotor?: THREE.Group;
    requestRender?: () => void;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
  }>({ leds: [], switches: [] });

  useEffect(() => {
    if (!isWebGLAvailable()) {
      setWebglOk(false);
      return;
    }
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a101d');
    scene.fog = new THREE.Fog('#0a101d', 12, 26);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(0, 5.1, 4.9);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight('#d1fae5', '#0f172a', 1.15));
    const key = new THREE.DirectionalLight('#fff7ed', 2.0);
    key.position.set(4, 8, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#34d399', 0.8);
    rim.position.set(-5, 4, -4);
    scene.add(rim);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 2.8;
    controls.maxDistance = 12;
    controls.target.set(0, 0.25, 0);
    controls.update();

    refs.current.camera = camera;
    refs.current.controls = controls;

    // On-demand render scheduler
    let frameId = 0;
    let disposed = false;
    let dirty = false;
    let busy = false;
    const requestRender = () => {
      if (disposed) return;
      if (busy) {
        dirty = true;
        return;
      }
      busy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        dirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          busy = false;
          if (dirty && !disposed) requestRender();
        };
        if (isSoftwareGl) {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            if (sync && gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(done, 40);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          done();
        }
      });
    };
    refs.current.requestRender = requestRender;
    controls.addEventListener('change', requestRender);

    const clickables: THREE.Object3D[] = [];
    const tag = (obj: THREE.Object3D, id: string) => {
      obj.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.userData.specId = id;
          clickables.push(c);
        }
      });
    };

    // Anodized Aluminum Enclosure Base
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(6.1, 0.34, 4.15),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.48, metalness: 0.65 })
    );
    base.position.y = -0.17;
    scene.add(base);

    // Main PCB surface
    const pcbTex = makePcbLabelTexture();
    pcbTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.08, 3.7),
      new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.58, metalness: 0.15 })
    );
    pcb.position.y = 0.04;
    scene.add(pcb);

    // AT89C51 DIP-40 Microcontroller (Composite Group)
    const mcuGroup = new THREE.Group();
    mcuGroup.position.set(-0.6, 0.08, -0.15);
    const chipBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.85, 0.2, 0.56),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.65, metalness: 0.12 })
    );
    chipBody.position.y = 0.14;
    mcuGroup.add(chipBody);
    const pinMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.25 });
    for (let i = 0; i < 16; i++) {
      const x = -0.82 + i * 0.109;
      [-0.31, 0.31].forEach((z) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.06), pinMat);
        leg.position.set(x, 0.07, z);
        mcuGroup.add(leg);
      });
    }
    const notch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 })
    );
    notch.position.set(-0.88, 0.24, 0);
    mcuGroup.add(notch);
    scene.add(mcuGroup);
    tag(mcuGroup, 'mcu');

    // Crystal Oscillator (11.0592 MHz)
    const xtal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.42, 20),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.92, roughness: 0.2 })
    );
    xtal.rotation.z = Math.PI / 2;
    xtal.position.set(-0.6, 0.18, 0.62);
    scene.add(xtal);
    tag(xtal, 'crystal');

    // Reset Circuit Push Button
    const resetGroup = new THREE.Group();
    resetGroup.position.set(-2.05, 0.08, -0.5);
    const rstBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.14, 0.36),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5 })
    );
    rstBase.position.y = 0.07;
    const rstCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.16, 18),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.35 })
    );
    rstCap.position.y = 0.18;
    resetGroup.add(rstBase, rstCap);
    scene.add(resetGroup);
    tag(resetGroup, 'reset');

    // +5V Power Supply Module
    const pwr = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.35, 0.45),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.3 })
    );
    pwr.position.set(-2.15, 0.24, -1.25);
    scene.add(pwr);
    tag(pwr, 'power');

    // 16x2 Character LCD (Live CanvasTexture)
    const lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = 360;
    lcdCanvas.height = 128;
    drawLcdCanvas(lcdCanvas, simState.lcdText[0], simState.lcdText[1]);
    const lcdTex = new THREE.CanvasTexture(lcdCanvas);
    lcdTex.colorSpace = THREE.SRGBColorSpace;
    refs.current.lcdCanvas = lcdCanvas;
    refs.current.lcdTex = lcdTex;

    const lcdGroup = new THREE.Group();
    lcdGroup.position.set(1.25, 0.08, -0.95);
    const lcdFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.24, 0.96),
      new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: 0.4, metalness: 0.5 })
    );
    lcdFrame.position.y = 0.12;
    const lcdScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.72),
      new THREE.MeshBasicMaterial({ map: lcdTex })
    );
    lcdScreen.rotation.x = -Math.PI / 2;
    lcdScreen.position.y = 0.245;
    lcdGroup.add(lcdFrame, lcdScreen);
    scene.add(lcdGroup);
    tag(lcdGroup, 'lcd');

    // Dual 7-Segment Display
    const segCanvas = document.createElement('canvas');
    segCanvas.width = 160;
    segCanvas.height = 110;
    drawSegCanvas(segCanvas, simState.sevenSegValue);
    const segTex = new THREE.CanvasTexture(segCanvas);
    segTex.colorSpace = THREE.SRGBColorSpace;
    refs.current.segCanvas = segCanvas;
    refs.current.segTex = segTex;

    const segGroup = new THREE.Group();
    segGroup.position.set(1.75, 0.08, 0.12);
    const segBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.22, 0.65),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45 })
    );
    segBox.position.y = 0.11;
    const segFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.54),
      new THREE.MeshBasicMaterial({ map: segTex })
    );
    segFace.rotation.x = -Math.PI / 2;
    segFace.position.y = 0.225;
    segGroup.add(segBox, segFace);
    scene.add(segGroup);
    tag(segGroup, 'sevenseg');

    // 8 Port 1 LEDs
    refs.current.leds = [];
    const ledGroup = new THREE.Group();
    ledGroup.position.set(0.75, 0.08, 0.85);
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#064e3b',
        emissive: '#10b981',
        emissiveIntensity: 0,
        roughness: 0.25
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), mat);
      bulb.position.set(i * 0.24, 0.12, 0);
      ledGroup.add(bulb);
      refs.current.leds.push(mat);
    }
    scene.add(ledGroup);
    tag(ledGroup, 'leds');

    // 8 Input Toggle Switches
    refs.current.switches = [];
    const swGroup = new THREE.Group();
    swGroup.position.set(-2.3, 0.08, 1.0);
    for (let i = 0; i < 8; i++) {
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.16, 0.34),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 })
      );
      housing.position.set(i * 0.22, 0.08, 0);
      const lever = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.14, 0.14),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.35 })
      );
      lever.position.set(i * 0.22, 0.2, 0);
      swGroup.add(housing, lever);
      refs.current.switches.push(lever);
    }
    scene.add(swGroup);
    tag(swGroup, 'switches');

    // Stepper Motor (Rotatable Rotor)
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(-2.0, 0.08, 0.25);
    const stator = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.26, 24),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.75, roughness: 0.35 })
    );
    stator.position.y = 0.13;
    const rotor = new THREE.Group();
    rotor.position.y = 0.28;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.9, roughness: 0.2 })
    );
    const pointer = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.04, 0.26),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35 })
    );
    pointer.position.set(0, 0.06, 0.08);
    rotor.add(shaft, pointer);
    rotorGroup.add(stator, rotor);
    scene.add(rotorGroup);
    refs.current.rotor = rotor;

    // UART DB9 Port Connector
    const uart = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.28, 0.36),
      new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.85, roughness: 0.3 })
    );
    uart.position.set(2.05, 0.2, 1.45);
    scene.add(uart);
    tag(uart, 'uart');

    // P0–P3 Pin Header Rails
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.14, 0.14),
      new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.85, roughness: 0.25 })
    );
    header.position.set(-1.35, 0.14, -1.45);
    scene.add(header);
    tag(header, 'ports');

    // Raycast click handler
    const raycaster = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ptr, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0 && hits[0].object.userData.specId) {
        setSelectedId(hits[0].object.userData.specId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onResize = () => {
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    if (onCaptureReady) {
      onCaptureReady(() => {
        renderer.render(scene, camera);
        try {
          return renderer.domElement.toDataURL('image/png');
        } catch {
          return null;
        }
      });
    }

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      envTex.dispose();
      pcbTex.dispose();
      lcdTex.dispose();
      segTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Synchronize live 8051 simulation state into 3D hardware meshes
  useEffect(() => {
    const r = refs.current;
    r.leds.forEach((mat, idx) => {
      const bitOn = ((simState.P1 >> (7 - idx)) & 1) === 1;
      mat.emissiveIntensity = bitOn ? 2.2 : 0.0;
      mat.color.set(bitOn ? '#34d399' : '#064e3b');
    });
    r.switches.forEach((lever, idx) => {
      const on = ((simState.inputSwitches >> (7 - idx)) & 1) === 1;
      lever.position.z = on ? -0.08 : 0.08;
      (lever.material as THREE.MeshStandardMaterial).color.set(on ? '#10b981' : '#38bdf8');
    });
    if (r.lcdCanvas && r.lcdTex) {
      drawLcdCanvas(r.lcdCanvas, simState.lcdText[0], simState.lcdText[1]);
      r.lcdTex.needsUpdate = true;
    }
    if (r.segCanvas && r.segTex) {
      drawSegCanvas(r.segCanvas, simState.sevenSegValue);
      r.segTex.needsUpdate = true;
    }
    if (r.rotor) {
      r.rotor.rotation.y = (simState.stepperAngle * Math.PI) / 180;
    }
    r.requestRender?.();
  }, [simState]);

  const activeSpec = TRAINER_8051_SPECS.find((s) => s.id === selectedId) ?? TRAINER_8051_SPECS[0];

  const resetCam = () => {
    refs.current.camera?.position.set(0, 5.1, 4.9);
    refs.current.controls?.target.set(0, 0.25, 0);
    refs.current.controls?.update();
    refs.current.requestRender?.();
  };

  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="relative rounded-xl border border-[#1e2d4a] bg-[#0a101d] overflow-hidden min-h-[290px] flex-1">
        {webglOk ? (
          <div ref={mountRef} className="w-full h-[300px]" data-testid="trainer-8051-canvas" />
        ) : (
          <div className="h-[300px] flex flex-col items-center justify-center p-6 text-center text-slate-300">
            <div className="text-sm font-semibold text-emerald-400">AT89C51 Interactive Hardware View</div>
            <div className="text-xs text-slate-400 mt-1">WebGL unavailable; use controls below to inspect live Port 1 LEDs and LCD.</div>
          </div>
        )}

        <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between pointer-events-none">
          <span className="px-2.5 py-1 rounded-md bg-[#0b1220]/90 border border-[#1e2d4a] text-[11px] font-mono text-emerald-300">
            AT89C51 · P1={simState.P1.toString(16).toUpperCase().padStart(2, '0')}H · Stepper={simState.stepperAngle}°
          </span>
          <button
            onClick={resetCam}
            className="pointer-events-auto p-1.5 rounded-md bg-[#0b1220]/90 border border-[#1e2d4a] text-slate-300 hover:text-white cursor-pointer"
            title="Reset 3D camera"
            aria-label="Reset 3D camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={() => setShowControls((v) => !v)}
          className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-[#0b1220]/90 border border-[#1e2d4a] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
        >
          {showControls ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          {showControls ? 'Hide Kit Controls' : 'Show Kit Controls'}
        </button>
      </div>

      {showControls && (
        <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 space-y-3">
          {/* Interactive Port 1 LEDs & Port 3 Input Switches */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-medium text-slate-400 mb-1.5">Port 1 Output LEDs (P1.7 → P1.0)</div>
              <div className="flex items-center gap-1.5">
                {[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
                  const on = ((simState.P1 >> bit) & 1) === 1;
                  return (
                    <div
                      key={bit}
                      className={`flex-1 h-7 rounded flex items-center justify-center text-[10px] font-mono border ${
                        on
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-semibold'
                          : 'bg-[#0b1220] border-[#1e2d4a] text-slate-500'
                      }`}
                    >
                      {on ? '1' : '0'}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-400 mb-1.5">Input Switches (P3.7 → P3.0)</div>
              <div className="flex items-center gap-1.5">
                {[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
                  const on = ((simState.inputSwitches >> bit) & 1) === 1;
                  return (
                    <button
                      key={bit}
                      onClick={() => onToggleSwitch(bit)}
                      className={`flex-1 h-7 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                        on
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-semibold'
                          : 'bg-[#0b1220] border-[#1e2d4a] text-slate-400 hover:border-slate-500'
                      }`}
                      aria-label={`Toggle input switch P3.${bit}`}
                    >
                      {on ? 'H' : 'L'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Component Inspector */}
          <div className="pt-2.5 border-t border-[#1e2d4a]">
            <div className="flex flex-wrap gap-1 mb-2">
              {TRAINER_8051_SPECS.map((sp) => {
                const shortLabels: Record<string, string> = {
                  mcu: 'MCU',
                  crystal: 'XTAL',
                  reset: 'RST',
                  power: '+5V',
                  switches: 'Switches',
                  leds: 'LEDs',
                  sevenseg: '7-Seg',
                  lcd: 'LCD',
                  ports: 'Ports',
                  uart: 'UART'
                };
                return (
                  <button
                    key={sp.id}
                    onClick={() => setSelectedId(sp.id)}
                    className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                      selectedId === sp.id
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                        : 'bg-[#0b1220] border-[#1e2d4a] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {shortLabels[sp.id] ?? sp.name.split(' ')[0]}
                  </button>
                );
              })}
            </div>
            <div className="text-xs text-slate-200 font-semibold">{activeSpec.name}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">{activeSpec.role} · <span className="font-mono text-emerald-300">{activeSpec.pins}</span></div>
          </div>
        </div>
      )}
    </div>
  );
};
