import { Body, Controller, Get, Module, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  type AdminUserQuery,
  adminUserQuerySchema,
  adminUserSchema,
  profileSchema,
  type ProfileUpdateInput,
  profileUpdateSchema,
  type RoleUpdateInput,
  roleUpdateSchema,
  type SuspendInput,
  suspendSchema,
  uuidSchema,
} from '@paperly/shared';
import { Endpoint } from '../../common/endpoint.js';
import { Ctx, Me, type Principal, type RequestContext } from '../../common/request-context.js';
import { zod } from '../../common/zod.pipe.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@Controller('users/me')
export class ProfileController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Endpoint({ summary: 'Your profile', access: 'authenticated', response: profileSchema })
  async read(@Me() user: Principal) {
    return { data: await this.users.profile(user.id) };
  }

  @Put()
  @Endpoint({
    summary: 'Update your profile',
    access: 'authenticated',
    body: profileUpdateSchema,
    response: profileSchema,
  })
  async update(@Me() user: Principal, @Body(zod(profileUpdateSchema)) body: ProfileUpdateInput) {
    return { data: await this.users.updateProfile(user.id, body) };
  }
}

@ApiTags('Administration: users')
@Controller('admin/users')
export class UserAdminController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Endpoint({
    summary: 'Search users',
    access: ['users.read'],
    query: adminUserQuerySchema,
    response: adminUserSchema,
    paginated: true,
  })
  list(@Query(zod(adminUserQuerySchema)) query: AdminUserQuery) {
    return this.users.list(query);
  }

  @Put(':id/role')
  @Endpoint({
    summary: 'Change a role',
    access: ['users.manage'],
    body: roleUpdateSchema,
    response: adminUserSchema,
  })
  async role(
    @Param('id', zod(uuidSchema)) id: string,
    @Body(zod(roleUpdateSchema)) body: RoleUpdateInput,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.users.setRole(id, body.role, ctx) };
  }

  @Post(':id/suspend')
  @Endpoint({
    summary: 'Suspend an account and end its sessions',
    access: ['users.manage'],
    body: suspendSchema,
    response: adminUserSchema,
  })
  async suspend(
    @Param('id', zod(uuidSchema)) id: string,
    @Body(zod(suspendSchema)) body: SuspendInput,
    @Ctx() ctx: RequestContext,
  ) {
    return { data: await this.users.suspend(id, body.reason, ctx) };
  }

  @Post(':id/reactivate')
  @Endpoint({
    summary: 'Lift a suspension',
    access: ['users.manage'],
    response: adminUserSchema,
  })
  async reactivate(@Param('id', zod(uuidSchema)) id: string, @Ctx() ctx: RequestContext) {
    return { data: await this.users.reactivate(id, ctx) };
  }

  @Post(':id/revoke-sessions')
  @Endpoint({
    summary: 'Sign a user out everywhere',
    access: ['users.manage'],
    response: adminUserSchema,
  })
  async revoke(@Param('id', zod(uuidSchema)) id: string, @Ctx() ctx: RequestContext) {
    return { data: await this.users.revokeSessions(id, ctx) };
  }
}

@Module({ controllers: [ProfileController, UserAdminController], providers: [UsersService] })
export class UsersModule {}
