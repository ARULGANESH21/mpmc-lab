// Pure Electrical Netlist & Continuity Solver for the Virtual Arduino Uno R3 Workbench.
// Uses Union-Find over wires, breadboard power rails, resistors, and transistor switching
// so Arduino code and physical circuit wiring MUST both be valid for hardware to operate.

import { CircuitComponentDef, CircuitWireDef } from '../types/lab';
import type { ArduinoSensors, ArduinoSimState } from './simArduino';

export type DiagnosticSeverity = 'ok' | 'warn' | 'error';

export interface CircuitDiagnostic {
  compId: string;
  label: string;
  severity: DiagnosticSeverity;
  code: string;
  message: string;
}

export interface LedEval {
  level: number; // 0..1 effective brightness
  drivePin: string | null;
  hasGnd: boolean;
  hasResistor: boolean;
  status: 'on' | 'off' | 'no-signal' | 'no-gnd' | 'no-resistor-warn';
  message: string;
}

export interface MotorEval {
  active: boolean;
  speed: number; // 0..255
  drivePin: string | null;
  mode: 'direct-pin' | 'npn-driver' | 'direct-9v' | 'unwired';
  status: 'running' | 'idle' | 'no-power' | 'no-gnd' | 'no-signal';
  message: string;
}

export interface BuzzerEval {
  active: boolean;
  freq: number;
  drivePin: string | null;
  status: 'active' | 'idle' | 'no-signal' | 'no-gnd';
  message: string;
}

export interface ServoEval {
  powered: boolean;
  angle: number;
  drivePin: string | null;
  status: 'active' | 'no-power' | 'no-gnd' | 'no-signal';
  message: string;
}

export interface LcdEval {
  powered: boolean;
  lines: [string, string];
  status: 'active' | 'no-power' | 'no-gnd' | 'no-signal';
  message: string;
}

export interface SevenSegEval {
  powered: boolean;
  digit: number;
  connectedSegments: number;
  status: 'active' | 'no-gnd' | 'no-signal';
  message: string;
}

export interface SensorEval {
  connected: boolean;
  pin: string | null;
  value: number;
  issue: string | null;
}

export interface ArduinoCircuitEvaluation {
  leds: Record<string, LedEval>;
  motors: Record<string, MotorEval>;
  buzzers: Record<string, BuzzerEval>;
  servos: Record<string, ServoEval>;
  lcds: Record<string, LcdEval>;
  sevenSegs: Record<string, SevenSegEval>;
  sensors: {
    pot: SensorEval;
    ldr: SensorEval;
    button: SensorEval & { activeLow: boolean; pressed: boolean; source: '5v' | 'gnd' | 'none' };
    ultrasonic: { connected: boolean; trigPin: string | null; echoPin: string | null; issue: string | null };
    dht11: { connected: boolean; dataPin: string | null; issue: string | null };
  };
  analogPinSources: Record<string, 'pot' | 'ldr'>;
  buttonPinInfo: Record<string, { connected: boolean; source: '5v' | 'gnd' | 'none' }>;
  activeWireIds: Set<string>;
  diagnostics: CircuitDiagnostic[];
  okCount: number;
  warnCount: number;
  errorCount: number;
  totalChecks: number;
}

class DisjointSet {
  private parent = new Map<string, string>();

  find(x: string): string {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      return x;
    }
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let cur = x;
    while (cur !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }

  connected(a: string, b: string): boolean {
    if (!this.parent.has(a) || !this.parent.has(b)) {
      return a === b;
    }
    return this.find(a) === this.find(b);
  }
}

const UNO_GND_PINS = ['uno:GND', 'uno:GND2', 'uno:GND3'];
const UNO_5V_PINS = ['uno:5V', 'uno:IOREF'];
const UNO_3V3_PINS = ['uno:3V3'];
const UNO_IO_PINS = [
  'uno:D0', 'uno:D1', 'uno:D2', 'uno:D3', 'uno:D4', 'uno:D5', 'uno:D6', 'uno:D7',
  'uno:D8', 'uno:D9', 'uno:D10', 'uno:D11', 'uno:D12', 'uno:D13',
  'uno:A0', 'uno:A1', 'uno:A2', 'uno:A3', 'uno:A4', 'uno:A5'
];

// Breadboard horizontal power rails are internally continuous across left & right anchors
const BREADBOARD_RAIL_BRIDGES: [string, string][] = [
  ['bb:TOP+L', 'bb:TOP+R'],
  ['bb:TOP-L', 'bb:TOP-R'],
  ['bb:BOT+L', 'bb:BOT+R'],
  ['bb:BOT-L', 'bb:BOT-R']
];

function buildBaseNetlist(
  components: CircuitComponentDef[],
  wires: CircuitWireDef[]
): {
  uf: DisjointSet;
  ufNoRes: DisjointSet;
  adj: Map<string, { to: string; wireId?: string; isResistor?: boolean }[]>;
} {
  const uf = new DisjointSet();
  const ufNoRes = new DisjointSet();
  const adj = new Map<string, { to: string; wireId?: string; isResistor?: boolean }[]>();

  const addEdge = (a: string, b: string, meta: { wireId?: string; isResistor?: boolean } = {}) => {
    uf.union(a, b);
    if (!meta.isResistor) ufNoRes.union(a, b);
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ to: b, ...meta });
    adj.get(b)!.push({ to: a, ...meta });
  };

  // Common Uno ground plane
  for (let i = 1; i < UNO_GND_PINS.length; i++) {
    addEdge(UNO_GND_PINS[0], UNO_GND_PINS[i]);
  }
  // 5V & IOREF share regulated 5V rail
  addEdge(UNO_5V_PINS[0], UNO_5V_PINS[1]);

  // Breadboard power rails
  for (const [a, b] of BREADBOARD_RAIL_BRIDGES) {
    addEdge(a, b);
  }

  // Passive wires
  for (const w of wires) {
    if (w.from && w.to) {
      addEdge(w.from, w.to, { wireId: w.id });
    }
  }

  // 2-terminal resistors conduct current (and limit it for LEDs)
  for (const c of components) {
    if (c.type === 'resistor') {
      addEdge(`${c.id}:P1`, `${c.id}:P2`, { isResistor: true });
    }
  }

  // Push button internal side bridges (standard 4-pin tactile switch pairs: P1-P3 and P2-P4)
  for (const c of components) {
    if (c.type === 'button') {
      addEdge(`${c.id}:P1`, `${c.id}:P3`);
      addEdge(`${c.id}:P2`, `${c.id}:P4`);
    }
  }

  return { uf, ufNoRes, adj };
}

function findPathInfo(
  adj: Map<string, { to: string; wireId?: string; isResistor?: boolean }[]>,
  start: string,
  isTarget: (node: string) => boolean
): { target: string; wireIds: string[]; hasResistor: boolean } | null {
  const queue: { node: string; wireIds: string[]; hasResistor: boolean }[] = [
    { node: start, wireIds: [], hasResistor: false }
  ];
  const visited = new Set<string>([start]);

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.node !== start && isTarget(cur.node)) {
      return { target: cur.node, wireIds: cur.wireIds, hasResistor: cur.hasResistor };
    }
    const edges = adj.get(cur.node);
    if (!edges) continue;
    for (const edge of edges) {
      if (visited.has(edge.to)) continue;
      visited.add(edge.to);
      queue.push({
        node: edge.to,
        wireIds: edge.wireId ? [...cur.wireIds, edge.wireId] : cur.wireIds,
        hasResistor: cur.hasResistor || Boolean(edge.isResistor)
      });
    }
  }
  return null;
}

function getPinLevel(pinId: string, simState: ArduinoSimState): { level: number; pwm: number; digital: 0 | 1 } {
  const key = pinId.replace(/^uno:/, '');
  const pin = simState.pins[key];
  if (!pin) return { level: 0, pwm: 0, digital: 0 };
  if (pin.mode === 'INPUT' || pin.mode === 'INPUT_PULLUP') {
    return { level: 0, pwm: 0, digital: 0 };
  }
  const pwm = pin.pwm ?? (pin.digital ? 255 : 0);
  const level = key in simState.ledBrightness ? simState.ledBrightness[key] : pwm / 255;
  return { level: Math.max(0, Math.min(1, level)), pwm, digital: pin.digital };
}

export function evaluateArduinoCircuit(
  components: CircuitComponentDef[],
  wires: CircuitWireDef[],
  simState: ArduinoSimState,
  sensors: ArduinoSensors
): ArduinoCircuitEvaluation {
  const { uf, adj } = buildBaseNetlist(components, wires);

  const batteryPosNodes = new Set(components.filter((c) => c.type === 'battery-9v').map((c) => `${c.id}:POS`));
  const batteryNegNodes = new Set(components.filter((c) => c.type === 'battery-9v').map((c) => `${c.id}:NEG`));

  const gndSet = new Set<string>(UNO_GND_PINS);
  const v5Set = new Set<string>([...UNO_5V_PINS, ...UNO_3V3_PINS]);
  const ioSet = new Set<string>(UNO_IO_PINS);

  const isUnoGnd = (node: string) => gndSet.has(node) || batteryNegNodes.has(node) && UNO_GND_PINS.some((g) => uf.connected(node, g));
  const isAnyGnd = (node: string) => isUnoGnd(node) || batteryNegNodes.has(node);
  const is5V = (node: string) => v5Set.has(node);
  const isPower = (node: string) => v5Set.has(node) || batteryPosNodes.has(node);
  const isUnoIO = (node: string) => ioSet.has(node);

  // First check connected analog/button sensors so stepArduinoLoop can read them accurately
  const leds: Record<string, LedEval> = {};
  const motors: Record<string, MotorEval> = {};
  const buzzers: Record<string, BuzzerEval> = {};
  const servos: Record<string, ServoEval> = {};
  const lcds: Record<string, LcdEval> = {};
  const sevenSegs: Record<string, SevenSegEval> = {};
  const activeWireIds = new Set<string>();
  const diagnostics: CircuitDiagnostic[] = [];

  const analogPinSources: Record<string, 'pot' | 'ldr'> = {};
  const buttonPinInfo: Record<string, { connected: boolean; source: '5v' | 'gnd' | 'none' }> = {};

  let potEval: SensorEval = { connected: false, pin: null, value: 0, issue: 'No potentiometer placed' };
  let ldrEval: SensorEval = { connected: false, pin: null, value: 0, issue: 'No LDR sensor placed' };
  let buttonEval: SensorEval & { activeLow: boolean; pressed: boolean; source: '5v' | 'gnd' | 'none' } = {
    connected: false,
    pin: null,
    value: 0,
    issue: 'No push button placed',
    activeLow: false,
    pressed: sensors.buttonPressed,
    source: 'none'
  };
  let ultrasonicEval: { connected: boolean; trigPin: string | null; echoPin: string | null; issue: string | null } = {
    connected: false,
    trigPin: null,
    echoPin: null,
    issue: 'No HC-SR04 placed'
  };
  let dhtEval: { connected: boolean; dataPin: string | null; issue: string | null } = {
    connected: false,
    dataPin: null,
    issue: 'No DHT11 placed'
  };

  // Pre-evaluate NPN transistors for low-side motor switching
  const npnActiveByCollector = new Map<string, { pin: string; pwm: number; wireIds: string[] }>();
  for (const comp of components) {
    if (comp.type !== 'transistor') continue;
    const basePath = findPathInfo(adj, `${comp.id}:B`, isUnoIO);
    const emitPath = findPathInfo(adj, `${comp.id}:E`, isAnyGnd);
    if (basePath && emitPath) {
      const pInfo = getPinLevel(basePath.target, simState);
      if (pInfo.pwm > 0) {
        npnActiveByCollector.set(`${comp.id}:C`, {
          pin: basePath.target.replace('uno:', ''),
          pwm: pInfo.pwm,
          wireIds: [...basePath.wireIds, ...emitPath.wireIds]
        });
      } else {
        // Still record transistor base exists for diagnostic clarity
        npnActiveByCollector.set(`${comp.id}:C`, {
          pin: basePath.target.replace('uno:', ''),
          pwm: 0,
          wireIds: [...basePath.wireIds, ...emitPath.wireIds]
        });
      }
    }
  }

  // Evaluate each component strictly against the electrical netlist
  for (const comp of components) {
    switch (comp.type) {
      case 'led-red':
      case 'led-green':
      case 'led-blue': {
        const sigPath = findPathInfo(adj, `${comp.id}:A`, (n) => isUnoIO(n) || isPower(n));
        const gndPath = findPathInfo(adj, `${comp.id}:K`, isAnyGnd);
        if (!sigPath) {
          leds[comp.id] = {
            level: 0,
            drivePin: null,
            hasGnd: Boolean(gndPath),
            hasResistor: false,
            status: 'no-signal',
            message: `Connect anode (A) to an Arduino digital/PWM pin`
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'error',
            code: 'NO_SIGNAL',
            message: 'Anode (A) is not wired to any Arduino pin.'
          });
          break;
        }
        if (!gndPath) {
          const pinName = sigPath.target.replace(/^uno:/, '');
          leds[comp.id] = {
            level: 0,
            drivePin: pinName,
            hasGnd: false,
            hasResistor: sigPath.hasResistor,
            status: 'no-gnd',
            message: `No GND return — connect cathode (K) to GND`
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'error',
            code: 'NO_GND',
            message: `Anode on ${pinName}, but cathode (K) has no GND return path.`
          });
          break;
        }

        const hasResistor = sigPath.hasResistor || gndPath.hasResistor;
        const isDirectPower = isPower(sigPath.target);
        const pinName = isDirectPower ? sigPath.target.replace(/^uno:/, '') : sigPath.target.replace(/^uno:/, '');
        const lvl = isDirectPower ? 1 : getPinLevel(sigPath.target, simState).level;

        if (lvl > 0.05) {
          sigPath.wireIds.forEach((id) => activeWireIds.add(id));
          gndPath.wireIds.forEach((id) => activeWireIds.add(id));
        }

        if (!hasResistor) {
          leds[comp.id] = {
            level: lvl,
            drivePin: pinName,
            hasGnd: true,
            hasResistor: false,
            status: 'no-resistor-warn',
            message: `Wired on ${pinName} → GND, but missing series resistor (220Ω–1kΩ recommended)`
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'warn',
            code: 'NO_RESISTOR',
            message: `Connected ${pinName} → GND${lvl > 0.05 ? ` (${Math.round(lvl * 100)}%)` : ''}. Add a series resistor to protect the LED.`
          });
        } else {
          leds[comp.id] = {
            level: lvl,
            drivePin: pinName,
            hasGnd: true,
            hasResistor: true,
            status: lvl > 0.05 ? 'on' : 'off',
            message: lvl > 0.05 ? `Active (${Math.round(lvl * 100)}%) via ${pinName} + resistor → GND` : `Wired via ${pinName} + resistor → GND (waiting for HIGH)`
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'ok',
            code: lvl > 0.05 ? 'ACTIVE' : 'WIRED',
            message: lvl > 0.05 ? `ON (${Math.round(lvl * 100)}%) via ${pinName} + resistor → GND` : `Wired ${pinName} + resistor → GND (output LOW)`
          });
        }
        break;
      }

      case 'dc-motor': {
        const posPath = findPathInfo(adj, `${comp.id}:M+`, (n) => isUnoIO(n) || isPower(n));
        const gndPath = findPathInfo(adj, `${comp.id}:M-`, isAnyGnd);
        const collectorPath = findPathInfo(adj, `${comp.id}:M-`, (n) => n.endsWith(':C') && npnActiveByCollector.has(n));

        if (!posPath) {
          motors[comp.id] = {
            active: false,
            speed: 0,
            drivePin: null,
            mode: 'unwired',
            status: 'no-power',
            message: 'Connect M+ to a PWM pin, 5V, or 9V supply'
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'error',
            code: 'NO_POWER',
            message: 'Terminal M+ is not wired to power or an Arduino PWM pin.'
          });
          break;
        }

        // Case 1: NPN Low-side driver (e.g., ARD-14: M+ -> 5V/9V, M- -> Q1:C, Q1:E -> GND, Q1:B -> PWM pin)
        if (collectorPath) {
          const npn = npnActiveByCollector.get(collectorPath.target)!;
          const speed = npn.pwm;
          if (speed > 0) {
            posPath.wireIds.forEach((id) => activeWireIds.add(id));
            collectorPath.wireIds.forEach((id) => activeWireIds.add(id));
            npn.wireIds.forEach((id) => activeWireIds.add(id));
          }
          motors[comp.id] = {
            active: speed > 0,
            speed,
            drivePin: npn.pin,
            mode: 'npn-driver',
            status: speed > 0 ? 'running' : 'idle',
            message: speed > 0 ? `Running (${Math.round((speed / 255) * 100)}%) via NPN (${npn.pin})` : `Wired via NPN (${npn.pin}) — PWM is 0`
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'ok',
            code: speed > 0 ? 'RUNNING' : 'WIRED',
            message: speed > 0 ? `Spinning ${Math.round((speed / 255) * 100)}% via ${npn.pin} + NPN driver` : `Wired via ${npn.pin} + NPN driver (speed 0%)`
          });
          break;
        }

        if (!gndPath) {
          motors[comp.id] = {
            active: false,
            speed: 0,
            drivePin: posPath.target.replace(/^uno:/, ''),
            mode: 'unwired',
            status: 'no-gnd',
            message: 'Connect M- to GND (or NPN collector)'
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'error',
            code: 'NO_GND',
            message: 'Terminal M- has no return path to GND or transistor collector.'
          });
          break;
        }

        // Case 2: Direct battery 9V supply
        if (batteryPosNodes.has(posPath.target) && batteryNegNodes.has(gndPath.target)) {
          posPath.wireIds.forEach((id) => activeWireIds.add(id));
          gndPath.wireIds.forEach((id) => activeWireIds.add(id));
          motors[comp.id] = {
            active: true,
            speed: 255,
            drivePin: '9V',
            mode: 'direct-9v',
            status: 'running',
            message: 'Running directly from 9V battery'
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'ok',
            code: 'RUNNING',
            message: 'Running directly from 9V battery (full speed).'
          });
          break;
        }

        // Case 3: Direct Arduino pin (M+ -> D5/D9, M- -> GND)
        const pInfo = getPinLevel(posPath.target, simState);
        const speed = isPower(posPath.target) ? 255 : pInfo.pwm;
        const pinName = posPath.target.replace(/^uno:/, '');
        if (speed > 0) {
          posPath.wireIds.forEach((id) => activeWireIds.add(id));
          gndPath.wireIds.forEach((id) => activeWireIds.add(id));
        }
        motors[comp.id] = {
          active: speed > 0,
          speed,
          drivePin: pinName,
          mode: 'direct-pin',
          status: speed > 0 ? 'running' : 'idle',
          message: speed > 0 ? `Running (${Math.round((speed / 255) * 100)}%) via ${pinName} → GND` : `Wired ${pinName} → GND (PWM is 0)`
        };
        diagnostics.push({
          compId: comp.id,
          label: comp.label,
          severity: 'ok',
          code: speed > 0 ? 'RUNNING' : 'WIRED',
          message: speed > 0 ? `Spinning ${Math.round((speed / 255) * 100)}% via ${pinName} → GND` : `Wired ${pinName} → GND (output 0)`
        });
        break;
      }

      case 'buzzer': {
        const posPath = findPathInfo(adj, `${comp.id}:POS`, isUnoIO);
        const gndPath = findPathInfo(adj, `${comp.id}:NEG`, isAnyGnd);
        if (!posPath) {
          buzzers[comp.id] = { active: false, freq: 0, drivePin: null, status: 'no-signal', message: 'Connect POS to a digital pin' };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'NO_SIGNAL', message: 'POS pin is not connected to Arduino.' });
          break;
        }
        if (!gndPath) {
          buzzers[comp.id] = { active: false, freq: 0, drivePin: posPath.target.replace('uno:', ''), status: 'no-gnd', message: 'Connect NEG to GND' };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'NO_GND', message: 'NEG pin has no GND return path.' });
          break;
        }
        const pinName = posPath.target.replace('uno:', '');
        const matchesTone =
          simState.buzzerActive && (!simState.buzzerPin || simState.buzzerPin === pinName);
        if (matchesTone) {
          posPath.wireIds.forEach((id) => activeWireIds.add(id));
          gndPath.wireIds.forEach((id) => activeWireIds.add(id));
        }
        buzzers[comp.id] = {
          active: matchesTone,
          freq: matchesTone ? simState.buzzerFreq : 0,
          drivePin: pinName,
          status: matchesTone ? 'active' : 'idle',
          message: matchesTone ? `Active ${simState.buzzerFreq} Hz on ${pinName}` : `Wired ${pinName} → GND (silent)`
        };
        diagnostics.push({
          compId: comp.id,
          label: comp.label,
          severity: 'ok',
          code: matchesTone ? 'ACTIVE' : 'WIRED',
          message: matchesTone ? `Tone ${simState.buzzerFreq} Hz on ${pinName} → GND` : `Wired ${pinName} → GND (no active tone)`
        });
        break;
      }

      case 'servo': {
        const vccPath = findPathInfo(adj, `${comp.id}:VCC`, isPower);
        const gndPath = findPathInfo(adj, `${comp.id}:GND`, isAnyGnd);
        const sigPath = findPathInfo(adj, `${comp.id}:SIG`, isUnoIO);
        if (!vccPath || !gndPath || !sigPath) {
          const missing = [!vccPath && 'VCC→5V', !gndPath && 'GND', !sigPath && 'SIG→PWM'].filter(Boolean).join(', ');
          servos[comp.id] = {
            powered: false,
            angle: 90,
            drivePin: sigPath ? sigPath.target.replace('uno:', '') : null,
            status: !vccPath ? 'no-power' : !gndPath ? 'no-gnd' : 'no-signal',
            message: `Missing: ${missing}`
          };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'INCOMPLETE', message: `Missing ${missing}.` });
          break;
        }
        const pinName = sigPath.target.replace('uno:', '');
        const pinMatches = !simState.servoPin || simState.servoPin === pinName;
        if (pinMatches && simState.running) {
          sigPath.wireIds.forEach((id) => activeWireIds.add(id));
          vccPath.wireIds.forEach((id) => activeWireIds.add(id));
          gndPath.wireIds.forEach((id) => activeWireIds.add(id));
        }
        servos[comp.id] = {
          powered: pinMatches,
          angle: pinMatches ? simState.servoAngle : 90,
          drivePin: pinName,
          status: pinMatches ? 'active' : 'no-signal',
          message: pinMatches ? `Wired ${pinName} + 5V + GND (${simState.servoAngle}°)` : `Code attaches ${simState.servoPin}, but servo SIG is on ${pinName}`
        };
        diagnostics.push({
          compId: comp.id,
          label: comp.label,
          severity: pinMatches ? 'ok' : 'warn',
          code: pinMatches ? 'ACTIVE' : 'PIN_MISMATCH',
          message: pinMatches ? `Active on ${pinName} (${simState.servoAngle}°)` : `Code uses ${simState.servoPin}, wired to ${pinName}.`
        });
        break;
      }

      case 'lcd16x2': {
        const vccPath = findPathInfo(adj, `${comp.id}:VCC`, is5V);
        const gndPath = findPathInfo(adj, `${comp.id}:GND`, isAnyGnd);
        const sigPaths = ['RS', 'E', 'D4']
          .map((p) => findPathInfo(adj, `${comp.id}:${p}`, isUnoIO))
          .filter(Boolean);
        if (!vccPath || !gndPath || sigPaths.length < 2) {
          const missing = [
            !vccPath && 'VCC→5V',
            !gndPath && 'GND',
            sigPaths.length < 2 && 'RS/E/D4 pins'
          ].filter(Boolean).join(', ');
          lcds[comp.id] = {
            powered: false,
            lines: ['                ', '                '],
            status: !vccPath ? 'no-power' : !gndPath ? 'no-gnd' : 'no-signal',
            message: `Missing: ${missing}`
          };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'INCOMPLETE', message: `Missing ${missing}.` });
          break;
        }
        if (simState.running) {
          vccPath.wireIds.forEach((id) => activeWireIds.add(id));
          gndPath.wireIds.forEach((id) => activeWireIds.add(id));
          sigPaths.forEach((sp) => sp!.wireIds.forEach((id) => activeWireIds.add(id)));
        }
        lcds[comp.id] = {
          powered: true,
          lines: simState.lcdLines,
          status: 'active',
          message: `Powered (5V + GND) · ${sigPaths.length} data/ctrl pins`
        };
        diagnostics.push({
          compId: comp.id,
          label: comp.label,
          severity: 'ok',
          code: 'ACTIVE',
          message: `Powered & wired (5V, GND, ${sigPaths.length} ctrl/data lines).`
        });
        break;
      }

      case 'seven-seg': {
        const comPath = findPathInfo(adj, `${comp.id}:COM`, (n) => isAnyGnd(n) || is5V(n));
        const segPins = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
          .map((p) => findPathInfo(adj, `${comp.id}:${p}`, isUnoIO))
          .filter(Boolean);
        if (!comPath) {
          sevenSegs[comp.id] = {
            powered: false,
            digit: -1,
            connectedSegments: segPins.length,
            status: 'no-gnd',
            message: 'Connect COM to GND (or 5V)'
          };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'NO_GND', message: 'COM pin must be wired to GND.' });
          break;
        }
        if (segPins.length === 0) {
          sevenSegs[comp.id] = {
            powered: false,
            digit: -1,
            connectedSegments: 0,
            status: 'no-signal',
            message: 'Connect segments (A–G) to digital pins'
          };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'NO_SIGNAL', message: 'No segment pins (A–G) wired to Arduino.' });
          break;
        }
        sevenSegs[comp.id] = {
          powered: true,
          digit: simState.sevenSegDigit,
          connectedSegments: segPins.length,
          status: 'active',
          message: `COM connected · ${segPins.length} segment wire(s)`
        };
        diagnostics.push({
          compId: comp.id,
          label: comp.label,
          severity: 'ok',
          code: 'ACTIVE',
          message: `Wired COM + ${segPins.length} segment pin(s).`
        });
        break;
      }

      case 'potentiometer': {
        const vccPath = findPathInfo(adj, `${comp.id}:VCC`, is5V);
        const gndPath = findPathInfo(adj, `${comp.id}:GND`, isAnyGnd);
        const sigPath = findPathInfo(adj, `${comp.id}:SIG`, (n) => /^uno:A[0-5]$/.test(n));
        if (vccPath && gndPath && sigPath) {
          const pinName = sigPath.target.replace('uno:', '');
          analogPinSources[pinName] = 'pot';
          potEval = { connected: true, pin: pinName, value: sensors.pot, issue: null };
          sigPath.wireIds.forEach((id) => activeWireIds.add(id));
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'ok',
            code: 'WIRED',
            message: `Active on ${pinName} (5V + GND divider = ${sensors.pot}).`
          });
        } else {
          const missing = [!vccPath && 'VCC→5V', !gndPath && 'GND', !sigPath && 'SIG→A0..A5'].filter(Boolean).join(', ');
          potEval = { connected: false, pin: sigPath ? sigPath.target.replace('uno:', '') : null, value: 0, issue: `Missing ${missing}` };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'INCOMPLETE', message: `Missing ${missing} — analogRead returns 0.` });
        }
        break;
      }

      case 'ldr': {
        const vccPath = findPathInfo(adj, `${comp.id}:VCC`, is5V);
        const gndPath = findPathInfo(adj, `${comp.id}:GND`, isAnyGnd);
        const sigPath = findPathInfo(adj, `${comp.id}:SIG`, (n) => /^uno:A[0-5]$/.test(n));
        if (vccPath && gndPath && sigPath) {
          const pinName = sigPath.target.replace('uno:', '');
          analogPinSources[pinName] = 'ldr';
          ldrEval = { connected: true, pin: pinName, value: sensors.ldr, issue: null };
          sigPath.wireIds.forEach((id) => activeWireIds.add(id));
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'ok',
            code: 'WIRED',
            message: `Active on ${pinName} (5V + GND = ${sensors.ldr}).`
          });
        } else {
          const missing = [!vccPath && 'VCC→5V', !gndPath && 'GND', !sigPath && 'SIG→A0..A5'].filter(Boolean).join(', ');
          ldrEval = { connected: false, pin: sigPath ? sigPath.target.replace('uno:', '') : null, value: 0, issue: `Missing ${missing}` };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'INCOMPLETE', message: `Missing ${missing} — analogRead returns 0.` });
        }
        break;
      }

      case 'button': {
        const side1Io = findPathInfo(adj, `${comp.id}:P1`, isUnoIO);
        const side2Io = findPathInfo(adj, `${comp.id}:P2`, isUnoIO);
        const ioPath = side1Io ?? side2Io;
        const otherPin = side1Io ? `${comp.id}:P2` : `${comp.id}:P1`;
        const to5V = findPathInfo(adj, otherPin, is5V);
        const toGnd = findPathInfo(adj, otherPin, isAnyGnd);
        if (ioPath && (to5V || toGnd)) {
          const pinName = ioPath.target.replace('uno:', '');
          const source: '5v' | 'gnd' = to5V ? '5v' : 'gnd';
          const pinMode = simState.pins[pinName]?.mode;
          const activeLow = source === 'gnd' && pinMode === 'INPUT_PULLUP';
          buttonPinInfo[pinName] = { connected: true, source };
          buttonEval = {
            connected: true,
            pin: pinName,
            value: activeLow ? (sensors.buttonPressed ? 0 : 1) : (sensors.buttonPressed ? 1 : 0),
            issue: null,
            activeLow,
            pressed: sensors.buttonPressed,
            source
          };
          if (sensors.buttonPressed) {
            ioPath.wireIds.forEach((id) => activeWireIds.add(id));
            (to5V ?? toGnd)!.wireIds.forEach((id) => activeWireIds.add(id));
          }
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'ok',
            code: 'WIRED',
            message: `Wired ${pinName} ↔ ${source === '5v' ? '5V (active-HIGH)' : activeLow ? 'GND (INPUT_PULLUP)' : 'GND'}.`
          });
        } else {
          const missing = [!ioPath && 'one leg → D-pin', !(to5V || toGnd) && 'other leg → 5V or GND'].filter(Boolean).join(' & ');
          buttonEval = {
            connected: false,
            pin: ioPath ? ioPath.target.replace('uno:', '') : null,
            value: 0,
            issue: `Connect ${missing}`,
            activeLow: false,
            pressed: sensors.buttonPressed,
            source: 'none'
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'error',
            code: 'INCOMPLETE',
            message: `Connect ${missing}.`
          });
        }
        break;
      }

      case 'ultrasonic': {
        const vccPath = findPathInfo(adj, `${comp.id}:VCC`, is5V);
        const gndPath = findPathInfo(adj, `${comp.id}:GND`, isAnyGnd);
        const trigPath = findPathInfo(adj, `${comp.id}:TRIG`, isUnoIO);
        const echoPath = findPathInfo(adj, `${comp.id}:ECHO`, isUnoIO);
        if (vccPath && gndPath && trigPath && echoPath) {
          ultrasonicEval = {
            connected: true,
            trigPin: trigPath.target.replace('uno:', ''),
            echoPin: echoPath.target.replace('uno:', ''),
            issue: null
          };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'ok',
            code: 'WIRED',
            message: `Active (TRIG=${ultrasonicEval.trigPin}, ECHO=${ultrasonicEval.echoPin}, 5V, GND).`
          });
        } else {
          const missing = [!vccPath && 'VCC→5V', !gndPath && 'GND', !trigPath && 'TRIG', !echoPath && 'ECHO'].filter(Boolean).join(', ');
          ultrasonicEval = { connected: false, trigPin: null, echoPin: null, issue: `Missing ${missing}` };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'INCOMPLETE', message: `Missing ${missing}.` });
        }
        break;
      }

      case 'dht11': {
        const vccPath = findPathInfo(adj, `${comp.id}:VCC`, is5V);
        const gndPath = findPathInfo(adj, `${comp.id}:GND`, isAnyGnd);
        const dataPath = findPathInfo(adj, `${comp.id}:DATA`, isUnoIO);
        if (vccPath && gndPath && dataPath) {
          dhtEval = { connected: true, dataPin: dataPath.target.replace('uno:', ''), issue: null };
          diagnostics.push({
            compId: comp.id,
            label: comp.label,
            severity: 'ok',
            code: 'WIRED',
            message: `Active on ${dhtEval.dataPin} (5V + GND).`
          });
        } else {
          const missing = [!vccPath && 'VCC→5V', !gndPath && 'GND', !dataPath && 'DATA'].filter(Boolean).join(', ');
          dhtEval = { connected: false, dataPin: null, issue: `Missing ${missing}` };
          diagnostics.push({ compId: comp.id, label: comp.label, severity: 'error', code: 'INCOMPLETE', message: `Missing ${missing}.` });
        }
        break;
      }

      default:
        break;
    }
  }

  const okCount = diagnostics.filter((d) => d.severity === 'ok').length;
  const warnCount = diagnostics.filter((d) => d.severity === 'warn').length;
  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;

  return {
    leds,
    motors,
    buzzers,
    servos,
    lcds,
    sevenSegs,
    sensors: {
      pot: potEval,
      ldr: ldrEval,
      button: buttonEval,
      ultrasonic: ultrasonicEval,
      dht11: dhtEval
    },
    analogPinSources,
    buttonPinInfo,
    activeWireIds,
    diagnostics,
    okCount,
    warnCount,
    errorCount,
    totalChecks: diagnostics.length
  };
}
