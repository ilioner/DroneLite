import cors from 'cors';
import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { dashboard, experimentCatalog, moduleSnapshots } from './content/catalog.js';
import { examBank, examSummary, filterExamQuestions } from './content/exam/index.js';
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

apiRouter.get('/exam/summary', (_req, res) => {
  res.json({
    success: true,
    data: examSummary,
  });
});

apiRouter.get('/exam', (req, res) => {
  const bank = typeof req.query.bank === 'string' ? req.query.bank : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const chapter = typeof req.query.chapter === 'string' ? req.query.chapter : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const excludeLegacy = req.query.excludeLegacy === '1' || req.query.excludeLegacy === 'true';

  if (!bank && !category && !chapter && !q && !excludeLegacy) {
    res.json({
      success: true,
      data: examBank,
    });
    return;
  }

  const filtered = filterExamQuestions({ bank, category, chapter, excludeLegacy, q });
  res.json({
    success: true,
    data: {
      ...examSummary,
      totalQuestions: filtered.length,
      questions: filtered,
    },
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
