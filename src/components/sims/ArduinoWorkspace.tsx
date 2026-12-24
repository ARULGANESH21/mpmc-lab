import React, { useMemo, useRef, useState } from 'react';
import {
  RotateCw,
  Trash2,
  Cable,
  Box,
  Cpu,
  SlidersHorizontal,
  Volume2,
  Hand,
  RefreshCcw,
  Eraser,
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle
} from 'lucide-react';
import { ARDUINO_COMPONENT_PALETTE, ARDUINO_HARDWARE_IMAGES } from '../../data/modulesMeta';
import {
  ArduinoComponentType,
  CircuitComponentDef,
  CircuitWireDef
} from '../../types/lab';
import { ArduinoSensors, ArduinoSimState } from '../../engines/simArduino';
import { evaluateArduinoCircuit } from '../../engines/arduinoCircuitSolver';
import { Arduino3DView } from './Arduino3DView';

interface ArduinoWorkspaceProps {
  components: CircuitComponentDef[];
  wires: CircuitWireDef[];
  sensors: ArduinoSensors;
  simState: ArduinoSimState;
  onChangeComponents: (next: CircuitComponentDef[]) => void;
  onChangeWires: (next: CircuitWireDef[]) => void;
  onChangeSensors: (next: ArduinoSensors) => void;
  onResetCircuit?: () => void;
}

const CANVAS_W = 920;
const CANVAS_H = 500;

// Arduino Uno R3 image placement (aspect 447x572 = 0.7815)
const UNO_RECT = { x: 20, y: 26, w: 280, h: 358 };

// Fixed prototyping breadboard placement (aspect 1058x680 = 1.5559)
const BB_RECT = { x: 332, y: 138, w: 546, h: 351 };

interface PinSpec {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'power' | 'ground' | 'signal';
  side: 'left' | 'right' | 'top' | 'bottom';
}

const unoPin = (
  id: string,
  label: string,
  u: number,
  v: number,
  kind: 'power' | 'ground' | 'signal',
  side: 'left' | 'right'
): PinSpec => ({
  id,
  label,
  x: UNO_RECT.x + u * UNO_RECT.w,
  y: UNO_RECT.y + v * UNO_RECT.h,
  kind,
  side
});

// Pin positions mathematically measured from image_e2e0fa0f.png (447x572)
const UNO_PINS: PinSpec[] = [
  // Left header (Power & Analog)
  unoPin('uno:IOREF', 'IOREF', 0.115, 0.471, 'power', 'left'),
  unoPin('uno:RESET', 'RESET', 0.115, 0.502, 'signal', 'left'),
  unoPin('uno:3V3', '3.3V', 0.115, 0.533, 'power', 'left'),
  unoPin('uno:5V', '5V', 0.115, 0.564, 'power', 'left'),
  unoPin('uno:GND', 'GND', 0.115, 0.596, 'ground', 'left'),
  unoPin('uno:GND2', 'GND', 0.115, 0.627, 'ground', 'left'),
  unoPin('uno:VIN', 'VIN', 0.115, 0.657, 'power', 'left'),
  unoPin('uno:A0', 'A0', 0.115, 0.717, 'signal', 'left'),
  unoPin('uno:A1', 'A1', 0.115, 0.747, 'signal', 'left'),
  unoPin('uno:A2', 'A2', 0.115, 0.778, 'signal', 'left'),
  unoPin('uno:A3', 'A3', 0.115, 0.809, 'signal', 'left'),
  unoPin('uno:A4', 'A4', 0.115, 0.839, 'signal', 'left'),
  unoPin('uno:A5', 'A5', 0.115, 0.871, 'signal', 'left'),
  // Right header (Digital PWM)
  unoPin('uno:AREF', 'AREF', 0.871, 0.390, 'signal', 'right'),
  unoPin('uno:GND3', 'GND', 0.871, 0.420, 'ground', 'right'),
  unoPin('uno:D13', 'D13', 0.871, 0.451, 'signal', 'right'),
  unoPin('uno:D12', 'D12', 0.871, 0.482, 'signal', 'right'),
  unoPin('uno:D11', 'D11~', 0.871, 0.512, 'signal', 'right'),
  unoPin('uno:D10', 'D10~', 0.871, 0.544, 'signal', 'right'),
  unoPin('uno:D9', 'D9~', 0.871, 0.573, 'signal', 'right'),
  unoPin('uno:D8', 'D8', 0.871, 0.605, 'signal', 'right'),
  unoPin('uno:D7', 'D7', 0.871, 0.654, 'signal', 'right'),
  unoPin('uno:D6', 'D6~', 0.871, 0.685, 'signal', 'right'),
  unoPin('uno:D5', 'D5~', 0.871, 0.717, 'signal', 'right'),
  unoPin('uno:D4', 'D4', 0.871, 0.747, 'signal', 'right'),
  unoPin('uno:D3', 'D3~', 0.871, 0.778, 'signal', 'right'),
  unoPin('uno:D2', 'D2', 0.871, 0.809, 'signal', 'right'),
  unoPin('uno:D1', 'TX1', 0.871, 0.839, 'signal', 'right'),
  unoPin('uno:D0', 'RX0', 0.871, 0.871, 'signal', 'right')
];

// Anchor tie points on the breadboard power rails (measured from image_55c7f80a.png)
const bbRail = (id: string, label: string, u: number, v: number, kind: 'power' | 'ground'): PinSpec => ({
  id,
  label,
  x: BB_RECT.x + u * BB_RECT.w,
  y: BB_RECT.y + v * BB_RECT.h,
  kind,
  side: v < 0.5 ? 'top' : 'bottom'
});

const BB_PINS: PinSpec[] = [
  bbRail('bb:TOP-L', '− Rail', 0.115, 0.104, 'ground'),
  bbRail('bb:TOP+L', '+ Rail', 0.115, 0.146, 'power'),
  bbRail('bb:TOP-R', '− Rail', 0.899, 0.104, 'ground'),
  bbRail('bb:TOP+R', '+ Rail', 0.899, 0.146, 'power'),
  bbRail('bb:BOT-L', '− Rail', 0.115, 0.861, 'ground'),
  bbRail('bb:BOT+L', '+ Rail', 0.115, 0.903, 'power'),
  bbRail('bb:BOT-R', '− Rail', 0.899, 0.861, 'ground'),
  bbRail('bb:BOT+R', '+ Rail', 0.899, 0.903, 'power')
];

interface ImgComponentSpec {
  src: string;
  w: number;
  h: number;
  pins: Record<string, { u: number; v: number }>;
  dome?: { u: number; v: number };
  center?: { u: number; v: number };
}

// Exact dimensions & measured pin coordinates for all user-attached hardware PNGs
const IMG_SPECS: Partial<Record<ArduinoComponentType, ImgComponentSpec>> = {
  'led-red': {
    src: ARDUINO_HARDWARE_IMAGES.ledRed,
    w: 72,
    h: 91,
    pins: {
      K: { u: 0.485, v: 0.665 },
      A: { u: 0.695, v: 0.665 }
    },
    dome: { u: 0.565, v: 0.338 }
  },
  resistor: {
    src: ARDUINO_HARDWARE_IMAGES.resistor,
    w: 44,
    h: 83,
    pins: {
      P1: { u: 0.509, v: 0.145 },
      P2: { u: 0.509, v: 0.885 }
    }
  },
  button: {
    src: ARDUINO_HARDWARE_IMAGES.button,
    w: 72,
    h: 68,
    pins: {
      P1: { u: 0.325, v: 0.175 },
      P2: { u: 0.758, v: 0.175 },
      P3: { u: 0.325, v: 0.890 },
      P4: { u: 0.758, v: 0.890 }
    },
    center: { u: 0.540, v: 0.532 }
  },
  potentiometer: {
    src: ARDUINO_HARDWARE_IMAGES.potentiometer,
    w: 102,
    h: 91,
    pins: {
      VCC: { u: 0.362, v: 0.855 },
      SIG: { u: 0.478, v: 0.855 },
      GND: { u: 0.594, v: 0.855 }
    },
    center: { u: 0.486, v: 0.452 }
  },
  'dc-motor': {
    src: ARDUINO_HARDWARE_IMAGES.dcMotor,
    w: 112,
    h: 101,
    pins: {
      'M-': { u: 0.407, v: 0.916 },
      'M+': { u: 0.579, v: 0.916 }
    },
    center: { u: 0.492, v: 0.480 }
  },
  'battery-9v': {
    src: ARDUINO_HARDWARE_IMAGES.battery9v,
    w: 174,
    h: 89,
    pins: {
      NEG: { u: 0.088, v: 0.541 },
      POS: { u: 0.098, v: 0.618 }
    }
  },
  breadboard: {
    src: ARDUINO_HARDWARE_IMAGES.breadboard,
    w: 260,
    h: 167,
    pins: {
      POS: { u: 0.115, v: 0.146 },
      NEG: { u: 0.115, v: 0.104 }
    }
  }
};

const WIRE_COLORS = [
  { hex: '#ef4444', name: 'Red (Power)' },
  { hex: '#1e293b', name: 'Black (GND)' },
  { hex: '#16a34a', name: 'Green' },
  { hex: '#0284c7', name: 'Blue' },
  { hex: '#f59e0b', name: 'Amber' },
  { hex: '#9333ea', name: 'Purple' }
];

const SEG_PATHS: Record<string, string> = {
  a: 'M 10 5 H 32',
  b: 'M 34 7 V 24',
  c: 'M 34 28 V 45',
  d: 'M 10 47 H 32',
  e: 'M 8 28 V 45',
  f: 'M 8 7 V 24',
  g: 'M 10 26 H 32'
};

const DIGIT_SEGMENTS: Record<number, string[]> = {
  0: ['a', 'b', 'c', 'd', 'e', 'f'],
  1: ['b', 'c'],
  2: ['a', 'b', 'g', 'e', 'd'],
  3: ['a', 'b', 'g', 'c', 'd'],
  4: ['f', 'g', 'b', 'c'],
  5: ['a', 'f', 'g', 'c', 'd'],
  6: ['a', 'f', 'e', 'd', 'c', 'g'],
  7: ['a', 'b', 'c'],
  8: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  9: ['a', 'b', 'c', 'd', 'f', 'g']
};

interface StarterPreset {
  id: string;
  label: string;
  components: CircuitComponentDef[];
  wires: CircuitWireDef[];
}

// Ready-to-load workbench presets highlighting the 8 attached hardware images
const STARTER_PRESETS: StarterPreset[] = [
  {
    id: 'all-kit',
    label: 'All 8 Parts',
    components: [
      { id: 'bat1', type: 'battery-9v', label: '9V Battery', x: 162, y: 440, rotation: 0 },
      { id: 'pot1', type: 'potentiometer', label: '10kΩ Pot', x: 438, y: 314, rotation: 0 },
      { id: 'btn1', type: 'button', label: 'Push Btn', x: 564, y: 312, rotation: 0 },
      { id: 'res1', type: 'resistor', label: '1kΩ', x: 678, y: 312, rotation: 0 },
      { id: 'led1', type: 'led-red', label: 'Red LED', x: 786, y: 304, rotation: 0 },
      { id: 'mtr1', type: 'dc-motor', label: 'DC Motor', x: 734, y: 78, rotation: 0 }
    ],
    wires: [
      { id: 'pk-1', from: 'bat1:POS', to: 'bb:BOT+L', color: '#ef4444', kind: 'power' },
      { id: 'pk-2', from: 'bat1:NEG', to: 'bb:BOT-L', color: '#1e293b', kind: 'ground' },
      { id: 'pk-3', from: 'uno:D13', to: 'res1:P1', color: '#16a34a', kind: 'signal' },
      { id: 'pk-4', from: 'res1:P2', to: 'led1:A', color: '#f59e0b', kind: 'signal' },
      { id: 'pk-5', from: 'led1:K', to: 'bb:TOP-R', color: '#1e293b', kind: 'ground' },
      { id: 'pk-6', from: 'uno:D2', to: 'btn1:P1', color: '#0284c7', kind: 'signal' },
      { id: 'pk-6b', from: 'btn1:P2', to: 'bb:TOP+L', color: '#ef4444', kind: 'power' },
      { id: 'pk-7', from: 'uno:A0', to: 'pot1:SIG', color: '#9333ea', kind: 'signal' },
      { id: 'pk-7b', from: 'pot1:VCC', to: 'bb:TOP+L', color: '#ef4444', kind: 'power' },
      { id: 'pk-7c', from: 'pot1:GND', to: 'bb:TOP-L', color: '#1e293b', kind: 'ground' },
      { id: 'pk-8', from: 'uno:5V', to: 'bb:TOP+L', color: '#ef4444', kind: 'power' },
      { id: 'pk-9', from: 'uno:GND3', to: 'bb:TOP-L', color: '#1e293b', kind: 'ground' },
      { id: 'pk-10', from: 'uno:D5', to: 'mtr1:M+', color: '#0284c7', kind: 'signal' },
      { id: 'pk-11', from: 'mtr1:M-', to: 'bb:TOP-R', color: '#1e293b', kind: 'ground' }
    ]
  },
  {
    id: 'led-blink',
    label: 'LED Blink',
    components: [
      { id: 'res1', type: 'resistor', label: '1kΩ', x: 525, y: 295, rotation: 0 },
      { id: 'led1', type: 'led-red', label: 'Red LED (D13)', x: 690, y: 285, rotation: 0 }
    ],
    wires: [
      { id: 'lb-1', from: 'uno:D13', to: 'res1:P1', color: '#16a34a', kind: 'signal' },
      { id: 'lb-2', from: 'res1:P2', to: 'led1:A', color: '#f59e0b', kind: 'signal' },
      { id: 'lb-3', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' }
    ]
  },
  {
    id: 'motor-9v',
    label: 'Motor + 9V',
    components: [
      { id: 'bat1', type: 'battery-9v', label: '9V Supply', x: 162, y: 444, rotation: 0 },
      { id: 'pot1', type: 'potentiometer', label: 'Speed Pot', x: 465, y: 312, rotation: 0 },
      { id: 'mtr1', type: 'dc-motor', label: 'DC Motor', x: 700, y: 76, rotation: 0 }
    ],
    wires: [
      { id: 'mt-1', from: 'bat1:POS', to: 'bb:BOT+L', color: '#ef4444', kind: 'power' },
      { id: 'mt-2', from: 'bat1:NEG', to: 'bb:BOT-L', color: '#1e293b', kind: 'ground' },
      { id: 'mt-3', from: 'uno:5V', to: 'bb:TOP+L', color: '#ef4444', kind: 'power' },
      { id: 'mt-4', from: 'uno:GND3', to: 'bb:TOP-L', color: '#1e293b', kind: 'ground' },
      { id: 'mt-5', from: 'pot1:VCC', to: 'bb:TOP+L', color: '#ef4444', kind: 'power' },
      { id: 'mt-6', from: 'pot1:GND', to: 'bb:TOP-L', color: '#1e293b', kind: 'ground' },
      { id: 'mt-7', from: 'uno:A0', to: 'pot1:SIG', color: '#f59e0b', kind: 'signal' },
      { id: 'mt-8', from: 'uno:D5', to: 'mtr1:M+', color: '#0284c7', kind: 'signal' },
      { id: 'mt-9', from: 'mtr1:M-', to: 'bb:TOP-R', color: '#1e293b', kind: 'ground' }
    ]
  }
];

function rotatePoint(dx: number, dy: number, deg: number): { x: number; y: number } {
  if (!deg) return { x: dx, y: dy };
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

function getCompPinPos(comp: CircuitComponentDef, pinName: string): { x: number; y: number } {
  const imgSpec = IMG_SPECS[comp.type];
  if (imgSpec && imgSpec.pins[pinName]) {
    const p = imgSpec.pins[pinName];
    const r = rotatePoint((p.u - 0.5) * imgSpec.w, (p.v - 0.5) * imgSpec.h, comp.rotation);
    return { x: comp.x + r.x, y: comp.y + r.y };
  }
  const meta = ARDUINO_COMPONENT_PALETTE.find((p) => p.type === comp.type);
  const pins = meta?.pins ?? ['P1', 'P2'];
  const idx = Math.max(0, pins.indexOf(pinName));
  const spread = Math.max(pins.length - 1, 1);
  const dx = -26 + (idx / spread) * 52;
  const dy = comp.type === 'lcd16x2' ? 42 : 34;
  const r = rotatePoint(dx, dy, comp.rotation);
  return { x: comp.x + r.x, y: comp.y + r.y };
}

function resolvePinPos(pinRef: string, components: CircuitComponentDef[]): { x: number; y: number } | null {
  const uno = UNO_PINS.find((p) => p.id === pinRef);
  if (uno) return { x: uno.x, y: uno.y };
  const bb = BB_PINS.find((p) => p.id === pinRef);
  if (bb) return { x: bb.x, y: bb.y };
  const [cid, pname] = pinRef.split(':');
  const comp = components.find((c) => c.id === cid);
  if (!comp) return null;
  return getCompPinPos(comp, pname);
}

// Compute smooth, realistic jumper wire curve
function wirePath(p1: { x: number; y: number }, p2: { x: number; y: number }): string {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const dist = Math.hypot(dx, dy);
  const lift = Math.min(48, Math.max(18, dist * 0.16));
  if (Math.abs(dx) > Math.abs(dy)) {
    const cx1 = p1.x + dx * 0.35;
    const cx2 = p1.x + dx * 0.65;
    const cy = Math.min(p1.y, p2.y) - lift;
    return `M ${p1.x} ${p1.y} C ${cx1} ${cy}, ${cx2} ${cy}, ${p2.x} ${p2.y}`;
  }
  const cx = Math.min(p1.x, p2.x) + lift * 0.9;
  return `M ${p1.x} ${p1.y} C ${cx} ${p1.y + dy * 0.25}, ${cx} ${p1.y + dy * 0.75}, ${p2.x} ${p2.y}`;
}

export const ArduinoWorkspace: React.FC<ArduinoWorkspaceProps> = ({
  components,
  wires,
  sensors,
  simState,
  onChangeComponents,
  onChangeWires,
  onChangeSensors,
  onResetCircuit
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [mode3D, setMode3D] = useState(false);
  const [wireMode, setWireMode] = useState(false);
  const [showBreadboard, setShowBreadboard] = useState(true);
  const [wireColor, setWireColor] = useState<string>('#16a34a');
  const [pendingPin, setPendingPin] = useState<string | null>(null);
  const [hoverPin, setHoverPin] = useState<{ id: string; label: string; x: number; y: number; detail?: string } | null>(null);
  const [cursorSvg, setCursorSvg] = useState<{ x: number; y: number } | null>(null);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(components[0]?.id ?? null);
  const [dragging, setDragging] = useState<{ id: string; ox: number; oy: number } | null>(null);

  const selectedComp = useMemo(
    () => components.find((c) => c.id === selectedCompId) ?? null,
    [components, selectedCompId]
  );

  const imagePalette = useMemo(
    () => ARDUINO_COMPONENT_PALETTE.filter((item) => Boolean(item.image)),
    []
  );
  const extraPalette = useMemo(
    () => ARDUINO_COMPONENT_PALETTE.filter((item) => !item.image),
    []
  );

  // Strictly evaluate physical circuit connectivity via Union-Find netlist solver
  const evaluation = useMemo(
    () => evaluateArduinoCircuit(components, wires, simState, sensors),
    [components, wires, simState, sensors]
  );

  // Build an electrically-gated simState so 3D View also reflects real circuit connections
  const effectiveSimState = useMemo<ArduinoSimState>(() => {
    const anyMotor = Object.values(evaluation.motors);
    const maxMotor = anyMotor.length > 0 ? Math.max(...anyMotor.map((m) => m.speed)) : 0;
    const anyBuzzer = Object.values(evaluation.buzzers).find((b) => b.active);
    const anyServo = Object.values(evaluation.servos).find((s) => s.powered);
    const anyLcd = Object.values(evaluation.lcds).find((l) => l.powered);
    const anySeg = Object.values(evaluation.sevenSegs).find((s) => s.powered);
    const nextBrightness: Record<string, number> = {};
    for (const [id, led] of Object.entries(evaluation.leds)) {
      if (led.drivePin && led.level > 0) {
        nextBrightness[led.drivePin] = Math.max(nextBrightness[led.drivePin] ?? 0, led.level);
      }
      if (id && led.level > 0) nextBrightness[id] = led.level;
    }
    return {
      ...simState,
      dcMotorSpeed: maxMotor,
      buzzerActive: Boolean(anyBuzzer),
      buzzerFreq: anyBuzzer?.freq ?? 0,
      servoAngle: anyServo ? anyServo.angle : 90,
      lcdLines: anyLcd ? anyLcd.lines : ['                ', '                '],
      sevenSegDigit: anySeg ? anySeg.digit : -1,
      ledBrightness: nextBrightness
    };
  }, [evaluation, simState]);

  const getLedLevel = (comp: CircuitComponentDef): number => {
    return evaluation.leds[comp.id]?.level ?? 0;
  };

  const getSvgCoords = (e: { clientX: number; clientY: number }) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H
    };
  };

  const addComponent = (type: ArduinoComponentType) => {
    const meta = ARDUINO_COMPONENT_PALETTE.find((p) => p.type === type);
    const id = `${type.split('-')[0]}${Math.floor(Math.random() * 900 + 100)}`;
    const yDefault =
      type === 'battery-9v'
        ? 444
        : type === 'dc-motor' || type === 'lcd16x2' || type === 'ultrasonic' || type === 'servo'
        ? 76
        : 302;
    const xDefault =
      type === 'battery-9v' ? 162 : 420 + ((components.length * 64) % 390);

    const next: CircuitComponentDef = {
      id,
      type,
      label: meta?.short ?? type,
      x: xDefault,
      y: yDefault,
      rotation: 0
    };
    onChangeComponents([...components, next]);
    setSelectedCompId(id);
  };

  const loadStarterPreset = (preset: StarterPreset) => {
    onChangeComponents(preset.components.map((c) => ({ ...c })));
    onChangeWires(preset.wires.map((w) => ({ ...w })));
    setSelectedCompId(null);
    setPendingPin(null);
    setShowBreadboard(true);
  };

  const handlePinClick = (pinId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!wireMode) {
      setWireMode(true);
      setPendingPin(pinId);
      return;
    }
    if (!pendingPin) {
      setPendingPin(pinId);
      return;
    }
    if (pendingPin === pinId) {
      setPendingPin(null);
      return;
    }
    const isPower = /5V|3V3|VIN|VCC|POS|\+/.test(pendingPin) || /5V|3V3|VIN|VCC|POS|\+/.test(pinId);
    const isGnd = /GND|NEG|COM|-/.test(pendingPin) || /GND|NEG|COM|-/.test(pinId);
    const kind = isPower ? 'power' : isGnd ? 'ground' : 'signal';
    const color =
      wireColor === '#16a34a' && isPower
        ? '#ef4444'
        : wireColor === '#16a34a' && isGnd
        ? '#1e293b'
        : wireColor;

    const newWire: CircuitWireDef = {
      id: `w-${Date.now()}`,
      from: pendingPin,
      to: pinId,
      color,
      kind
    };
    onChangeWires([...wires, newWire]);
    setPendingPin(null);
  };

  const rotateSelected = () => {
    if (!selectedCompId) return;
    onChangeComponents(
      components.map((c) => (c.id === selectedCompId ? { ...c, rotation: (c.rotation + 90) % 360 } : c))
    );
  };

  const deleteSelected = () => {
    if (!selectedCompId) return;
    onChangeComponents(components.filter((c) => c.id !== selectedCompId));
    onChangeWires(
      wires.filter((w) => !w.from.startsWith(`${selectedCompId}:`) && !w.to.startsWith(`${selectedCompId}:`))
    );
    setSelectedCompId(null);
  };

  const onSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = getSvgCoords(e);
    if (pendingPin) setCursorSvg(pt);
    if (!dragging) return;
    const nx = Math.max(58, Math.min(CANVAS_W - 58, pt.x - dragging.ox));
    const ny = Math.max(46, Math.min(CANVAS_H - 46, pt.y - dragging.oy));
    onChangeComponents(components.map((c) => (c.id === dragging.id ? { ...c, x: nx, y: ny } : c)));
  };

  // Renders either a real attached PNG component (with live animated overlays) or crisp SVG fallback
  const renderComponentVisual = (comp: CircuitComponentDef) => {
    const imgSpec = IMG_SPECS[comp.type];
    if (imgSpec) {
      const ledLvl = comp.type === 'led-red' ? getLedLevel(comp) : 0;
      const motorEval = comp.type === 'dc-motor' ? evaluation.motors[comp.id] : null;
      const motorSpeed = motorEval?.speed ?? 0;
      const motorAngle = (simState.loopTick * (motorSpeed / 3.2)) % 360;
      const potAngle = -135 + (sensors.pot / 1023) * 270;

      return (
        <g>
          {/* Seamless blended hardware PNG */}
          <image
            href={imgSpec.src}
            x={-imgSpec.w / 2}
            y={-imgSpec.h / 2}
            width={imgSpec.w}
            height={imgSpec.h}
            preserveAspectRatio="xMidYMid meet"
            style={{ mixBlendMode: 'multiply' }}
          />

          {/* Live glowing overlay on Red LED dome */}
          {comp.type === 'led-red' && imgSpec.dome && ledLvl > 0.05 && (
            <g pointerEvents="none">
              <circle
                cx={(imgSpec.dome.u - 0.5) * imgSpec.w}
                cy={(imgSpec.dome.v - 0.5) * imgSpec.h}
                r={26 + ledLvl * 14}
                fill="url(#ledGlowGrad)"
                opacity={0.35 + ledLvl * 0.6}
              />
              <ellipse
                cx={(imgSpec.dome.u - 0.5) * imgSpec.w}
                cy={(imgSpec.dome.v - 0.5) * imgSpec.h}
                rx="11"
                ry="16"
                fill="#ff3b30"
                opacity={0.35 + ledLvl * 0.5}
              />
            </g>
          )}

          {/* Live rotating needle indicator on Potentiometer */}
          {comp.type === 'potentiometer' && imgSpec.center && (
            <g
              transform={`translate(${(imgSpec.center.u - 0.5) * imgSpec.w}, ${(imgSpec.center.v - 0.5) * imgSpec.h})`}
              pointerEvents="none"
            >
              <circle r="21" fill="none" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.45" />
              <g transform={`rotate(${potAngle})`}>
                <line x1="0" y1="0" x2="0" y2="-21" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
                <circle cx="0" cy="-21" r="2.5" fill="#fff" />
              </g>
              <circle r="4.5" fill="#0f172a" stroke="#f8fafc" strokeWidth="1.2" />
            </g>
          )}

          {/* Live tactile press overlay on Push Button */}
          {comp.type === 'button' && imgSpec.center && (
            <circle
              cx={(imgSpec.center.u - 0.5) * imgSpec.w}
              cy={(imgSpec.center.v - 0.5) * imgSpec.h}
              r={sensors.buttonPressed ? 12 : 14}
              fill={sensors.buttonPressed ? '#0284c7' : 'transparent'}
              fillOpacity={sensors.buttonPressed ? 0.55 : 0}
              stroke={sensors.buttonPressed ? '#38bdf8' : '#0f172a'}
              strokeWidth={sensors.buttonPressed ? 2.5 : 0}
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onChangeSensors({ ...sensors, buttonPressed: !sensors.buttonPressed });
              }}
            >
              <title>Click to toggle Push Button ({sensors.buttonPressed ? 'HIGH' : 'LOW'})</title>
            </circle>
          )}

          {/* Live spinning brass gear motion overlay on DC Motor */}
          {comp.type === 'dc-motor' && imgSpec.center && (
            <g
              transform={`translate(${(imgSpec.center.u - 0.5) * imgSpec.w}, ${(imgSpec.center.v - 0.5) * imgSpec.h})`}
              pointerEvents="none"
            >
              <g
                transform={`rotate(${motorAngle})`}
                style={{ transition: motorSpeed > 0 ? 'transform 0.55s linear' : undefined }}
              >
                {motorSpeed > 0 && (
                  <>
                    <circle r="19" fill="none" stroke="#eab308" strokeWidth="2" strokeDasharray="6 6" opacity="0.85" />
                    <line x1="-12" y1="0" x2="12" y2="0" stroke="#92400e" strokeWidth="2" opacity="0.65" />
                    <line x1="0" y1="-12" x2="0" y2="12" stroke="#92400e" strokeWidth="2" opacity="0.65" />
                  </>
                )}
              </g>
              {motorSpeed > 0 && (
                <text
                  x="0"
                  y="-42"
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="9.5"
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {Math.round((motorSpeed / 255) * 100)}% PWM
                </text>
              )}
            </g>
          )}
        </g>
      );
    }

    // Crisp SVG visuals for additional sensors/displays (Green/Blue LED, LDR, Buzzer, Servo, HC-SR04, DHT11, LCD, 7-Seg, NPN, Diode)
    const ledLvl = comp.type.startsWith('led-') ? getLedLevel(comp) : 0;
    const ledColor = comp.type === 'led-green' ? '#16a34a' : '#0284c7';

    switch (comp.type) {
      case 'led-green':
      case 'led-blue':
        return (
          <g>
            {ledLvl > 0.05 && (
              <circle cx="0" cy="-4" r={19 + ledLvl * 11} fill={ledColor} opacity={0.22 + ledLvl * 0.28} />
            )}
            <circle cx="0" cy="-4" r="14" fill={ledLvl > 0.05 ? ledColor : '#334155'} stroke={ledColor} strokeWidth="2.5" />
            <circle cx="-4" cy="-9" r="3.5" fill="#fff" opacity={ledLvl > 0.05 ? 0.75 : 0.25} />
          </g>
        );
      case 'ldr':
        return (
          <g>
            <circle cx="0" cy="0" r="18" fill="#78350f" stroke="#d97706" strokeWidth="2" />
            <path d="M -9 -6 L 9 -6 L -9 0 L 9 0 L -9 6 L 9 6" fill="none" stroke="#fde68a" strokeWidth="2" />
          </g>
        );
      case 'buzzer': {
        const buzEval = evaluation.buzzers[comp.id];
        const isActive = Boolean(buzEval?.active);
        return (
          <g>
            {isActive && (
              <>
                <circle cx="0" cy="0" r="25" fill="none" stroke="#d97706" strokeWidth="1.5" opacity="0.8" />
                <circle cx="0" cy="0" r="32" fill="none" stroke="#d97706" strokeWidth="1" opacity="0.45" />
              </>
            )}
            <circle cx="0" cy="0" r="19" fill="#1e293b" stroke={isActive ? '#f59e0b' : '#475569'} strokeWidth="2.5" />
            <circle cx="0" cy="0" r="5" fill="#64748b" />
          </g>
        );
      }
      case 'servo': {
        const srvEval = evaluation.servos[comp.id];
        const srvAngle = srvEval?.powered ? srvEval.angle : 90;
        return (
          <g>
            <rect x="-26" y="-18" width="52" height="36" rx="5" fill={srvEval?.powered ? '#1d4ed8' : '#334155'} stroke="#1e3a8a" strokeWidth="1.5" />
            <g transform={`rotate(${srvAngle - 90})`}>
              <rect x="-5" y="-26" width="10" height="32" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            </g>
            <circle cx="0" cy="0" r="5" fill="#0f172a" />
          </g>
        );
      }
      case 'ultrasonic':
        return (
          <g>
            <rect x="-38" y="-19" width="76" height="38" rx="4" fill={evaluation.sensors.ultrasonic.connected ? '#0369a1' : '#475569'} stroke="#0c4a6e" strokeWidth="1.5" />
            <circle cx="-17" cy="0" r="11" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
            <circle cx="17" cy="0" r="11" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
            <text x="0" y="-24" textAnchor="middle" fill={evaluation.sensors.ultrasonic.connected ? '#0c4a6e' : '#b91c1c'} fontSize="9.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
              {evaluation.sensors.ultrasonic.connected ? `${sensors.distanceCm} cm` : 'UNWIRED'}
            </text>
          </g>
        );
      case 'dht11':
        return (
          <g>
            <rect x="-22" y="-22" width="44" height="44" rx="5" fill={evaluation.sensors.dht11.connected ? '#0284c7' : '#475569'} stroke="#0369a1" strokeWidth="1.5" />
            <text x="0" y="-3" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="bold" fontFamily="IBM Plex Mono, monospace">
              {evaluation.sensors.dht11.connected ? `${sensors.temperature}°C` : '--°C'}
            </text>
            <text x="0" y="10" textAnchor="middle" fill="#e0f2fe" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
              {evaluation.sensors.dht11.connected ? `${sensors.humidity}%` : '--%'}
            </text>
          </g>
        );
      case 'lcd16x2': {
        const lcdEval = evaluation.lcds[comp.id];
        const powered = Boolean(lcdEval?.powered);
        return (
          <g>
            <rect x="-86" y="-30" width="172" height="60" rx="6" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
            <rect x="-77" y="-22" width="154" height="44" rx="3" fill={powered ? '#84cc16' : '#334155'} />
            {powered ? (
              <>
                <text x="-71" y="-4" fill="#1a2e05" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="bold">
                  {lcdEval.lines[0].slice(0, 16)}
                </text>
                <text x="-71" y="13" fill="#1a2e05" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="bold">
                  {lcdEval.lines[1].slice(0, 16)}
                </text>
              </>
            ) : (
              <text x="0" y="4" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fontWeight="bold">
                NO POWER / UNWIRED
              </text>
            )}
          </g>
        );
      }
      case 'seven-seg': {
        const segEval = evaluation.sevenSegs[comp.id];
        const activeSegs = segEval?.powered && segEval.digit >= 0 ? DIGIT_SEGMENTS[segEval.digit] ?? [] : [];
        return (
          <g transform="translate(-21, -26)">
            <rect x="0" y="0" width="42" height="52" rx="4" fill="#0f172a" stroke={segEval?.powered ? '#334155' : '#b91c1c'} strokeWidth="1.5" />
            {Object.entries(SEG_PATHS).map(([seg, d]) => (
              <path
                key={seg}
                d={d}
                stroke={activeSegs.includes(seg) ? '#ef4444' : '#334155'}
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            ))}
          </g>
        );
      }
      case 'transistor':
        return (
          <g>
            <rect x="-18" y="-12" width="36" height="24" rx="7" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
            <text x="0" y="3" textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
              NPN
            </text>
          </g>
        );
      default:
        return (
          <g>
            <rect x="-22" y="-10" width="44" height="20" rx="3" fill="#1e293b" stroke="#475569" strokeWidth="1.5" />
            <rect x="11" y="-10" width="5" height="20" fill="#cbd5e1" />
          </g>
        );
    }
  };

  const pendingCoords = pendingPin ? resolvePinPos(pendingPin, components) : null;
  const d13High = (simState.ledBrightness.D13 ?? 0) > 0.1;
  const txActive = simState.running && simState.serialLines.length > 0 && simState.loopTick % 2 === 0;
  const rxActive = simState.running && simState.serialLines.length > 0 && simState.loopTick % 2 === 1;

  return (
    <div className="space-y-3">
      {/* Workbench Toolbar (Single Crisp Row) */}
      <div className="flex items-center justify-between gap-1.5 overflow-x-auto rounded-lg border border-[#1e2d4a] bg-[#0f172a] px-2.5 py-2">
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setMode3D(false)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap ${
              !mode3D ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" /> Circuit
          </button>
          <button
            onClick={() => setMode3D(true)}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap ${
              mode3D ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" /> 3D
          </button>
          <button
            onClick={() => {
              setWireMode((w) => !w);
              setPendingPin(null);
            }}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
              wireMode ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'border-[#1e2d4a] text-slate-300 hover:bg-[#131d33]'
            }`}
          >
            <Cable className="w-3.5 h-3.5" />
            {wireMode ? (pendingPin ? `From ${pendingPin}` : 'Wiring') : 'Wire'}
          </button>

          {/* Wire Color Swatches */}
          <div className="flex items-center gap-1 pl-1.5 ml-0.5 border-l border-[#1e2d4a]" aria-label="Wire color selector">
            {WIRE_COLORS.map((wc) => (
              <button
                key={wc.hex}
                onClick={() => setWireColor(wc.hex)}
                title={wc.name}
                aria-label={`Select ${wc.name} wire color`}
                className={`w-3.5 h-3.5 rounded-full cursor-pointer transition-transform ${
                  wireColor === wc.hex ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: wc.hex }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setShowBreadboard((b) => !b)}
            className={`p-1.5 rounded border text-xs cursor-pointer ${
              showBreadboard ? 'border-cyan-500/40 text-cyan-300 bg-cyan-500/10' : 'border-[#1e2d4a] text-slate-400'
            }`}
            title="Toggle breadboard"
            aria-label="Toggle breadboard"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={rotateSelected}
            disabled={!selectedCompId}
            className="p-1.5 rounded border border-[#1e2d4a] text-slate-300 hover:bg-[#131d33] disabled:opacity-40 cursor-pointer"
            title="Rotate selected component"
            aria-label="Rotate selected component"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={deleteSelected}
            disabled={!selectedCompId}
            className="p-1.5 rounded border border-[#1e2d4a] text-red-400 hover:bg-red-500/10 disabled:opacity-40 cursor-pointer"
            title="Delete selected component"
            aria-label="Delete selected component"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onChangeWires([])}
            disabled={wires.length === 0}
            className="p-1.5 rounded border border-[#1e2d4a] text-slate-300 hover:bg-[#131d33] disabled:opacity-40 cursor-pointer"
            title="Clear all wires"
            aria-label="Clear all wires"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
          {onResetCircuit && (
            <button
              onClick={() => {
                onResetCircuit();
                setSelectedCompId(null);
              }}
              className="p-1.5 rounded border border-[#1e2d4a] text-slate-300 hover:bg-[#131d33] cursor-pointer"
              title="Restore experiment default circuit"
              aria-label="Restore experiment default circuit"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Starter Circuits Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-400 font-medium">Quick Layouts:</span>
          {STARTER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => loadStarterPreset(preset)}
              className="px-2 py-0.5 rounded border border-[#1e2d4a] bg-[#0f172a] text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <span className="text-slate-400 font-mono tabular-nums">
          Drag parts · Click pins to wire · {components.length} parts · {wires.length} wires
        </span>
      </div>

      {/* Interactive Tinkercad-Style Light Workbench OR 3D View */}
      {mode3D ? (
        <Arduino3DView simState={effectiveSimState} components={components} />
      ) : (
        <div className="rounded-xl border border-slate-300/80 bg-[#f4f5f6] shadow-inner overflow-hidden">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
            className="w-full h-auto block select-none touch-none"
            onPointerMove={onSvgPointerMove}
            onPointerUp={() => setDragging(null)}
            onPointerLeave={() => {
              setDragging(null);
              setCursorSvg(null);
              setHoverPin(null);
            }}
            onClick={() => {
              if (pendingPin) setPendingPin(null);
            }}
            data-testid="arduino-circuit-svg"
          >
            <defs>
              <pattern id="workbenchDots" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="#d5dce3" />
              </pattern>
              <radialGradient id="ledGlowGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ff3b30" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#ef4444" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Seamless Drafting Grid Matching Hardware PNG Background (#f4f5f6) */}
            <rect x="0" y="0" width={CANVAS_W} height={CANVAS_H} fill="#f4f5f6" />
            <rect x="0" y="0" width={CANVAS_W} height={CANVAS_H} fill="url(#workbenchDots)" />

            {/* Half-Size Solderless Breadboard (User-Provided Asset) */}
            {showBreadboard && (
              <g>
                <image
                  href={ARDUINO_HARDWARE_IMAGES.breadboard}
                  x={BB_RECT.x}
                  y={BB_RECT.y}
                  width={BB_RECT.w}
                  height={BB_RECT.h}
                  preserveAspectRatio="xMidYMid meet"
                  style={{ mixBlendMode: 'multiply' }}
                />
                {BB_PINS.map((pin) => {
                  const isSel = pendingPin === pin.id;
                  return (
                    <circle
                      key={pin.id}
                      cx={pin.x}
                      cy={pin.y}
                      r={isSel ? 6.5 : wireMode ? 5 : 3.8}
                      fill={isSel ? '#f59e0b' : pin.kind === 'power' ? '#dc2626' : '#334155'}
                      fillOpacity={wireMode || isSel ? 0.92 : 0.4}
                      stroke="#ffffff"
                      strokeWidth="1.2"
                      className="cursor-pointer hover:fill-amber-400"
                      onClick={(e) => handlePinClick(pin.id, e)}
                      onPointerEnter={() => setHoverPin({ id: pin.id, label: pin.label, x: pin.x, y: pin.y, detail: 'Breadboard Rail' })}
                      onPointerLeave={() => setHoverPin(null)}
                    />
                  );
                })}
              </g>
            )}

            {/* Arduino Uno R3 Board (User-Provided Asset) */}
            <g>
              <image
                href={ARDUINO_HARDWARE_IMAGES.uno}
                x={UNO_RECT.x}
                y={UNO_RECT.y}
                width={UNO_RECT.w}
                height={UNO_RECT.h}
                preserveAspectRatio="xMidYMid meet"
                style={{ mixBlendMode: 'multiply' }}
              />

              {/* Live SMD LED Overlays on Arduino Uno */}
              {/* ON Power LED */}
              <rect
                x={UNO_RECT.x + 0.630 * UNO_RECT.w}
                y={UNO_RECT.y + 0.810 * UNO_RECT.h}
                width="7"
                height="11"
                rx="2"
                fill={simState.running ? '#22c55e' : '#16a34a'}
                opacity={simState.running ? 0.95 : 0.45}
                pointerEvents="none"
              />
              {simState.running && (
                <circle
                  cx={UNO_RECT.x + 0.642 * UNO_RECT.w}
                  cy={UNO_RECT.y + 0.825 * UNO_RECT.h}
                  r="10"
                  fill="#22c55e"
                  opacity="0.32"
                  pointerEvents="none"
                />
              )}
              {/* L (Pin 13) LED */}
              <rect
                x={UNO_RECT.x + 0.703 * UNO_RECT.w}
                y={UNO_RECT.y + 0.419 * UNO_RECT.h}
                width="7"
                height="12"
                rx="2"
                fill={d13High ? '#fbbf24' : 'transparent'}
                opacity={d13High ? 0.95 : 0}
                pointerEvents="none"
              />
              {d13High && (
                <circle
                  cx={UNO_RECT.x + 0.715 * UNO_RECT.w}
                  cy={UNO_RECT.y + 0.435 * UNO_RECT.h}
                  r="11"
                  fill="#f59e0b"
                  opacity="0.45"
                  pointerEvents="none"
                />
              )}
              {/* TX LED */}
              {txActive && (
                <circle
                  cx={UNO_RECT.x + 0.640 * UNO_RECT.w}
                  cy={UNO_RECT.y + 0.435 * UNO_RECT.h}
                  r="6"
                  fill="#f59e0b"
                  opacity="0.7"
                  pointerEvents="none"
                />
              )}
              {/* RX LED */}
              {rxActive && (
                <circle
                  cx={UNO_RECT.x + 0.604 * UNO_RECT.w}
                  cy={UNO_RECT.y + 0.435 * UNO_RECT.h}
                  r="6"
                  fill="#f59e0b"
                  opacity="0.7"
                  pointerEvents="none"
                />
              )}

              {/* Clickable Arduino Uno Pin Hotspots */}
              {UNO_PINS.map((pin) => {
                const isSelected = pendingPin === pin.id;
                const cleanPin = pin.id.replace('uno:', '');
                const pinState = simState.pins[cleanPin];
                const isHigh = pinState?.digital === 1;
                const hasWire = wires.some((w) => w.from === pin.id || w.to === pin.id);
                return (
                  <g
                    key={pin.id}
                    className="cursor-pointer"
                    onClick={(e) => handlePinClick(pin.id, e)}
                    onPointerEnter={() =>
                      setHoverPin({
                        id: pin.id,
                        label: pin.label,
                        x: pin.x,
                        y: pin.y,
                        detail:
                          pin.kind === 'power'
                            ? cleanPin === '3V3'
                              ? '3.3V Out'
                              : cleanPin === 'VIN'
                              ? 'VIN Supply'
                              : '5V Out'
                            : pin.kind === 'ground'
                            ? '0V Ground'
                            : isHigh
                            ? 'HIGH (5V)'
                            : 'LOW (0V)'
                      })
                    }
                    onPointerLeave={() => setHoverPin(null)}
                  >
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r={isSelected ? 6.5 : hasWire ? 4.4 : 3.6}
                      fill={
                        isSelected
                          ? '#f59e0b'
                          : isHigh
                          ? '#16a34a'
                          : pin.kind === 'power'
                          ? '#dc2626'
                          : pin.kind === 'ground'
                          ? '#1e293b'
                          : '#0f172a'
                      }
                      fillOpacity={isSelected || isHigh || hasWire || wireMode ? 0.9 : 0.25}
                      stroke={isSelected ? '#fef08a' : isHigh ? '#bbf7d0' : '#ffffff'}
                      strokeWidth={isSelected || isHigh ? 1.5 : 0.9}
                    />
                  </g>
                );
              })}
            </g>

            {/* Jumper Wires (Click to Delete; Energized Wires Highlight Live) */}
            {wires.map((w) => {
              const p1 = resolvePinPos(w.from, components);
              const p2 = resolvePinPos(w.to, components);
              if (!p1 || !p2) return null;
              const d = wirePath(p1, p2);
              const isLive = evaluation.activeWireIds.has(w.id);
              return (
                <g key={w.id} className="cursor-pointer group" onClick={(e) => {
                  e.stopPropagation();
                  onChangeWires(wires.filter((item) => item.id !== w.id));
                }}>
                  {isLive && (
                    <path d={d} fill="none" stroke="#22c55e" strokeWidth="7.5" strokeLinecap="round" opacity="0.28" />
                  )}
                  <path d={d} fill="none" stroke="rgba(15,23,42,0.16)" strokeWidth="5.5" strokeLinecap="round" transform="translate(0,2)" />
                  <path d={d} fill="none" stroke={w.color} strokeWidth="3.6" strokeLinecap="round" className="group-hover:stroke-red-500 transition-colors">
                    <title>Click to disconnect wire ({w.from} ↔ {w.to}){isLive ? ' · LIVE' : ''}</title>
                  </path>
                  <circle cx={p1.x} cy={p1.y} r="3.2" fill={w.color} stroke="#fff" strokeWidth="1" />
                  <circle cx={p2.x} cy={p2.y} r="3.2" fill={w.color} stroke="#fff" strokeWidth="1" />
                </g>
              );
            })}

            {/* Live Draft Wire Preview */}
            {pendingCoords && cursorSvg && (
              <path
                d={wirePath(pendingCoords, cursorSvg)}
                fill="none"
                stroke={wireColor}
                strokeWidth="3"
                strokeDasharray="6 4"
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}

            {/* Placed Components */}
            {components.map((comp) => {
              const meta = ARDUINO_COMPONENT_PALETTE.find((p) => p.type === comp.type);
              const pins = meta?.pins ?? ['P1', 'P2'];
              const imgSpec = IMG_SPECS[comp.type];
              const isSel = selectedCompId === comp.id;
              const boxW = imgSpec ? imgSpec.w + 10 : comp.type === 'lcd16x2' ? 182 : 68;
              const boxH = imgSpec ? imgSpec.h + 10 : comp.type === 'lcd16x2' ? 72 : 68;
              const labelY = imgSpec ? -imgSpec.h / 2 - 7 : comp.type === 'lcd16x2' ? -36 : -26;

              return (
                <g key={comp.id}>
                  <g
                    transform={`translate(${comp.x}, ${comp.y}) rotate(${comp.rotation})`}
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedCompId(comp.id);
                      const pt = getSvgCoords(e);
                      setDragging({ id: comp.id, ox: pt.x - comp.x, oy: pt.y - comp.y });
                    }}
                  >
                    {isSel && (
                      <rect
                        x={-boxW / 2}
                        y={-boxH / 2}
                        width={boxW}
                        height={boxH}
                        rx="8"
                        fill="rgba(2,132,199,0.06)"
                        stroke="#0284c7"
                        strokeWidth="1.6"
                        strokeDasharray="4 3"
                        pointerEvents="none"
                      />
                    )}
                    {renderComponentVisual(comp)}
                    {(() => {
                      const diag = evaluation.diagnostics.find((d) => d.compId === comp.id);
                      const hasIssue = diag && diag.severity !== 'ok';
                      return (
                        <>
                          <text
                            x="0"
                            y={labelY}
                            textAnchor="middle"
                            fill={diag?.severity === 'error' ? '#b91c1c' : diag?.severity === 'warn' ? '#b45309' : '#0f172a'}
                            stroke="#f4f5f6"
                            strokeWidth="4"
                            fontSize="10.5"
                            fontWeight="700"
                            fontFamily="DM Sans, sans-serif"
                            style={{ paintOrder: 'stroke' }}
                            pointerEvents="none"
                          >
                            {comp.label}
                          </text>
                          {hasIssue && (
                            <g transform={`translate(${boxW / 2 - 4}, ${-boxH / 2 + 4})`} pointerEvents="none">
                              <circle r="8" fill={diag.severity === 'error' ? '#dc2626' : '#f59e0b'} stroke="#fff" strokeWidth="1.4" />
                              <text y="3.5" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="800" fontFamily="DM Sans, sans-serif">
                                !
                              </text>
                            </g>
                          )}
                        </>
                      );
                    })()}
                  </g>

                  {/* Clickable Component Pin Hotspots */}
                  {pins.map((pname) => {
                    const pos = getCompPinPos(comp, pname);
                    const fullRef = `${comp.id}:${pname}`;
                    const isPend = pendingPin === fullRef;
                    const connected = wires.some((w) => w.from === fullRef || w.to === fullRef);
                    return (
                      <g
                        key={fullRef}
                        className="cursor-pointer"
                        onClick={(e) => handlePinClick(fullRef, e)}
                        onPointerEnter={() =>
                          setHoverPin({
                            id: fullRef,
                            label: `${comp.label} · ${pname}`,
                            x: pos.x,
                            y: pos.y
                          })
                        }
                        onPointerLeave={() => setHoverPin(null)}
                      >
                        <circle
                          cx={pos.x}
                          cy={pos.y}
                          r={isPend ? 6.5 : connected ? 4.4 : 4.1}
                          fill={
                            isPend
                              ? '#f59e0b'
                              : /POS|VCC|M\+/.test(pname)
                              ? '#dc2626'
                              : /NEG|GND|M-|K/.test(pname)
                              ? '#1e293b'
                              : '#0284c7'
                          }
                          stroke="#ffffff"
                          strokeWidth="1.4"
                        />
                        {!imgSpec && (
                          <text x={pos.x} y={pos.y + 13} textAnchor="middle" fill="#475569" fontSize="8" fontFamily="IBM Plex Mono, monospace">
                            {pname}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Crisp Floating Pin Tooltip */}
            {hoverPin && (
              <g transform={`translate(${Math.min(CANVAS_W - 125, Math.max(12, hoverPin.x + 12))}, ${Math.max(24, hoverPin.y - 14)})`} pointerEvents="none">
                <rect x="0" y="-12" width={hoverPin.detail ? 116 : 86} height="22" rx="5" fill="#0f172a" opacity="0.94" />
                <text x="8" y="3" fill="#f8fafc" fontSize="10" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
                  {hoverPin.label}
                </text>
                {hoverPin.detail && (
                  <text x="108" y="3" textAnchor="end" fill="#38bdf8" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                    {hoverPin.detail}
                  </text>
                )}
              </g>
            )}
          </svg>
        </div>
      )}

      {/* Live Circuit Check & Wiring Diagnostics Panel */}
      <div
        className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 space-y-2.5"
        data-testid="arduino-circuit-diagnostics"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
            {evaluation.errorCount > 0 ? (
              <XCircle className="w-4 h-4 text-rose-500" />
            ) : evaluation.warnCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            )}
            <span>Circuit &amp; Code Connectivity Check</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
            <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              {evaluation.okCount}/{evaluation.totalChecks} OK
            </span>
            {evaluation.warnCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30">
                {evaluation.warnCount} Warn
              </span>
            )}
            {evaluation.errorCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/30">
                {evaluation.errorCount} Open
              </span>
            )}
          </div>
        </div>
        {evaluation.diagnostics.length === 0 ? (
          <p className="text-[11px] text-slate-400">Add components and wire them to the Arduino Uno to see live circuit checks.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
            {evaluation.diagnostics.map((d) => (
              <div
                key={d.compId}
                className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 ${
                  d.severity === 'error'
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                    : d.severity === 'warn'
                    ? 'border-amber-500/35 bg-amber-500/10 text-amber-300'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                }`}
              >
                <span className="font-mono font-bold shrink-0">{d.label}:</span>
                <span className="text-slate-200 leading-snug">{d.message}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-[10.5px] text-slate-500">
          Tip: Click any wire on the workbench to disconnect it — actuators and sensors immediately respond to real electrical continuity.
        </p>
      </div>

      {/* Visual Hardware Component Library (Uses All 8 Attached Images) */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-white">Hardware Component Library</span>
          {selectedComp ? (
            <span className="text-[11px] font-mono text-cyan-300">
              Selected: {selectedComp.label} ({selectedComp.rotation}°)
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">Click any component to place it on the workbench</span>
          )}
        </div>

        {/* Visual Thumbnail Strip of Provided Hardware Images */}
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {/* Arduino Uno R3 Reference Tile */}
          <div
            className="rounded-lg bg-[#f4f5f6] border border-cyan-500/40 p-1.5 flex flex-col items-center justify-between gap-1 text-center"
            title="Arduino Uno R3 (Mounted on left side of workbench)"
          >
            <img
              src={ARDUINO_HARDWARE_IMAGES.uno}
              alt="Arduino Uno R3"
              referrerPolicy="no-referrer"
              className="h-10 w-full object-contain mix-blend-multiply"
            />
            <span className="text-[10px] font-semibold text-slate-800 leading-tight truncate w-full">Uno R3</span>
          </div>

          {imagePalette.map((item) => (
            <button
              key={item.type}
              onClick={() => addComponent(item.type)}
              title={`Add ${item.name}: ${item.description}`}
              className="rounded-lg bg-[#f4f5f6] border border-slate-300/70 hover:border-cyan-500 hover:ring-2 hover:ring-cyan-400/30 p-1.5 flex flex-col items-center justify-between gap-1 text-center transition-all cursor-pointer"
            >
              <img
                src={item.image}
                alt={item.name}
                referrerPolicy="no-referrer"
                className="h-10 w-full object-contain mix-blend-multiply"
              />
              <span className="text-[10px] font-semibold text-slate-800 leading-tight truncate w-full">{item.short}</span>
            </button>
          ))}
        </div>

        {/* Additional Sensors & Displays */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#1e2d4a]">
          <span className="text-[10.5px] text-slate-400 mr-1">More Modules:</span>
          {extraPalette.map((item) => (
            <button
              key={item.type}
              onClick={() => addComponent(item.type)}
              title={item.description}
              className="px-2 py-1 rounded text-[11px] bg-[#0b1220] border border-[#1e2d4a] text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
            >
              + {item.short}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Sensors & Inputs */}
      <div className="rounded-xl border border-[#1e2d4a] bg-[#0f172a] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Interactive Sensors & Inputs
          </span>
          {simState.buzzerActive && (
            <span className="inline-flex items-center gap-1 text-amber-300 font-mono text-[11px] tabular-nums">
              <Volume2 className="w-3.5 h-3.5" /> {simState.buzzerFreq} Hz
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-[11px]">
          <label className="space-y-1">
            <div className="flex justify-between text-slate-300 font-mono tabular-nums">
              <span>
                Pot (A0){' '}
                <span className={evaluation.sensors.pot.connected ? 'text-emerald-400' : 'text-rose-400'}>
                  {evaluation.sensors.pot.connected ? '●' : '○'}
                </span>
              </span>
              <span>{evaluation.sensors.pot.connected ? sensors.pot : '0 (off)'}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1023}
              value={sensors.pot}
              onChange={(e) => onChangeSensors({ ...sensors, pot: Number(e.target.value) })}
              className="w-full lab-slider"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-slate-300 font-mono tabular-nums">
              <span>
                LDR (A1){' '}
                <span className={evaluation.sensors.ldr.connected ? 'text-emerald-400' : 'text-rose-400'}>
                  {evaluation.sensors.ldr.connected ? '●' : '○'}
                </span>
              </span>
              <span>{evaluation.sensors.ldr.connected ? sensors.ldr : '0 (off)'}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1023}
              value={sensors.ldr}
              onChange={(e) => onChangeSensors({ ...sensors, ldr: Number(e.target.value) })}
              className="w-full lab-slider"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-slate-300 font-mono tabular-nums">
              <span>
                Dist (cm){' '}
                <span className={evaluation.sensors.ultrasonic.connected ? 'text-emerald-400' : 'text-rose-400'}>
                  {evaluation.sensors.ultrasonic.connected ? '●' : '○'}
                </span>
              </span>
              <span>{evaluation.sensors.ultrasonic.connected ? sensors.distanceCm : '—'}</span>
            </div>
            <input
              type="range"
              min={2}
              max={400}
              value={sensors.distanceCm}
              onChange={(e) => onChangeSensors({ ...sensors, distanceCm: Number(e.target.value) })}
              className="w-full lab-slider"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-slate-300 font-mono tabular-nums">
              <span>
                Temp (°C){' '}
                <span className={evaluation.sensors.dht11.connected ? 'text-emerald-400' : 'text-rose-400'}>
                  {evaluation.sensors.dht11.connected ? '●' : '○'}
                </span>
              </span>
              <span>{evaluation.sensors.dht11.connected ? sensors.temperature : '—'}</span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              value={sensors.temperature}
              onChange={(e) => onChangeSensors({ ...sensors, temperature: Number(e.target.value) })}
              className="w-full lab-slider"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between text-slate-300 font-mono tabular-nums">
              <span>
                Hum (%){' '}
                <span className={evaluation.sensors.dht11.connected ? 'text-emerald-400' : 'text-rose-400'}>
                  {evaluation.sensors.dht11.connected ? '●' : '○'}
                </span>
              </span>
              <span>{evaluation.sensors.dht11.connected ? sensors.humidity : '—'}</span>
            </div>
            <input
              type="range"
              min={20}
              max={95}
              value={sensors.humidity}
              onChange={(e) => onChangeSensors({ ...sensors, humidity: Number(e.target.value) })}
              className="w-full lab-slider"
            />
          </label>
          <div className="flex items-end">
            <button
              onClick={() => onChangeSensors({ ...sensors, buttonPressed: !sensors.buttonPressed })}
              className={`w-full py-1.5 rounded text-xs font-medium border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                !evaluation.sensors.button.connected
                  ? 'bg-[#0b1220] border-[#1e2d4a] text-slate-500 hover:border-rose-400/50'
                  : sensors.buttonPressed
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                  : 'bg-[#0b1220] border-[#1e2d4a] text-slate-300 hover:border-cyan-500/40'
              }`}
              title={evaluation.sensors.button.connected ? 'Toggle physical push button' : 'Push button not wired to Arduino'}
            >
              <Hand className="w-3.5 h-3.5" />{' '}
              {!evaluation.sensors.button.connected
                ? 'Btn (Unwired)'
                : sensors.buttonPressed
                ? 'Button HIGH'
                : 'Press Button'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
