import express from 'express';
import cors, { type CorsOptions } from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { listingsRouter } from './routes/listings.js';
import { pagesRouter } from './routes/pages.js';
import { logger, requestLogger } from './utils/logger.js';

const app = express();
app.disable('x-powered-by');
const helmetMiddleware = (
  typeof helmet === 'function'
    ? helmet
    : (helmet as unknown as { default: typeof helmet }).default
) as unknown as () => express.RequestHandler;
app.use(helmetMiddleware());

const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin) {
      callback(null, true);
      return;
    }
    const normalizedOrigin = origin.replace(/\/+$/, '');
    const isAllowedExact =
      env.frontendOrigin.includes(normalizedOrigin) ||
      normalizedOrigin === 'https://coal-frontend-pugarch.vercel.app';
    const isLocalhost =
      env.nodeEnv !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin);
    const isVercelPreview = /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalizedOrigin);

    if (isAllowedExact || isLocalhost || isVercelPreview) {
      callback(null, true);
      return;
    }
    callback(new Error(`CORS blocked origin: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Requested-With'],
  exposedHeaders: ['X-Correlation-Id'],
  maxAge: 86400,
};

app.use(cors(corsOptions));
app.options('/{*splat}', cors(corsOptions));
app.use(express.json({ limit: '1mb' }));
app.use(requestLogger);

app.use('/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/listings', listingsRouter);
app.use('/api/v1/pages', pagesRouter);

app.listen(env.port, () => {
  logger.banner({
    url: `http://localhost:${env.port}`,
    env: env.nodeEnv,
    corsOrigins: env.frontendOrigin,
  });
});
