import { NativeConnection, Worker } from '@temporalio/worker';
import * as activities from './activities';
import logger from './logger';
import path from 'path';

export async function startWorker(): Promise<void> {
  const address = process.env.TEMPORAL_ADDRESS || 'localhost:7233';

  const connection = await NativeConnection.connect({ address });

  const worker = await Worker.create({
    connection,
    namespace: 'default',
    taskQueue: 'hotel-offers',
    workflowsPath: path.join(__dirname, 'workflows'),
    activities,
  });

  logger.info('Temporal worker started', { taskQueue: 'hotel-offers', address });
  await worker.run();
}

// Allow running as standalone process
if (require.main === module) {
  startWorker().catch((err) => {
    logger.error('Worker failed to start', { error: err.message });
    process.exit(1);
  });
}
