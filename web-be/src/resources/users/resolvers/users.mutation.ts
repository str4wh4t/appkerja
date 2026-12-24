import { Resolver, Mutation, Args, ID } from '@nestjs/graphql';
import { BadRequestException, UseGuards } from '@nestjs/common';
import { UsersService } from '../users.service.js';
import { User } from '../entities/user.entity.js';
import {
  UserCreateInput,
  UserUpdateInput,
  UserAssignRolesInput,
  UserMoveTenantInput,
  UsersOwnUpdateProfileInput,
  UsersOwnAvatarUpdateInput,
} from '../dto/index.js';
import { PermissionsGuard, RolesGuard } from '../../auth/guards/index.js';
import { Permissions, Roles, CurrentUser } from '../../auth/decorators/index.js';
import { SUPERADMIN_ROLE_CODE } from '../../roles/entities/role.entity.js';
import { EmailService } from '../../email/email.service.js';
import { Throttle } from '@nestjs/throttler';
import { GraphqlThrottlerGuard } from '../../auth/guards/graphql-throttler.guard.js';
import { readEmailRateLimits } from '../../email/email-rate-limit.js';

const EMAIL_RATE_LIMITS = readEmailRateLimits();

@Resolver(() => User)
export class UsersMutation {
  constructor(
    private readonly usersService: UsersService,
    private readonly emailService: EmailService,
  ) {}

  @Mutation(() => User)
  @UseGuards(PermissionsGuard)
  @Permissions('users.create')
  async usersCreate(
    @Args('userCreateInput') userCreateInput: UserCreateInput,
    @CurrentUser() currentUser: User,
  ): Promise<User> {
    return this.usersService.create(userCreateInput, currentUser);
  }

  @Mutation(() => User, {
    nullable: true,
    description:
      'Update user lain. Record diri sendiri ditolak; profil sendiri memakai usersOwnUpdateProfile.',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('users.update')
  async usersUpdate(
    @Args('id', { type: () => ID }) id: string,
    @Args('userUpdateInput') userUpdateInput: UserUpdateInput,
    @CurrentUser() currentUser: User,
  ): Promise<User | null> {
    return this.usersService.update(id, userUpdateInput, currentUser);
  }

  @Mutation(() => User, {
    name: 'usersOwnUpdateProfile',
    nullable: true,
    description:
      'Update profil user yang sedang login (nama, telepon). Tanpa upload file; JWT wajib.',
  })
  async usersOwnUpdateProfile(
    @Args('usersOwnUpdateProfileInput')
    usersOwnUpdateProfileInput: UsersOwnUpdateProfileInput,
    @CurrentUser() currentUser: User,
  ): Promise<User | null> {
    return this.usersService.updateOwnProfile(
      currentUser,
      usersOwnUpdateProfileInput,
    );
  }

  @Mutation(() => User, {
    name: 'usersOwnAvatarUpdate',
    nullable: true,
    description:
      'Ganti avatar user yang sedang login. JWT wajib. `isPublicUpload` memilih bucket S3.',
  })
  async usersOwnAvatarUpdate(
    @Args('usersOwnAvatarUpdateInput')
    usersOwnAvatarUpdateInput: UsersOwnAvatarUpdateInput,
    @CurrentUser() currentUser: User,
  ): Promise<User | null> {
    const file = await usersOwnAvatarUpdateInput.fileUpload;
    const isPublic = usersOwnAvatarUpdateInput.isPublicUpload === true;
    return this.usersService.updateOwnAvatar(currentUser, file, isPublic);
  }

  @Mutation(() => User, {
    name: 'usersOwnAvatarDelete',
    nullable: true,
    description: 'Hapus avatar user yang sedang login. JWT wajib.',
  })
  async usersOwnAvatarDelete(
    @CurrentUser() currentUser: User,
  ): Promise<User | null> {
    return this.usersService.deleteOwnAvatar(currentUser);
  }

  @Mutation(() => Boolean, {
    name: 'usersDelete',
    description: 'Soft-delete user lain. Record diri sendiri ditolak.',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('users.delete')
  async usersDelete(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() currentUser: User,
  ): Promise<boolean> {
    await this.usersService.remove(id, currentUser);
    return true;
  }

  @Mutation(() => Boolean, {
    name: 'usersForceDelete',
    description:
      'Hapus permanen user lain yang sudah soft-delete. Record diri sendiri ditolak.',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('users.force_delete')
  async usersForceDelete(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() currentUser: User,
  ): Promise<boolean> {
    await this.usersService.forceDelete(id, currentUser);
    return true;
  }

  @Mutation(() => User, {
    name: 'usersRestore',
    nullable: true,
    description: 'Pulihkan user lain. Record diri sendiri ditolak.',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('users.restore')
  async usersRestore(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() currentUser: User,
  ): Promise<User | null> {
    return this.usersService.restore(id, currentUser);
  }

  @Mutation(() => User, {
    name: 'usersAssignRoles',
    nullable: true,
    description:
      'Tetapkan role user lain di tenant aktif. Role diri sendiri ditolak. Role admin hanya boleh ditetapkan oleh superadmin.',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('users.update')
  async usersAssignRoles(
    @CurrentUser() currentUser: User,
    @Args('userAssignRolesInput') userAssignRolesInput: UserAssignRolesInput,
  ): Promise<User | null> {
    return this.usersService.assignRoles(
      userAssignRolesInput.userId,
      userAssignRolesInput.roleIds,
      currentUser.activeTenantId,
      currentUser,
    );
  }

  @Mutation(() => User, {
    name: 'usersMoveTenant',
    nullable: true,
    description:
      'Pindahkan user lain dari tenant aktif ke tenant tujuan. Hanya role sesi superadmin. Tenant sumber adalah activeTenantId pemanggil. Tenant tujuan harus tenant yang belum dimiliki user. Role tujuan diisi oleh roleIds. removeSourceTenant default true menghapus keanggotaan, role, dan scope unit tenant sumber. Record diri sendiri dan akun superadmin ditolak.',
  })
  @UseGuards(RolesGuard)
  @Roles(SUPERADMIN_ROLE_CODE)
  async usersMoveTenant(
    @CurrentUser() currentUser: User,
    @Args('userMoveTenantInput') userMoveTenantInput: UserMoveTenantInput,
  ): Promise<User | null> {
    return this.usersService.moveTenant(userMoveTenantInput, currentUser);
  }

  @Mutation(() => User, {
    name: 'usersOwnResetPassword',
    nullable: true,
    description:
      'Kirim tautan reset password ke email user yang sedang login. JWT wajib.',
  })
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({ default: { limit: EMAIL_RATE_LIMITS.authenticatedRequestMax, ttl: EMAIL_RATE_LIMITS.windowMs } })
  async usersOwnResetPassword(
    @CurrentUser() currentUser: User,
  ): Promise<User | null> {
    await this.emailService.sendPasswordResetForUser(currentUser);
    return currentUser;
  }

  @Mutation(() => User, {
    name: 'usersResetPassword',
    nullable: true,
    description:
      'Antrekan tautan reset password untuk user lain di tenant aktif. Admin dibatasi dari reset akun admin; superadmin boleh. Target bukan diri sendiri.',
  })
  @UseGuards(RolesGuard, GraphqlThrottlerGuard)
  @Roles('admin')
  @Throttle({ default: { limit: EMAIL_RATE_LIMITS.authenticatedRequestMax, ttl: EMAIL_RATE_LIMITS.windowMs } })
  async usersResetPassword(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() currentUser: User,
  ): Promise<User | null> {
    const user = await this.usersService.getPasswordResetTarget(id, currentUser);
    await this.emailService.sendPasswordResetForUser(user);
    return user;
  }

  @Mutation(() => Boolean, {
    name: 'usersSendActivation',
    description: 'Antrekan email aktivasi akun secara manual untuk pengiriman pertama atau pengiriman ulang.',
  })
  @UseGuards(PermissionsGuard, GraphqlThrottlerGuard)
  @Permissions('users.update')
  @Throttle({ default: { limit: EMAIL_RATE_LIMITS.authenticatedRequestMax, ttl: EMAIL_RATE_LIMITS.windowMs } })
  async usersSendActivation(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() currentUser: User,
  ): Promise<boolean> {
    const user = await this.usersService.getPasswordResetTarget(id, currentUser);
    if (user.isEmailVerified) {
      throw new BadRequestException('This user email is already verified.');
    }
    await this.emailService.sendActivation(user);
    return true;
  }
}
