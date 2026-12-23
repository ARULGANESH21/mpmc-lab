export type ModuleId = '8051' | '8086' | 'arduino';

export type ActiveView =
  | 'dashboard'
  | 'module'
  | 'experiment'
  | 'projects'
  | 'viva-hub'
  | 'assessment-hub'
  | 'records'
  | 'profile';

export type WorkspaceTab = 'simulator' | 'viva' | 'assessment' | 'record';

export type LeftDocSection = 'aim' | 'theory' | 'algorithm' | 'procedure' | 'code';

export interface ObservationRow {
  parameter: string;
  expected: string;
  observed: string;
  remark: string;
}

export interface CircuitComponentDef {
  id: string;
  type: ArduinoComponentType;
  label: string;
  x: number; // canvas coordinates (0..780)
  y: number; // canvas coordinates (0..460)
  rotation: number; // 0, 90, 180, 270
  props?: {
    color?: string;
    value?: number;
    resistance?: string;
  };
}

export type ArduinoComponentType =
  | 'led-red'
  | 'led-green'
  | 'led-blue'
  | 'resistor'
  | 'button'
  | 'potentiometer'
  | 'ldr'
  | 'buzzer'
  | 'servo'
  | 'dc-motor'
  | 'transistor'
  | 'diode'
  | 'ultrasonic'
  | 'dht11'
  | 'lcd16x2'
  | 'seven-seg'
  | 'battery-9v'
  | 'breadboard';

export interface CircuitWireDef {
  id: string;
  from: string; // e.g., "uno:D13" or "led1:anode"
  to: string;   // e.g., "led1:anode" or "uno:GND1"
  color: string;
  kind: 'power' | 'ground' | 'signal';
}

export interface ArduinoPresetCircuit {
  components: CircuitComponentDef[];
  wires: CircuitWireDef[];
  initialSensors?: {
    pot?: number;      // 0..1023
    ldr?: number;      // 0..1023
    distanceCm?: number; // 2..400
    temperature?: number; // -10..60 C
    humidity?: number;    // 0..100 %
    buttonPressed?: boolean;
  };
}

export interface ExperimentItem {
  id: string; // e.g., "8051-01"
  moduleId: ModuleId;
  number: number; // 1..15
  code: string;   // "EXP-01"
  title: string;
  category: string;
  aim: string;
  requirements: string[];
  theory: string[];
  algorithm: string[];
  procedure: string[];
  program: string;
  expectedSummary: string;
  observations: ObservationRow[];
  result: string;
  defaultCircuit?: ArduinoPresetCircuit;
  hardwareFocus?: string[]; // highlighted components in 8051/8086 trainer kits
  expectedRegisterHint?: string;
}

export interface MCQQuestion {
  id: string;
  experimentId: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface StudentDetails {
  studentName: string;
  registerNumber: string;
  department: string;
  yearSemester: string;
  collegeName: string;
}

export interface ExperimentRecordMeta {
  experimentNumber: string;
  experimentDate: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  moduleId: ModuleId | 'general';
  label: string;
  detail: string;
}

export interface DownloadedRecordEntry {
  id: string;
  experimentId: string;
  experimentTitle: string;
  moduleId: ModuleId;
  downloadedAt: string;
  format: 'PDF';
}

export interface LabProgressState {
  profile: StudentDetails;
  learnedExperiments: Record<string, boolean>;
  completedExperiments: Record<string, boolean>;
  executedExperiments: Record<string, boolean>;
  vivaScores: Record<string, number>; // best score out of 15
  assessmentScores: Record<string, number>; // best score out of 10
  recordMeta: Record<string, ExperimentRecordMeta>;
  savedCode: Record<string, string>;
  downloadedRecords: DownloadedRecordEntry[];
  recentActivities: ActivityEntry[];
}

export type McuComponentType =
  | 'led-red'
  | 'led-green'
  | 'led-blue'
  | 'resistor'
  | 'button'
  | 'potentiometer'
  | 'dc-motor'
  | 'battery-9v'
  | 'breadboard'
  | 'seven-seg'
  | 'lcd16x2'
  | 'buzzer'
  | 'stepper'
  | 'switch-8bit';

export interface McuComponentDef {
  id: string;
  type: McuComponentType;
  label: string;
  x: number;
  y: number;
  rotation: number;
}

export interface CommandLogEntry {
  id: string;
  timestamp: string;
  command: string;
  output: string;
  ok: boolean;
}

export interface CustomProject {
  id: string;
  name: string;
  platform: ModuleId;
  description: string;
  code: string;
  components: (CircuitComponentDef | McuComponentDef)[];
  wires: CircuitWireDef[];
  initialSensors?: ArduinoPresetCircuit['initialSensors'];
  createdAt: string;
  updatedAt: string;
}
