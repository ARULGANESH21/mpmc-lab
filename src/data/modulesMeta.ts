import { ArduinoComponentType, ModuleId } from '../types/lab';

export const HERO_LAB_IMAGE = '/src/assets/images/mpmc_hero_lab_1797932998608.jpg';

export interface ModuleMeta {
  id: ModuleId;
  shortName: string;
  title: string;
  chip: string;
  accentHex: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  image: string;
  description: string;
  experimentCount: number;
  language: '8051 Assembly' | '8086 Assembly' | 'Arduino C/C++';
}

export const MODULES_META: ModuleMeta[] = [
  {
    id: '8051',
    shortName: '8051 Microcontroller',
    title: '8051 Microcontroller Laboratory',
    chip: 'AT89C51',
    accentHex: '#10b981',
    accentBg: 'bg-emerald-500/10',
    accentText: 'text-emerald-400',
    accentBorder: 'border-emerald-500/30',
    image: '/src/assets/images/mod_8051_kit_1797932997718.jpg',
    description: '8-bit embedded assembly programming with virtual AT89C51 trainer kit, ports, LCD, timers, UART, and stepper motor.',
    experimentCount: 15,
    language: '8051 Assembly'
  },
  {
    id: '8086',
    shortName: '8086 Microprocessor',
    title: '8086 Microprocessor Laboratory',
    chip: 'Intel 8086',
    accentHex: '#f59e0b',
    accentBg: 'bg-amber-500/10',
    accentText: 'text-amber-400',
    accentBorder: 'border-amber-500/30',
    image: '/src/assets/images/mod_8086_kit_1797933000031.jpg',
    description: '16-bit microprocessor architecture with segmented memory, flags, stack viewer, bus activity, and I/O interfacing.',
    experimentCount: 15,
    language: '8086 Assembly'
  },
  {
    id: 'arduino',
    shortName: 'Arduino Interfacing',
    title: 'Arduino Programming and Interfacing Laboratory',
    chip: 'Arduino Uno R3',
    accentHex: '#06b6d4',
    accentBg: 'bg-cyan-500/10',
    accentText: 'text-cyan-400',
    accentBorder: 'border-cyan-500/30',
    image: '/src/assets/images/mod_arduino_lab_1797932998480.jpg',
    description: 'Interactive circuit workbench with drag-and-drop components, color-coded jumper wires, sensors, and live 3D view.',
    experimentCount: 15,
    language: 'Arduino C/C++'
  }
];

export interface HardwareSpec {
  id: string;
  name: string;
  role: string;
  pins: string;
  details: string;
}

export const TRAINER_8051_SPECS: HardwareSpec[] = [
  { id: 'mcu', name: 'AT89C51 Microcontroller', role: 'Central 8-bit Harvard-architecture CPU with 4 KB Flash & 128 B RAM', pins: '40-Pin DIP (P0–P3, RST, XTAL1/2)', details: 'Executes 8051 instruction set at 1 machine cycle = 12 oscillator periods.' },
  { id: 'crystal', name: 'Crystal Oscillator (11.0592 MHz)', role: 'Provides stable clock timing for CPU and exact UART baud rates', pins: 'XTAL1 (19), XTAL2 (18)', details: 'Divided by 12 gives 921.6 kHz machine-cycle frequency, ideal for 9600 bps serial.' },
  { id: 'reset', name: 'Reset Circuit (Active-HIGH)', role: 'Initializes PC to 0000H, SP to 07H, and ports to FFH on power-up', pins: 'RST (Pin 9)', details: 'RC network + tactile push switch holds RST HIGH for ≥2 machine cycles.' },
  { id: 'power', name: '+5V DC Power Supply', role: 'Regulated 7805 supply powering logic ICs, LCD, and port drivers', pins: 'VCC (40), GND (20)', details: 'Includes decoupling capacitors and power indicator LED.' },
  { id: 'switches', name: 'Input Toggle Switches (8-bit)', role: 'Feeds manual binary logic levels into Port 3 / input bus', pins: 'P3.0–P3.7', details: 'Toggle switches individually to test bit/byte read operations.' },
  { id: 'leds', name: 'Output LED Indicators (8-bit)', role: 'Displays real-time binary state of Port 1 output latches', pins: 'P1.0–P1.7', details: 'Illuminated green indicators mirror register/port values live.' },
  { id: 'sevenseg', name: 'Seven-Segment Display', role: 'Visualizes numeric/hex digits sent to output port latches', pins: 'a–g, dp via P0/P1', details: 'Common-cathode display updated directly from program port writes.' },
  { id: 'lcd', name: '16×2 Character LCD', role: 'Alphanumeric output display for messages and sensor readings', pins: 'D0–D7 (P0/P2), RS/RW/E', details: 'Displays live ASCII characters written via MOV P0/P2 instructions.' },
  { id: 'ports', name: 'I/O Port Headers (P0–P3)', role: 'External expansion headers for interfacing motors, ADC, and keys', pins: '4 × 8-bit Bidirectional Ports', details: 'Port 0 is open-drain and requires external pull-up resistors.' },
  { id: 'uart', name: 'UART Serial Interface (MAX232)', role: 'Full-duplex asynchronous serial communication link (TXD/RXD)', pins: 'P3.0 (RXD), P3.1 (TXD)', details: 'Logs every byte written to SBUF into the live serial TX monitor.' }
];

export const TRAINER_8086_SPECS: HardwareSpec[] = [
  { id: 'cpu', name: 'Intel 8086 Processor', role: '16-bit CISC microprocessor with 20-bit address bus (1 MB space)', pins: '40-Pin Ceramic DIP', details: 'Split into Bus Interface Unit (BIU) and Execution Unit (EU) with 6-byte prefetch queue.' },
  { id: 'addr-bus', name: 'Address Bus (A0–A19)', role: 'Carries 20-bit physical address = Segment×10H + Offset', pins: 'AD0–AD15, A16–A19', details: 'Highlights amber when fetching instructions or addressing operands.' },
  { id: 'data-bus', name: 'Data Bus (D0–D15)', role: 'Multiplexed bidirectional 16-bit data pathway', pins: 'AD0–AD15 via ALE latch', details: 'Activates during memory reads/writes and stack PUSH/POP operations.' },
  { id: 'ctrl-bus', name: 'Control Bus (RD/WR/M-IO)', role: 'Synchronizes bus cycles, interrupts, and halt states', pins: 'RD, WR, ALE, M/IO, READY', details: 'Signals HLT, memory/IO direction, and processor bus ownership.' },
  { id: 'memory', name: 'Memory Interface (EPROM/SRAM)', role: 'Stores program code (CS) and data/stack segments (DS/SS)', pins: '2764 EPROM + 6116 SRAM', details: 'Interactive Memory Viewer & Stack Viewer reflect live byte writes.' },
  { id: 'io', name: 'I/O Interface (8255 PPI)', role: 'Programmable peripheral interface connecting LEDs & switches', pins: 'Ports 00H–03H', details: 'Driven via IN and OUT instructions to update LEDs and displays.' },
  { id: 'clock', name: 'Clock Generator & Reset (8284)', role: 'Generates 5 MHz system clock and synchronized RESET pulse', pins: 'CLK (19), RESET (21)', details: 'Resets CS=FFFFH / IP=0000H on hardware initialization.' },
  { id: 'leds', name: 'I/O LEDs & Switches', role: 'Binary readout of port outputs and manual data entry', pins: '8-bit Output Array', details: 'Tracks AL/AX output values during port interfacing experiments.' },
  { id: 'sevenseg', name: 'Quad 7-Segment Hex Display', role: 'Displays live 16-bit AX register value in hexadecimal', pins: '4-Digit Multiplexed LED', details: 'Refreshes on every single-step or full execution cycle.' }
];

export const ARDUINO_HARDWARE_IMAGES = {
  uno: '/assets/aistudio/image_e2e0fa0f.png',
  breadboard: '/assets/aistudio/image_55c7f80a.png',
  battery9v: '/assets/aistudio/image_a6c5fe3e.png',
  resistor: '/assets/aistudio/image_0bf49b17.png',
  potentiometer: '/assets/aistudio/image_28379593.png',
  button: '/assets/aistudio/image_698ad449.png',
  ledRed: '/assets/aistudio/image_e53244ee.png',
  dcMotor: '/assets/aistudio/image_194b9914.png'
} as const;

export interface ArduinoPaletteItem {
  type: ArduinoComponentType;
  name: string;
  short: string;
  pins: string[];
  category: 'Output' | 'Input' | 'Sensor' | 'Passive' | 'Display' | 'Power';
  description: string;
  image?: string;
}

export const ARDUINO_COMPONENT_PALETTE: ArduinoPaletteItem[] = [
  { type: 'led-red', name: 'Red LED (5mm)', short: 'LED (R)', pins: ['K', 'A'], category: 'Output', description: 'Red 5mm indicator LED (forward voltage ~2.0V).', image: ARDUINO_HARDWARE_IMAGES.ledRed },
  { type: 'resistor', name: 'Resistor (1kΩ)', short: 'Resistor', pins: ['P1', 'P2'], category: 'Passive', description: 'Color-banded axial current-limiting resistor.', image: ARDUINO_HARDWARE_IMAGES.resistor },
  { type: 'button', name: 'Push Button', short: 'Button', pins: ['P1', 'P2', 'P3', 'P4'], category: 'Input', description: 'Momentary 4-pin tactile push switch.', image: ARDUINO_HARDWARE_IMAGES.button },
  { type: 'potentiometer', name: 'Potentiometer (10kΩ)', short: 'Pot', pins: ['VCC', 'SIG', 'GND'], category: 'Input', description: 'Rotary analog voltage divider (0–5V).', image: ARDUINO_HARDWARE_IMAGES.potentiometer },
  { type: 'dc-motor', name: 'DC Gear Motor', short: 'Motor', pins: ['M-', 'M+'], category: 'Output', description: 'Hobby brushed DC gear motor driven via PWM.', image: ARDUINO_HARDWARE_IMAGES.dcMotor },
  { type: 'battery-9v', name: '9V Battery', short: '9V Bat', pins: ['NEG', 'POS'], category: 'Power', description: 'External 9V DC supply with snap clip leads.', image: ARDUINO_HARDWARE_IMAGES.battery9v },
  { type: 'breadboard', name: 'Half-Size Breadboard', short: 'Board', pins: ['POS', 'NEG'], category: 'Passive', description: '30-column solderless prototyping breadboard.', image: ARDUINO_HARDWARE_IMAGES.breadboard },
  { type: 'led-green', name: 'Green LED', short: 'LED (G)', pins: ['A', 'K'], category: 'Output', description: 'Green indicator LED (forward voltage ~2.2V).' },
  { type: 'led-blue', name: 'Blue LED', short: 'LED (B)', pins: ['A', 'K'], category: 'Output', description: 'Blue indicator LED (forward voltage ~3.0V).' },
  { type: 'ldr', name: 'LDR Photoresistor', short: 'LDR', pins: ['VCC', 'SIG'], category: 'Sensor', description: 'Light-dependent resistor for automatic lighting.' },
  { type: 'buzzer', name: 'Piezo Buzzer', short: 'Buzzer', pins: ['POS', 'NEG'], category: 'Output', description: 'Active/passive acoustic buzzer driven by tone().' },
  { type: 'servo', name: 'Micro Servo (SG90)', short: 'Servo', pins: ['SIG', 'VCC', 'GND'], category: 'Output', description: 'Positional servo rotating 0°–180°.' },
  { type: 'transistor', name: 'NPN Transistor (2N2222)', short: 'NPN', pins: ['C', 'B', 'E'], category: 'Passive', description: 'Low-side switching driver for motors/loads.' },
  { type: 'diode', name: 'Rectifier Diode (1N4007)', short: 'Diode', pins: ['A', 'K'], category: 'Passive', description: 'Flyback protection diode for inductive loads.' },
  { type: 'ultrasonic', name: 'Ultrasonic (HC-SR04)', short: 'HC-SR04', pins: ['VCC', 'TRIG', 'ECHO', 'GND'], category: 'Sensor', description: 'Distance measurement sensor (2–400 cm).' },
  { type: 'dht11', name: 'DHT11 Temp/Humidity', short: 'DHT11', pins: ['VCC', 'DATA', 'GND'], category: 'Sensor', description: 'Digital temperature and humidity sensor.' },
  { type: 'lcd16x2', name: 'LCD 16×2 Display', short: 'LCD 16x2', pins: ['RS', 'E', 'D4', 'D5', 'D6', 'D7', 'VCC', 'GND'], category: 'Display', description: 'Backlit 2-row × 16-column character display.' },
  { type: 'seven-seg', name: 'Seven-Segment Display', short: '7-Seg', pins: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'COM'], category: 'Display', description: 'Single-digit numeric LED display.' }
];
