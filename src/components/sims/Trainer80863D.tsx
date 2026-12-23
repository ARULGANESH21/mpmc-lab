import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw } from 'lucide-react';
import { Sim8086State, hex8086 } from '../../engines/sim8086';
import { TRAINER_8086_SPECS } from '../../data/modulesMeta';
import { detectSoftwareWebGL, isWebGLAvailable } from './threeUtils';

interface Trainer80863DProps {
  simState: Sim8086State;
  onCaptureReady?: (captureFn: () => string | null) => void;
}

function drawQuadHex(canvas: HTMLCanvasElement, text: string) {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 68px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.padStart(4, '0').slice(0, 4), canvas.width / 2, canvas.height / 2 + 4);
}

function make8086PcbTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#141e33';
  ctx.fillRect(0, 0, 512, 360);
  ctx.strokeStyle = 'rgba(245,158,11,0.22)';
  ctx.lineWidth = 2;
  for (let y = 40; y < 320; y += 16) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(488, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(245,158,11,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 488, 336);
  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('INTEL 8086 MICROPROCESSOR KIT', 26, 36);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px monospace';
  ctx.fillText('ADDRESS BUS A0-A19', 26, 326);
  ctx.fillText('DATA BUS D0-D15', 220, 326);
  ctx.fillText('8255 PPI', 392, 326);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const Trainer80863D: React.FC<Trainer80863DProps> = ({ simState, onCaptureReady }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string>('cpu');
  const [webglOk, setWebglOk] = useState(true);

  const refs = useRef<{
    leds: THREE.MeshStandardMaterial[];
    addrBusMat?: THREE.MeshStandardMaterial;
    dataBusMat?: THREE.MeshStandardMaterial;
    ctrlBusMat?: THREE.MeshStandardMaterial;
    segCanvas?: HTMLCanvasElement;
    segTex?: THREE.CanvasTexture;
    requestRender?: () => void;
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
  }>({ leds: [] });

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
    camera.position.set(0, 5.0, 4.8);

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

    scene.add(new THREE.HemisphereLight('#fef3c7', '#0f172a', 1.15));
    const key = new THREE.DirectionalLight('#fffbeb', 2.0);
    key.position.set(4, 8, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#f59e0b', 0.85);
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

    let frameId = 0;
    let disposed = false;
    let busy = false;
    let dirty = false;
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

    // Base chassis
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(6.1, 0.34, 4.15),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.45, metalness: 0.65 })
    );
    base.position.y = -0.17;
    scene.add(base);

    const pcbTex = make8086PcbTexture();
    pcbTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.08, 3.7),
      new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.56, metalness: 0.22 })
    );
    pcb.position.y = 0.04;
    scene.add(pcb);

    // Intel 8086 Ceramic DIP-40 CPU
    const cpuGroup = new THREE.Group();
    cpuGroup.position.set(0, 0.08, -0.15);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.24, 0.68),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55, metalness: 0.25 })
    );
    body.position.y = 0.16;
    cpuGroup.add(body);
    const goldMat = new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.9, roughness: 0.22 });
    for (let i = 0; i < 18; i++) {
      const x = -0.94 + i * 0.11;
      [-0.37, 0.37].forEach((z) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.06), goldMat);
        leg.position.set(x, 0.07, z);
        cpuGroup.add(leg);
      });
    }
    scene.add(cpuGroup);
    tag(cpuGroup, 'cpu');

    // Memory EPROM + SRAM Chips
    const memGroup = new THREE.Group();
    memGroup.position.set(-1.95, 0.08, -0.45);
    for (let i = 0; i < 2; i++) {
      const chip = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.2, 1.05),
        new THREE.MeshStandardMaterial({ color: i === 0 ? '#e2e8f0' : '#0f172a', roughness: 0.45 })
      );
      chip.position.set(i * 0.68, 0.1, 0);
      memGroup.add(chip);
    }
    scene.add(memGroup);
    tag(memGroup, 'memory');

    // 8255 I/O Interface Chip
    const ioChip = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.2, 0.52),
      new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.55 })
    );
    ioChip.position.set(1.85, 0.18, -0.2);
    scene.add(ioChip);
    tag(ioChip, 'io');

    // Address / Data / Control Bus Rails
    const addrBusMat = new THREE.MeshStandardMaterial({ color: '#78350f', emissive: '#f59e0b', emissiveIntensity: 0.35, roughness: 0.3 });
    const dataBusMat = new THREE.MeshStandardMaterial({ color: '#0c4a6e', emissive: '#38bdf8', emissiveIntensity: 0.25, roughness: 0.3 });
    const ctrlBusMat = new THREE.MeshStandardMaterial({ color: '#064e3b', emissive: '#10b981', emissiveIntensity: 0.2, roughness: 0.3 });
    refs.current.addrBusMat = addrBusMat;
    refs.current.dataBusMat = dataBusMat;
    refs.current.ctrlBusMat = ctrlBusMat;

    const addrBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 0.14), addrBusMat);
    addrBar.position.set(0, 0.11, 0.52);
    const dataBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 0.14), dataBusMat);
    dataBar.position.set(0, 0.11, 0.72);
    const ctrlBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 0.14), ctrlBusMat);
    ctrlBar.position.set(0, 0.11, 0.92);
    scene.add(addrBar, dataBar, ctrlBar);
    tag(addrBar, 'addr-bus');
    tag(dataBar, 'data-bus');
    tag(ctrlBar, 'ctrl-bus');

    // Quad 7-Segment Display
    const segCanvas = document.createElement('canvas');
    segCanvas.width = 256;
    segCanvas.height = 96;
    drawQuadHex(segCanvas, simState.sevenSegHex);
    const segTex = new THREE.CanvasTexture(segCanvas);
    segTex.colorSpace = THREE.SRGBColorSpace;
    refs.current.segCanvas = segCanvas;
    refs.current.segTex = segTex;

    const segGroup = new THREE.Group();
    segGroup.position.set(0, 0.08, -1.15);
    const segBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.24, 0.72),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45 })
    );
    segBox.position.y = 0.12;
    const segFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.98, 0.58),
      new THREE.MeshBasicMaterial({ map: segTex })
    );
    segFace.rotation.x = -Math.PI / 2;
    segFace.position.y = 0.245;
    segGroup.add(segBox, segFace);
    scene.add(segGroup);
    tag(segGroup, 'sevenseg');

    // 8 I/O LEDs
    refs.current.leds = [];
    const ledGroup = new THREE.Group();
    ledGroup.position.set(-0.9, 0.08, 1.32);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.MeshStandardMaterial({ color: '#78350f', emissive: '#f59e0b', emissiveIntensity: 0, roughness: 0.25 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), m);
      b.position.set(i * 0.26, 0.12, 0);
      ledGroup.add(b);
      refs.current.leds.push(m);
    }
    scene.add(ledGroup);
    tag(ledGroup, 'leds');

    // Clock & Reset module
    const clk = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.22, 0.42),
      new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 })
    );
    clk.position.set(2.05, 0.19, -1.15);
    scene.add(clk);
    tag(clk, 'clock');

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

    const ro = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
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
      segTex.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const r = refs.current;
    r.leds.forEach((m, i) => {
      const on = ((simState.ioLeds >> (7 - i)) & 1) === 1;
      m.emissiveIntensity = on ? 2.2 : 0;
      m.color.set(on ? '#fbbf24' : '#78350f');
    });
    if (r.addrBusMat) r.addrBusMat.emissiveIntensity = simState.activeBus === 'ADDRESS' ? 2.0 : 0.25;
    if (r.dataBusMat) r.dataBusMat.emissiveIntensity = simState.activeBus === 'DATA' ? 2.0 : 0.2;
    if (r.ctrlBusMat) r.ctrlBusMat.emissiveIntensity = simState.activeBus === 'CONTROL' || simState.activeBus === 'IO' ? 2.0 : 0.2;
    if (r.segCanvas && r.segTex) {
      drawQuadHex(r.segCanvas, simState.sevenSegHex);
      r.segTex.needsUpdate = true;
    }
    r.requestRender?.();
  }, [simState]);

  const activeSpec = TRAINER_8086_SPECS.find((s) => s.id === selectedId) ?? TRAINER_8086_SPECS[0];

  const resetCam = () => {
    refs.current.camera?.position.set(0, 5.0, 4.8);
    refs.current.controls?.target.set(0, 0.25, 0);
    refs.current.controls?.update();
    refs.current.requestRender?.();
  };

  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="relative rounded-xl border border-[#1e2d4a] bg-[#0a101d] overflow-hidden min-h-[290px] flex-1">
        {webglOk ? (
          <div ref={mountRef} className="w-full h-[300px]" data-testid="trainer-8086-canvas" />
        ) : (
          <div className="h-[300px] flex items-center justify-center text-sm text-amber-300">
            Intel 8086 Hardware State: AX={hex8086(simState.AX)} · Bus={simState.activeBus}
          </div>
        )}
        <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between pointer-events-none">
          <span className="px-2.5 py-1 rounded-md bg-[#0b1220]/90 border border-[#1e2d4a] text-[11px] font-mono text-amber-300">
            8086 · AX={hex8086(simState.AX)} · BUS: {simState.activeBus}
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
      </div>

      {/* Bus Activity + Component Inspector */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 space-y-2.5">
        <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
          {(['ADDRESS', 'DATA', 'CONTROL'] as const).map((bus) => {
            const active = simState.activeBus === bus || (bus === 'CONTROL' && simState.activeBus === 'IO');
            return (
              <div
                key={bus}
                className={`px-2 py-1.5 rounded border text-center ${
                  active
                    ? bus === 'ADDRESS'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-semibold'
                      : bus === 'DATA'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-semibold'
                      : 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-semibold'
                    : 'bg-[#0b1220] border-[#1e2d4a] text-slate-500'
                }`}
              >
                {bus} BUS
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1 pt-1">
          {TRAINER_8086_SPECS.map((sp) => {
            const shortLabels: Record<string, string> = {
              cpu: '8086 CPU',
              'addr-bus': 'Addr Bus',
              'data-bus': 'Data Bus',
              'ctrl-bus': 'Ctrl Bus',
              memory: 'Memory',
              io: '8255 I/O',
              clock: 'Clock/RST',
              leds: 'LEDs/SW',
              sevenseg: '7-Seg'
            };
            return (
              <button
                key={sp.id}
                onClick={() => setSelectedId(sp.id)}
                className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                  selectedId === sp.id
                    ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                    : 'bg-[#0b1220] border-[#1e2d4a] text-slate-400 hover:text-slate-200'
                }`}
              >
                {shortLabels[sp.id] ?? sp.name.split(' ')[0]}
              </button>
            );
          })}
        </div>
        <div className="text-xs text-slate-200 font-semibold">{activeSpec.name}</div>
        <div className="text-[11px] text-slate-400">{activeSpec.role} · <span className="font-mono text-amber-300">{activeSpec.pins}</span></div>
      </div>
    </div>
  );
};
