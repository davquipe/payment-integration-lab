import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  PORT: Joi.number().integer().min(1).max(65535).default(3000),

  API_PREFIX: Joi.string().default('api'),

  CORS_ORIGIN: Joi.string().uri().required(),

  DATABASE_URL: Joi.string()
    .uri({
      scheme: ['postgresql', 'postgres'],
    })
    .required(),

  JWT_ACCESS_SECRET: Joi.string().hex().length(64).required(),

  STRIPE_SECRET_KEY: Joi.string()
    .pattern(/^sk_test_[A-Za-z0-9]+$/)
    .required(),

  STRIPE_RETURN_BASE_URL: Joi.string()
    .uri({
      scheme: ['http', 'https'],
    })
    .required(),

  STRIPE_WEBHOOK_SECRET: Joi.string()
    .pattern(/^whsec_\S+$/)
    .required(),
});
