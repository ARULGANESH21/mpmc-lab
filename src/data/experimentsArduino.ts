import { ExperimentItem } from '../types/lab';

export const EXPERIMENTS_ARDUINO: ExperimentItem[] = [
  {
    id: 'ard-01',
    moduleId: 'arduino',
    number: 1,
    code: 'ARD-01',
    title: 'LED Blinking',
    category: 'Digital I/O',
    aim: 'To blink a red LED connected to digital pin D13 using Arduino Uno R3.',
    requirements: ['Arduino Uno R3', 'Red LED', '220Ω Resistor', 'Breadboard & Jumper Wires'],
    theory: ['pinMode(13, OUTPUT) configures D13 as a digital output. Alternating HIGH (5V) and LOW (0V) with delay() blinks the LED.'],
    algorithm: ['Configure D13 as OUTPUT in setup().', 'Set D13 HIGH, wait 500 ms.', 'Set D13 LOW, wait 500 ms.', 'Repeat inside loop().'],
    procedure: ['Inspect pre-wired LED + resistor on D13.', 'Click Verify then Run Simulation.', 'Observe LED blinking and Serial Monitor log.'],
    program: `const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(LED, HIGH);
  Serial.println("LED ON");
  delay(500);
  digitalWrite(LED, LOW);
  Serial.println("LED OFF");
  delay(500);
}`,
    expectedSummary: 'Red LED on D13 alternates ON/OFF continuously.',
    observations: [{ parameter: 'Pin D13 Output', expected: '5V / 0V toggle', observed: 'Blinking', remark: 'Visible in workspace' }],
    result: 'Digital LED blinking circuit simulated successfully on pin D13.',
    defaultCircuit: {
      components: [
        { id: 'res1', type: 'resistor', label: '1kΩ', x: 525, y: 295, rotation: 0 },
        { id: 'led1', type: 'led-red', label: 'D13 LED', x: 690, y: 285, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:D13', to: 'res1:P1', color: '#16a34a', kind: 'signal' },
        { id: 'w2', from: 'res1:P2', to: 'led1:A', color: '#f59e0b', kind: 'signal' },
        { id: 'w3', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' }
      ]
    }
  },
  {
    id: 'ard-02',
    moduleId: 'arduino',
    number: 2,
    code: 'ARD-02',
    title: 'Multiple LED Interfacing',
    category: 'Digital I/O',
    aim: 'To interface Red, Green, and Blue LEDs to pins D8, D9, and D10 and run a sequential pattern.',
    requirements: ['Arduino Uno R3', 'Red, Green, Blue LEDs', '3× 220Ω Resistors'],
    theory: ['Independent digital outputs enable traffic-light or chaser sequences across multiple pins.'],
    algorithm: ['Set D8, D9, D10 as OUTPUT.', 'Turn Red/Green/Blue ON in sequence and report status on Serial Monitor.'],
    procedure: ['Click Verify and Run Simulation.', 'Observe all 3 LEDs lighting in response to code.'],
    program: `const int RED = 8;
const int GREEN = 9;
const int BLUE = 10;

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(BLUE, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(RED, HIGH);
  digitalWrite(GREEN, HIGH);
  digitalWrite(BLUE, HIGH);
  Serial.println("RGB Pattern Active");
  delay(400);
  digitalWrite(RED, LOW);
  digitalWrite(GREEN, LOW);
  digitalWrite(BLUE, LOW);
  delay(400);
}`,
    expectedSummary: 'Red, Green, and Blue LEDs illuminate sequentially.',
    observations: [{ parameter: 'Active Pins', expected: 'D8, D9, D10', observed: 'Sequenced', remark: 'All 3 LEDs wired' }],
    result: 'Multiple LED interfacing operated accurately across pins D8–D10.',
    defaultCircuit: {
      components: [
        { id: 'r1', type: 'resistor', label: '1kΩ', x: 485, y: 390, rotation: 0 },
        { id: 'r2', type: 'resistor', label: '1kΩ', x: 615, y: 390, rotation: 0 },
        { id: 'r3', type: 'resistor', label: '1kΩ', x: 740, y: 390, rotation: 0 },
        { id: 'ledR', type: 'led-red', label: 'Red (D8)', x: 485, y: 280, rotation: 0 },
        { id: 'ledG', type: 'led-green', label: 'Green (D9)', x: 615, y: 286, rotation: 0 },
        { id: 'ledB', type: 'led-blue', label: 'Blue (D10)', x: 740, y: 286, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:D8', to: 'ledR:A', color: '#ef4444', kind: 'signal' },
        { id: 'w2', from: 'ledR:K', to: 'r1:P1', color: '#ef4444', kind: 'signal' },
        { id: 'w3', from: 'r1:P2', to: 'bb:BOT-L', color: '#1e293b', kind: 'ground' },
        { id: 'w4', from: 'uno:D9', to: 'ledG:A', color: '#16a34a', kind: 'signal' },
        { id: 'w5', from: 'ledG:K', to: 'r2:P1', color: '#16a34a', kind: 'signal' },
        { id: 'w6', from: 'r2:P2', to: 'bb:BOT-L', color: '#1e293b', kind: 'ground' },
        { id: 'w7', from: 'uno:D10', to: 'ledB:A', color: '#0284c7', kind: 'signal' },
        { id: 'w8', from: 'ledB:K', to: 'r3:P1', color: '#0284c7', kind: 'signal' },
        { id: 'w9', from: 'r3:P2', to: 'bb:BOT-R', color: '#1e293b', kind: 'ground' },
        { id: 'w10', from: 'uno:GND3', to: 'bb:BOT-L', color: '#1e293b', kind: 'ground' }
      ]
    }
  },
  {
    id: 'ard-03',
    moduleId: 'arduino',
    number: 3,
    code: 'ARD-03',
    title: 'LED Brightness Control Using PWM',
    category: 'PWM Output',
    aim: 'To control LED brightness on PWM pin D9 using analogWrite() duty cycle.',
    requirements: ['Arduino Uno R3', 'Green LED', '220Ω Resistor'],
    theory: ['analogWrite(pin, 0..255) generates a ~490 Hz PWM signal adjusting perceived LED brightness proportionally.'],
    algorithm: ['Set D9 as OUTPUT.', 'Read potentiometer value or ramp PWM duty cycle.', 'Apply analogWrite(9, duty).'],
    procedure: ['Click Run Simulation.', 'Adjust potentiometer slider to observe LED brightness change smoothly.'],
    program: `const int LED = 9;
const int POT = A0;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int val = analogRead(POT);
  int pwm = map(val, 0, 1023, 0, 255);
  analogWrite(LED, pwm);
  Serial.print("PWM Duty: ");
  Serial.println(pwm);
}`,
    expectedSummary: 'PWM duty (0–255) directly scales Green LED brightness on D9.',
    observations: [{ parameter: 'PWM Range', expected: '0–255', observed: 'Proportional glow', remark: 'Pin D9 (~)' }],
    result: 'LED brightness modulation via hardware PWM was demonstrated live.',
    defaultCircuit: {
      components: [
        { id: 'pot1', type: 'potentiometer', label: 'PWM Control', x: 470, y: 312, rotation: 0 },
        { id: 'res1', type: 'resistor', label: '1kΩ', x: 605, y: 312, rotation: 0 },
        { id: 'led1', type: 'led-green', label: 'PWM LED (D9)', x: 725, y: 295, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:D9', to: 'res1:P1', color: '#16a34a', kind: 'signal' },
        { id: 'w2', from: 'res1:P2', to: 'led1:A', color: '#16a34a', kind: 'signal' },
        { id: 'w3', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' },
        { id: 'w4', from: 'uno:A0', to: 'pot1:SIG', color: '#f59e0b', kind: 'signal' },
        { id: 'w5', from: 'uno:5V', to: 'pot1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w6', from: 'uno:GND', to: 'pot1:GND', color: '#1e293b', kind: 'ground' }
      ],
      initialSensors: { pot: 680 }
    }
  },
  {
    id: 'ard-04',
    moduleId: 'arduino',
    number: 4,
    code: 'ARD-04',
    title: 'LED Brightness Control Using Potentiometer',
    category: 'Analog & PWM',
    aim: 'To map a 10-bit analog potentiometer input (A0: 0–1023) to an 8-bit PWM LED brightness on pin D6.',
    requirements: ['Arduino Uno R3', '10kΩ Potentiometer', 'Blue LED', '220Ω Resistor'],
    theory: ['Arduino Uno’s 10-bit ADC converts 0–5V to 0–1023. Dividing by 4 (or map()) converts it to 0–255 for analogWrite().'],
    algorithm: ['Read analogRead(A0).', 'Map 0..1023 to 0..255.', 'Write PWM value to D6 and print to Serial Monitor.'],
    procedure: ['Start simulation.', 'Drag the Potentiometer sensor slider from 0 to 1023 and watch the Blue LED dim/brighten.'],
    program: `const int POT = A0;
const int LED = 6;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(POT);
  int bright = map(raw, 0, 1023, 0, 255);
  analogWrite(LED, bright);
  Serial.print("ADC=");
  Serial.print(raw);
  Serial.print(" PWM=");
  Serial.println(bright);
}`,
    expectedSummary: 'Blue LED dims smoothly from 0 to 100% as A0 pot rotates.',
    observations: [{ parameter: 'ADC→PWM Mapping', expected: '0–1023 → 0–255', observed: 'Linear', remark: 'Verified via Serial' }],
    result: 'Potentiometer-controlled LED dimming operated with smooth real-time response.',
    defaultCircuit: {
      components: [
        { id: 'pot1', type: 'potentiometer', label: '10kΩ Pot', x: 470, y: 312, rotation: 0 },
        { id: 'res1', type: 'resistor', label: '1kΩ', x: 605, y: 312, rotation: 0 },
        { id: 'ledB', type: 'led-blue', label: 'Blue LED (D6)', x: 725, y: 295, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:A0', to: 'pot1:SIG', color: '#f59e0b', kind: 'signal' },
        { id: 'w2', from: 'uno:5V', to: 'pot1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w3', from: 'uno:GND', to: 'pot1:GND', color: '#1e293b', kind: 'ground' },
        { id: 'w4', from: 'uno:D6', to: 'res1:P1', color: '#0284c7', kind: 'signal' },
        { id: 'w5', from: 'res1:P2', to: 'ledB:A', color: '#0284c7', kind: 'signal' },
        { id: 'w6', from: 'ledB:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' }
      ],
      initialSensors: { pot: 420 }
    }
  },
  {
    id: 'ard-05',
    moduleId: 'arduino',
    number: 5,
    code: 'ARD-05',
    title: 'Push Button Interfacing',
    category: 'Digital I/O',
    aim: 'To read a momentary push button on pin D2 and turn on an LED on pin D13 when pressed.',
    requirements: ['Arduino Uno R3', 'Push Button', 'Red LED', 'Resistor'],
    theory: ['digitalRead() checks logic state (HIGH/LOW) at an input pin and drives conditional output logic.'],
    algorithm: ['Set D2 as INPUT and D13 as OUTPUT.', 'Read button state.', 'If HIGH, turn D13 ON; else turn OFF.'],
    procedure: ['Click Run Simulation.', 'Press and hold the Push Button control to toggle the LED live.'],
    program: `const int BTN = 2;
const int LED = 13;

void setup() {
  pinMode(BTN, INPUT);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int pressed = digitalRead(BTN);
  if (pressed == HIGH) {
    digitalWrite(LED, HIGH);
    Serial.println("Button PRESSED -> LED ON");
  } else {
    digitalWrite(LED, LOW);
    Serial.println("Button RELEASED -> LED OFF");
  }
}`,
    expectedSummary: 'LED D13 turns ON only while push button is pressed.',
    observations: [{ parameter: 'Button Pressed', expected: 'D13 HIGH', observed: 'LED Illuminated', remark: 'Real-time input' }],
    result: 'Digital push button input cleanly controlled the output LED.',
    defaultCircuit: {
      components: [
        { id: 'btn1', type: 'button', label: 'Push Btn (D2)', x: 475, y: 310, rotation: 0 },
        { id: 'res1', type: 'resistor', label: '1kΩ', x: 610, y: 300, rotation: 0 },
        { id: 'led1', type: 'led-red', label: 'Status LED', x: 735, y: 292, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:D2', to: 'btn1:P1', color: '#f59e0b', kind: 'signal' },
        { id: 'w2', from: 'uno:5V', to: 'btn1:P2', color: '#ef4444', kind: 'power' },
        { id: 'w3', from: 'uno:D13', to: 'res1:P1', color: '#0284c7', kind: 'signal' },
        { id: 'w4', from: 'res1:P2', to: 'led1:A', color: '#16a34a', kind: 'signal' },
        { id: 'w5', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' }
      ]
    }
  },
  {
    id: 'ard-06',
    moduleId: 'arduino',
    number: 6,
    code: 'ARD-06',
    title: 'Analog Input Reading',
    category: 'Analog I/O',
    aim: 'To sample analog voltage on pin A0 and stream raw ADC counts to the Serial Monitor.',
    requirements: ['Arduino Uno R3', 'Potentiometer', 'Serial Monitor'],
    theory: ['The ATmega328P ADC maps 0–5.0 V across 1024 discrete quantization steps (4.88 mV/step).'],
    algorithm: ['Start Serial at 9600 bps.', 'Call analogRead(A0).', 'Print raw reading continuously.'],
    procedure: ['Run simulation.', 'Vary Potentiometer A0 and monitor live values in Serial Monitor.'],
    program: `const int SENSOR = A0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  int val = analogRead(SENSOR);
  Serial.print("Analog A0 Reading: ");
  Serial.println(val);
}`,
    expectedSummary: 'Serial Monitor displays live 0–1023 ADC counts matching A0.',
    observations: [{ parameter: 'Resolution', expected: '10-bit (0–1023)', observed: 'Live stream', remark: '4.88 mV/LSB' }],
    result: 'Analog voltage sampling and serial logging operated accurately.',
    defaultCircuit: {
      components: [{ id: 'pot1', type: 'potentiometer', label: 'A0 Source', x: 600, y: 308, rotation: 0 }],
      wires: [
        { id: 'w1', from: 'uno:A0', to: 'pot1:SIG', color: '#f59e0b', kind: 'signal' },
        { id: 'w2', from: 'uno:5V', to: 'pot1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w3', from: 'uno:GND', to: 'pot1:GND', color: '#1e293b', kind: 'ground' }
      ],
      initialSensors: { pot: 512 }
    }
  },
  {
    id: 'ard-07',
    moduleId: 'arduino',
    number: 7,
    code: 'ARD-07',
    title: 'Potentiometer Interfacing',
    category: 'Analog I/O',
    aim: 'To interface a 10kΩ potentiometer, display scaled percentage, and trigger a threshold LED.',
    requirements: ['Arduino Uno R3', '10kΩ Potentiometer', 'Green LED'],
    theory: ['Threshold comparison turns an analog sensor into an automated switch when crossing a setpoint.'],
    algorithm: ['Read A0.', 'Compute percent = map(val, 0, 1023, 0, 100).', 'Light Green LED if percent > 50.'],
    procedure: ['Run simulation.', 'Move Pot slider past midpoint to turn ON the Green LED.'],
    program: `const int POT = A0;
const int LED = 11;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int raw = analogRead(POT);
  int pct = map(raw, 0, 1023, 0, 100);
  Serial.print("Pot Percent: ");
  Serial.println(pct);
  if (pct > 50) {
    digitalWrite(LED, HIGH);
  } else {
    digitalWrite(LED, LOW);
  }
}`,
    expectedSummary: 'Green LED activates above 50% potentiometer rotation.',
    observations: [{ parameter: 'Threshold', expected: '> 50% (>512)', observed: 'Verified', remark: 'LED D11' }],
    result: 'Potentiometer threshold interfacing functioned accurately.',
    defaultCircuit: {
      components: [
        { id: 'pot1', type: 'potentiometer', label: '10kΩ Pot', x: 470, y: 312, rotation: 0 },
        { id: 'res1', type: 'resistor', label: '1kΩ', x: 605, y: 312, rotation: 0 },
        { id: 'led1', type: 'led-green', label: 'Limit LED', x: 725, y: 295, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:A0', to: 'pot1:SIG', color: '#f59e0b', kind: 'signal' },
        { id: 'w2', from: 'uno:5V', to: 'pot1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w3', from: 'uno:GND', to: 'pot1:GND', color: '#1e293b', kind: 'ground' },
        { id: 'w4', from: 'uno:D11', to: 'res1:P1', color: '#16a34a', kind: 'signal' },
        { id: 'w5', from: 'res1:P2', to: 'led1:A', color: '#16a34a', kind: 'signal' },
        { id: 'w6', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' }
      ],
      initialSensors: { pot: 700 }
    }
  },
  {
    id: 'ard-08',
    moduleId: 'arduino',
    number: 8,
    code: 'ARD-08',
    title: 'Buzzer Interfacing',
    category: 'Actuators',
    aim: 'To generate an audible tone on a piezo buzzer connected to pin D8 using tone().',
    requirements: ['Arduino Uno R3', 'Piezo Buzzer'],
    theory: ['tone(pin, frequency) produces a 50% duty-cycle square wave driving the piezo diaphragm.'],
    algorithm: ['Configure D8 as OUTPUT.', 'Check button or activate tone(8, 1200).', 'Log frequency to Serial Monitor.'],
    procedure: ['Run simulation.', 'Watch the Buzzer emit animated sound waves when active.'],
    program: `const int BUZZER = 8;

void setup() {
  pinMode(BUZZER, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  tone(BUZZER, 1200);
  Serial.println("Buzzer ON @ 1200 Hz");
}`,
    expectedSummary: 'Piezo buzzer sounds at 1200 Hz with live acoustic indicator.',
    observations: [{ parameter: 'Frequency', expected: '1200 Hz', observed: 'Active', remark: 'Pin D8' }],
    result: 'Piezo buzzer interfacing operated properly with tone().',
    defaultCircuit: {
      components: [{ id: 'buz1', type: 'buzzer', label: 'Piezo D8', x: 600, y: 300, rotation: 0 }],
      wires: [
        { id: 'w1', from: 'uno:D8', to: 'buz1:POS', color: '#f59e0b', kind: 'signal' },
        { id: 'w2', from: 'uno:GND3', to: 'buz1:NEG', color: '#1e293b', kind: 'ground' }
      ]
    }
  },
  {
    id: 'ard-09',
    moduleId: 'arduino',
    number: 9,
    code: 'ARD-09',
    title: 'LDR-Based Automatic Lighting',
    category: 'Sensors',
    aim: 'To turn on an LED automatically when ambient light measured by an LDR on A1 falls below a dark threshold.',
    requirements: ['Arduino Uno R3', 'LDR Sensor', 'Green LED', '10kΩ Resistor'],
    theory: ['LDR resistance increases in darkness, lowering voltage divider output on A1 so Arduino triggers lighting.'],
    algorithm: ['Read LDR on A1.', 'If LDR < 400 (dark), switch LED D7 ON; otherwise OFF.'],
    procedure: ['Run simulation.', 'Slide the LDR Light Level slider below 400 to simulate nightfall.'],
    program: `const int LDR = A1;
const int LAMP = 7;

void setup() {
  pinMode(LAMP, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(LDR);
  Serial.print("LDR Level: ");
  Serial.println(light);
  if (light < 400) {
    digitalWrite(LAMP, HIGH);
    Serial.println("Dark -> Street Light ON");
  } else {
    digitalWrite(LAMP, LOW);
    Serial.println("Bright -> Street Light OFF");
  }
}`,
    expectedSummary: 'Lamp LED D7 switches ON automatically when LDR < 400.',
    observations: [{ parameter: 'Threshold', expected: 'LDR < 400', observed: 'Auto-switched', remark: 'Automatic mode' }],
    result: 'LDR-based automatic street light controller responded immediately to ambient light changes.',
    defaultCircuit: {
      components: [
        { id: 'ldr1', type: 'ldr', label: 'LDR (A1)', x: 470, y: 310, rotation: 0 },
        { id: 'res1', type: 'resistor', label: '1kΩ', x: 605, y: 310, rotation: 0 },
        { id: 'led1', type: 'led-green', label: 'Street Lamp', x: 725, y: 295, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:A1', to: 'ldr1:SIG', color: '#f59e0b', kind: 'signal' },
        { id: 'w2', from: 'uno:5V', to: 'ldr1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w3', from: 'uno:GND', to: 'ldr1:GND', color: '#1e293b', kind: 'ground' },
        { id: 'w4', from: 'uno:D7', to: 'res1:P1', color: '#16a34a', kind: 'signal' },
        { id: 'w5', from: 'res1:P2', to: 'led1:A', color: '#16a34a', kind: 'signal' },
        { id: 'w6', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' }
      ],
      initialSensors: { ldr: 260 }
    }
  },
  {
    id: 'ard-10',
    moduleId: 'arduino',
    number: 10,
    code: 'ARD-10',
    title: 'Ultrasonic Distance Measurement',
    category: 'Sensors',
    aim: 'To measure obstacle distance using HC-SR04 ultrasonic sensor and alert with an LED when distance < 25 cm.',
    requirements: ['Arduino Uno R3', 'HC-SR04 Ultrasonic Sensor', 'Red LED'],
    theory: ['Distance (cm) = echoDuration (µs) / 58, derived from sound speed (~343 m/s) round trip.'],
    algorithm: ['Read echo pulse via pulseIn().', 'Compute distance = duration / 58.', 'Turn alert LED ON if distance < 25 cm.'],
    procedure: ['Run simulation.', 'Adjust Distance (cm) slider to verify Serial Monitor readings and proximity alert.'],
    program: `const int TRIG = 9;
const int ECHO = 10;
const int ALERT = 13;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(ALERT, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  long duration = pulseIn(ECHO, HIGH);
  int distance = duration / 58;
  Serial.print("Distance (cm): ");
  Serial.println(distance);
  if (distance < 25) {
    digitalWrite(ALERT, HIGH);
  } else {
    digitalWrite(ALERT, LOW);
  }
}`,
    expectedSummary: 'Distance computed in cm and alert LED illuminates below 25 cm.',
    observations: [{ parameter: 'Formula', expected: 'duration / 58', observed: 'Accurate cm', remark: 'Range 2–400 cm' }],
    result: 'Ultrasonic distance measurement and proximity alert functioned accurately.',
    defaultCircuit: {
      components: [
        { id: 'us1', type: 'ultrasonic', label: 'HC-SR04', x: 560, y: 78, rotation: 0 },
        { id: 'res1', type: 'resistor', label: '1kΩ', x: 565, y: 300, rotation: 0 },
        { id: 'led1', type: 'led-red', label: 'Alert LED', x: 700, y: 292, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:5V', to: 'us1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w2', from: 'uno:D9', to: 'us1:TRIG', color: '#0284c7', kind: 'signal' },
        { id: 'w3', from: 'uno:D10', to: 'us1:ECHO', color: '#f59e0b', kind: 'signal' },
        { id: 'w4', from: 'uno:GND3', to: 'us1:GND', color: '#1e293b', kind: 'ground' },
        { id: 'w5', from: 'uno:D13', to: 'res1:P1', color: '#ef4444', kind: 'signal' },
        { id: 'w6', from: 'res1:P2', to: 'led1:A', color: '#ef4444', kind: 'signal' },
        { id: 'w7', from: 'led1:K', to: 'uno:GND3', color: '#1e293b', kind: 'ground' }
      ],
      initialSensors: { distanceCm: 18 }
    }
  },
  {
    id: 'ard-11',
    moduleId: 'arduino',
    number: 11,
    code: 'ARD-11',
    title: 'DHT11 Temperature and Humidity Monitoring',
    category: 'Sensors',
    aim: 'To read ambient temperature and relative humidity from a DHT11 sensor and show values on LCD and Serial.',
    requirements: ['Arduino Uno R3', 'DHT11 Sensor', 'LCD 16×2 Display'],
    theory: ['DHT11 transmits calibrated 40-bit digital packets containing integer humidity and temperature values.'],
    algorithm: ['Read temperature and humidity.', 'Print values to Serial Monitor and LCD 16×2.'],
    procedure: ['Run simulation.', 'Adjust Temperature and Humidity sliders and observe LCD updating live.'],
    program: `void setup() {
  lcd.begin(16, 2);
  Serial.begin(9600);
}

void loop() {
  int t = dht.readTemperature();
  int h = dht.readHumidity();
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Temp: ");
  lcd.print(t);
  lcd.print(" C");
  lcd.setCursor(0, 1);
  lcd.print("Hum : ");
  lcd.print(h);
  lcd.print(" %");
  Serial.print("T=");
  Serial.print(t);
  Serial.print("C H=");
  Serial.println(h);
}`,
    expectedSummary: 'Live temperature (°C) and humidity (%) appear on 16×2 LCD and Serial Monitor.',
    observations: [{ parameter: 'DHT11 Readout', expected: 'Temp °C & Hum %', observed: 'Synced live', remark: 'Dual output' }],
    result: 'DHT11 environmental monitoring operated smoothly with live display updates.',
    defaultCircuit: {
      components: [
        { id: 'dht1', type: 'dht11', label: 'DHT11 (D4)', x: 600, y: 312, rotation: 0 },
        { id: 'lcd1', type: 'lcd16x2', label: 'LCD 16x2', x: 600, y: 74, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:5V', to: 'dht1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w2', from: 'uno:D4', to: 'dht1:DATA', color: '#0284c7', kind: 'signal' },
        { id: 'w3', from: 'uno:GND3', to: 'dht1:GND', color: '#1e293b', kind: 'ground' },
        { id: 'w4', from: 'uno:5V', to: 'lcd1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w5', from: 'uno:GND3', to: 'lcd1:GND', color: '#1e293b', kind: 'ground' },
        { id: 'w6', from: 'uno:D12', to: 'lcd1:RS', color: '#f59e0b', kind: 'signal' },
        { id: 'w7', from: 'uno:D11', to: 'lcd1:E', color: '#16a34a', kind: 'signal' },
        { id: 'w8', from: 'uno:D5', to: 'lcd1:D4', color: '#9333ea', kind: 'signal' }
      ],
      initialSensors: { temperature: 29, humidity: 64 }
    }
  },
  {
    id: 'ard-12',
    moduleId: 'arduino',
    number: 12,
    code: 'ARD-12',
    title: 'LCD Interfacing',
    category: 'Displays',
    aim: 'To interface a 16×2 HD44780 LCD module in 4-bit mode and print custom messages.',
    requirements: ['Arduino Uno R3', 'LCD 16×2 Display', 'Jumper Wires'],
    theory: ['4-bit mode reduces required digital lines to RS, E, and D4–D7 while supporting all 16×2 ASCII characters.'],
    algorithm: ['Initialize lcd.begin(16, 2).', 'Position cursor and write row 1 and row 2 text.'],
    procedure: ['Click Run Simulation.', 'Inspect the backlit 16×2 LCD panel displaying the message.'],
    program: `void setup() {
  lcd.begin(16, 2);
  lcd.setCursor(0, 0);
  lcd.print("VIRTUAL MPMC LAB");
  lcd.setCursor(0, 1);
  lcd.print("ARDUINO UNO R3");
}

void loop() {
  Serial.println("LCD Active");
}`,
    expectedSummary: 'LCD renders "VIRTUAL MPMC LAB" on row 1 and "ARDUINO UNO R3" on row 2.',
    observations: [{ parameter: 'LCD Output', expected: '2×16 text', observed: 'Displayed cleanly', remark: '4-bit bus' }],
    result: '16×2 character LCD interfacing worked correctly.',
    defaultCircuit: {
      components: [{ id: 'lcd1', type: 'lcd16x2', label: 'LCD 16x2', x: 600, y: 76, rotation: 0 }],
      wires: [
        { id: 'w1', from: 'uno:D12', to: 'lcd1:RS', color: '#f59e0b', kind: 'signal' },
        { id: 'w2', from: 'uno:D11', to: 'lcd1:E', color: '#16a34a', kind: 'signal' },
        { id: 'w3', from: 'uno:D5', to: 'lcd1:D4', color: '#0284c7', kind: 'signal' },
        { id: 'w4', from: 'uno:5V', to: 'lcd1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w5', from: 'uno:GND3', to: 'lcd1:GND', color: '#1e293b', kind: 'ground' }
      ]
    }
  },
  {
    id: 'ard-13',
    moduleId: 'arduino',
    number: 13,
    code: 'ARD-13',
    title: 'Servo Motor Control',
    category: 'Actuators',
    aim: 'To control the shaft angle (0°–180°) of a micro servo motor using a potentiometer.',
    requirements: ['Arduino Uno R3', 'SG90 Servo Motor', '10kΩ Potentiometer'],
    theory: ['Servo motors interpret 50 Hz pulses (1–2 ms pulse width) as angular shaft positions from 0° to 180°.'],
    algorithm: ['Read potentiometer on A0.', 'Map 0..1023 to 0..180 degrees.', 'Call servo.write(angle).'],
    procedure: ['Run simulation.', 'Rotate Potentiometer slider to watch the servo horn rotate live to the exact angle!'],
    program: `const int POT = A0;

void setup() {
  servo.attach(9);
  Serial.begin(9600);
}

void loop() {
  int val = analogRead(POT);
  int angle = map(val, 0, 1023, 0, 180);
  servo.write(angle);
  Serial.print("Servo Angle: ");
  Serial.println(angle);
}`,
    expectedSummary: 'Servo horn rotates smoothly from 0° to 180° tracking A0.',
    observations: [{ parameter: 'Angle Range', expected: '0°–180°', observed: 'Tracked pot', remark: 'Pin D9' }],
    result: 'Micro servo angular position control functioned accurately.',
    defaultCircuit: {
      components: [
        { id: 'pot1', type: 'potentiometer', label: 'Angle Pot', x: 500, y: 312, rotation: 0 },
        { id: 'srv1', type: 'servo', label: 'SG90 Servo', x: 640, y: 78, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:D9', to: 'srv1:SIG', color: '#f59e0b', kind: 'signal' },
        { id: 'w2', from: 'uno:A0', to: 'pot1:SIG', color: '#0284c7', kind: 'signal' },
        { id: 'w3', from: 'uno:5V', to: 'pot1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w4', from: 'uno:GND', to: 'pot1:GND', color: '#1e293b', kind: 'ground' },
        { id: 'w5', from: 'uno:5V', to: 'srv1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w6', from: 'uno:GND3', to: 'srv1:GND', color: '#1e293b', kind: 'ground' }
      ],
      initialSensors: { pot: 600 }
    }
  },
  {
    id: 'ard-14',
    moduleId: 'arduino',
    number: 14,
    code: 'ARD-14',
    title: 'DC Motor Speed Control Using Potentiometer',
    category: 'Actuators',
    aim: 'To regulate DC motor rotational speed using a potentiometer, NPN transistor driver, and flyback diode.',
    requirements: ['Arduino Uno R3', 'DC Motor', '2N2222 Transistor', '1N4007 Diode', '10kΩ Potentiometer'],
    theory: ['PWM on pin D5 drives the transistor base to vary average voltage across the motor; the diode protects against inductive spikes.'],
    algorithm: ['Read A0.', 'Map to 0–255 PWM.', 'Drive D5 using analogWrite().'],
    procedure: ['Run simulation.', 'Vary Potentiometer slider to accelerate or decelerate the spinning DC motor!'],
    program: `const int POT = A0;
const int MOTOR = 5;

void setup() {
  pinMode(MOTOR, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int val = analogRead(POT);
  int speed = map(val, 0, 1023, 0, 255);
  analogWrite(MOTOR, speed);
  Serial.print("Motor PWM Speed: ");
  Serial.println(speed);
}`,
    expectedSummary: 'DC motor spin speed scales directly with Potentiometer A0 value.',
    observations: [{ parameter: 'PWM Control', expected: '0–255', observed: 'Smooth RPM change', remark: 'Pin D5 + NPN' }],
    result: 'DC motor speed regulation via PWM and transistor stage operated cleanly.',
    defaultCircuit: {
      components: [
        { id: 'bat1', type: 'battery-9v', label: '9V Supply', x: 162, y: 444, rotation: 0 },
        { id: 'pot1', type: 'potentiometer', label: 'Speed Pot', x: 455, y: 312, rotation: 0 },
        { id: 'q1', type: 'transistor', label: '2N2222', x: 610, y: 312, rotation: 0 },
        { id: 'd1', type: 'diode', label: '1N4007', x: 735, y: 312, rotation: 0 },
        { id: 'mtr1', type: 'dc-motor', label: 'DC Motor', x: 680, y: 74, rotation: 0 }
      ],
      wires: [
        { id: 'w1', from: 'uno:D5', to: 'q1:B', color: '#0284c7', kind: 'signal' },
        { id: 'w2', from: 'uno:A0', to: 'pot1:SIG', color: '#f59e0b', kind: 'signal' },
        { id: 'w3', from: 'uno:5V', to: 'pot1:VCC', color: '#ef4444', kind: 'power' },
        { id: 'w4', from: 'uno:GND', to: 'pot1:GND', color: '#1e293b', kind: 'ground' },
        { id: 'w5', from: 'bat1:POS', to: 'bb:BOT+L', color: '#ef4444', kind: 'power' },
        { id: 'w6', from: 'bat1:NEG', to: 'bb:BOT-L', color: '#1e293b', kind: 'ground' },
        { id: 'w7', from: 'uno:GND', to: 'bb:BOT-L', color: '#1e293b', kind: 'ground' },
        { id: 'w8', from: 'uno:GND3', to: 'bb:TOP-L', color: '#1e293b', kind: 'ground' },
        { id: 'w9', from: 'uno:5V', to: 'mtr1:M+', color: '#ef4444', kind: 'power' },
        { id: 'w10', from: 'mtr1:M-', to: 'q1:C', color: '#9333ea', kind: 'signal' },
        { id: 'w11', from: 'q1:E', to: 'bb:TOP-R', color: '#1e293b', kind: 'ground' }
      ],
      initialSensors: { pot: 750 }
    }
  },
  {
    id: 'ard-15',
    moduleId: 'arduino',
    number: 15,
    code: 'ARD-15',
    title: 'Seven-Segment Display Interfacing',
    category: 'Displays',
    aim: 'To drive a single-digit seven-segment LED display and cycle digits 0 through 9 continuously.',
    requirements: ['Arduino Uno R3', 'Seven-Segment Display', 'Current-Limiting Resistors'],
    theory: ['Each segment (a–g) is mapped to a digital pin; activating the correct subset renders digits 0–9.'],
    algorithm: ['Configure segment pins as OUTPUT.', 'Call showDigit() sequentially from 0 to 9 inside loop().'],
    procedure: ['Run simulation.', 'Watch the seven-segment display count up through digits 0–9 live.'],
    program: `void setup() {
  Serial.begin(9600);
}

void loop() {
  showDigit(0);
  Serial.println("Counting 0-9 on 7-Seg");
  delay(500);
}`,
    expectedSummary: 'Seven-segment display cycles cleanly through digits 0–9.',
    observations: [{ parameter: 'Digit Cycle', expected: '0–9', observed: 'Live count', remark: 'Segments a–g active' }],
    result: 'Seven-segment display interfacing successfully displayed sequential digits.',
    defaultCircuit: {
      components: [{ id: 'seg1', type: 'seven-seg', label: '7-Seg Digit', x: 605, y: 300, rotation: 0 }],
      wires: [
        { id: 'w1', from: 'uno:D2', to: 'seg1:A', color: '#ef4444', kind: 'signal' },
        { id: 'w2', from: 'uno:D3', to: 'seg1:B', color: '#f59e0b', kind: 'signal' },
        { id: 'w3', from: 'uno:D4', to: 'seg1:C', color: '#16a34a', kind: 'signal' },
        { id: 'w4', from: 'uno:GND3', to: 'seg1:COM', color: '#1e293b', kind: 'ground' }
      ]
    }
  }
];
