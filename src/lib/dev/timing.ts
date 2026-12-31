import 'server-only';

export async function timed<T>(step: string, work: () => PromiseLike<T>): Promise<T> {
  if (process.env.TIMING_LOG !== '1') return await work();
  const start = performance.now();
  try {
    return await work();
  } finally {
    console.info(`${step} ${Math.round(performance.now() - start)}ms`);
  }
}
