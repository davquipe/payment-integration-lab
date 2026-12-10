import { createParamDecorator } from '@nestjs/common';

import type { ExecutionContext } from '@nestjs/common';

import type {
  AuthenticatedRequest,
  PublicUser,
} from '../../modules/auth/types/auth.types.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): PublicUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    return request.user;
  },
);
