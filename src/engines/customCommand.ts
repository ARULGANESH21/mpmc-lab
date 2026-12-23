// Pure Live Command Runner for Own Projects Studio
// Supports Arduino C/C++ statements + shortcuts, 8051 Assembly + shortcuts,
// and 8086 Assembly + shortcuts directly against the real simulation engines.

import {
  assemble8051,
  hex8051,
  Sim8051State,
  step8051
} from './sim8051';
import {
  assemble8086,
  hex8086,
  Sim8086State,
  step8086
} from './sim8086';
import {
  ArduinoSensors,
  ArduinoSimState,
  executeArduinoCommand
} from './simArduino';
import { ModuleId } from '../types/lab';

export type CommandMetaAction = 'clear' | 'reset' | 'run' | 'step' | 'stop';

export interface CommandResult<TState> {
  nextState: TState;
  output: string;
  ok: boolean;
  metaAction?: CommandMetaAction;
}

function parseNumericToken(raw: string): number | null {
  const s = raw.trim().replace(/^#/, '').toUpperCase();
  if (!s) return null;
  if (/^0X[0-9A-F]+$/.test(s)) return parseInt(s.slice(2), 16);
  if (/^[0-9][0-9A-F]*H$/.test(s)) return parseInt(s.slice(0, -1), 16);
  if (/^0B[01]+$/.test(s)) return parseInt(s.slice(2), 2);
  if (/^[01]+B$/.test(s)) return parseInt(s.slice(0, -1), 2);
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  if (s.length === 3 && s.startsWith("'") && s.endsWith("'")) return s.charCodeAt(1);
  return null;
}

function checkMetaCommand(raw: string, platform: ModuleId): { action?: CommandMetaAction; help?: string; clear?: boolean } | null {
  const low = raw.trim().toLowerCase();
  if (low === 'clear' || low === 'cls') return { action: 'clear', clear: true };
  if (low === 'reset') return { action: 'reset' };
  if (low === 'run') return { action: 'run' };
  if (low === 'step') return { action: 'step' };
  if (low === 'stop' || low === 'halt') return { action: 'stop' };
  if (low === 'help' || low === '?') {
    if (platform === 'arduino') {
      return {
        help: 'Commands: digitalWrite(13, HIGH) | analogWrite(9, 180) | tone(8, 1200) | noTone() | servo.write(120) | lcd.print("HI") | lcd.clear() | showDigit(5) | Serial.println("OK") | led 13 on | motor 200 | servo 45 | buzzer 880 | print Hello | read A0 | status | run | step | stop | reset | clear'
      };
    }
    if (platform === '8051') {
      return {
        help: 'Commands: Any 8051 ASM (MOV A, #25H | ADD A, #10H | MOV P1, #0FH | SETB P1.0 | CPL P1 | MOV SBUF, #\'A\') | Shortcuts: set p1.0 | clr p1.0 | p1 0x55 | a 0x25 | lcd HI | uart OK | seg 7 | motor 90 | status | run | step | stop | reset | clear'
      };
    }
    return {
      help: 'Commands: Any 8086 ASM (MOV AX, 1234H | ADD AX, 0010H | OUT 00H, AL | MOV [0100H], AL | SHL AX, 1) | Shortcuts: ax 1234H | bx 00FFH | out 0 0xAA | led 0x0F | seg CAFE | mem 0100H 55H | status | run | step | stop | reset | clear'
    };
  }
  return null;
}

export function getQuickCommandsForPlatform(platform: ModuleId): { label: string; command: string }[] {
  if (platform === 'arduino') {
    return [
      { label: 'LED 13 ON', command: 'digitalWrite(13, HIGH)' },
      { label: 'LED 13 OFF', command: 'digitalWrite(13, LOW)' },
      { label: 'Motor 200', command: 'motor 200' },
      { label: 'Motor Stop', command: 'motor stop' },
      { label: 'Servo 135°', command: 'servo.write(135)' },
      { label: 'LCD Hi', command: 'lcd.print("MECHATRONICS")' },
      { label: 'Buzzer 1kHz', command: 'tone(8, 1000)' },
      { label: '7-Seg 5', command: 'showDigit(5)' },
      { label: 'Read Pot', command: 'read A0' }
    ];
  }
  if (platform === '8051') {
    return [
      { label: 'MOV A,#25H', command: 'MOV A, #25H' },
      { label: 'ADD A,#10H', command: 'ADD A, #10H' },
      { label: 'P1 = 0FH', command: 'MOV P1, #0FH' },
      { label: 'SETB P1.7', command: 'SETB P1.7' },
      { label: 'CPL P1', command: 'CPL P1' },
      { label: 'LCD HELLO', command: 'lcd HELLO 8051' },
      { label: 'UART A', command: "MOV SBUF, #'A'" },
      { label: '7-Seg 42', command: 'seg 0x42' },
      { label: 'Motor 90°', command: 'motor 90' }
    ];
  }
  return [
    { label: 'MOV AX,1234H', command: 'MOV AX, 1234H' },
    { label: 'ADD AX,0010H', command: 'ADD AX, 0010H' },
    { label: 'OUT 00H,AL', command: 'OUT 00H, AL' },
    { label: 'LED 0xAA', command: 'led 0xAA' },
    { label: 'MOV BX,00FFH', command: 'MOV BX, 00FFH' },
    { label: 'SHL AX,1', command: 'SHL AX, 1' },
    { label: 'MEM 100H=55H', command: 'mem 0100H 55H' },
    { label: '7-Seg CAFE', command: 'seg CAFE' }
  ];
}

export function runArduinoCommand(
  rawInput: string,
  state: ArduinoSimState,
  sensors: ArduinoSensors,
  pinAliases: Record<string, string> = {}
): CommandResult<ArduinoSimState> {
  const input = rawInput.trim();
  if (!input) return { nextState: state, output: '', ok: true };

  const meta = checkMetaCommand(input, 'arduino');
  if (meta) {
    if (meta.help) return { nextState: state, output: meta.help, ok: true };
    return {
      nextState: state,
      output: meta.action === 'clear' ? 'Console cleared.' : `Action: ${meta.action}`,
      ok: true,
      metaAction: meta.action
    };
  }

  const low = input.toLowerCase();
  if (low === 'status') {
    const highPins = Object.entries(state.pins)
      .filter(([, p]) => p.digital === 1 || p.pwm > 0)
      .map(([k, p]) => (p.pwm > 0 && p.pwm < 255 ? `${k}=${p.pwm}` : `${k}:HIGH`));
    return {
      nextState: state,
      output: `HIGH: [${highPins.join(', ') || 'none'}] · Motor=${state.dcMotorSpeed} · Servo=${state.servoAngle}° · Buzzer=${state.buzzerActive ? state.buzzerFreq + 'Hz' : 'OFF'} · 7-Seg=${state.sevenSegDigit >= 0 ? state.sevenSegDigit : 'OFF'}`,
      ok: true
    };
  }

  // Friendly short aliases -> real Arduino statements
  let translated: string | null = null;
  let note = '';

  const ledMatch = input.match(/^led\s+(\d+)\s+(on|off|high|low|1|0)$/i);
  if (ledMatch) {
    const pin = ledMatch[1];
    const on = /^(on|high|1)$/i.test(ledMatch[2]);
    translated = `digitalWrite(${pin}, ${on ? 'HIGH' : 'LOW'})`;
    note = `Pin D${pin} set ${on ? 'HIGH (5V)' : 'LOW (0V)'}`;
  }

  const pwmMatch = input.match(/^pwm\s+(\d+)\s+(\d+)$/i);
  if (!translated && pwmMatch) {
    const pin = pwmMatch[1];
    const duty = Math.max(0, Math.min(255, Number(pwmMatch[2])));
    translated = `analogWrite(${pin}, ${duty})`;
    note = `PWM D${pin} set to ${duty}/255 (${Math.round((duty / 255) * 100)}%)`;
  }

  const motorMatch = input.match(/^motor\s+(stop|off|\d+)$/i);
  if (!translated && motorMatch) {
    const val = /^(stop|off)$/i.test(motorMatch[1]) ? 0 : Math.max(0, Math.min(255, Number(motorMatch[1])));
    translated = `analogWrite(9, ${val})`;
    note = val === 0 ? 'DC Motor stopped (PWM 0)' : `DC Motor speed set to ${val}/255 on D9`;
  }

  const servoMatch = input.match(/^servo\s+(\d+)$/i);
  if (!translated && servoMatch) {
    const deg = Math.max(0, Math.min(180, Number(servoMatch[1])));
    translated = `servo.write(${deg})`;
    note = `Servo rotated to ${deg}°`;
  }

  const buzzMatch = input.match(/^buzzer\s+(off|stop|\d+)$/i);
  if (!translated && buzzMatch) {
    if (/^(off|stop)$/i.test(buzzMatch[1])) {
      translated = 'noTone()';
      note = 'Buzzer turned OFF';
    } else {
      const f = Number(buzzMatch[1]);
      translated = `tone(8, ${f})`;
      note = `Buzzer sounding ${f} Hz on D8`;
    }
  }

  const lcdClearMatch = input.match(/^lcd\s+clear$/i);
  if (!translated && lcdClearMatch) {
    translated = 'lcd.clear()';
    note = 'LCD 16x2 cleared';
  }

  const lcdTextMatch = input.match(/^lcd\s+(.+)$/i);
  if (!translated && lcdTextMatch) {
    const txt = lcdTextMatch[1].trim().replace(/^["']|["']$/g, '');
    const nextCleared = executeArduinoCommand('lcd.clear()', state, sensors, pinAliases);
    const nextPrinted = executeArduinoCommand(`lcd.print("${txt}")`, nextCleared, sensors, pinAliases);
    return { nextState: nextPrinted, output: `LCD ← "${txt.slice(0, 16)}"`, ok: true };
  }

  const digitMatch = input.match(/^(?:digit|seg|7seg)\s+(\d)$/i);
  if (!translated && digitMatch) {
    translated = `showDigit(${digitMatch[1]})`;
    note = `7-Segment display set to ${digitMatch[1]}`;
  }

  const printMatch = input.match(/^print\s+(.+)$/i);
  if (!translated && printMatch) {
    const txt = printMatch[1].trim().replace(/^["']|["']$/g, '');
    translated = `Serial.println("${txt}")`;
    note = `Serial TX: ${txt}`;
  }

  const readMatch = input.match(/^read\s+(a0|a1|pot|ldr|btn|button|temp|hum|dist|distance)$/i);
  if (readMatch) {
    const k = readMatch[1].toLowerCase();
    const map: Record<string, string> = {
      a0: `A0 (Potentiometer) = ${sensors.pot} (${((sensors.pot / 1023) * 5).toFixed(2)} V)`,
      pot: `A0 (Potentiometer) = ${sensors.pot} (${((sensors.pot / 1023) * 5).toFixed(2)} V)`,
      a1: `A1 (LDR) = ${sensors.ldr}`,
      ldr: `A1 (LDR) = ${sensors.ldr}`,
      btn: `Push Button = ${sensors.buttonPressed ? 'PRESSED (HIGH)' : 'RELEASED (LOW)'}`,
      button: `Push Button = ${sensors.buttonPressed ? 'PRESSED (HIGH)' : 'RELEASED (LOW)'}`,
      temp: `DHT11 Temp = ${sensors.temperature} °C`,
      hum: `DHT11 Humidity = ${sensors.humidity}%`,
      dist: `HC-SR04 Distance = ${sensors.distanceCm} cm`,
      distance: `HC-SR04 Distance = ${sensors.distanceCm} cm`
    };
    return { nextState: state, output: map[k], ok: true };
  }

  const stmtToRun = translated ?? input.replace(/;+$/, '');
  const isRecognizedArduinoStmt =
    translated !== null ||
    /^(?:pinMode|digitalWrite|analogWrite|tone|noTone|showDigit|Serial\.print(?:ln)?|lcd\.(?:clear|setCursor|print)|[A-Za-z_]\w*\.write)\s*\(/i.test(stmtToRun) ||
    /^(?:(?:int|float|long|byte|bool|double|unsigned\s+long)\s+)?[A-Za-z_]\w*\s*=/.test(stmtToRun);

  if (!isRecognizedArduinoStmt) {
    return {
      nextState: state,
      output: `Unknown Arduino command: "${input}". Type "help" for examples.`,
      ok: false
    };
  }

  const next = executeArduinoCommand(stmtToRun, state, sensors, pinAliases);
  if (!note) {
    const dw = stmtToRun.match(/^digitalWrite\s*\(([^,]+),([^)]+)\)$/i);
    const aw = stmtToRun.match(/^analogWrite\s*\(([^,]+),([^)]+)\)$/i);
    const sr = stmtToRun.match(/^Serial\.print(?:ln)?\s*\(([^)]*)\)$/i);
    const sv = stmtToRun.match(/\.write\s*\(([^)]+)\)$/i);
    const lc = stmtToRun.match(/^lcd\.print\s*\(([^)]+)\)$/i);
    if (dw) note = `digitalWrite(${dw[1].trim()}, ${dw[2].trim()}) executed`;
    else if (aw) note = `analogWrite(${aw[1].trim()}, ${aw[2].trim()}) executed · Motor=${next.dcMotorSpeed}`;
    else if (sr) note = `Serial TX: ${sr[1].trim().replace(/^["']|["']$/g, '')}`;
    else if (sv) note = `Servo → ${next.servoAngle}°`;
    else if (lc) note = `LCD ← "${next.lcdLines[next.lcdCursor[1]].trim()}"`;
    else note = `Executed: ${stmtToRun}`;
  }

  return { nextState: next, output: note, ok: true };
}

export function run8051Command(
  rawInput: string,
  state: Sim8051State
): CommandResult<Sim8051State> {
  const input = rawInput.trim();
  if (!input) return { nextState: state, output: '', ok: true };

  const meta = checkMetaCommand(input, '8051');
  if (meta) {
    if (meta.help) return { nextState: state, output: meta.help, ok: true };
    return {
      nextState: state,
      output: meta.action === 'clear' ? 'Console cleared.' : `Action: ${meta.action}`,
      ok: true,
      metaAction: meta.action
    };
  }

  const low = input.toLowerCase();
  if (low === 'status') {
    return {
      nextState: state,
      output: `A=${hex8051(state.A)} B=${hex8051(state.B)} DPTR=${hex8051(state.DPTR, 4)} · P0=${hex8051(state.P0)} P1=${hex8051(state.P1)} P2=${hex8051(state.P2)} P3=${hex8051(state.P3)} · SP=${hex8051(state.SP)}`,
      ok: true
    };
  }

  // Friendly shortcuts
  const lcdClear = input.match(/^lcd\s+clear$/i);
  if (lcdClear) {
    return {
      nextState: { ...state, lcdText: ['                ', '                '], lcdCursor: 0 },
      output: 'LCD 16x2 cleared',
      ok: true
    };
  }

  const lcdMsg = input.match(/^lcd\s+(.+)$/i);
  if (lcdMsg) {
    const txt = lcdMsg[1].trim().replace(/^["']|["']$/g, '').slice(0, 16);
    const padded = txt.padEnd(16, ' ');
    return {
      nextState: { ...state, lcdText: [padded, state.lcdText[1]], lcdCursor: txt.length },
      output: `LCD Line 1 ← "${txt}"`,
      ok: true
    };
  }

  const uartMsg = input.match(/^uart\s+(.+)$/i);
  if (uartMsg) {
    const txt = uartMsg[1].trim().replace(/^["']|["']$/g, '');
    const lastCode = txt.length > 0 ? txt.charCodeAt(txt.length - 1) : state.SBUF;
    return {
      nextState: { ...state, SBUF: lastCode & 0xff, TI: true, uartTx: [...state.uartTx, txt] },
      output: `UART TX ← "${txt}"`,
      ok: true
    };
  }

  const segMatch = input.match(/^(?:seg|7seg)\s+(\S+)$/i);
  if (segMatch) {
    const n = parseNumericToken(segMatch[1]);
    if (n === null) return { nextState: state, output: `Invalid value "${segMatch[1]}". Try "seg 0x42" or "seg 7".`, ok: false };
    return {
      nextState: { ...state, sevenSegValue: n & 0xff },
      output: `7-Segment ← ${hex8051(n & 0xff)}`,
      ok: true
    };
  }

  const motorMatch = input.match(/^(?:motor|stepper)\s+(-?\d+)$/i);
  if (motorMatch) {
    const deg = ((Number(motorMatch[1]) % 360) + 360) % 360;
    return {
      nextState: { ...state, stepperAngle: deg, stepperPhase: Math.round(deg / 90) % 4 },
      output: `Motor angle set to ${deg}°`,
      ok: true
    };
  }

  let asmLine = input;
  const setBitMatch = input.match(/^set\s+(p[0-3]\.[0-7])$/i);
  if (setBitMatch) asmLine = `SETB ${setBitMatch[1].toUpperCase()}`;

  const clrBitMatch = input.match(/^clr\s+(p[0-3]\.[0-7])$/i);
  if (clrBitMatch) asmLine = `CLR ${clrBitMatch[1].toUpperCase()}`;

  const regAssign = !input.includes(',') ? input.match(/^(p[0-3]|a|b)\s+(\S+)$/i) : null;
  if (regAssign) {
    const val = parseNumericToken(regAssign[2]);
    if (val === null) return { nextState: state, output: `Invalid numeric value "${regAssign[2]}".`, ok: false };
    const hex = (val & 0xff).toString(16).toUpperCase().padStart(2, '0');
    asmLine = `MOV ${regAssign[1].toUpperCase()}, #0${hex}H`;
  }

  const program = assemble8051(asmLine);
  if (program.errors.length > 0 || program.instructions.length === 0) {
    return {
      nextState: state,
      output: program.errors[0]?.message || `Could not parse 8051 instruction: "${input}". Type "help" for syntax.`,
      ok: false
    };
  }

  const knownOpcodes = new Set([
    'MOV', 'MOVC', 'MOVX', 'ADD', 'ADDC', 'SUBB', 'INC', 'DEC', 'MUL', 'DIV',
    'ANL', 'ORL', 'XRL', 'CLR', 'CPL', 'SETB', 'RL', 'RLC', 'RR', 'RRC', 'SWAP',
    'DA', 'PUSH', 'POP', 'XCH', 'NOP'
  ]);
  const mnemonic = program.instructions[0].mnemonic;
  if (!knownOpcodes.has(mnemonic)) {
    return {
      nextState: state,
      output: `Use the Program Editor for multi-line flow control ("${mnemonic}"). Single-line console supports MOV, ADD, SUBB, MUL, DIV, ANL, ORL, XRL, SETB, CLR, CPL, INC, DEC, RL, RR, SWAP, PUSH, POP.`,
      ok: false
    };
  }

  const temp: Sim8051State = {
    ...state,
    halted: false,
    PC: program.instructions[0].address
  };
  const stepped = step8051(temp, program);
  // Also sync 7-segment display when writing P0 directly in interactive mode
  if (/^MOV\s+P0\b/i.test(asmLine)) {
    stepped.sevenSegValue = stepped.P0;
  }
  const finalState: Sim8051State = {
    ...stepped,
    halted: false,
    PC: state.PC
  };
  const lastLog = stepped.logs[stepped.logs.length - 1];
  const detail = lastLog?.detail || `${mnemonic} executed`;
  return {
    nextState: finalState,
    output: `${detail}  |  A=${hex8051(finalState.A)} P0=${hex8051(finalState.P0)} P1=${hex8051(finalState.P1)} P2=${hex8051(finalState.P2)}`,
    ok: true
  };
}

export function run8086Command(
  rawInput: string,
  state: Sim8086State
): CommandResult<Sim8086State> {
  const input = rawInput.trim();
  if (!input) return { nextState: state, output: '', ok: true };

  const meta = checkMetaCommand(input, '8086');
  if (meta) {
    if (meta.help) return { nextState: state, output: meta.help, ok: true };
    return {
      nextState: state,
      output: meta.action === 'clear' ? 'Console cleared.' : `Action: ${meta.action}`,
      ok: true,
      metaAction: meta.action
    };
  }

  const low = input.toLowerCase();
  if (low === 'status') {
    const p0 = state.ports[0x00] ?? 0;
    const p2 = state.ports[0x02] ?? 0;
    return {
      nextState: state,
      output: `AX=${hex8086(state.AX)} BX=${hex8086(state.BX)} CX=${hex8086(state.CX)} DX=${hex8086(state.DX)} · PORT00=${hex8086(p0, 2)} PORT02=${hex8086(p2, 2)} · 7-Seg=${state.sevenSegHex}`,
      ok: true
    };
  }

  // Friendly shortcuts
  const ledMatch = input.match(/^led\s+(\S+)$/i);
  if (ledMatch) {
    const val = parseNumericToken(ledMatch[1]);
    if (val === null) return { nextState: state, output: `Invalid value "${ledMatch[1]}". Try "led 0xAA".`, ok: false };
    const byte = val & 0xff;
    return {
      nextState: {
        ...state,
        ioLeds: byte,
        ports: { ...state.ports, 0: byte },
        activeBus: 'IO'
      },
      output: `PORT 00H / I/O LEDs ← ${hex8086(byte, 2)} (bin ${byte.toString(2).padStart(8, '0')})`,
      ok: true
    };
  }

  const segMatch = input.match(/^(?:seg|7seg)\s+([0-9a-f]{1,4})h?$/i);
  if (segMatch) {
    const hex = segMatch[1].toUpperCase().padStart(4, '0');
    return {
      nextState: { ...state, sevenSegHex: hex },
      output: `Quad 7-Segment Display ← ${hex}`,
      ok: true
    };
  }

  const memMatch = input.match(/^mem\s+(\S+)\s+(\S+)$/i);
  if (memMatch) {
    const addr = parseNumericToken(memMatch[1]);
    const val = parseNumericToken(memMatch[2]);
    if (addr === null || val === null) {
      return { nextState: state, output: 'Usage: mem <addr> <byte>, e.g. "mem 0100H 55H".', ok: false };
    }
    const nextMem = [...state.memory];
    nextMem[addr & 0x0fff] = val & 0xff;
    return {
      nextState: { ...state, memory: nextMem, activeBus: 'DATA' },
      output: `DS:[${hex8086(addr & 0x0fff)}] ← ${hex8086(val & 0xff, 2)}`,
      ok: true
    };
  }

  let asmLine = input;
  const regShortcut = !input.includes(',') ? input.match(/^(ax|bx|cx|dx|al|ah|bl|bh|cl|ch|dl|dh|si|di)\s+(\S+)$/i) : null;
  if (regShortcut) {
    const val = parseNumericToken(regShortcut[2]);
    if (val === null) return { nextState: state, output: `Invalid value "${regShortcut[2]}".`, ok: false };
    const reg = regShortcut[1].toUpperCase();
    const is8 = /^[ABCD][LH]$/.test(reg);
    const hex = (val & (is8 ? 0xff : 0xffff)).toString(16).toUpperCase().padStart(is8 ? 2 : 4, '0');
    asmLine = `MOV ${reg}, 0${hex}H`;
  }

  const outShortcut = !input.includes(',') ? input.match(/^out\s+(\S+)\s+(\S+)$/i) : null;
  if (outShortcut) {
    const port = parseNumericToken(outShortcut[1]);
    const val = parseNumericToken(outShortcut[2]);
    if (port === null || val === null) return { nextState: state, output: 'Usage: out <port> <value>, e.g. "out 0 0xAA".', ok: false };
    const bPort = port & 0xff;
    const bVal = val & 0xff;
    return {
      nextState: {
        ...state,
        ports: { ...state.ports, [bPort]: bVal },
        ioLeds: bPort === 0 ? bVal : state.ioLeds,
        activeBus: 'IO'
      },
      output: `OUT ${hex8086(bPort, 2)}, ${hex8086(bVal, 2)} (bin ${bVal.toString(2).padStart(8, '0')})`,
      ok: true
    };
  }

  const program = assemble8086(asmLine);
  if (program.errors.length > 0 || program.instructions.length === 0) {
    return {
      nextState: state,
      output: program.errors[0]?.message || `Could not parse 8086 instruction: "${input}". Type "help" for syntax.`,
      ok: false
    };
  }

  const knownOpcodes = new Set([
    'MOV', 'LEA', 'XCHG', 'ADD', 'ADC', 'SUB', 'SBB', 'INC', 'DEC', 'MUL', 'IMUL',
    'DIV', 'CMP', 'AND', 'OR', 'XOR', 'SHL', 'SHR', 'PUSH', 'POP', 'CLD', 'STD',
    'CLC', 'STC', 'OUT', 'IN', 'NOP'
  ]);
  const mnemonic = program.instructions[0].mnemonic;
  if (!knownOpcodes.has(mnemonic)) {
    return {
      nextState: state,
      output: `Use the Program Editor for flow control ("${mnemonic}"). Single-line console supports MOV, ADD, SUB, MUL, DIV, AND, OR, XOR, SHL, SHR, INC, DEC, OUT, IN, PUSH, POP.`,
      ok: false
    };
  }

  const temp: Sim8086State = {
    ...state,
    halted: false,
    IP: program.instructions[0].offset
  };
  const stepped = step8086(temp, program);
  const finalState: Sim8086State = {
    ...stepped,
    halted: false,
    IP: state.IP,
    sevenSegHex: (stepped.AX & 0xffff).toString(16).toUpperCase().padStart(4, '0')
  };
  const lastLog = stepped.logs[stepped.logs.length - 1];
  const detail = lastLog?.detail || `${mnemonic} executed`;
  return {
    nextState: finalState,
    output: `${detail}  |  AX=${hex8086(finalState.AX)} BX=${hex8086(finalState.BX)} PORT00=${hex8086(finalState.ports[0] ?? 0, 2)}`,
    ok: true
  };
}
