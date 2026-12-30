import cors from 'cors';
import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { dashboard, experimentCatalog, moduleSnapshots } from './content/catalog.js';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { NotFoundError } from './types/errors.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(
  cors({
    origin: [env.corsOrigin, 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(requestLogger);
app.use(
  '/api',
  rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMaxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        error: 'RATE_LIMIT_EXCEEDED',
        message: '请求过于频繁，请稍后再试。',
      });
    },
  })
);

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'drone-lite-backend',
    timestamp: new Date().toISOString(),
  });
});

app.get('/ready', (_req, res) => {
  res.json({ status: 'ready' });
});

const apiRouter = Router();

apiRouter.get('/dashboard', (_req, res) => {
  res.json({
    success: true,
    data: dashboard,
  });
});

apiRouter.get('/experiments', (_req, res) => {
  res.json({
    success: true,
    data: experimentCatalog,
  });
});

apiRouter.get('/modules/:key', (req, res, next) => {
  const snapshot = moduleSnapshots[req.params.key];
  if (!snapshot) {
    next(new NotFoundError('未找到对应模块。'));
    return;
  }

  res.json({
    success: true,
    data: snapshot,
  });
});

app.use('/api', apiRouter);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'NOT_FOUND',
    message: '请求的资源不存在。',
  });
});

app.use(errorHandler);

export default app;
