type Level = 'debug' | 'info' | 'warn' | 'error';

const ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

function threshold(): number {
  const value = process.env.LOG_LEVEL;
  return value === 'debug' || value === 'info' || value === 'warn' || value === 'error'
    ? ORDER[value]
    : ORDER.info;
}

export function log(level: Level, msg: string, fields: Record<string, unknown> = {}): void {
  if (ORDER[level] < threshold()) return;
  const line = JSON.stringify({ level, msg, time: new Date().toISOString(), ...fields });
  process.stdout.write(`${line}\n`);
}
