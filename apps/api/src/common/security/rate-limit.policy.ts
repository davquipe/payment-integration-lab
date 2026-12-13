import type { ExecutionContext } from '@nestjs/common';

import { AuthController } from '../../modules/auth/auth.controller.js';

import { WebhooksController } from '../../modules/webhooks/webhooks.controller.js';

export const RATE_LIMITS = {
  ttl: 60000,
  default: 120,
  login: 10,
  register: 5,
  refresh: 30,
  logout: 30,
} as const;

export function resolveRateLimit(context: ExecutionContext): number {
  if (context.getClass() !== AuthController) {
    return RATE_LIMITS.default;
  }

  switch (context.getHandler().name) {
    case 'login':
      return RATE_LIMITS.login;

    case 'register':
      return RATE_LIMITS.register;

    case 'refresh':
      return RATE_LIMITS.refresh;

    case 'logout':
      return RATE_LIMITS.logout;

    default:
      return RATE_LIMITS.default;
  }
}

export function shouldSkipRateLimit(context: ExecutionContext): boolean {
  return (
    context.getClass() === WebhooksController &&
    context.getHandler().name === 'handleStripeWebhook'
  );
}
