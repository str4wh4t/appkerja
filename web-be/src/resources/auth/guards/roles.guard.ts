import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { User } from '../../users/entities/user.entity.js';
import { isActiveSuperadmin } from '../session-access.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no roles required, allow access
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    // Get user from context
    const ctx = GqlExecutionContext.create(context);
    const graphqlContext = ctx.getContext();
    const request = graphqlContext.req || graphqlContext.request;
    const user: User = request?.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    if (isActiveSuperadmin(user)) {
      return true;
    }

    const activeRole = user.activeRoleCode?.trim() || '';
    const hasRole = Boolean(activeRole) && requiredRoles.includes(activeRole);

    if (!hasRole) {
      throw new ForbiddenException(
        `Insufficient permissions. Required roles: ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}
