import { Connection, Client } from '@temporalio/client';
import logger from '../logger';

let temporalClient: Client | null = null;

export async function getTemporalClient(): Promise<Client> {
  if (temporalClient) return temporalClient;

  const address = process.env.TEMPORAL_ADDRESS || 'localhost:7233';

  const connection = await Connection.connect({ address });
  temporalClient = new Client({ connection });

  logger.info('Temporal client connected', { address });
  return temporalClient;
}
