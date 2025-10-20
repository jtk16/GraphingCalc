import type { TaskResult } from '../types';

export async function compute(query: string): Promise<TaskResult> {
  const isPlot = /plot/i.test(query);
  if (isPlot) {
    return {
      latex: 'y = \\sin(x)',
      steps: [],
      plots: [
        {
          kind: 'cartesian2d',
          annotations: ['Auto-generated demo'],
          range: { var: 'x', min: -6.28, max: 6.28, steps: 200 },
        },
      ],
      values: {},
    };
  }
  return { latex: 'Unsupported query in demo', steps: [], plots: [], values: {} };
}

