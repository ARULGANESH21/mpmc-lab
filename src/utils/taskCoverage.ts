// Pure Task Coverage, Learning-Gate & Guided Next-Task Engine
// Each experiment consists of 5 sequential tasks (20% each = 100% total):
// 1. Learning Guide   2. Trainer Lab   3. Viva Voce   4. Assessment   5. Lab Record PDF

import { ALL_EXPERIMENTS } from '../data/experiments';
import { ExperimentItem, LabProgressState, ModuleId, WorkspaceTab } from '../types/lab';

export type TaskStepKey = 'learn' | 'trainer' | 'viva' | 'assessment' | 'record';

export interface ExperimentCoverage {
  experimentId: string;
  learn: boolean;
  trainer: boolean;
  viva: boolean;
  assessment: boolean;
  record: boolean;
  completedTasks: number;
  totalTasks: 5;
  percent: number;
}

export interface ModuleCoverage {
  moduleId: ModuleId;
  totalExps: number;
  fullyCompletedExps: number;
  learnedCount: number;
  executedCount: number;
  vivaCount: number;
  assessmentCount: number;
  recordCount: number;
  completedTasks: number;
  totalTasks: number;
  percent: number;
}

export interface OverallCoverage {
  totalExps: number;
  fullyCompletedExps: number;
  learnedCount: number;
  executedCount: number;
  vivaCount: number;
  assessmentCount: number;
  recordCount: number;
  completedTasks: number;
  totalTasks: number;
  percent: number;
}

export interface GuidedNextTask {
  experimentId: string;
  experimentCode: string;
  experimentTitle: string;
  moduleId: ModuleId;
  step: TaskStepKey | 'done';
  targetTab: WorkspaceTab;
  title: string;
  description: string;
  actionLabel: string;
  experimentPercent: number;
}

export function getExperimentCoverage(
  experimentId: string,
  state: Pick<
    LabProgressState,
    'learnedExperiments' | 'executedExperiments' | 'vivaScores' | 'assessmentScores' | 'downloadedRecords'
  >
): ExperimentCoverage {
  const learn = Boolean(state.learnedExperiments?.[experimentId]);
  const trainer = Boolean(state.executedExperiments?.[experimentId]);
  const viva = state.vivaScores?.[experimentId] !== undefined;
  const assessment = state.assessmentScores?.[experimentId] !== undefined;
  const record = (state.downloadedRecords ?? []).some((r) => r.experimentId === experimentId);
  const completedTasks = [learn, trainer, viva, assessment, record].filter(Boolean).length;
  return {
    experimentId,
    learn,
    trainer,
    viva,
    assessment,
    record,
    completedTasks,
    totalTasks: 5,
    percent: Math.round((completedTasks / 5) * 100)
  };
}

export function getModuleCoverage(
  moduleId: ModuleId,
  state: Pick<
    LabProgressState,
    'learnedExperiments' | 'executedExperiments' | 'vivaScores' | 'assessmentScores' | 'downloadedRecords'
  >,
  experiments: ExperimentItem[] = ALL_EXPERIMENTS
): ModuleCoverage {
  const modExps = experiments.filter((e) => e.moduleId === moduleId);
  let learnedCount = 0;
  let executedCount = 0;
  let vivaCount = 0;
  let assessmentCount = 0;
  let recordCount = 0;
  let completedTasks = 0;
  let fullyCompletedExps = 0;

  for (const exp of modExps) {
    const c = getExperimentCoverage(exp.id, state);
    if (c.learn) learnedCount += 1;
    if (c.trainer) executedCount += 1;
    if (c.viva) vivaCount += 1;
    if (c.assessment) assessmentCount += 1;
    if (c.record) recordCount += 1;
    if (c.completedTasks === 5) fullyCompletedExps += 1;
    completedTasks += c.completedTasks;
  }

  const totalTasks = modExps.length * 5;
  return {
    moduleId,
    totalExps: modExps.length,
    fullyCompletedExps,
    learnedCount,
    executedCount,
    vivaCount,
    assessmentCount,
    recordCount,
    completedTasks,
    totalTasks,
    percent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  };
}

export function getOverallCoverage(
  state: Pick<
    LabProgressState,
    'learnedExperiments' | 'executedExperiments' | 'vivaScores' | 'assessmentScores' | 'downloadedRecords'
  >,
  experiments: ExperimentItem[] = ALL_EXPERIMENTS
): OverallCoverage {
  const mods: ModuleId[] = ['8051', '8086', 'arduino'];
  const list = mods.map((m) => getModuleCoverage(m, state, experiments));
  const totalTasks = list.reduce((a, b) => a + b.totalTasks, 0);
  const completedTasks = list.reduce((a, b) => a + b.completedTasks, 0);
  return {
    totalExps: list.reduce((a, b) => a + b.totalExps, 0),
    fullyCompletedExps: list.reduce((a, b) => a + b.fullyCompletedExps, 0),
    learnedCount: list.reduce((a, b) => a + b.learnedCount, 0),
    executedCount: list.reduce((a, b) => a + b.executedCount, 0),
    vivaCount: list.reduce((a, b) => a + b.vivaCount, 0),
    assessmentCount: list.reduce((a, b) => a + b.assessmentCount, 0),
    recordCount: list.reduce((a, b) => a + b.recordCount, 0),
    completedTasks,
    totalTasks,
    percent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  };
}

export function getNextTaskForExperiment(
  exp: ExperimentItem,
  state: Pick<
    LabProgressState,
    'learnedExperiments' | 'executedExperiments' | 'vivaScores' | 'assessmentScores' | 'downloadedRecords'
  >
): GuidedNextTask {
  const cov = getExperimentCoverage(exp.id, state);
  const base = {
    experimentId: exp.id,
    experimentCode: exp.code,
    experimentTitle: exp.title,
    moduleId: exp.moduleId,
    experimentPercent: cov.percent
  };

  if (!cov.learn) {
    return {
      ...base,
      step: 'learn',
      targetTab: 'simulator',
      title: `Read Learning Guide: ${exp.title}`,
      description: 'Understand the concept, theory, and procedure first. Mark it completed to unlock the trainer.',
      actionLabel: 'Open Learning Guide'
    };
  }
  if (!cov.trainer) {
    return {
      ...base,
      step: 'trainer',
      targetTab: 'simulator',
      title: `Run ${exp.moduleId.toUpperCase()} Trainer: ${exp.title}`,
      description: 'Learning guide completed. Now execute the program on the virtual trainer kit to observe real output.',
      actionLabel: 'Go to Trainer'
    };
  }
  if (!cov.viva) {
    return {
      ...base,
      step: 'viva',
      targetTab: 'viva',
      title: `Take Viva Voce: ${exp.title}`,
      description: 'Trainer executed! Answer 15 viva questions to verify conceptual understanding.',
      actionLabel: 'Start Viva Voce'
    };
  }
  if (!cov.assessment) {
    return {
      ...base,
      step: 'assessment',
      targetTab: 'assessment',
      title: `Complete Online Assessment: ${exp.title}`,
      description: 'Viva finished. Take the 10-question assessment to score this experiment.',
      actionLabel: 'Take Assessment'
    };
  }
  if (!cov.record) {
    return {
      ...base,
      step: 'record',
      targetTab: 'record',
      title: `Generate Lab Record PDF: ${exp.title}`,
      description: 'Assessment complete! Export your formatted academic PDF lab record to reach 100%.',
      actionLabel: 'Generate PDF Record'
    };
  }
  return {
    ...base,
    step: 'done',
    targetTab: 'record',
    title: `${exp.title} — 100% Complete`,
    description: 'All 5 tasks completed for this experiment. Proceed to the next experiment or export your lab report.',
    actionLabel: 'View Record'
  };
}

export function getNextExperiment(
  currentExpId: string,
  experiments: ExperimentItem[] = ALL_EXPERIMENTS
): ExperimentItem | null {
  const idx = experiments.findIndex((e) => e.id === currentExpId);
  if (idx === -1 || idx + 1 >= experiments.length) return null;
  return experiments[idx + 1];
}

export function getGlobalNextTask(
  state: Pick<
    LabProgressState,
    'learnedExperiments' | 'executedExperiments' | 'vivaScores' | 'assessmentScores' | 'downloadedRecords'
  >,
  experiments: ExperimentItem[] = ALL_EXPERIMENTS
): GuidedNextTask {
  // First prioritize any experiment that is partially started (1..4 tasks done)
  for (const exp of experiments) {
    const cov = getExperimentCoverage(exp.id, state);
    if (cov.completedTasks > 0 && cov.completedTasks < 5) {
      return getNextTaskForExperiment(exp, state);
    }
  }
  // Otherwise pick the first experiment with 0 tasks done
  for (const exp of experiments) {
    const cov = getExperimentCoverage(exp.id, state);
    if (cov.completedTasks === 0) {
      return getNextTaskForExperiment(exp, state);
    }
  }
  // All experiments 100% completed
  const first = experiments[0];
  return {
    experimentId: first.id,
    experimentCode: first.code,
    experimentTitle: first.title,
    moduleId: first.moduleId,
    step: 'done',
    targetTab: 'record',
    title: 'All Laboratory Tasks Completed (100%)',
    description: 'Every learning guide, trainer run, viva, assessment, and PDF record is complete. Download your full Task Coverage Report!',
    actionLabel: 'Open Lab Records',
    experimentPercent: 100
  };
}
