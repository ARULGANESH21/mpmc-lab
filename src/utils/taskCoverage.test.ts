import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getExperimentCoverage,
  getGlobalNextTask,
  getModuleCoverage,
  getNextTaskForExperiment,
  getOverallCoverage
} from './taskCoverage.ts';
import { ALL_EXPERIMENTS } from '../data/experiments.ts';

const emptyProgress = {
  learnedExperiments: {},
  executedExperiments: {},
  vivaScores: {},
  assessmentScores: {},
  downloadedRecords: []
};

test('experiment task coverage scales 0 -> 20 -> 40 -> 60 -> 80 -> 100%', () => {
  const exp = ALL_EXPERIMENTS[0];
  assert.equal(getExperimentCoverage(exp.id, emptyProgress).percent, 0);
  assert.equal(getNextTaskForExperiment(exp, emptyProgress).step, 'learn');

  const s1 = { ...emptyProgress, learnedExperiments: { [exp.id]: true } };
  assert.equal(getExperimentCoverage(exp.id, s1).percent, 20);
  assert.equal(getNextTaskForExperiment(exp, s1).step, 'trainer');

  const s2 = { ...s1, executedExperiments: { [exp.id]: true } };
  assert.equal(getExperimentCoverage(exp.id, s2).percent, 40);
  assert.equal(getNextTaskForExperiment(exp, s2).step, 'viva');

  const s3 = { ...s2, vivaScores: { [exp.id]: 12 } };
  assert.equal(getExperimentCoverage(exp.id, s3).percent, 60);
  assert.equal(getNextTaskForExperiment(exp, s3).step, 'assessment');

  const s4 = { ...s3, assessmentScores: { [exp.id]: 9 } };
  assert.equal(getExperimentCoverage(exp.id, s4).percent, 80);
  assert.equal(getNextTaskForExperiment(exp, s4).step, 'record');

  const s5 = {
    ...s4,
    downloadedRecords: [
      { id: 'r1', experimentId: exp.id, experimentTitle: exp.title, moduleId: exp.moduleId, downloadedAt: 'now', format: 'PDF' as const }
    ]
  };
  assert.equal(getExperimentCoverage(exp.id, s5).percent, 100);
  assert.equal(getNextTaskForExperiment(exp, s5).step, 'done');
});

test('global next task prioritizes in-progress experiment and calculates module/overall percentages', () => {
  const exp2 = ALL_EXPERIMENTS[1];
  const state = {
    ...emptyProgress,
    learnedExperiments: { [exp2.id]: true },
    executedExperiments: { [exp2.id]: true }
  };
  const next = getGlobalNextTask(state);
  assert.equal(next.experimentId, exp2.id);
  assert.equal(next.step, 'viva');

  const modCov = getModuleCoverage('8051', state);
  assert.equal(modCov.completedTasks, 2);
  assert.equal(modCov.totalTasks, 75);
  assert.equal(modCov.percent, 3);

  const overall = getOverallCoverage(state);
  assert.equal(overall.totalTasks, 225);
  assert.equal(overall.completedTasks, 2);
  assert.equal(overall.percent, 1);
});
