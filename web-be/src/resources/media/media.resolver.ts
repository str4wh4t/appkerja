import { UseGuards } from '@nestjs/common';
import { Args, Field, Float, Mutation, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { FileUpload, GraphQLUpload } from 'graphql-upload-ts';
import { CurrentUser, Permissions } from '../auth/decorators/index.js';
import { PermissionsGuard } from '../auth/guards/index.js';
import { User } from '../users/entities/user.entity.js';
import { MediaService } from './media.service.js';

@ObjectType()
class MediaObject {
  @Field() bucket: string;
  @Field() key: string;
  @Field(() => Float) size: number;
  @Field(() => Date, { nullable: true }) lastModified: Date | null;
  @Field() managed: boolean;
  @Field() referenced: boolean;
  @Field() kind: string;
  @Field(() => String, { nullable: true }) fileName: string | null;
}

@ObjectType()
class MediaContext {
  @Field() bucket: string;
  @Field() root: string;
}

@Resolver(() => MediaObject)
export class MediaResolver {
  constructor(private readonly media: MediaService) {}

  @Query(() => [MediaObject], { name: 'mediaFindAll' })
  @UseGuards(PermissionsGuard) @Permissions('media.read')
  list(@CurrentUser() user: User) { return this.media.list(user); }

  @Query(() => MediaContext, { name: 'mediaContext' })
  @UseGuards(PermissionsGuard) @Permissions('media.read')
  context(@CurrentUser() user: User) { return this.media.context(user); }

  @Query(() => String, { name: 'mediaFindUrl' })
  @UseGuards(PermissionsGuard) @Permissions('media.read')
  url(@CurrentUser() user: User, @Args('bucket') bucket: string, @Args('key') key: string) { return this.media.url(user, bucket, key); }

  @Mutation(() => Boolean, { name: 'mediaCreateFolder' })
  @UseGuards(PermissionsGuard) @Permissions('media.create')
  folder(@CurrentUser() user: User, @Args('parent') parent: string, @Args('name') name: string) { return this.media.folder(user, parent, name); }

  @Mutation(() => Boolean, { name: 'mediaUpload' })
  @UseGuards(PermissionsGuard) @Permissions('media.upload')
  async upload(@CurrentUser() user: User, @Args('parent') parent: string, @Args('file', { type: () => GraphQLUpload }) file: unknown) { return this.media.upload(user, parent, await (file as Promise<FileUpload>)); }

  @Mutation(() => Boolean, { name: 'mediaDelete' })
  @UseGuards(PermissionsGuard) @Permissions('media.delete')
  remove(@CurrentUser() user: User, @Args('key') key: string) { return this.media.remove(user, key); }
}
