// Pure Arduino C/C++ Subset Interpreter & Virtual Circuit State Engine
// Synchronizes Arduino Uno R3 digital/analog/PWM pins, Serial Monitor, Servo,
// DC Motor, LCD 16x2, Buzzer, Ultrasonic, DHT11, and Seven-Segment Display.

import type { CircuitComponentDef, CircuitWireDef } from '../types/lab';
import { evaluateArduinoCircuit, type ArduinoCircuitEvaluation } from './arduinoCircuitSolver';

export interface ArduinoCircuitRef {
  components: CircuitComponentDef[];
  wires: CircuitWireDef[];
}

export interface ArduinoSensors {
  pot: number;          // A0 potentiometer (0..1023)
  ldr: number;          // A1 LDR sensor (0..1023)
  distanceCm: number;   // HC-SR04 Ultrasonic (2..400 cm)
  temperature: number;  // DHT11 temperature (0..50 °C)
  humidity: number;     // DHT11 humidity (20..95 %)
  buttonPressed: boolean; // Digital push button active
}

export interface ArduinoPinState {
  mode: 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP';
  digital: 0 | 1;
  pwm: number; // 0..255
}

export interface ArduinoSimState {
  pins: Record<string, ArduinoPinState>;
  servoAngle: number;     // 0..180 deg
  servoPin?: string | null;
  dcMotorSpeed: number;   // 0..255
  buzzerActive: boolean;
  buzzerFreq: number;
  buzzerPin?: string | null;
  lcdLines: [string, string];
  lcdCursor: [number, number];
  sevenSegDigit: number;  // 0..9 or -1 off
  serialLines: string[];
  serialNeedsNewLine?: boolean;
  compileErrors: { line: number; message: string }[];
  compiled: boolean;
  running: boolean;
  loopTick: number;
  vars: Record<string, number | string>;
  ledBrightness: Record<string, number>; // pin -> 0..1
}

export const DEFAULT_ARDUINO_SENSORS: ArduinoSensors = {
  pot: 512,
  ldr: 320,
  distanceCm: 28,
  temperature: 27,
  humidity: 62,
  buttonPressed: false
};

export function createInitialArduinoState(): ArduinoSimState {
  const pins: Record<string, ArduinoPinState> = {};
  for (let i = 0; i <= 13; i++) {
    pins[`D${i}`] = { mode: 'OUTPUT', digital: 0, pwm: 0 };
  }
  for (let i = 0; i <= 5; i++) {
    pins[`A${i}`] = { mode: 'INPUT', digital: 0, pwm: 0 };
  }
  return {
    pins,
    servoAngle: 90,
    servoPin: null,
    dcMotorSpeed: 0,
    buzzerActive: false,
    buzzerFreq: 0,
    buzzerPin: null,
    lcdLines: ['                ', '                '],
    lcdCursor: [0, 0],
    sevenSegDigit: -1,
    serialLines: [],
    serialNeedsNewLine: true,
    compileErrors: [],
    compiled: false,
    running: false,
    loopTick: 0,
    vars: {},
    ledBrightness: {}
  };
}

export interface CompiledArduinoSketch {
  setupStatements: string[];
  loopStatements: string[];
  pinAliases: Record<string, string>;
  errors: { line: number; message: string }[];
}

function stripComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

function extractBlock(code: string, fnName: string): string | null {
  const regex = new RegExp(`void\\s+${fnName}\\s*\\(\\s*\\)\\s*\\{`);
  const match = regex.exec(code);
  if (!match) return null;
  let i = match.index + match[0].length;
  let depth = 1;
  const start = i;
  while (i < code.length && depth > 0) {
    if (code[i] === '{') depth++;
    else if (code[i] === '}') depth--;
    i++;
  }
  return depth === 0 ? code.slice(start, i - 1).trim() : null;
}

function splitTopLevelStatements(block: string): string[] {
  const stmts: string[] = [];
  let cur = '';
  let depth = 0;
  let inStr = false;
  for (let i = 0; i < block.length; i++) {
    const ch = block[i];
    if (ch === '"' && block[i - 1] !== '\\') inStr = !inStr;
    if (!inStr) {
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        cur += ch;
        if (depth === 0) {
          stmts.push(cur.trim());
          cur = '';
          continue;
        }
      } else if (ch === ';' && depth === 0) {
        if (cur.trim()) stmts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

export function compileArduinoSketch(source: string): CompiledArduinoSketch {
  const errors: { line: number; message: string }[] = [];
  const cleaned = stripComments(source);

  const setupBody = extractBlock(cleaned, 'setup');
  const loopBody = extractBlock(cleaned, 'loop');

  if (setupBody === null) {
    errors.push({ line: 1, message: 'Missing required void setup() function.' });
  }
  if (loopBody === null) {
    errors.push({ line: 1, message: 'Missing required void loop() function.' });
  }

  // Extract global pin constants / #define aliases
  const pinAliases: Record<string, string> = {};
  const defineRe = /#define\s+(\w+)\s+(A?\d+)/g;
  let dm: RegExpExecArray | null;
  while ((dm = defineRe.exec(cleaned)) !== null) {
    pinAliases[dm[1]] = dm[2];
  }
  const constRe = /(?:const\s+)?(?:int|byte)\s+(\w+)\s*=\s*(A?\d+)\s*;/g;
  let cm: RegExpExecArray | null;
  while ((cm = constRe.exec(cleaned)) !== null) {
    pinAliases[cm[1]] = cm[2];
  }

  return {
    setupStatements: setupBody ? splitTopLevelStatements(setupBody) : [],
    loopStatements: loopBody ? splitTopLevelStatements(loopBody) : [],
    pinAliases,
    errors
  };
}

function resolvePinKey(raw: string, vars: Record<string, number | string>, aliases: Record<string, string>): string {
  const t = raw.trim();
  if (/^A[0-5]$/.test(t)) return t;
  if (/^\d+$/.test(t)) return `D${t}`;
  if (t in aliases) {
    const a = aliases[t];
    return /^A\d$/.test(a) ? a : `D${a}`;
  }
  if (t in vars) {
    const v = String(vars[t]);
    return /^A\d$/.test(v) ? v : `D${v}`;
  }
  return `D${t.replace(/\D/g, '') || '13'}`;
}

function findMatchingParen(str: string, openIdx: number): number {
  let depth = 0;
  let inStr = false;
  for (let i = openIdx; i < str.length; i++) {
    const ch = str[i];
    if (ch === '"' && str[i - 1] !== '\\') inStr = !inStr;
    if (inStr) continue;
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function splitTopLevelArgs(argsStr: string): string[] {
  const args: string[] = [];
  let cur = '';
  let depth = 0;
  let inStr = false;
  for (let i = 0; i < argsStr.length; i++) {
    const ch = argsStr[i];
    if (ch === '"' && argsStr[i - 1] !== '\\') inStr = !inStr;
    if (!inStr) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (ch === ',' && depth === 0) {
        args.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

function parseCall(stmt: string, fnRegex: RegExp): string[] | null {
  const m = fnRegex.exec(stmt);
  if (!m) return null;
  const openIdx = stmt.indexOf('(', m.index);
  if (openIdx === -1) return null;
  const closeIdx = findMatchingParen(stmt, openIdx);
  if (closeIdx === -1) return null;
  if (stmt.slice(closeIdx + 1).trim() !== '') return null;
  return splitTopLevelArgs(stmt.slice(openIdx + 1, closeIdx));
}

function parseIfStatement(stmt: string): { cond: string; thenBody: string; elseBody: string } | null {
  const head = /^if\s*\(/.exec(stmt);
  if (!head) return null;
  const condOpen = stmt.indexOf('(', head.index);
  const condClose = findMatchingParen(stmt, condOpen);
  if (condClose === -1) return null;
  const cond = stmt.slice(condOpen + 1, condClose).trim();
  const afterCond = stmt.slice(condClose + 1);
  const thenBraceOffset = afterCond.indexOf('{');
  if (thenBraceOffset === -1) return null;
  let i = condClose + 1 + thenBraceOffset + 1;
  const thenStart = i;
  let depth = 1;
  while (i < stmt.length && depth > 0) {
    if (stmt[i] === '{') depth++;
    else if (stmt[i] === '}') depth--;
    i++;
  }
  if (depth !== 0) return null;
  const thenBody = stmt.slice(thenStart, i - 1);
  const rest = stmt.slice(i).trim();
  if (/^else\s*\{/.test(rest)) {
    const elseStart = i + stmt.slice(i).indexOf('{') + 1;
    let j = elseStart;
    let d2 = 1;
    while (j < stmt.length && d2 > 0) {
      if (stmt[j] === '{') d2++;
      else if (stmt[j] === '}') d2--;
      j++;
    }
    return { cond, thenBody, elseBody: d2 === 0 ? stmt.slice(elseStart, j - 1) : '' };
  }
  return { cond, thenBody, elseBody: '' };
}

function evalExpression(
  exprRaw: string,
  state: ArduinoSimState,
  sensors: ArduinoSensors,
  aliases: Record<string, string>,
  netEval?: ArduinoCircuitEvaluation | null
): number | string {
  const expr = exprRaw.trim();
  if (expr === 'HIGH') return 1;
  if (expr === 'LOW') return 0;
  if (expr === 'true') return 1;
  if (expr === 'false') return 0;
  if (expr.startsWith('"') && expr.endsWith('"')) return expr.slice(1, -1);

  // Sensor & Arduino built-in calls — strictly gated by physical wiring when netEval is supplied
  const arArgs = parseCall(expr, /^analogRead\s*\(/);
  if (arArgs && arArgs.length >= 1) {
    const p = resolvePinKey(arArgs[0], state.vars, aliases);
    if (netEval) {
      const src = netEval.analogPinSources[p];
      if (src === 'pot') return sensors.pot;
      if (src === 'ldr') return sensors.ldr;
      return 0; // Unwired or missing 5V/GND returns 0
    }
    if (p === 'A1') return sensors.ldr;
    return sensors.pot;
  }
  const drArgs = parseCall(expr, /^digitalRead\s*\(/);
  if (drArgs && drArgs.length >= 1) {
    const p = resolvePinKey(drArgs[0], state.vars, aliases);
    if (netEval) {
      const info = netEval.buttonPinInfo[p];
      const mode = state.pins[p]?.mode;
      if (!info || !info.connected) {
        return mode === 'INPUT_PULLUP' ? 1 : 0;
      }
      if (info.source === 'gnd' && mode === 'INPUT_PULLUP') {
        return sensors.buttonPressed ? 0 : 1;
      }
      if (info.source === '5v') {
        return sensors.buttonPressed ? 1 : 0;
      }
      // Wired to GND with plain INPUT: stays LOW unless INPUT_PULLUP is used
      return 0;
    }
    return sensors.buttonPressed ? 1 : 0;
  }
  if (/dht\.readTemperature/.test(expr)) {
    if (netEval && !netEval.sensors.dht11.connected) return 0;
    return sensors.temperature;
  }
  if (/dht\.readHumidity/.test(expr)) {
    if (netEval && !netEval.sensors.dht11.connected) return 0;
    return sensors.humidity;
  }
  if (/pulseIn/.test(expr)) {
    if (netEval && !netEval.sensors.ultrasonic.connected) return 0;
    return Math.round(sensors.distanceCm * 58);
  }

  const mapArgs = parseCall(expr, /^map\s*\(/);
  if (mapArgs && mapArgs.length === 5) {
    const x = Number(evalExpression(mapArgs[0], state, sensors, aliases, netEval));
    const inMin = Number(evalExpression(mapArgs[1], state, sensors, aliases, netEval));
    const inMax = Number(evalExpression(mapArgs[2], state, sensors, aliases, netEval));
    const outMin = Number(evalExpression(mapArgs[3], state, sensors, aliases, netEval));
    const outMax = Number(evalExpression(mapArgs[4], state, sensors, aliases, netEval));
    return Math.round(((x - inMin) * (outMax - outMin)) / (inMax - inMin || 1) + outMin);
  }

  // Evaluate inline digitalRead(...) / analogRead(...) inside compound expressions like "digitalRead(2) == HIGH"
  let replaced = expr;
  const inlineDr = /digitalRead\s*\(([^()]+)\)/g;
  replaced = replaced.replace(inlineDr, (_, pinArg) =>
    String(evalExpression(`digitalRead(${pinArg})`, state, sensors, aliases, netEval))
  );
  const inlineAr = /analogRead\s*\(([^()]+)\)/g;
  replaced = replaced.replace(inlineAr, (_, pinArg) =>
    String(evalExpression(`analogRead(${pinArg})`, state, sensors, aliases, netEval))
  );

  // Substitute identifiers safely
  const allNames = { ...aliases, ...state.vars };
  const keys = Object.keys(allNames).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    const v = allNames[k];
    if (typeof v === 'string' && /^A\d$/.test(v)) continue;
    const re = new RegExp(`\\b${k}\\b`, 'g');
    if (re.test(replaced)) replaced = replaced.replace(re, String(v));
  }
  replaced = replaced.replace(/\bHIGH\b/g, '1').replace(/\bLOW\b/g, '0');

  if (/^[\d\s+\-*/%().,<>=!&|]+$/.test(replaced)) {
    try {
      // Safe arithmetic/logical evaluator on numeric-only expressions
      const fn = new Function(`"use strict"; return (${replaced});`);
      const out = fn();
      if (typeof out === 'boolean') return out ? 1 : 0;
      if (typeof out === 'number' && Number.isFinite(out)) return out;
    } catch {
      return 0;
    }
  }
  return expr;
}

function executeStatement(
  stmt: string,
  state: ArduinoSimState,
  sensors: ArduinoSensors,
  aliases: Record<string, string>,
  netEval?: ArduinoCircuitEvaluation | null
) {
  const s = stmt.trim();
  if (!s) return;

  // if (...) { ... } else { ... } — balanced parentheses support nested calls like digitalRead(2)
  if (s.startsWith('if')) {
    const parsed = parseIfStatement(s);
    if (parsed) {
      const cond = Number(evalExpression(parsed.cond, state, sensors, aliases, netEval));
      const body = cond ? parsed.thenBody : parsed.elseBody;
      splitTopLevelStatements(body).forEach((inner) => executeStatement(inner, state, sensors, aliases, netEval));
      return;
    }
  }

  // Variable declaration/assignment
  const assignMatch = s.match(/^(?:(?:int|float|long|byte|bool|double|unsigned\s+long)\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/);
  if (assignMatch && !s.startsWith('pinMode') && !s.startsWith('digitalWrite') && !s.startsWith('analogWrite')) {
    const name = assignMatch[1];
    state.vars[name] = evalExpression(assignMatch[2], state, sensors, aliases, netEval);
    return;
  }

  // pinMode(pin, mode)
  const pmArgs = parseCall(s, /^pinMode\s*\(/);
  if (pmArgs && pmArgs.length >= 2) {
    const p = resolvePinKey(pmArgs[0], state.vars, aliases);
    const mode = pmArgs[1].trim().toUpperCase() as ArduinoPinState['mode'];
    state.pins[p] = { mode, digital: 0, pwm: 0 };
    return;
  }

  // digitalWrite(pin, val)
  const dwArgs = parseCall(s, /^digitalWrite\s*\(/);
  if (dwArgs && dwArgs.length >= 2) {
    const p = resolvePinKey(dwArgs[0], state.vars, aliases);
    const v = Number(evalExpression(dwArgs[1], state, sensors, aliases, netEval)) ? 1 : 0;
    state.pins[p] = { mode: 'OUTPUT', digital: v, pwm: v ? 255 : 0 };
    state.ledBrightness[p] = v ? 1 : 0;
    return;
  }

  // analogWrite(pin, val) — balanced args support nested map(...) calls
  const awArgs = parseCall(s, /^analogWrite\s*\(/);
  if (awArgs && awArgs.length >= 2) {
    const p = resolvePinKey(awArgs[0], state.vars, aliases);
    const raw = Math.max(0, Math.min(255, Math.round(Number(evalExpression(awArgs[1], state, sensors, aliases, netEval)))));
    state.pins[p] = { mode: 'OUTPUT', digital: raw > 0 ? 1 : 0, pwm: raw };
    state.ledBrightness[p] = raw / 255;
    if (p === 'D3' || p === 'D5' || p === 'D6' || p === 'D9' || p === 'D10' || p === 'D11') {
      state.dcMotorSpeed = raw;
    }
    return;
  }

  // tone(pin, freq) / noTone()
  const toneArgs = parseCall(s, /^tone\s*\(/);
  if (toneArgs && toneArgs.length >= 2) {
    const pinKey = resolvePinKey(toneArgs[0], state.vars, aliases);
    state.buzzerActive = true;
    state.buzzerPin = pinKey;
    state.buzzerFreq = Math.round(Number(evalExpression(toneArgs[1], state, sensors, aliases, netEval))) || 1000;
    return;
  }
  if (/^noTone\s*\(/.test(s)) {
    state.buzzerActive = false;
    state.buzzerFreq = 0;
    state.buzzerPin = null;
    return;
  }

  // Servo attach & write
  const servoAttachArgs = parseCall(s, /\w+\.attach\s*\(/);
  if (servoAttachArgs && servoAttachArgs.length >= 1) {
    state.servoPin = resolvePinKey(servoAttachArgs[0], state.vars, aliases);
    return;
  }
  const servoArgs = parseCall(s, /\w+\.write\s*\(/);
  if (servoArgs && servoArgs.length >= 1) {
    const deg = Math.max(0, Math.min(180, Math.round(Number(evalExpression(servoArgs[0], state, sensors, aliases, netEval)))));
    state.servoAngle = deg;
    return;
  }

  // LCD commands
  if (/lcd\.clear\s*\(/.test(s)) {
    state.lcdLines = ['                ', '                '];
    state.lcdCursor = [0, 0];
    return;
  }
  const lcdCursorArgs = parseCall(s, /^lcd\.setCursor\s*\(/);
  if (lcdCursorArgs && lcdCursorArgs.length >= 2) {
    const col = Math.max(0, Math.min(15, Math.round(Number(evalExpression(lcdCursorArgs[0], state, sensors, aliases, netEval)))));
    const row = Math.max(0, Math.min(1, Math.round(Number(evalExpression(lcdCursorArgs[1], state, sensors, aliases, netEval)))));
    state.lcdCursor = [col, row];
    return;
  }
  const lcdPrintArgs = parseCall(s, /^lcd\.print\s*\(/);
  if (lcdPrintArgs && lcdPrintArgs.length >= 1) {
    const text = String(evalExpression(lcdPrintArgs[0], state, sensors, aliases, netEval));
    const [col, row] = state.lcdCursor;
    const base = state.lcdLines[row].padEnd(16, ' ');
    const next = (base.slice(0, col) + text + base.slice(col + text.length)).slice(0, 16);
    state.lcdLines[row] = next.padEnd(16, ' ');
    state.lcdCursor = [Math.min(15, col + text.length), row];
    return;
  }

  // Seven-segment helper showDigit(n)
  const segArgs = parseCall(s, /^showDigit\s*\(/);
  if (segArgs && segArgs.length >= 1) {
    const d = Math.round(Number(evalExpression(segArgs[0], state, sensors, aliases, netEval))) % 10;
    state.sevenSegDigit = d;
    return;
  }

  // Serial.print / println
  const isSerialLn = /^Serial\.println\s*\(/.test(s);
  const serialArgs = parseCall(s, /^Serial\.print(?:ln)?\s*\(/);
  if (serialArgs !== null) {
    const val = serialArgs[0]
      ? String(evalExpression(serialArgs[0], state, sensors, aliases, netEval))
      : '';
    if (state.serialLines.length === 0 || state.serialNeedsNewLine) {
      state.serialLines.push(val);
    } else {
      state.serialLines[state.serialLines.length - 1] += val;
    }
    state.serialNeedsNewLine = isSerialLn;
    if (state.serialLines.length > 40) state.serialLines.shift();
  }
}

export function stepArduinoLoop(
  currentState: ArduinoSimState,
  sketch: CompiledArduinoSketch,
  sensors: ArduinoSensors,
  circuit?: ArduinoCircuitRef
): ArduinoSimState {
  const next: ArduinoSimState = {
    ...currentState,
    pins: { ...currentState.pins },
    lcdLines: [currentState.lcdLines[0], currentState.lcdLines[1]],
    lcdCursor: [currentState.lcdCursor[0], currentState.lcdCursor[1]],
    serialLines: [...currentState.serialLines],
    vars: { ...currentState.vars },
    ledBrightness: { ...currentState.ledBrightness },
    loopTick: currentState.loopTick + 1
  };

  // Run setup once on tick 1 so pinMode() & attach() are initialized before netlist check
  if (next.loopTick === 1) {
    const preNet = circuit ? evaluateArduinoCircuit(circuit.components, circuit.wires, next, sensors) : null;
    sketch.setupStatements.forEach((stmt) => executeStatement(stmt, next, sensors, sketch.pinAliases, preNet));
  }

  // Evaluate physical circuit connectivity after setup pin modes are known
  const netEval = circuit ? evaluateArduinoCircuit(circuit.components, circuit.wires, next, sensors) : null;

  // Provide helpful alternating blink & counter phase via tick variable
  next.vars.__tick = next.loopTick;

  // Toggle simple blink/multi-LED loops naturally each tick if code contains delay()
  const hasDelay = sketch.loopStatements.some((st) => /\bdelay\s*\(/.test(st));
  if (hasDelay && next.loopTick % 2 === 0) {
    // Execute the first half of digitalWrite toggles to show visible alternating blink
    const writes = sketch.loopStatements.filter((st) => /^digitalWrite/.test(st));
    if (writes.length >= 2) {
      writes.slice(0, Math.ceil(writes.length / 2)).forEach((st) => {
        executeStatement(st, next, sensors, sketch.pinAliases, netEval);
      });
      return next;
    }
  }

  sketch.loopStatements.forEach((stmt) => {
    if (/\bdelay\s*\(/.test(stmt)) return;
    executeStatement(stmt, next, sensors, sketch.pinAliases, netEval);
  });

  // Update convenient derived outputs if referenced in sketch
  const allCode = sketch.loopStatements.join(' ');
  if (/showDigit/.test(allCode) || /sevenSeg/i.test(allCode)) {
    next.sevenSegDigit = (next.loopTick - 1) % 10;
  }

  return next;
}

/**
 * Executes a single Arduino statement (e.g. "digitalWrite(13, HIGH)") against
 * an immutable copy of the simulation state so interactive command consoles
 * share the exact same interpreter logic as full sketches.
 */
export function executeArduinoCommand(
  statement: string,
  currentState: ArduinoSimState,
  sensors: ArduinoSensors,
  pinAliases: Record<string, string> = {},
  circuit?: ArduinoCircuitRef
): ArduinoSimState {
  const next: ArduinoSimState = {
    ...currentState,
    pins: { ...currentState.pins },
    lcdLines: [currentState.lcdLines[0], currentState.lcdLines[1]],
    lcdCursor: [currentState.lcdCursor[0], currentState.lcdCursor[1]],
    serialLines: [...currentState.serialLines],
    vars: { ...currentState.vars },
    ledBrightness: { ...currentState.ledBrightness }
  };
  const netEval = circuit ? evaluateArduinoCircuit(circuit.components, circuit.wires, next, sensors) : null;
  const cleaned = statement.trim().replace(/;+$/, '');
  if (cleaned) {
    executeStatement(cleaned, next, sensors, pinAliases, netEval);
  }
  return next;
}
