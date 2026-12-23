import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPERIMENTS_8086 } from '../data/experiments8086';
import { assemble8086, createInitial8086State, run8086Program } from './sim8086';

test('All 15 8086 experiments assemble cleanly with zero errors', () => {
  assert.equal(EXPERIMENTS_8086.length, 15);
  for (const exp of EXPERIMENTS_8086) {
    const prog = assemble8086(exp.program);
    assert.deepEqual(prog.errors, [], `Assembly errors in ${exp.id}: ${JSON.stringify(prog.errors)}`);
    assert.ok(prog.instructions.length > 0, `No instructions parsed in ${exp.id}`);
  }
});

test('All 15 8086 experiments execute to completion and produce meaningful outputs', () => {
  for (const exp of EXPERIMENTS_8086) {
    const prog = assemble8086(exp.program);
    const result = run8086Program(prog, createInitial8086State());
    assert.equal(result.halted, true, `${exp.id} did not halt cleanly`);
    assert.ok(result.stepCount > 0, `${exp.id} executed zero steps`);
    assert.ok(result.logs.length > 0, `${exp.id} generated empty logs`);
    assert.match(result.sevenSegHex, /^[0-9A-F]{4}$/, `${exp.id} 7-seg hex format invalid`);

    if (exp.id === '8086-12') {
      // Factorial of 5 = 120 = 0x0078
      assert.equal(result.AX, 120, `Factorial 5! should be 120 (0078H), got ${result.AX}`);
    }
  }
});
