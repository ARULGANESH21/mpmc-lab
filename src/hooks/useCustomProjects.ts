import { useCallback, useEffect, useState } from 'react';
import { CustomProject, ModuleId } from '../types/lab';

const STORAGE_KEY = 'virtual_mpmc_custom_projects_v1';

const nowIso = () => new Date().toISOString();

export const STARTER_CUSTOM_PROJECTS: CustomProject[] = [
  {
    id: 'custom-ard-bench',
    name: 'Smart LED & Motor Controller',
    platform: 'arduino',
    description: 'Custom Arduino Uno R3 bench with Red LED, Resistor, Push Button, Potentiometer, DC Motor, and 9V Battery. Type commands or edit the sketch below.',
    code: `// Custom Arduino Project: Smart LED & Motor Bench
int potVal = 0;

void setup() {
  pinMode(13, OUTPUT);
  pinMode(9, OUTPUT);
  pinMode(2, INPUT);
  Serial.begin(9600);
  Serial.println("Custom Arduino Ready");
}

void loop() {
  potVal = analogRead(A0);
  digitalWrite(13, HIGH);
  analogWrite(9, map(potVal, 0, 1023, 0, 255));
  Serial.println(potVal);
  delay(500);
}
`,
    components: [
      { id: 'c_led1', type: 'led-red', label: 'LED (R)', x: 560, y: 270, rotation: 0 },
      { id: 'c_res1', type: 'resistor', label: '1kΩ', x: 560, y: 365, rotation: 0 },
      { id: 'c_btn1', type: 'button', label: 'BTN', x: 430, y: 315, rotation: 0 },
      { id: 'c_pot1', type: 'potentiometer', label: 'POT 10k', x: 425, y: 120, rotation: 0 },
      { id: 'c_mtr1', type: 'dc-motor', label: 'DC Motor', x: 745, y: 145, rotation: 0 },
      { id: 'c_bat1', type: 'battery-9v', label: '9V Bat', x: 755, y: 350, rotation: 0 }
    ],
    wires: [
      { id: 'w1', from: 'uno:D13', to: 'c_led1:A', color: '#ef4444', kind: 'signal' },
      { id: 'w2', from: 'c_led1:K', to: 'c_res1:P1', color: '#f97316', kind: 'signal' },
      { id: 'w3', from: 'c_res1:P2', to: 'uno:GND', color: '#1e293b', kind: 'ground' },
      { id: 'w4', from: 'uno:D9', to: 'c_mtr1:M+', color: '#eab308', kind: 'signal' },
      { id: 'w5', from: 'c_mtr1:M-', to: 'uno:GND3', color: '#1e293b', kind: 'ground' },
      { id: 'w6', from: 'uno:A0', to: 'c_pot1:SIG', color: '#06b6d4', kind: 'signal' },
      { id: 'w7', from: 'uno:5V', to: 'c_pot1:VCC', color: '#ef4444', kind: 'power' },
      { id: 'w8', from: 'uno:GND', to: 'c_pot1:GND', color: '#1e293b', kind: 'ground' },
      { id: 'w9', from: 'uno:D2', to: 'c_btn1:P1', color: '#22c55e', kind: 'signal' },
      { id: 'w10', from: 'uno:5V', to: 'c_btn1:P2', color: '#ef4444', kind: 'power' }
    ],
    initialSensors: { pot: 640, ldr: 380, distanceCm: 25, temperature: 27, humidity: 60, buttonPressed: false },
    createdAt: '2026-01-15T10:00:00.000Z',
    updatedAt: '2026-01-15T10:00:00.000Z'
  },
  {
    id: 'custom-8051-bench',
    name: '8051 Port-1 LED & LCD Lab',
    platform: '8051',
    description: 'AT89C51 custom circuit wiring Port 1 bits to LEDs & DC Motor, Port 0 to 7-Segment Display, and Port 2 to 16×2 LCD.',
    code: `; Custom 8051 Project: Port-1 LED & 7-Segment Control
MOV P1, #05H    ; Light LEDs on P1.0 and P1.2
MOV P0, #42H    ; Show 42H on 7-Segment Display
MOV A, #0FH     ; Load A register
SETB P1.3       ; Turn ON Green LED on P1.3
END
`,
    components: [
      { id: 'm1_led0', type: 'led-red', label: 'LED P1.0', x: 145, y: 120, rotation: 0 },
      { id: 'm1_led1', type: 'led-green', label: 'LED P1.1', x: 145, y: 225, rotation: 0 },
      { id: 'm1_led2', type: 'led-blue', label: 'LED P1.2', x: 145, y: 330, rotation: 0 },
      { id: 'm1_res0', type: 'resistor', label: '330Ω', x: 245, y: 135, rotation: 0 },
      { id: 'm1_seg', type: 'seven-seg', label: '7-SEG', x: 755, y: 140, rotation: 0 },
      { id: 'm1_lcd', type: 'lcd16x2', label: 'LCD 16x2', x: 745, y: 300, rotation: 0 },
      { id: 'm1_mtr', type: 'dc-motor', label: 'MOTOR', x: 755, y: 425, rotation: 0 }
    ],
    wires: [
      { id: 'mw1', from: 'mcu:P1.0', to: 'm1_res0:P1', color: '#ef4444', kind: 'signal' },
      { id: 'mw2', from: 'm1_res0:P2', to: 'm1_led0:A', color: '#f97316', kind: 'signal' },
      { id: 'mw3', from: 'mcu:P1.1', to: 'm1_led1:A', color: '#22c55e', kind: 'signal' },
      { id: 'mw4', from: 'mcu:P1.2', to: 'm1_led2:A', color: '#3b82f6', kind: 'signal' },
      { id: 'mw5', from: 'mcu:P0.0', to: 'm1_seg:DATA', color: '#eab308', kind: 'signal' },
      { id: 'mw6', from: 'mcu:P2.0', to: 'm1_lcd:D4', color: '#06b6d4', kind: 'signal' },
      { id: 'mw7', from: 'mcu:P1.4', to: 'm1_mtr:M+', color: '#a855f7', kind: 'signal' }
    ],
    createdAt: '2026-01-16T10:00:00.000Z',
    updatedAt: '2026-01-16T10:00:00.000Z'
  },
  {
    id: 'custom-8086-bench',
    name: '8086 I/O Port LED & Hex Board',
    platform: '8086',
    description: 'Intel 8086 custom circuit interfacing 8255 Port 00H outputs to LEDs, Buzzer, and DC Motor plus Quad 7-Segment Hex Display.',
    code: `; Custom 8086 Project: I/O Port 00H Control
MOV AX, 1255H   ; Load 16-bit value into AX (updates 7-Seg)
MOV BX, 000AH   ; Load offset into BX
OUT 00H, AL     ; Send 55H to I/O Port 00H LEDs
HLT
`,
    components: [
      { id: 'x1_led0', type: 'led-red', label: 'P0.0 LED', x: 150, y: 120, rotation: 0 },
      { id: 'x1_led1', type: 'led-green', label: 'P0.1 LED', x: 150, y: 225, rotation: 0 },
      { id: 'x1_led2', type: 'led-blue', label: 'P0.2 LED', x: 150, y: 330, rotation: 0 },
      { id: 'x1_seg', type: 'seven-seg', label: 'HEX 7-SEG', x: 755, y: 145, rotation: 0 },
      { id: 'x1_buz', type: 'buzzer', label: 'BUZZER', x: 755, y: 285, rotation: 0 },
      { id: 'x1_mtr', type: 'dc-motor', label: 'MOTOR', x: 755, y: 410, rotation: 0 }
    ],
    wires: [
      { id: 'xw1', from: 'mcu:P0.0', to: 'x1_led0:A', color: '#ef4444', kind: 'signal' },
      { id: 'xw2', from: 'mcu:P0.1', to: 'x1_led1:A', color: '#22c55e', kind: 'signal' },
      { id: 'xw3', from: 'mcu:P0.2', to: 'x1_led2:A', color: '#3b82f6', kind: 'signal' },
      { id: 'xw4', from: 'mcu:AD0', to: 'x1_seg:DATA', color: '#f59e0b', kind: 'signal' },
      { id: 'xw5', from: 'mcu:P0.3', to: 'x1_buz:POS', color: '#eab308', kind: 'signal' },
      { id: 'xw6', from: 'mcu:P0.4', to: 'x1_mtr:M+', color: '#a855f7', kind: 'signal' }
    ],
    createdAt: '2026-01-17T10:00:00.000Z',
    updatedAt: '2026-01-17T10:00:00.000Z'
  }
];

export function makeBlankProject(name: string, platform: ModuleId, useTemplate: boolean): CustomProject {
  const ts = nowIso();
  const id = `custom-${platform}-${Date.now()}`;
  if (useTemplate) {
    const template = STARTER_CUSTOM_PROJECTS.find((p) => p.platform === platform);
    if (template) {
      return {
        ...template,
        id,
        name: name.trim() || `${platform.toUpperCase()} Custom Project`,
        components: template.components.map((c) => ({ ...c })),
        wires: template.wires.map((w) => ({ ...w })),
        createdAt: ts,
        updatedAt: ts
      };
    }
  }

  const blankCode: Record<ModuleId, string> = {
    arduino: `// ${name || 'My Arduino Project'}\nvoid setup() {\n  pinMode(13, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(500);\n}\n`,
    '8051': `; ${name || 'My 8051 Project'}\nMOV A, #00H\nMOV P1, #00H\nEND\n`,
    '8086': `; ${name || 'My 8086 Project'}\nMOV AX, 0000H\nOUT 00H, AL\nHLT\n`
  };

  return {
    id,
    name: name.trim() || `My ${platform.toUpperCase()} Circuit`,
    platform,
    description: `Custom ${platform.toUpperCase()} circuit design created by student.`,
    code: blankCode[platform],
    components: [],
    wires: [],
    initialSensors: platform === 'arduino'
      ? { pot: 512, ldr: 320, distanceCm: 28, temperature: 27, humidity: 62, buttonPressed: false }
      : undefined,
    createdAt: ts,
    updatedAt: ts
  };
}

function loadInitialProjects(): CustomProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return STARTER_CUSTOM_PROJECTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore corrupt storage
  }
  return STARTER_CUSTOM_PROJECTS;
}

export function useCustomProjects() {
  const [projects, setProjects] = useState<CustomProject[]>(loadInitialProjects);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      // ignore quota errors
    }
  }, [projects]);

  const createProject = useCallback((name: string, platform: ModuleId, useTemplate: boolean): CustomProject => {
    const proj = makeBlankProject(name, platform, useTemplate);
    setProjects((prev) => [proj, ...prev]);
    return proj;
  }, []);

  const updateProject = useCallback((id: string, patch: Partial<Omit<CustomProject, 'id' | 'createdAt'>>) => {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: nowIso() } : p
      )
    );
  }, []);

  const duplicateProject = useCallback((id: string): CustomProject | null => {
    let created: CustomProject | null = null;
    setProjects((prev) => {
      const target = prev.find((p) => p.id === id);
      if (!target) return prev;
      const ts = nowIso();
      created = {
        ...target,
        id: `custom-${target.platform}-${Date.now()}`,
        name: `${target.name} (Copy)`,
        components: target.components.map((c) => ({ ...c })),
        wires: target.wires.map((w) => ({ ...w })),
        createdAt: ts,
        updatedAt: ts
      };
      return [created, ...prev];
    });
    return created;
  }, []);

  const deleteProject = useCallback((id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const importProjectJson = useCallback((jsonText: string): { project?: CustomProject; error?: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<CustomProject>;
      if (!parsed || typeof parsed !== 'object') {
        return { error: 'Invalid project JSON.' };
      }
      const platform: ModuleId =
        parsed.platform === 'arduino' || parsed.platform === '8051' || parsed.platform === '8086'
          ? parsed.platform
          : 'arduino';
      const ts = nowIso();
      const proj: CustomProject = {
        id: `custom-${platform}-${Date.now()}`,
        name: (parsed.name || 'Imported Circuit').slice(0, 60),
        platform,
        description: parsed.description || 'Imported custom circuit design.',
        code: typeof parsed.code === 'string' ? parsed.code : '',
        components: Array.isArray(parsed.components) ? parsed.components : [],
        wires: Array.isArray(parsed.wires) ? parsed.wires : [],
        initialSensors: parsed.initialSensors,
        createdAt: ts,
        updatedAt: ts
      };
      setProjects((prev) => [proj, ...prev]);
      return { project: proj };
    } catch {
      return { error: 'Could not parse JSON file.' };
    }
  }, []);

  return {
    projects,
    createProject,
    updateProject,
    duplicateProject,
    deleteProject,
    importProjectJson
  };
}
