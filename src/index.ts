import express from 'express';
import { startWorker } from './worker';
import hotelsRouter from './routes/hotels';
import supplierARouter from './routes/supplierA';
import supplierBRouter from './routes/supplierB';
import healthRouter from './routes/health';
import logger from './logger';

const app = express();
app.use(express.json());

app.use('/api/hotels', hotelsRouter);
app.use('/supplierA', supplierARouter);
app.use('/supplierB', supplierBRouter);
app.use('/health', healthRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

const PORT = parseInt(process.env.PORT || '3000', 10);

async function main() {
  // Start Temporal worker in background (runs until process exits)
  startWorker().catch((err) => {
    logger.error('Temporal worker crashed', { error: err.message });
    process.exit(1);
  });

  app.listen(PORT, () => {
    logger.info(`Hotel Offer Orchestrator running`, { port: PORT });
    logger.info(`Endpoints ready:
  GET  http://localhost:${PORT}/api/hotels?city=delhi
  GET  http://localhost:${PORT}/api/hotels?city=delhi&minPrice=5000&maxPrice=8000
  GET  http://localhost:${PORT}/health
  GET  http://localhost:${PORT}/supplierA/hotels
  GET  http://localhost:${PORT}/supplierB/hotels`);
  });
}

main().catch((err) => {
  logger.error('Startup failed', { error: err.message });
  process.exit(1);
});
