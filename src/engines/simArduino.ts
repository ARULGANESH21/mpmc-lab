// Pure Arduino C/C++ Subset Interpreter & Virtual Circuit State Engine
// Synchronizes Arduino Uno R3 digital/analog/PWM pins, Serial Monitor, Servo,
// DC Motor, LCD 16x2, Buzzer, Ultrasonic, DHT11, and Seven-Segment Display.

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
  dcMotorSpeed: number;   // 0..255
  buzzerActive: boolean;
  buzzerFreq: number;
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
    dcMotorSpeed: 0,
    buzzerActive: false,
    buzzerFreq: 0,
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

function evalExpression(
  exprRaw: string,
  state: ArduinoSimState,
  sensors: ArduinoSensors,
  aliases: Record<string, string>
): number | string {
  const expr = exprRaw.trim();
  if (expr === 'HIGH') return 1;
  if (expr === 'LOW') return 0;
  if (expr === 'true') return 1;
  if (expr === 'false') return 0;
  if (expr.startsWith('"') && expr.endsWith('"')) return expr.slice(1, -1);

  // Sensor & Arduino built-in calls
  const arMatch = expr.match(/^analogRead\s*\(\s*([^)]+)\s*\)$/);
  if (arMatch) {
    const p = resolvePinKey(arMatch[1], state.vars, aliases);
    if (p === 'A1') return sensors.ldr;
    return sensors.pot;
  }
  const drMatch = expr.match(/^digitalRead\s*\(\s*([^)]+)\s*\)$/);
  if (drMatch) {
    return sensors.buttonPressed ? 1 : 0;
  }
  if (/dht\.readTemperature/.test(expr)) return sensors.temperature;
  if (/dht\.readHumidity/.test(expr)) return sensors.humidity;
  if (/pulseIn/.test(expr)) return Math.round(sensors.distanceCm * 58);

  const mapMatch = expr.match(/^map\s*\(([^,]+),([^,]+),([^,]+),([^,]+),([^)]+)\)$/);
  if (mapMatch) {
    const x = Number(evalExpression(mapMatch[1], state, sensors, aliases));
    const inMin = Number(evalExpression(mapMatch[2], state, sensors, aliases));
    const inMax = Number(evalExpression(mapMatch[3], state, sensors, aliases));
    const outMin = Number(evalExpression(mapMatch[4], state, sensors, aliases));
    const outMax = Number(evalExpression(mapMatch[5], state, sensors, aliases));
    return Math.round(((x - inMin) * (outMax - outMin)) / (inMax - inMin || 1) + outMin);
  }

  // Substitute identifiers safely
  let replaced = expr;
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
  aliases: Record<string, string>
) {
  const s = stmt.trim();
  if (!s) return;

  // if (...) { ... } else { ... }
  if (s.startsWith('if')) {
    const condMatch = s.match(/^if\s*\(([^)]+)\)\s*\{([\s\S]*?)\}(?:\s*else\s*\{([\s\S]*?)\})?$/);
    if (condMatch) {
      const cond = Number(evalExpression(condMatch[1], state, sensors, aliases));
      const body = cond ? condMatch[2] : (condMatch[3] ?? '');
      splitTopLevelStatements(body).forEach((inner) => executeStatement(inner, state, sensors, aliases));
      return;
    }
  }

  // Variable declaration/assignment
  const assignMatch = s.match(/^(?:(?:int|float|long|byte|bool|double|unsigned\s+long)\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/);
  if (assignMatch && !s.startsWith('pinMode') && !s.startsWith('digitalWrite')) {
    const name = assignMatch[1];
    state.vars[name] = evalExpression(assignMatch[2], state, sensors, aliases);
    return;
  }

  // pinMode(pin, mode)
  const pmMatch = s.match(/^pinMode\s*\(([^,]+),([^)]+)\)$/);
  if (pmMatch) {
    const p = resolvePinKey(pmMatch[1], state.vars, aliases);
    const mode = pmMatch[2].trim().toUpperCase() as ArduinoPinState['mode'];
    state.pins[p] = { mode, digital: 0, pwm: 0 };
    return;
  }

  // digitalWrite(pin, val)
  const dwMatch = s.match(/^digitalWrite\s*\(([^,]+),([^)]+)\)$/);
  if (dwMatch) {
    const p = resolvePinKey(dwMatch[1], state.vars, aliases);
    const v = Number(evalExpression(dwMatch[2], state, sensors, aliases)) ? 1 : 0;
    state.pins[p] = { mode: 'OUTPUT', digital: v, pwm: v ? 255 : 0 };
    state.ledBrightness[p] = v ? 1 : 0;
    return;
  }

  // analogWrite(pin, val)
  const awMatch = s.match(/^analogWrite\s*\(([^,]+),([^)]+)\)$/);
  if (awMatch) {
    const p = resolvePinKey(awMatch[1], state.vars, aliases);
    const raw = Math.max(0, Math.min(255, Math.round(Number(evalExpression(awMatch[2], state, sensors, aliases)))));
    state.pins[p] = { mode: 'OUTPUT', digital: raw > 0 ? 1 : 0, pwm: raw };
    state.ledBrightness[p] = raw / 255;
    if (p === 'D3' || p === 'D5' || p === 'D6' || p === 'D9' || p === 'D10' || p === 'D11') {
      state.dcMotorSpeed = raw;
    }
    return;
  }

  // tone(pin, freq) / noTone()
  const toneMatch = s.match(/^tone\s*\(([^,]+),([^,)]+)/);
  if (toneMatch) {
    state.buzzerActive = true;
    state.buzzerFreq = Math.round(Number(evalExpression(toneMatch[2], state, sensors, aliases))) || 1000;
    return;
  }
  if (/^noTone\s*\(/.test(s)) {
    state.buzzerActive = false;
    state.buzzerFreq = 0;
    return;
  }

  // Servo write
  const servoMatch = s.match(/\.write\s*\(([^)]+)\)$/);
  if (servoMatch) {
    const deg = Math.max(0, Math.min(180, Math.round(Number(evalExpression(servoMatch[1], state, sensors, aliases)))));
    state.servoAngle = deg;
    return;
  }

  // LCD commands
  if (/lcd\.clear\s*\(/.test(s)) {
    state.lcdLines = ['                ', '                '];
    state.lcdCursor = [0, 0];
    return;
  }
  const lcdCursorMatch = s.match(/lcd\.setCursor\s*\(([^,]+),([^)]+)\)$/);
  if (lcdCursorMatch) {
    const col = Math.max(0, Math.min(15, Math.round(Number(evalExpression(lcdCursorMatch[1], state, sensors, aliases)))));
    const row = Math.max(0, Math.min(1, Math.round(Number(evalExpression(lcdCursorMatch[2], state, sensors, aliases)))));
    state.lcdCursor = [col, row];
    return;
  }
  const lcdPrintMatch = s.match(/lcd\.print\s*\(([^)]+)\)$/);
  if (lcdPrintMatch) {
    const text = String(evalExpression(lcdPrintMatch[1], state, sensors, aliases));
    const [col, row] = state.lcdCursor;
    const base = state.lcdLines[row].padEnd(16, ' ');
    const next = (base.slice(0, col) + text + base.slice(col + text.length)).slice(0, 16);
    state.lcdLines[row] = next.padEnd(16, ' ');
    state.lcdCursor = [Math.min(15, col + text.length), row];
    return;
  }

  // Seven-segment helper showDigit(n)
  const segMatch = s.match(/showDigit\s*\(([^)]+)\)$/);
  if (segMatch) {
    const d = Math.round(Number(evalExpression(segMatch[1], state, sensors, aliases))) % 10;
    state.sevenSegDigit = d;
    return;
  }

  // Serial.print / println
  const serialMatch = s.match(/^Serial\.print(ln)?\s*\(([^)]*)\)$/);
  if (serialMatch) {
    const isLn = Boolean(serialMatch[1]);
    const val = serialMatch[2].trim()
      ? String(evalExpression(serialMatch[2], state, sensors, aliases))
      : '';
    if (state.serialLines.length === 0 || state.serialNeedsNewLine) {
      state.serialLines.push(val);
    } else {
      state.serialLines[state.serialLines.length - 1] += val;
    }
    state.serialNeedsNewLine = isLn;
    if (state.serialLines.length > 40) state.serialLines.shift();
  }
}

export function stepArduinoLoop(
  currentState: ArduinoSimState,
  sketch: CompiledArduinoSketch,
  sensors: ArduinoSensors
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

  // Run setup once on tick 1
  if (next.loopTick === 1) {
    sketch.setupStatements.forEach((stmt) => executeStatement(stmt, next, sensors, sketch.pinAliases));
  }

  // Provide helpful alternating blink & counter phase via tick variable
  next.vars.__tick = next.loopTick;

  // Toggle simple blink/multi-LED loops naturally each tick if code contains delay()
  const hasDelay = sketch.loopStatements.some((st) => /\bdelay\s*\(/.test(st));
  if (hasDelay && next.loopTick % 2 === 0) {
    // Execute the first half of digitalWrite toggles to show visible alternating blink
    const writes = sketch.loopStatements.filter((st) => /^digitalWrite/.test(st));
    if (writes.length >= 2) {
      writes.slice(0, Math.ceil(writes.length / 2)).forEach((st) => {
        executeStatement(st, next, sensors, sketch.pinAliases);
      });
      return next;
    }
  }

  sketch.loopStatements.forEach((stmt) => {
    if (/\bdelay\s*\(/.test(stmt)) return;
    executeStatement(stmt, next, sensors, sketch.pinAliases);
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
  pinAliases: Record<string, string> = {}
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
  const cleaned = statement.trim().replace(/;+$/, '');
  if (cleaned) {
    executeStatement(cleaned, next, sensors, pinAliases);
  }
  return next;
}
