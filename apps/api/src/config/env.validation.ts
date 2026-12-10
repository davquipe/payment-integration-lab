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
});
