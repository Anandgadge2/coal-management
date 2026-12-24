import type { Request, Response, NextFunction } from 'express';

const USE_COLOR = !process.env.NO_COLOR && process.env.FORCE_COLOR !== '0';

const paint = (code: string, text: string): string =>
  USE_COLOR ? `\x1b[${code}m${text}\x1b[0m` : text;

const dim = (text: string) => paint('2', text);
const bold = (text: string) => paint('1', text);
const green = (text: string) => paint('32', text);
const cyan = (text: string) => paint('36', text);
const yellow = (text: string) => paint('33', text);
const red = (text: string) => paint('31', text);
const magenta = (text: string) => paint('35', text);

function timestamp(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  return dim(`${h}:${m}:${s}`);
}

function formatLine(level: string, colorize: (s: string) => string, message: string): string {
  const badge = colorize(level.padEnd(5));
  return `${timestamp()}  ${badge}  ${message}`;
}

function formatStatus(status: number): string {
  const text = String(status);
  if (status >= 500) return red(bold(text));
  if (status >= 400) return yellow(bold(text));
  if (status >= 300) return cyan(text);
  return green(bold(text));
}

function formatMethod(method: string): string {
  const padded = method.padEnd(6);
  switch (method) {
    case 'GET':
      return cyan(padded);
    case 'POST':
      return green(padded);
    case 'PUT':
    case 'PATCH':
      return yellow(padded);
    case 'DELETE':
      return red(padded);
    default:
      return magenta(padded);
  }
}

function formatDuration(ms: number): string {
  const label = ms < 1000 ? `${ms.toFixed(0)}ms` : `${(ms / 1000).toFixed(2)}s`;
  if (ms >= 1000) return red(label);
  if (ms >= 300) return yellow(label);
  return dim(label);
}

export const logger = {
  info(message: string): void {
    console.log(formatLine('INFO', cyan, message));
  },

  ready(message: string): void {
    console.log(formatLine('READY', green, message));
  },

  warn(message: string): void {
    console.warn(formatLine('WARN', yellow, message));
  },

  error(message: string, err?: unknown): void {
    console.error(formatLine('ERROR', red, message));
    if (err instanceof Error) {
      const details = err.stack ?? err.message;
      for (const line of details.split('\n')) {
        console.error(`          ${dim('│')} ${red(line)}`);
      }
    } else if (err !== undefined) {
      console.error(`          ${dim('│')} ${String(err)}`);
    }
  },

  banner(options: { url: string; env: string; corsOrigins: string[] }): void {
    const rule = dim('─'.repeat(56));
    const line = (label: string, value: string) =>
      `  ${dim(label.padEnd(10))} ${value}`;

    console.log('');
    console.log(`  ${bold(green('▲ CoalFlow Express API'))} ${dim('ready')}`);
    console.log(`  ${rule}`);
    console.log(line('Local', cyan(bold(options.url))));
    console.log(line('Env', options.env === 'production' ? yellow(options.env) : green(options.env)));
    console.log(line('CORS', dim(options.corsOrigins.join(', '))));
    console.log(`  ${rule}`);
    console.log('');
  },
};

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = performance.now();
  const path = req.originalUrl || req.url;

  res.on('finish', () => {
    const durationMs = performance.now() - start;
    const status = res.statusCode;
    const level = status >= 500 ? 'ERROR' : status >= 400 ? 'WARN' : 'HTTP';
    const badgeColor = status >= 500 ? red : status >= 400 ? yellow : dim;

    const msg = `${formatMethod(req.method)} ${path}  ${formatStatus(status)}  ${formatDuration(durationMs)}`;
    console.log(formatLine(level, badgeColor, msg));
  });

  next();
}
