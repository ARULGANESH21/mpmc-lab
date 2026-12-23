import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Cpu,
  Eraser,
  RefreshCcw,
  RotateCw,
  Trash2,
  Cable
} from 'lucide-react';
import { ARDUINO_HARDWARE_IMAGES } from '../../data/modulesMeta';
import { CircuitWireDef, McuComponentDef, McuComponentType } from '../../types/lab';
import { Sim8051State, hex8051 } from '../../engines/sim8051';
import { Sim8086State, hex8086 } from '../../engines/sim8086';
import { Trainer80513D } from './Trainer80513D';
import { Trainer80863D } from './Trainer80863D';

interface McuCircuitDesignerProps {
  platform: '8051' | '8086';
  components: McuComponentDef[];
  wires: CircuitWireDef[];
  state8051?: Sim8051State;
  state8086?: Sim8086State;
  onChangeComponents: (next: McuComponentDef[]) => void;
  onChangeWires: (next: CircuitWireDef[]) => void;
  onToggle8051Switch?: (bit: number) => void;
  onResetCircuit?: () => void;
}

const CANVAS_W = 920;
const CANVAS_H = 500;

const IC_RECT = { x: 355, y: 54, w: 210, h: 392 };

const WIRE_COLORS = [
  { hex: '#ef4444', name: 'Red' },
  { hex: '#f59e0b', name: 'Amber' },
  { hex: '#22c55e', name: 'Green' },
  { hex: '#3b82f6', name: 'Blue' },
  { hex: '#a855f7', name: 'Violet' },
  { hex: '#06b6d4', name: 'Cyan' },
  { hex: '#1e293b', name: 'Black' }
];

interface PaletteItem {
  type: McuComponentType;
  label: string;
  short: string;
  image?: string;
}

const MCU_PALETTE: PaletteItem[] = [
  { type: 'led-red', label: 'Red LED', short: 'LED R', image: ARDUINO_HARDWARE_IMAGES.ledRed },
  { type: 'led-green', label: 'Green LED', short: 'LED G' },
  { type: 'led-blue', label: 'Blue LED', short: 'LED B' },
  { type: 'resistor', label: 'Resistor 330Ω', short: 'Res', image: ARDUINO_HARDWARE_IMAGES.resistor },
  { type: 'button', label: 'Push Button', short: 'Btn', image: ARDUINO_HARDWARE_IMAGES.button },
  { type: 'dc-motor', label: 'DC Motor', short: 'Motor', image: ARDUINO_HARDWARE_IMAGES.dcMotor },
  { type: 'battery-9v', label: '9V Battery', short: '9V', image: ARDUINO_HARDWARE_IMAGES.battery9v },
  { type: 'seven-seg', label: '7-Segment', short: '7-Seg' },
  { type: 'lcd16x2', label: 'LCD 16×2', short: 'LCD' },
  { type: 'buzzer', label: 'Buzzer', short: 'Buzz' },
  { type: 'stepper', label: 'Stepper', short: 'Step' }
];

interface PinDef {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'power' | 'ground' | 'signal';
  side: 'left' | 'right' | 'top' | 'bottom';
}

const LEFT_8051 = [
  'P1.0', 'P1.1', 'P1.2', 'P1.3', 'P1.4', 'P1.5', 'P1.6', 'P1.7',
  'P3.0', 'P3.1', 'RST', 'VCC'
];
const RIGHT_8051 = [
  'P0.0', 'P0.1', 'P0.2', 'P0.3', 'P0.4', 'P0.5', 'P0.6', 'P0.7',
  'P2.0', 'P2.1', 'P2.2', 'GND'
];

const LEFT_8086 = [
  'P0.0', 'P0.1', 'P0.2', 'P0.3', 'P0.4', 'P0.5', 'P0.6', 'P0.7',
  'P2.0', 'CLK', 'RST', 'VCC'
];
const RIGHT_8086 = [
  'AD0', 'AD1', 'AD2', 'AD3', 'AD4', 'AD5', 'AD6', 'AD7',
  'RD', 'WR', 'M/IO', 'GND'
];

function getMcuPins(platform: '8051' | '8086'): PinDef[] {
  const left = platform === '8051' ? LEFT_8051 : LEFT_8086;
  const right = platform === '8051' ? RIGHT_8051 : RIGHT_8086;
  const startY = IC_RECT.y + 42;
  const stepY = 29;
  const pins: PinDef[] = [];
  left.forEach((lbl, idx) => {
    pins.push({
      id: `mcu:${lbl}`,
      label: lbl,
      x: IC_RECT.x - 10,
      y: startY + idx * stepY,
      kind: lbl === 'VCC' ? 'power' : lbl === 'GND' ? 'ground' : 'signal',
      side: 'left'
    });
  });
  right.forEach((lbl, idx) => {
    pins.push({
      id: `mcu:${lbl}`,
      label: lbl,
      x: IC_RECT.x + IC_RECT.w + 10,
      y: startY + idx * stepY,
      kind: lbl === 'VCC' ? 'power' : lbl === 'GND' ? 'ground' : 'signal',
      side: 'right'
    });
  });
  return pins;
}

function getCompLocalPins(type: McuComponentType): { name: string; lx: number; ly: number; kind: 'power' | 'ground' | 'signal' }[] {
  switch (type) {
    case 'led-red':
      return [
        { name: 'K', lx: -4, ly: 32, kind: 'ground' },
        { name: 'A', lx: 14, ly: 32, kind: 'signal' }
      ];
    case 'led-green':
    case 'led-blue':
      return [
        { name: 'K', lx: -8, ly: 26, kind: 'ground' },
        { name: 'A', lx: 8, ly: 26, kind: 'signal' }
      ];
    case 'resistor':
      return [
        { name: 'P1', lx: 0, ly: -32, kind: 'signal' },
        { name: 'P2', lx: 0, ly: 32, kind: 'signal' }
      ];
    case 'button':
      return [
        { name: 'P1', lx: -16, ly: -22, kind: 'signal' },
        { name: 'P2', lx: 16, ly: -22, kind: 'signal' },
        { name: 'P3', lx: -16, ly: 22, kind: 'ground' },
        { name: 'P4', lx: 16, ly: 22, kind: 'ground' }
      ];
    case 'potentiometer':
      return [
        { name: 'VCC', lx: -10, ly: 30, kind: 'power' },
        { name: 'SIG', lx: 0, ly: 30, kind: 'signal' },
        { name: 'GND', lx: 10, ly: 30, kind: 'ground' }
      ];
    case 'dc-motor':
      return [
        { name: 'M-', lx: -10, ly: 42, kind: 'ground' },
        { name: 'M+', lx: 10, ly: 42, kind: 'signal' }
      ];
    case 'battery-9v':
      return [
        { name: 'NEG', lx: -56, ly: -6, kind: 'ground' },
        { name: 'POS', lx: -56, ly: 4, kind: 'power' }
      ];
    case 'seven-seg':
      return [
        { name: 'DATA', lx: -24, ly: 32, kind: 'signal' },
        { name: 'COM', lx: 24, ly: 32, kind: 'ground' }
      ];
    case 'lcd16x2':
      return [
        { name: 'D4', lx: -56, ly: 28, kind: 'signal' },
        { name: 'E', lx: -36, ly: 28, kind: 'signal' },
        { name: 'VCC', lx: 36, ly: 28, kind: 'power' },
        { name: 'GND', lx: 56, ly: 28, kind: 'ground' }
      ];
    case 'buzzer':
      return [
        { name: 'POS', lx: -10, ly: 26, kind: 'signal' },
        { name: 'NEG', lx: 10, ly: 26, kind: 'ground' }
      ];
    case 'stepper':
      return [
        { name: 'IN1', lx: -16, ly: 32, kind: 'signal' },
        { name: 'IN2', lx: 0, ly: 32, kind: 'signal' },
        { name: 'GND', lx: 16, ly: 32, kind: 'ground' }
      ];
    case 'switch-8bit':
      return [
        { name: 'OUT', lx: 0, ly: 26, kind: 'signal' }
      ];
    case 'breadboard':
      return [
        { name: 'POS', lx: -60, ly: -20, kind: 'power' },
        { name: 'NEG', lx: -60, ly: 20, kind: 'ground' }
      ];
  }
}

function rotatePoint(lx: number, ly: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [lx * Math.cos(rad) - ly * Math.sin(rad), lx * Math.sin(rad) + ly * Math.cos(rad)];
}

function evaluateMcuPinHigh(
  pinLabel: string,
  platform: '8051' | '8086',
  state8051?: Sim8051State,
  state8086?: Sim8086State
): boolean {
  if (pinLabel === 'VCC') return true;
  if (pinLabel === 'GND' || pinLabel === 'RST') return false;

  if (platform === '8051' && state8051) {
    const m = pinLabel.match(/^P([0-3])\.([0-7])$/);
    if (m) {
      const portMap: Record<string, number> = {
        '0': state8051.P0,
        '1': state8051.P1,
        '2': state8051.P2,
        '3': state8051.P3
      };
      const bit = Number(m[2]);
      return Boolean((portMap[m[1]] >> bit) & 1);
    }
    return false;
  }

  if (platform === '8086' && state8086) {
    const p0 = state8086.ports[0x00] ?? state8086.ioLeds ?? 0;
    const p2 = state8086.ports[0x02] ?? 0;
    const m = pinLabel.match(/^P0\.([0-7])$/);
    if (m) return Boolean((p0 >> Number(m[1])) & 1);
    if (pinLabel === 'P2.0') return Boolean(p2 & 1);
    const ad = pinLabel.match(/^AD([0-7])$/);
    if (ad) return Boolean((state8086.AX >> Number(ad[1])) & 1);
    if (pinLabel === 'CLK') return state8086.stepCount % 2 === 1;
    if (pinLabel === 'WR') return state8086.activeBus === 'DATA' || state8086.activeBus === 'IO';
    if (pinLabel === 'M/IO') return state8086.activeBus === 'IO';
    return false;
  }

  return false;
}

export const McuCircuitDesigner: React.FC<McuCircuitDesignerProps> = ({
  platform,
  components,
  wires,
  state8051,
  state8086,
  onChangeComponents,
  onChangeWires,
  onToggle8051Switch,
  onResetCircuit
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [wireColor, setWireColor] = useState<string>('#ef4444');
  const [pendingPin, setPendingPin] = useState<string | null>(null);
  const [hoverPin, setHoverPin] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [viewMode, setViewMode] = useState<'canvas' | '3d'>('canvas');

  const accent = platform === '8051' ? '#10b981' : '#f59e0b';
  const mcuPins = useMemo(() => getMcuPins(platform), [platform]);

  const pinLookup = useMemo(() => {
    const map: Record<string, { x: number; y: number; label: string; kind: 'power' | 'ground' | 'signal' }> = {};
    mcuPins.forEach((p) => {
      map[p.id] = { x: p.x, y: p.y, label: p.label, kind: p.kind };
    });
    components.forEach((comp) => {
      getCompLocalPins(comp.type).forEach((lp) => {
        const [rx, ry] = rotatePoint(lp.lx, lp.ly, comp.rotation);
        map[`${comp.id}:${lp.name}`] = {
          x: comp.x + rx,
          y: comp.y + ry,
          label: `${comp.label}:${lp.name}`,
          kind: lp.kind
        };
      });
    });
    return map;
  }, [mcuPins, components]);

  // Compute live MCU pin voltage states
  const mcuPinStates = useMemo(() => {
    const out: Record<string, boolean> = {};
    mcuPins.forEach((p) => {
      out[p.id] = evaluateMcuPinHigh(p.label, platform, state8051, state8086);
    });
    return out;
  }, [mcuPins, platform, state8051, state8086]);

  // Propagate live signals through jumper wires & passive resistors (up to 3 hops)
  const energizedNodes = useMemo(() => {
    const adj: Record<string, string[]> = {};
    const link = (a: string, b: string) => {
      if (!adj[a]) adj[a] = [];
      if (!adj[b]) adj[b] = [];
      adj[a].push(b);
      adj[b].push(a);
    };
    wires.forEach((w) => link(w.from, w.to));
    // Resistors conduct passively between P1 and P2
    components.forEach((c) => {
      if (c.type === 'resistor') link(`${c.id}:P1`, `${c.id}:P2`);
    });

    const active = new Set<string>();
    const queue: string[] = [];
    Object.entries(mcuPinStates).forEach(([pinId, high]) => {
      if (high) {
        active.add(pinId);
        queue.push(pinId);
      }
    });
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      for (const nxt of adj[cur] ?? []) {
        if (!active.has(nxt)) {
          active.add(nxt);
          queue.push(nxt);
        }
      }
    }
    return active;
  }, [wires, components, mcuPinStates]);

  const isCompEnergized = (compId: string, pinNames: string[]) =>
    pinNames.some((pn) => energizedNodes.has(`${compId}:${pn}`));

  const getSvgCoords = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H
    };
  };

  const addComponent = (type: McuComponentType) => {
    const meta = MCU_PALETTE.find((p) => p.type === type);
    const id = `mc_${Date.now()}_${Math.floor(Math.random() * 99)}`;
    const idx = components.length;
    const isLeft = idx % 2 === 0;
    const x = isLeft ? 130 + (idx % 3) * 48 : 730 + (idx % 3) * 42;
    const y = 115 + ((idx * 64) % 300);
    onChangeComponents([
      ...components,
      { id, type, label: meta?.short || type, x, y, rotation: 0 }
    ]);
    setSelectedId(id);
  };

  const rotateSelected = () => {
    if (!selectedId) return;
    onChangeComponents(
      components.map((c) => (c.id === selectedId ? { ...c, rotation: (c.rotation + 90) % 360 } : c))
    );
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    onChangeComponents(components.filter((c) => c.id !== selectedId));
    onChangeWires(wires.filter((w) => !w.from.startsWith(`${selectedId}:`) && !w.to.startsWith(`${selectedId}:`)));
    setSelectedId(null);
  };

  const handlePinClick = (e: React.MouseEvent, pinId: string) => {
    e.stopPropagation();
    if (!pendingPin) {
      setPendingPin(pinId);
      return;
    }
    if (pendingPin === pinId) {
      setPendingPin(null);
      return;
    }
    const exists = wires.some(
      (w) => (w.from === pendingPin && w.to === pinId) || (w.from === pinId && w.to === pendingPin)
    );
    if (!exists) {
      const kind =
        pinId.includes('GND') || pendingPin.includes('GND')
          ? 'ground'
          : pinId.includes('VCC') || pendingPin.includes('VCC')
          ? 'power'
          : 'signal';
      onChangeWires([
        ...wires,
        {
          id: `mw_${Date.now()}_${Math.floor(Math.random() * 99)}`,
          from: pendingPin,
          to: pinId,
          color: kind === 'ground' ? '#1e293b' : wireColor,
          kind
        }
      ]);
    }
    setPendingPin(null);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getSvgCoords(e);
    setCursorPos(pt);
    if (draggingId) {
      const nx = Math.max(40, Math.min(CANVAS_W - 40, pt.x - dragOffset.dx));
      const ny = Math.max(40, Math.min(CANVAS_H - 40, pt.y - dragOffset.dy));
      onChangeComponents(components.map((c) => (c.id === draggingId ? { ...c, x: nx, y: ny } : c)));
    }
  };

  const handlePointerUp = () => {
    setDraggingId(null);
  };

  const segText =
    platform === '8051'
      ? hex8051(state8051?.sevenSegValue ?? 0).replace(/H$/, '')
      : state8086?.sevenSegHex ?? '0000';

  const lcdL1 =
    platform === '8051'
      ? (state8051?.lcdText[0] ?? '8051 READY      ')
      : `AX:${hex8086(state8086?.AX ?? 0).padEnd(6)} P0:${hex8086(state8086?.ports[0] ?? 0, 2)}`;
  const lcdL2 =
    platform === '8051'
      ? (state8051?.lcdText[1] ?? '                ')
      : `BX:${hex8086(state8086?.BX ?? 0).padEnd(6)} ${state8086?.activeBus ?? 'IDLE'}`;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1e2d4a] bg-[#0b1220] px-3 py-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-md border border-[#1e2d4a] overflow-hidden text-xs">
            <button
              onClick={() => setViewMode('canvas')}
              className={`px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                viewMode === 'canvas' ? 'bg-sky-500 text-slate-950 font-semibold' : 'bg-[#0f172a] text-slate-300'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" /> Circuit Canvas
            </button>
            <button
              onClick={() => setViewMode('3d')}
              className={`px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                viewMode === '3d' ? 'bg-sky-500 text-slate-950 font-semibold' : 'bg-[#0f172a] text-slate-300'
              }`}
            >
              <Box className="w-3.5 h-3.5" /> 3D Trainer Kit
            </button>
          </div>

          {viewMode === 'canvas' && (
            <>
              <div className="flex items-center gap-1 pl-1 border-l border-[#1e2d4a]">
                <Cable className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
                {WIRE_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    onClick={() => setWireColor(c.hex)}
                    title={`Wire color: ${c.name}`}
                    className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                      wireColor === c.hex ? 'border-white scale-110' : 'border-slate-600'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              {pendingPin && (
                <button
                  onClick={() => setPendingPin(null)}
                  className="text-[11px] font-mono text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                >
                  Cancel wire ({pendingPin.replace('mcu:', '')})
                </button>
              )}
            </>
          )}
        </div>

        {viewMode === 'canvas' && (
          <div className="flex items-center gap-1.5">
            <button
              onClick={rotateSelected}
              disabled={!selectedId}
              title="Rotate selected component"
              className="px-2 py-1 rounded border border-[#1e2d4a] bg-[#0f172a] text-xs text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={deleteSelected}
              disabled={!selectedId}
              title="Delete selected component"
              className="px-2 py-1 rounded border border-[#1e2d4a] bg-[#0f172a] text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onChangeWires([])}
              title="Clear all wires"
              className="px-2 py-1 rounded border border-[#1e2d4a] bg-[#0f172a] text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
            </button>
            {onResetCircuit && (
              <button
                onClick={onResetCircuit}
                title="Reset starter circuit"
                className="px-2 py-1 rounded border border-[#1e2d4a] bg-[#0f172a] text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                <RefreshCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Canvas or 3D Trainer Preview */}
      {viewMode === '3d' ? (
        <div className="rounded-xl border border-[#1e2d4a] overflow-hidden bg-[#090e1a] h-[440px]">
          {platform === '8051' && state8051 ? (
            <Trainer80513D
              simState={state8051}
              onToggleSwitch={onToggle8051Switch ?? (() => {})}
            />
          ) : platform === '8086' && state8086 ? (
            <Trainer80863D simState={state8086} />
          ) : null}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-300 bg-[#f4f5f6] overflow-hidden shadow-inner">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            className="w-full h-auto block select-none touch-none"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onClick={() => {
              setSelectedId(null);
              if (pendingPin) setPendingPin(null);
            }}
          >
            <defs>
              <pattern id={`mcu-dot-${platform}`} width="20" height="20" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="0.9" fill="#cbd5e1" />
              </pattern>
              <filter id="mcuLedGlow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <rect width={CANVAS_W} height={CANVAS_H} fill="#f4f5f6" />
            <rect width={CANVAS_W} height={CANVAS_H} fill={`url(#mcu-dot-${platform})`} />

            {/* Subtle header caption */}
            <text x="16" y="24" fill="#475569" fontSize="11" fontFamily="monospace" fontWeight="600">
              {platform === '8051' ? 'AT89C51 CUSTOM CIRCUIT CANVAS' : 'INTEL 8086 CUSTOM CIRCUIT CANVAS'} · CLICK ANY TWO PINS TO WIRE
            </text>

            {/* Central 40-pin DIP IC Package */}
            <g>
              {/* Soft shadow */}
              <rect
                x={IC_RECT.x + 4}
                y={IC_RECT.y + 6}
                width={IC_RECT.w}
                height={IC_RECT.h}
                rx={12}
                fill="#0f172a"
                opacity="0.18"
              />
              {/* Metallic pins */}
              {mcuPins.map((p) => (
                <rect
                  key={`leg-${p.id}`}
                  x={p.side === 'left' ? IC_RECT.x - 12 : IC_RECT.x + IC_RECT.w - 2}
                  y={p.y - 4}
                  width={14}
                  height={8}
                  rx={1.5}
                  fill="#94a3b8"
                  stroke="#475569"
                  strokeWidth="0.6"
                />
              ))}
              {/* Ceramic IC body */}
              <rect
                x={IC_RECT.x}
                y={IC_RECT.y}
                width={IC_RECT.w}
                height={IC_RECT.h}
                rx={10}
                fill="#1e293b"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              {/* Inner border */}
              <rect
                x={IC_RECT.x + 8}
                y={IC_RECT.y + 8}
                width={IC_RECT.w - 16}
                height={IC_RECT.h - 16}
                rx={6}
                fill="none"
                stroke={accent}
                strokeWidth="1"
                strokeOpacity="0.45"
              />
              {/* Top orientation notch */}
              <path
                d={`M ${IC_RECT.x + IC_RECT.w / 2 - 18} ${IC_RECT.y} A 18 18 0 0 0 ${IC_RECT.x + IC_RECT.w / 2 + 18} ${IC_RECT.y}`}
                fill="#334155"
              />
              {/* Pin 1 dot */}
              <circle cx={IC_RECT.x + 24} cy={IC_RECT.y + 26} r={4} fill={accent} />

              {/* Center branding text */}
              <text
                x={IC_RECT.x + IC_RECT.w / 2}
                y={IC_RECT.y + 182}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="20"
                fontWeight="800"
                fontFamily="monospace"
                letterSpacing="1.5"
              >
                {platform === '8051' ? 'AT89C51' : '8086'}
              </text>
              <text
                x={IC_RECT.x + IC_RECT.w / 2}
                y={IC_RECT.y + 202}
                textAnchor="middle"
                fill={accent}
                fontSize="10.5"
                fontWeight="700"
                fontFamily="monospace"
              >
                {platform === '8051' ? '8-BIT MCU · 40-PIN' : '16-BIT CPU · 40-PIN'}
              </text>
              <text
                x={IC_RECT.x + IC_RECT.w / 2}
                y={IC_RECT.y + 220}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="monospace"
              >
                {platform === '8051'
                  ? `A:${hex8051(state8051?.A ?? 0)} P1:${hex8051(state8051?.P1 ?? 0)}`
                  : `AX:${hex8086(state8086?.AX ?? 0)}`}
              </text>
              {platform === '8051' && (
                <text
                  x={IC_RECT.x + IC_RECT.w / 2}
                  y={IC_RECT.y + 236}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  P0:{hex8051(state8051?.P0 ?? 0)} P2:{hex8051(state8051?.P2 ?? 0)}
                </text>
              )}
              {platform === '8086' && (
                <text
                  x={IC_RECT.x + IC_RECT.w / 2}
                  y={IC_RECT.y + 236}
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  PORT00:{hex8086(state8086?.ports[0] ?? 0, 2)}
                </text>
              )}

              {/* Pin labels inside IC */}
              {mcuPins.map((p) => (
                <text
                  key={`lbl-${p.id}`}
                  x={p.side === 'left' ? IC_RECT.x + 14 : IC_RECT.x + IC_RECT.w - 14}
                  y={p.y + 3.5}
                  textAnchor={p.side === 'left' ? 'start' : 'end'}
                  fill={mcuPinStates[p.id] ? accent : '#cbd5e1'}
                  fontSize="9.5"
                  fontWeight={mcuPinStates[p.id] ? '700' : '500'}
                  fontFamily="monospace"
                >
                  {p.label}
                </text>
              ))}
            </g>

            {/* Jumper Wires — route cross-chip wires cleanly underneath the DIP package */}
            {wires.map((w) => {
              const a = pinLookup[w.from];
              const b = pinLookup[w.to];
              if (!a || !b) return null;
              const crossesIc =
                (a.x < IC_RECT.x + 10 && b.x > IC_RECT.x + IC_RECT.w - 10) ||
                (b.x < IC_RECT.x + 10 && a.x > IC_RECT.x + IC_RECT.w - 10);
              const midX = (a.x + b.x) / 2;
              const sag = Math.min(48, Math.abs(b.x - a.x) * 0.16);
              const active = energizedNodes.has(w.from) || energizedNodes.has(w.to);
              const d = crossesIc
                ? `M ${a.x} ${a.y} C ${a.x} ${CANVAS_H - 18}, ${b.x} ${CANVAS_H - 18}, ${b.x} ${b.y}`
                : `M ${a.x} ${a.y} Q ${midX} ${Math.min(a.y, b.y) - sag * 0.4 + sag} ${b.x} ${b.y}`;
              return (
                <g
                  key={w.id}
                  className="cursor-pointer group"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeWires(wires.filter((item) => item.id !== w.id));
                  }}
                >
                  <path d={d} fill="none" stroke="transparent" strokeWidth={12} />
                  <path
                    d={d}
                    fill="none"
                    stroke={w.color}
                    strokeWidth={active ? 3.5 : 2.5}
                    strokeLinecap="round"
                    opacity={active ? 1 : 0.78}
                  />
                  <circle cx={a.x} cy={a.y} r={3} fill={w.color} />
                  <circle cx={b.x} cy={b.y} r={3} fill={w.color} />
                  <title>{`${w.from} → ${w.to} (Click wire to remove)`}</title>
                </g>
              );
            })}

            {/* Live draft wire preview */}
            {pendingPin && cursorPos && pinLookup[pendingPin] && (
              <line
                x1={pinLookup[pendingPin].x}
                y1={pinLookup[pendingPin].y}
                x2={cursorPos.x}
                y2={cursorPos.y}
                stroke={wireColor}
                strokeWidth="2.5"
                strokeDasharray="6 4"
                pointerEvents="none"
              />
            )}

            {/* Components */}
            {components.map((comp) => {
              const selected = comp.id === selectedId;
              const ledOn =
                (comp.type === 'led-red' || comp.type === 'led-green' || comp.type === 'led-blue') &&
                isCompEnergized(comp.id, ['A', 'K']);
              const motorOn = comp.type === 'dc-motor' && isCompEnergized(comp.id, ['M+', 'M-']);
              const buzzerOn = comp.type === 'buzzer' && isCompEnergized(comp.id, ['POS', 'NEG']);
              const ledColor =
                comp.type === 'led-green' ? '#22c55e' : comp.type === 'led-blue' ? '#3b82f6' : '#ef4444';
              const stepperDeg =
                platform === '8051'
                  ? state8051?.stepperAngle ?? 0
                  : ((state8086?.ports[0] ?? 0) * 15) % 360;

              return (
                <g
                  key={comp.id}
                  transform={`translate(${comp.x}, ${comp.y}) rotate(${comp.rotation})`}
                  className="cursor-grab active:cursor-grabbing"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const pt = getSvgCoords(e);
                    setSelectedId(comp.id);
                    setDraggingId(comp.id);
                    setDragOffset({ dx: pt.x - comp.x, dy: pt.y - comp.y });
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {selected && (
                    <rect
                      x={-48}
                      y={-42}
                      width={96}
                      height={84}
                      rx={8}
                      fill="none"
                      stroke="#0ea5e9"
                      strokeWidth="1.8"
                      strokeDasharray="4 3"
                    />
                  )}

                  {comp.type === 'led-red' && (
                    <>
                      <image
                        href={ARDUINO_HARDWARE_IMAGES.ledRed}
                        x={-26}
                        y={-32}
                        width={52}
                        height={66}
                        style={{ mixBlendMode: 'multiply' }}
                      />
                      {ledOn && (
                        <circle
                          cx={4}
                          cy={-12}
                          r={16}
                          fill="#ef4444"
                          opacity={0.72}
                          filter="url(#mcuLedGlow)"
                          pointerEvents="none"
                        />
                      )}
                    </>
                  )}

                  {(comp.type === 'led-green' || comp.type === 'led-blue') && (
                    <>
                      <line x1={-8} y1={14} x2={-8} y2={26} stroke="#64748b" strokeWidth={2.5} />
                      <line x1={8} y1={14} x2={8} y2={26} stroke="#64748b" strokeWidth={2.5} />
                      <path
                        d="M -14 14 L -14 -4 A 14 14 0 0 1 14 -4 L 14 14 Z"
                        fill={ledOn ? ledColor : comp.type === 'led-green' ? '#166534' : '#1e3a8a'}
                        stroke="#0f172a"
                        strokeWidth={1.2}
                        filter={ledOn ? 'url(#mcuLedGlow)' : undefined}
                      />
                    </>
                  )}

                  {comp.type === 'resistor' && (
                    <image
                      href={ARDUINO_HARDWARE_IMAGES.resistor}
                      x={-18}
                      y={-34}
                      width={36}
                      height={68}
                      style={{ mixBlendMode: 'multiply' }}
                    />
                  )}

                  {comp.type === 'button' && (
                    <image
                      href={ARDUINO_HARDWARE_IMAGES.button}
                      x={-28}
                      y={-26}
                      width={56}
                      height={52}
                      style={{ mixBlendMode: 'multiply' }}
                    />
                  )}

                  {comp.type === 'potentiometer' && (
                    <image
                      href={ARDUINO_HARDWARE_IMAGES.potentiometer}
                      x={-34}
                      y={-30}
                      width={68}
                      height={61}
                      style={{ mixBlendMode: 'multiply' }}
                    />
                  )}

                  {comp.type === 'dc-motor' && (
                    <>
                      <image
                        href={ARDUINO_HARDWARE_IMAGES.dcMotor}
                        x={-52}
                        y={-47}
                        width={104}
                        height={94}
                        style={{ mixBlendMode: 'multiply' }}
                      />
                      {motorOn && (
                        <g>
                          <animateTransform
                            attributeName="transform"
                            type="rotate"
                            from="0 0 -1"
                            to="360 0 -1"
                            dur="0.7s"
                            repeatCount="indefinite"
                          />
                          <circle cx={0} cy={-1} r={14} fill="none" stroke="#eab308" strokeWidth={2.5} strokeDasharray="6 4" />
                        </g>
                      )}
                    </>
                  )}

                  {comp.type === 'battery-9v' && (
                    <image
                      href={ARDUINO_HARDWARE_IMAGES.battery9v}
                      x={-68}
                      y={-35}
                      width={136}
                      height={70}
                      style={{ mixBlendMode: 'multiply' }}
                    />
                  )}

                  {comp.type === 'seven-seg' && (
                    <g>
                      <rect x={-44} y={-28} width={88} height={56} rx={6} fill="#0f172a" stroke="#334155" strokeWidth={2} />
                      <text
                        x={0}
                        y={9}
                        textAnchor="middle"
                        fill={accent}
                        fontSize="24"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {segText.padStart(platform === '8051' ? 2 : 4, '0')}
                      </text>
                    </g>
                  )}

                  {comp.type === 'lcd16x2' && (
                    <g>
                      <rect x={-76} y={-26} width={152} height={52} rx={5} fill="#064e3b" stroke="#0f172a" strokeWidth={2} />
                      <rect x={-68} y={-19} width={136} height={38} rx={2} fill="#14532d" />
                      <text x={-62} y={-4} fill="#86efac" fontSize="10" fontFamily="monospace" fontWeight="600">
                        {lcdL1.slice(0, 16)}
                      </text>
                      <text x={-62} y={11} fill="#86efac" fontSize="10" fontFamily="monospace" fontWeight="600">
                        {lcdL2.slice(0, 16)}
                      </text>
                    </g>
                  )}

                  {comp.type === 'buzzer' && (
                    <g>
                      <circle cx={0} cy={0} r={22} fill="#1e293b" stroke={buzzerOn ? '#f59e0b' : '#475569'} strokeWidth={2.5} />
                      <circle cx={0} cy={0} r={7} fill={buzzerOn ? '#f59e0b' : '#0f172a'} />
                      {buzzerOn && (
                        <circle cx={0} cy={0} r={28} fill="none" stroke="#f59e0b" strokeWidth={2} opacity={0.65} />
                      )}
                    </g>
                  )}

                  {comp.type === 'stepper' && (
                    <g>
                      <rect x={-28} y={-28} width={56} height={56} rx={8} fill="#334155" stroke="#0f172a" strokeWidth={2} />
                      <circle cx={0} cy={0} r={20} fill="#1e293b" stroke="#94a3b8" strokeWidth={1.5} />
                      <g transform={`rotate(${stepperDeg})`}>
                        <line x1={0} y1={0} x2={0} y2={-16} stroke={accent} strokeWidth={3.5} strokeLinecap="round" />
                        <circle cx={0} cy={0} r={4} fill="#e2e8f0" />
                      </g>
                    </g>
                  )}

                  {/* Halo label */}
                  <text
                    x={0}
                    y={comp.type === 'dc-motor' ? -50 : comp.type === 'resistor' ? -38 : 45}
                    textAnchor="middle"
                    fill="#1e293b"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="monospace"
                    paintOrder="stroke"
                    stroke="#f4f5f6"
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                  >
                    {comp.label}
                  </text>

                  {/* Component pins */}
                  {getCompLocalPins(comp.type).map((lp) => {
                    const pid = `${comp.id}:${lp.name}`;
                    const active = energizedNodes.has(pid) || pendingPin === pid;
                    return (
                      <circle
                        key={pid}
                        cx={lp.lx}
                        cy={lp.ly}
                        r={active ? 5 : 4}
                        fill={pendingPin === pid ? '#f59e0b' : active ? accent : '#e2e8f0'}
                        stroke="#0f172a"
                        strokeWidth={1.4}
                        className="cursor-crosshair"
                        onClick={(e) => handlePinClick(e, pid)}
                        onMouseEnter={() => setHoverPin(pid)}
                        onMouseLeave={() => setHoverPin(null)}
                      />
                    );
                  })}
                </g>
              );
            })}

            {/* MCU pin hotspots rendered on top */}
            {mcuPins.map((p) => {
              const isHigh = mcuPinStates[p.id];
              const isPending = pendingPin === p.id;
              return (
                <circle
                  key={`pin-${p.id}`}
                  cx={p.x}
                  cy={p.y}
                  r={isPending ? 6.5 : hoverPin === p.id ? 6 : 4.8}
                  fill={isPending ? '#f59e0b' : isHigh ? accent : p.kind === 'ground' ? '#0f172a' : '#f8fafc'}
                  stroke="#0f172a"
                  strokeWidth={1.5}
                  className="cursor-crosshair"
                  onClick={(e) => handlePinClick(e, p.id)}
                  onMouseEnter={() => setHoverPin(p.id)}
                  onMouseLeave={() => setHoverPin(null)}
                />
              );
            })}

            {/* Hover pin tooltip */}
            {hoverPin && pinLookup[hoverPin] && (
              <g pointerEvents="none" transform={`translate(${Math.min(CANVAS_W - 140, Math.max(12, pinLookup[hoverPin].x - 55))}, ${Math.max(26, pinLookup[hoverPin].y - 18)})`}>
                <rect x={0} y={-16} width={118} height={20} rx={4} fill="#0f172a" opacity="0.92" />
                <text x={59} y={-3} textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontFamily="monospace" fontWeight="600">
                  {pinLookup[hoverPin].label} · {energizedNodes.has(hoverPin) ? 'HIGH' : 'LOW'}
                </text>
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Hardware Component Library strip */}
      {viewMode === 'canvas' && (
        <div className="rounded-lg border border-[#1e2d4a] bg-[#0b1220] p-2.5 space-y-2">
          <div className="text-[11px] font-semibold text-slate-300 flex items-center justify-between">
            <span>Add Hardware Component to {platform.toUpperCase()} Canvas</span>
            <span className="font-mono text-[10px] text-slate-500">{components.length} parts · {wires.length} wires</span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-11 gap-1.5">
            {MCU_PALETTE.map((item) => (
              <button
                key={item.type}
                onClick={() => addComponent(item.type)}
                className="flex flex-col items-center gap-1 p-1.5 rounded-lg border border-[#1e2d4a] bg-[#0f172a] hover:border-sky-400/60 hover:bg-[#131d33] transition-colors cursor-pointer"
                title={`Add ${item.label}`}
              >
                <div className="w-8 h-8 rounded bg-[#f4f5f6] flex items-center justify-center overflow-hidden">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.label}
                      className="w-7 h-7 object-contain"
                      style={{ mixBlendMode: 'multiply' }}
                    />
                  ) : (
                    <span className="text-[9px] font-mono font-bold text-slate-700">
                      {item.type === 'led-green' ? '●G' : item.type === 'led-blue' ? '●B' : item.type === 'seven-seg' ? '88' : item.type === 'lcd16x2' ? 'LCD' : item.type === 'buzzer' ? 'BZ' : 'ST'}
                    </span>
                  )}
                </div>
                <span className="text-[9.5px] font-medium text-slate-300 whitespace-nowrap truncate max-w-full">
                  {item.short}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
