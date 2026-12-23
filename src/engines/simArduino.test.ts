import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPERIMENTS_ARDUINO } from '../data/experimentsArduino';
import {
  compileArduinoSketch,
  createInitialArduinoState,
  DEFAULT_ARDUINO_SENSORS,
  stepArduinoLoop
} from './simArduino';

test('All 15 Arduino experiments compile cleanly with zero errors', () => {
  assert.equal(EXPERIMENTS_ARDUINO.length, 15);
  for (const exp of EXPERIMENTS_ARDUINO) {
    const compiled = compileArduinoSketch(exp.program);
    assert.deepEqual(compiled.errors, [], `Compile errors in ${exp.id}: ${JSON.stringify(compiled.errors)}`);
    assert.ok(
      compiled.setupStatements.length + compiled.loopStatements.length > 0,
      `Empty sketch statements in ${exp.id}`
    );
  }
});

test('All 15 Arduino sketches step cleanly and update hardware state', () => {
  for (const exp of EXPERIMENTS_ARDUINO) {
    const compiled = compileArduinoSketch(exp.program);
    const sensors = { ...DEFAULT_ARDUINO_SENSORS, ...(exp.defaultCircuit?.initialSensors ?? {}) };
    let state = createInitialArduinoState();
    state = stepArduinoLoop(state, compiled, sensors);
    state = stepArduinoLoop(state, compiled, sensors);
    assert.equal(state.loopTick, 2, `${exp.id} loopTick should advance`);
    if (exp.id === 'ard-11') {
      assert.equal(state.serialLines[0], `T=${sensors.temperature}C H=${sensors.humidity}`);
    }
  }
});
