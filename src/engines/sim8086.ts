// Pure Intel 8086 Microprocessor Assembler & Step-by-Step Execution Engine

export interface Sim8086Instruction {
  index: number;
  lineNumber: number;
  offset: number;
  raw: string;
  label?: string;
  mnemonic: string;
  operands: string[];
  bytes: number;
}

export interface Sim8086LogEntry {
  step: number;
  ip: number;
  instruction: string;
  detail: string;
}

export interface Sim8086Flags {
  OF: boolean;
  DF: boolean;
  IF: boolean;
  TF: boolean;
  SF: boolean;
  ZF: boolean;
  AF: boolean;
  PF: boolean;
  CF: boolean;
}

export interface Sim8086State {
  AX: number;
  BX: number;
  CX: number;
  DX: number;
  SI: number;
  DI: number;
  SP: number;
  BP: number;
  CS: number;
  DS: number;
  SS: number;
  ES: number;
  IP: number;
  flags: Sim8086Flags;
  memory: number[]; // 4096-byte data/stack segment simulation
  ports: Record<number, number>;
  activeBus: 'IDLE' | 'ADDRESS' | 'DATA' | 'CONTROL' | 'IO';
  halted: boolean;
  activeLine: number | null;
  stepCount: number;
  logs: Sim8086LogEntry[];
  outputSummary: string;
  sevenSegHex: string;
  ioLeds: number;
}

export interface Asm8086Program {
  instructions: Sim8086Instruction[];
  labels: Record<string, number>;
  dataSymbols: Record<string, number>;
  initMemory: Record<number, number>;
  errors: { line: number; message: string }[];
}

export function hex8086(val: number, width = 4): string {
  const mask = width === 2 ? 0xff : 0xffff;
  return `${(val & mask).toString(16).toUpperCase().padStart(width, '0')}H`;
}

export function get8086ByteRegs(state: Sim8086State) {
  return {
    AH: (state.AX >> 8) & 0xff,
    AL: state.AX & 0xff,
    BH: (state.BX >> 8) & 0xff,
    BL: state.BX & 0xff,
    CH: (state.CX >> 8) & 0xff,
    CL: state.CX & 0xff,
    DH: (state.DX >> 8) & 0xff,
    DL: state.DX & 0xff
  };
}

export function createInitial8086State(): Sim8086State {
  return {
    AX: 0,
    BX: 0,
    CX: 0,
    DX: 0,
    SI: 0,
    DI: 0,
    SP: 0x0ffe,
    BP: 0,
    CS: 0x1000,
    DS: 0x2000,
    SS: 0x3000,
    ES: 0x4000,
    IP: 0,
    flags: { OF: false, DF: false, IF: true, TF: false, SF: false, ZF: false, AF: false, PF: false, CF: false },
    memory: new Array(4096).fill(0),
    ports: { 0x00: 0, 0x02: 0 },
    activeBus: 'IDLE',
    halted: false,
    activeLine: null,
    stepCount: 0,
    logs: [],
    outputSummary: 'Processor reset. Ready to assemble and execute.',
    sevenSegHex: '0000',
    ioLeds: 0
  };
}

function parseImm(raw: string, symbols: Record<string, number> = {}): number | null {
  const s = raw.trim().toUpperCase();
  if (!s) return null;
  if (s in symbols) return symbols[s];
  if (s.startsWith("'") && s.endsWith("'") && s.length === 3) return raw.trim().charCodeAt(1);
  if (/^0X[0-9A-F]+$/.test(s)) return parseInt(s.slice(2), 16);
  if (/^[0-9][0-9A-F]*H$/.test(s)) return parseInt(s.slice(0, -1), 16);
  if (/^[01]+B$/.test(s)) return parseInt(s.slice(0, -1), 2);
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  return null;
}

function splitOps(str: string): string[] {
  const res: string[] = [];
  let cur = '';
  let quote = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "'" || ch === '"') {
      quote = !quote;
      cur += ch;
    } else if (ch === ',' && !quote) {
      if (cur.trim()) res.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) res.push(cur.trim());
  return res;
}

const VALID_8086_OPS = new Set([
  'MOV', 'LEA', 'XCHG', 'ADD', 'ADC', 'SUB', 'SBB', 'INC', 'DEC',
  'MUL', 'IMUL', 'DIV', 'CMP', 'NEG', 'AND', 'OR', 'XOR', 'NOT',
  'SHL', 'SHR', 'ROL', 'ROR', 'PUSH', 'POP', 'LOOP',
  'JMP', 'JZ', 'JE', 'JNZ', 'JNE', 'JC', 'JB', 'JNC', 'JAE', 'JA', 'JBE', 'JG', 'JL',
  'CALL', 'RET', 'MOVSB', 'MOVSW', 'CMPSB', 'SCASB', 'LODSB', 'STOSB',
  'REP', 'CLD', 'STD', 'CLC', 'STC', 'DAA', 'IN', 'OUT', 'HLT', 'NOP', 'INT'
]);

export function assemble8086(source: string): Asm8086Program {
  const lines = source.split(/\r?\n/);
  const instructions: Sim8086Instruction[] = [];
  const labels: Record<string, number> = {};
  const dataSymbols: Record<string, number> = {};
  const initMemory: Record<number, number> = {};
  const errors: { line: number; message: string }[] = [];

  let offset = 0;
  let dataPtr = 0x0100;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    let clean = rawLine.replace(/;.*$/, '').trim();
    if (!clean) return;

    // Ignore segment/assume/model boilerplate directives cleanly
    if (/^(ASSUME|SEGMENT|ENDS|END\b|\.MODEL|\.DATA|\.CODE|\.STACK)/i.test(clean)) {
      return;
    }

    // Handle ORG
    const orgMatch = clean.match(/^ORG\s+(.+)$/i);
    if (orgMatch) {
      const val = parseImm(orgMatch[1]);
      if (val !== null) offset = val & 0xfff;
      return;
    }

    // Handle DB / DW declarations like: ARR DB 12H, 45H, 09H
    const dataMatch = clean.match(/^([A-Za-z_]\w*)\s+(DB|DW)\s+(.+)$/i);
    if (dataMatch) {
      const sym = dataMatch[1].toUpperCase();
      const kind = dataMatch[2].toUpperCase();
      const vals = splitOps(dataMatch[3]);
      dataSymbols[sym] = dataPtr;
      for (const item of vals) {
        if ((item.startsWith('"') && item.endsWith('"')) || (item.startsWith("'") && item.endsWith("'") && item.length > 3)) {
          const text = item.slice(1, -1);
          for (let c = 0; c < text.length; c++) {
            initMemory[dataPtr++] = text.charCodeAt(c) & 0xff;
          }
        } else {
          const n = parseImm(item);
          if (n === null) {
            errors.push({ line: lineNum, message: `Invalid ${kind} value: ${item}` });
          } else if (kind === 'DB') {
            initMemory[dataPtr++] = n & 0xff;
          } else {
            initMemory[dataPtr++] = n & 0xff;
            initMemory[dataPtr++] = (n >> 8) & 0xff;
          }
        }
      }
      return;
    }

    let label: string | undefined;
    const colonIdx = clean.indexOf(':');
    if (colonIdx > 0) {
      label = clean.slice(0, colonIdx).trim().toUpperCase();
      clean = clean.slice(colonIdx + 1).trim();
    }
    if (!clean) {
      if (label) labels[label] = instructions.length;
      return;
    }

    // Handle REP MOVSB etc.
    const parts = clean.match(/^([A-Za-z_]\w*)(?:\s+(.*))?$/);
    if (!parts) {
      errors.push({ line: lineNum, message: `Syntax error: "${clean}"` });
      return;
    }

    const mnemonic = parts[1].toUpperCase();
    const operands = parts[2] ? splitOps(parts[2]) : [];

    if (!VALID_8086_OPS.has(mnemonic)) {
      errors.push({ line: lineNum, message: `Unsupported 8086 mnemonic: ${mnemonic}` });
      return;
    }

    if (label) labels[label] = instructions.length;
    const bytes = mnemonic === 'NOP' || mnemonic === 'HLT' ? 1 : operands.length >= 2 ? 3 : 2;
    instructions.push({
      index: instructions.length,
      lineNumber: lineNum,
      offset,
      raw: clean,
      label,
      mnemonic,
      operands,
      bytes
    });
    offset += bytes;
  });

  return { instructions, labels, dataSymbols, initMemory, errors };
}

function parityEven(val: number): boolean {
  let v = val & 0xff;
  let ones = 0;
  while (v) {
    ones += v & 1;
    v >>= 1;
  }
  return (ones % 2) === 0;
}

function is8BitReg(token: string): boolean {
  return /^(AH|AL|BH|BL|CH|CL|DH|DL)$/.test(token.toUpperCase());
}

function is16BitReg(token: string): boolean {
  return /^(AX|BX|CX|DX|SI|DI|SP|BP|CS|DS|SS|ES)$/.test(token.toUpperCase());
}

function resolveMemAddress(state: Sim8086State, exprRaw: string, program: Asm8086Program): number {
  const inner = exprRaw.trim().replace(/^\[|\]$/g, '').toUpperCase();
  const terms = inner.split('+').map((t) => t.trim());
  let addr = 0;
  for (const t of terms) {
    if (t === 'BX') addr += state.BX;
    else if (t === 'SI') addr += state.SI;
    else if (t === 'DI') addr += state.DI;
    else if (t === 'BP') addr += state.BP;
    else if (t in program.dataSymbols) addr += program.dataSymbols[t];
    else {
      const n = parseImm(t);
      if (n !== null) addr += n;
    }
  }
  return addr & 0x0fff;
}

function readOperand(state: Sim8086State, raw: string, program: Asm8086Program, width: 8 | 16 = 16): number {
  const t = raw.trim().replace(/^(BYTE|WORD)\s+PTR\s+/i, '').toUpperCase();
  if (t.startsWith('[') && t.endsWith(']')) {
    const addr = resolveMemAddress(state, t, program);
    if (width === 8) return state.memory[addr] & 0xff;
    return (state.memory[addr] & 0xff) | ((state.memory[(addr + 1) & 0xfff] & 0xff) << 8);
  }
  switch (t) {
    case 'AX': return state.AX;
    case 'BX': return state.BX;
    case 'CX': return state.CX;
    case 'DX': return state.DX;
    case 'AH': return (state.AX >> 8) & 0xff;
    case 'AL': return state.AX & 0xff;
    case 'BH': return (state.BX >> 8) & 0xff;
    case 'BL': return state.BX & 0xff;
    case 'CH': return (state.CX >> 8) & 0xff;
    case 'CL': return state.CX & 0xff;
    case 'DH': return (state.DX >> 8) & 0xff;
    case 'DL': return state.DX & 0xff;
    case 'SI': return state.SI;
    case 'DI': return state.DI;
    case 'SP': return state.SP;
    case 'BP': return state.BP;
    case 'CS': return state.CS;
    case 'DS': return state.DS;
    case 'SS': return state.SS;
    case 'ES': return state.ES;
    default: {
      if (t in program.dataSymbols) return program.dataSymbols[t];
      const n = parseImm(t, program.dataSymbols);
      return n !== null ? n : 0;
    }
  }
}

function writeOperand(state: Sim8086State, raw: string, value: number, program: Asm8086Program, width: 8 | 16 = 16) {
  const t = raw.trim().replace(/^(BYTE|WORD)\s+PTR\s+/i, '').toUpperCase();
  if (t.startsWith('[') && t.endsWith(']')) {
    const addr = resolveMemAddress(state, t, program);
    if (width === 8) {
      state.memory[addr] = value & 0xff;
    } else {
      state.memory[addr] = value & 0xff;
      state.memory[(addr + 1) & 0xfff] = (value >> 8) & 0xff;
    }
    state.activeBus = 'DATA';
    return;
  }
  switch (t) {
    case 'AX': state.AX = value & 0xffff; break;
    case 'BX': state.BX = value & 0xffff; break;
    case 'CX': state.CX = value & 0xffff; break;
    case 'DX': state.DX = value & 0xffff; break;
    case 'AH': state.AX = (state.AX & 0x00ff) | ((value & 0xff) << 8); break;
    case 'AL': state.AX = (state.AX & 0xff00) | (value & 0xff); break;
    case 'BH': state.BX = (state.BX & 0x00ff) | ((value & 0xff) << 8); break;
    case 'BL': state.BX = (state.BX & 0xff00) | (value & 0xff); break;
    case 'CH': state.CX = (state.CX & 0x00ff) | ((value & 0xff) << 8); break;
    case 'CL': state.CX = (state.CX & 0xff00) | (value & 0xff); break;
    case 'DH': state.DX = (state.DX & 0x00ff) | ((value & 0xff) << 8); break;
    case 'DL': state.DX = (state.DX & 0xff00) | (value & 0xff); break;
    case 'SI': state.SI = value & 0xffff; break;
    case 'DI': state.DI = value & 0xffff; break;
    case 'SP': state.SP = value & 0xffff; break;
    case 'BP': state.BP = value & 0xffff; break;
    case 'CS': state.CS = value & 0xffff; break;
    case 'DS': state.DS = value & 0xffff; break;
    case 'SS': state.SS = value & 0xffff; break;
    case 'ES': state.ES = value & 0xffff; break;
  }
}

function opWidth(dst: string, src?: string): 8 | 16 {
  if (/BYTE\s+PTR/i.test(dst) || (src && /BYTE\s+PTR/i.test(src))) return 8;
  if (/WORD\s+PTR/i.test(dst) || (src && /WORD\s+PTR/i.test(src))) return 16;
  if (is8BitReg(dst) || (src && is8BitReg(src))) return 8;
  if (is16BitReg(dst) || (src && is16BitReg(src))) return 16;
  return 16;
}

function updateArithFlags(state: Sim8086State, res: number, width: 8 | 16, cf: boolean, of: boolean) {
  const mask = width === 8 ? 0xff : 0xffff;
  const signBit = width === 8 ? 0x80 : 0x8000;
  const masked = res & mask;
  state.flags.ZF = masked === 0;
  state.flags.SF = (masked & signBit) !== 0;
  state.flags.PF = parityEven(masked);
  state.flags.CF = cf;
  state.flags.OF = of;
}

export function load8086Memory(state: Sim8086State, program: Asm8086Program): Sim8086State {
  const memory = [...state.memory];
  for (const [k, v] of Object.entries(program.initMemory)) {
    memory[Number(k) & 0xfff] = v & 0xff;
  }
  return { ...state, memory };
}

export function step8086(currentState: Sim8086State, program: Asm8086Program): Sim8086State {
  const state: Sim8086State = {
    ...currentState,
    flags: { ...currentState.flags },
    memory: [...currentState.memory],
    ports: { ...currentState.ports },
    logs: [...currentState.logs]
  };

  if (state.halted) return state;

  let insIdx = program.instructions.findIndex((i) => i.offset === state.IP);
  if (insIdx === -1 && state.stepCount === 0 && program.instructions.length > 0) {
    insIdx = 0;
    state.IP = program.instructions[0].offset;
  }
  const ins = insIdx >= 0 ? program.instructions[insIdx] : null;
  if (!ins) {
    state.halted = true;
    state.activeBus = 'IDLE';
    state.outputSummary = `Done · AX=${hex8086(state.AX)} BX=${hex8086(state.BX)} CX=${hex8086(state.CX)}`;
    return state;
  }

  state.activeLine = ins.lineNumber;
  const op = ins.mnemonic;
  const ops = ins.operands;
  let nextIdx = insIdx + 1;
  let jumped = false;
  let detail = '';

  const jumpTo = (label: string) => {
    const key = label.trim().toUpperCase();
    if (key in program.labels) {
      nextIdx = program.labels[key];
      jumped = true;
      state.activeBus = 'ADDRESS';
      return true;
    }
    return false;
  };

  switch (op) {
    case 'NOP':
      state.activeBus = 'IDLE';
      detail = 'No operation';
      break;

    case 'HLT':
      state.halted = true;
      state.activeBus = 'CONTROL';
      detail = 'CPU Halted';
      break;

    case 'INT':
      if (/21H/i.test(ops[0] ?? '')) {
        state.halted = true;
        state.activeBus = 'CONTROL';
        detail = 'INT 21H program terminate';
      }
      break;

    case 'MOV': {
      const w = opWidth(ops[0], ops[1]);
      const val = readOperand(state, ops[1], program, w);
      writeOperand(state, ops[0], val, program, w);
      state.activeBus = ops[0].includes('[') || ops[1].includes('[') ? 'DATA' : 'ADDRESS';
      detail = `${ops[0].toUpperCase()} ← ${hex8086(val, w === 8 ? 2 : 4)}`;
      break;
    }

    case 'LEA': {
      const addr = resolveMemAddress(state, ops[1], program);
      writeOperand(state, ops[0], addr, program, 16);
      state.activeBus = 'ADDRESS';
      detail = `${ops[0].toUpperCase()} ← offset ${hex8086(addr)}`;
      break;
    }

    case 'XCHG': {
      const w = opWidth(ops[0], ops[1]);
      const a = readOperand(state, ops[0], program, w);
      const b = readOperand(state, ops[1], program, w);
      writeOperand(state, ops[0], b, program, w);
      writeOperand(state, ops[1], a, program, w);
      detail = `Swapped ${ops[0].toUpperCase()} ↔ ${ops[1].toUpperCase()}`;
      break;
    }

    case 'ADD':
    case 'ADC': {
      const w = opWidth(ops[0], ops[1]);
      const a = readOperand(state, ops[0], program, w);
      const b = readOperand(state, ops[1], program, w);
      const c = op === 'ADC' && state.flags.CF ? 1 : 0;
      const sum = a + b + c;
      const mask = w === 8 ? 0xff : 0xffff;
      const sBit = w === 8 ? 0x80 : 0x8000;
      const res = sum & mask;
      const cf = sum > mask;
      const of = ((a ^ res) & (b ^ res) & sBit) !== 0;
      state.flags.AF = ((a & 0xf) + (b & 0xf) + c) > 0xf;
      updateArithFlags(state, res, w, cf, of);
      writeOperand(state, ops[0], res, program, w);
      detail = `${ops[0].toUpperCase()} ← ${hex8086(res, w === 8 ? 2 : 4)} (CF=${cf ? 1 : 0})`;
      break;
    }

    case 'SUB':
    case 'SBB': {
      const w = opWidth(ops[0], ops[1]);
      const a = readOperand(state, ops[0], program, w);
      const b = readOperand(state, ops[1], program, w);
      const c = op === 'SBB' && state.flags.CF ? 1 : 0;
      const diff = a - b - c;
      const mask = w === 8 ? 0xff : 0xffff;
      const res = diff & mask;
      const cf = diff < 0;
      state.flags.AF = ((a & 0xf) - (b & 0xf) - c) < 0;
      updateArithFlags(state, res, w, cf, false);
      writeOperand(state, ops[0], res, program, w);
      detail = `${ops[0].toUpperCase()} ← ${hex8086(res, w === 8 ? 2 : 4)} (CF=${cf ? 1 : 0})`;
      break;
    }

    case 'CMP': {
      const w = opWidth(ops[0], ops[1]);
      const a = readOperand(state, ops[0], program, w);
      const b = readOperand(state, ops[1], program, w);
      const diff = a - b;
      const mask = w === 8 ? 0xff : 0xffff;
      updateArithFlags(state, diff & mask, w, diff < 0, false);
      detail = `CMP ${hex8086(a, w === 8 ? 2 : 4)}, ${hex8086(b, w === 8 ? 2 : 4)} → ZF=${state.flags.ZF ? 1 : 0} CF=${state.flags.CF ? 1 : 0}`;
      break;
    }

    case 'INC': {
      const w = opWidth(ops[0]);
      const v = readOperand(state, ops[0], program, w) + 1;
      const mask = w === 8 ? 0xff : 0xffff;
      updateArithFlags(state, v & mask, w, state.flags.CF, false);
      writeOperand(state, ops[0], v, program, w);
      detail = `${ops[0].toUpperCase()} ← ${hex8086(v & mask, w === 8 ? 2 : 4)}`;
      break;
    }

    case 'DEC': {
      const w = opWidth(ops[0]);
      const v = readOperand(state, ops[0], program, w) - 1;
      const mask = w === 8 ? 0xff : 0xffff;
      updateArithFlags(state, v & mask, w, state.flags.CF, false);
      writeOperand(state, ops[0], v, program, w);
      detail = `${ops[0].toUpperCase()} ← ${hex8086(v & mask, w === 8 ? 2 : 4)}`;
      break;
    }

    case 'MUL': {
      const w = opWidth(ops[0]);
      const m = readOperand(state, ops[0], program, w);
      if (w === 8) {
        const prod = (state.AX & 0xff) * (m & 0xff);
        state.AX = prod & 0xffff;
        state.flags.CF = state.flags.OF = ((prod >> 8) & 0xff) !== 0;
        detail = `AX ← AL × ${hex8086(m, 2)} = ${hex8086(state.AX)}`;
      } else {
        const prod = (state.AX & 0xffff) * (m & 0xffff);
        state.AX = prod & 0xffff;
        state.DX = Math.floor(prod / 65536) & 0xffff;
        state.flags.CF = state.flags.OF = state.DX !== 0;
        detail = `DX:AX ← ${hex8086(state.DX)}:${hex8086(state.AX)}`;
      }
      break;
    }

    case 'DIV': {
      const w = opWidth(ops[0]);
      const d = readOperand(state, ops[0], program, w);
      if (d === 0) {
        state.halted = true;
        detail = 'Divide by zero exception';
      } else if (w === 8) {
        const q = Math.floor(state.AX / d) & 0xff;
        const r = (state.AX % d) & 0xff;
        state.AX = (r << 8) | q;
        detail = `AL=${hex8086(q, 2)} (Q), AH=${hex8086(r, 2)} (R)`;
      } else {
        const dividend = state.DX * 65536 + state.AX;
        state.AX = Math.floor(dividend / d) & 0xffff;
        state.DX = (dividend % d) & 0xffff;
        detail = `AX=${hex8086(state.AX)} (Q), DX=${hex8086(state.DX)} (R)`;
      }
      break;
    }

    case 'AND':
    case 'OR':
    case 'XOR': {
      const w = opWidth(ops[0], ops[1]);
      const a = readOperand(state, ops[0], program, w);
      const b = readOperand(state, ops[1], program, w);
      const res = op === 'AND' ? a & b : op === 'OR' ? a | b : a ^ b;
      updateArithFlags(state, res, w, false, false);
      writeOperand(state, ops[0], res, program, w);
      detail = `${ops[0].toUpperCase()} ← ${hex8086(res, w === 8 ? 2 : 4)}`;
      break;
    }

    case 'SHL': {
      const w = opWidth(ops[0]);
      const count = ops[1] ? readOperand(state, ops[1], program, 8) : 1;
      const val = readOperand(state, ops[0], program, w) << count;
      writeOperand(state, ops[0], val, program, w);
      detail = `${ops[0].toUpperCase()} << ${count} = ${hex8086(val, w === 8 ? 2 : 4)}`;
      break;
    }

    case 'SHR': {
      const w = opWidth(ops[0]);
      const count = ops[1] ? readOperand(state, ops[1], program, 8) : 1;
      const val = readOperand(state, ops[0], program, w) >>> count;
      writeOperand(state, ops[0], val, program, w);
      detail = `${ops[0].toUpperCase()} >> ${count} = ${hex8086(val, w === 8 ? 2 : 4)}`;
      break;
    }

    case 'PUSH': {
      const val = readOperand(state, ops[0], program, 16);
      state.SP = (state.SP - 2) & 0xfff;
      state.memory[state.SP] = val & 0xff;
      state.memory[(state.SP + 1) & 0xfff] = (val >> 8) & 0xff;
      detail = `PUSH ${hex8086(val)} → SP=${hex8086(state.SP)}`;
      break;
    }

    case 'POP': {
      const val = (state.memory[state.SP & 0xfff] & 0xff) | ((state.memory[(state.SP + 1) & 0xfff] & 0xff) << 8);
      state.SP = (state.SP + 2) & 0xfff;
      writeOperand(state, ops[0], val, program, 16);
      detail = `POP ${ops[0].toUpperCase()} ← ${hex8086(val)}`;
      break;
    }

    case 'REP': {
      const inner = (ops[0] ?? 'MOVSB').toUpperCase();
      let moved = 0;
      while (state.CX > 0 && moved < 64) {
        if (inner === 'MOVSB') {
          state.memory[state.DI & 0xfff] = state.memory[state.SI & 0xfff];
          const step = state.flags.DF ? -1 : 1;
          state.SI = (state.SI + step) & 0xfff;
          state.DI = (state.DI + step) & 0xfff;
        }
        state.CX -= 1;
        moved += 1;
      }
      state.activeBus = 'DATA';
      detail = `REP ${inner}: transferred ${moved} bytes`;
      break;
    }

    case 'MOVSB': {
      state.memory[state.DI & 0xfff] = state.memory[state.SI & 0xfff];
      const step = state.flags.DF ? -1 : 1;
      state.SI = (state.SI + step) & 0xfff;
      state.DI = (state.DI + step) & 0xfff;
      state.activeBus = 'DATA';
      detail = `MOVSB → SI=${hex8086(state.SI)}, DI=${hex8086(state.DI)}`;
      break;
    }

    case 'CLD': state.flags.DF = false; detail = 'DF=0 (auto-increment)'; break;
    case 'STD': state.flags.DF = true; detail = 'DF=1 (auto-decrement)'; break;
    case 'CLC': state.flags.CF = false; detail = 'CF=0'; break;
    case 'STC': state.flags.CF = true; detail = 'CF=1'; break;

    case 'LOOP':
      state.CX = (state.CX - 1) & 0xffff;
      if (state.CX !== 0 && jumpTo(ops[0])) detail = `CX=${hex8086(state.CX)} → loop ${ops[0]}`;
      else detail = 'CX=0 (loop exit)';
      break;

    case 'JMP':
      if (jumpTo(ops[0])) detail = `JMP ${ops[0]}`;
      break;
    case 'JZ':
    case 'JE':
      if (state.flags.ZF && jumpTo(ops[0])) detail = `ZF=1 → jump ${ops[0]}`;
      else detail = 'ZF=0 (no jump)';
      break;
    case 'JNZ':
    case 'JNE':
      if (!state.flags.ZF && jumpTo(ops[0])) detail = `ZF=0 → jump ${ops[0]}`;
      else detail = 'ZF=1 (no jump)';
      break;
    case 'JC':
    case 'JB':
      if (state.flags.CF && jumpTo(ops[0])) detail = `CF=1 → jump ${ops[0]}`;
      else detail = 'CF=0 (no jump)';
      break;
    case 'JNC':
    case 'JAE':
      if (!state.flags.CF && jumpTo(ops[0])) detail = `CF=0 → jump ${ops[0]}`;
      else detail = 'CF=1 (no jump)';
      break;
    case 'JA':
      if (!state.flags.CF && !state.flags.ZF && jumpTo(ops[0])) detail = `Above → jump ${ops[0]}`;
      else detail = 'Not above';
      break;
    case 'JBE':
      if ((state.flags.CF || state.flags.ZF) && jumpTo(ops[0])) detail = `Below/Eq → jump ${ops[0]}`;
      else detail = 'Not below/eq';
      break;

    case 'OUT': {
      const port = readOperand(state, ops[0], program, 16) & 0xff;
      const val = readOperand(state, ops[1], program, opWidth(ops[1])) & 0xffff;
      state.ports[port] = val;
      state.ioLeds = val & 0xff;
      state.sevenSegHex = (val & 0xffff).toString(16).toUpperCase().padStart(4, '0');
      state.activeBus = 'IO';
      detail = `OUT Port ${hex8086(port, 2)} ← ${hex8086(val, 2)}`;
      break;
    }

    case 'IN': {
      const port = readOperand(state, ops[1], program, 16) & 0xff;
      const val = state.ports[port] ?? 0;
      writeOperand(state, ops[0], val, program, opWidth(ops[0]));
      state.activeBus = 'IO';
      detail = `IN ${ops[0].toUpperCase()} ← Port ${hex8086(port, 2)} (${hex8086(val, 2)})`;
      break;
    }

    default:
      detail = `Executed ${ins.raw}`;
  }

  state.sevenSegHex = (state.AX & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  state.stepCount += 1;
  state.logs.push({ step: state.stepCount, ip: ins.offset, instruction: ins.raw, detail });
  if (state.logs.length > 150) state.logs.shift();

  if (!state.halted) {
    if (jumped || nextIdx < program.instructions.length) {
      state.IP = program.instructions[nextIdx].offset;
    } else {
      state.halted = true;
      state.outputSummary = `Completed in ${state.stepCount} steps · AX=${hex8086(state.AX)} BX=${hex8086(state.BX)}`;
    }
  } else {
    state.outputSummary = `Halted after ${state.stepCount} steps · AX=${hex8086(state.AX)} BX=${hex8086(state.BX)}`;
  }

  return state;
}

export function run8086Program(
  program: Asm8086Program,
  initialState?: Sim8086State,
  maxSteps = 450
): Sim8086State {
  let state = load8086Memory(initialState ?? createInitial8086State(), program);
  let guard = 0;
  while (!state.halted && guard < maxSteps) {
    state = step8086(state, program);
    guard += 1;
  }
  if (guard >= maxSteps && !state.halted) {
    state.halted = true;
    state.outputSummary = `Stopped at step limit (${maxSteps}) · AX=${hex8086(state.AX)}`;
  }
  return state;
}
