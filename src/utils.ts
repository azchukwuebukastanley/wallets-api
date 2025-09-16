import z from 'zod';
import { envSchema } from './env.validations';

export const validateEnv = (
  config: Record<string, any>,
): Record<string, any> => {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const prettyError = z.treeifyError(parsed.error);
    console.error(
      'Invalid environment variables:',
      JSON.stringify(prettyError, null, 2),
    );
    throw new Error('Environment validation failed (works)');
  }
  return parsed.data;
};
