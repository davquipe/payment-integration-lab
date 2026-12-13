import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  PORT: Joi.number().integer().min(1).max(65535).default(3000),

  API_PREFIX: Joi.string()
    .pattern(/^[a-z0-9]+(?:[-/][a-z0-9]+)*$/)
    .default('api'),

  CORS_ORIGIN: Joi.string()
    .uri({
      scheme: ['http', 'https'],
    })
    .required(),

  DATABASE_URL: Joi.string()
    .uri({
      scheme: ['postgresql', 'postgres'],
    })
    .required(),

  JWT_ACCESS_SECRET: Joi.string()
    .pattern(/^[a-fA-F0-9]{64}$/)
    .required(),

  STRIPE_SECRET_KEY: Joi.string()
    .pattern(/^sk_test_[A-Za-z0-9]+$/)
    .required(),

  STRIPE_RETURN_BASE_URL: Joi.string()
    .uri({
      scheme: ['http', 'https'],
    })
    .required(),

  STRIPE_WEBHOOK_SECRET: Joi.string()
    .pattern(/^whsec_[A-Za-z0-9]+$/)
    .required(),
}).unknown(true);

export function validateEnvironment(
  input: Record<string, unknown>,
): Record<string, unknown> {
  const result = envValidationSchema.validate(input, {
    abortEarly: false,
    allowUnknown: true,
  });

  if (result.error) {
    const invalidFields = [
      ...new Set(result.error.details.map(({ path }) => path.join('.'))),
    ];

    throw new Error(
      `Invalid environment configuration: ${invalidFields.join(', ')}`,
    );
  }

  const config = result.value as Record<string, unknown>;

  const originValue = String(config.CORS_ORIGIN);

  const returnValue = String(config.STRIPE_RETURN_BASE_URL);

  const origin = new URL(originValue);

  const returnUrl = new URL(returnValue);

  if (originValue !== origin.origin) {
    throw new Error(
      'CORS_ORIGIN must be a canonical origin without a path or trailing slash',
    );
  }

  if (
    returnUrl.username ||
    returnUrl.password ||
    returnUrl.search ||
    returnUrl.hash ||
    returnUrl.pathname !== '/checkout'
  ) {
    throw new Error(
      'STRIPE_RETURN_BASE_URL must point to the frontend checkout path',
    );
  }

  if (returnUrl.origin !== origin.origin) {
    throw new Error(
      'Stripe return URL must match the configured frontend origin',
    );
  }

  if (config.NODE_ENV === 'production' && origin.protocol !== 'https:') {
    throw new Error('Production requires an HTTPS frontend origin');
  }

  return config;
}
