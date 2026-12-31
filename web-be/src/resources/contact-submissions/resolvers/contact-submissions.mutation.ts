import { Args, ID, Mutation, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { GraphQLUpload, FileUpload } from 'graphql-upload-ts';
import { ContactSubmission } from '../entities/contact-submission.entity.js';
import { ContactSubmissionsService } from '../contact-submissions.service.js';
import {
  ContactSubmissionCreateInput,
  ContactSubmissionReplyInput,
} from '../dto/index.js';
import { Public } from '../../auth/decorators/public.decorator.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import { PermissionsGuard } from '../../auth/guards/permissions.guard.js';
import { GraphqlThrottlerGuard } from '../../auth/guards/graphql-throttler.guard.js';
import { User } from '../../users/entities/user.entity.js';
import {
  CONTACT_SUBMISSIONS_CREATE_MAX,
  CONTACT_SUBMISSIONS_CREATE_WINDOW_MS,
} from '../contact-submissions-rate-limit.js';

@Resolver(() => ContactSubmission)
export class ContactSubmissionsMutation {
  constructor(private readonly contactSubmissionsService: ContactSubmissionsService) {}

  @Mutation(() => ContactSubmission, { name: 'contactSubmissionsCreate' })
  @Public()
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({
    default: {
      limit: CONTACT_SUBMISSIONS_CREATE_MAX,
      ttl: CONTACT_SUBMISSIONS_CREATE_WINDOW_MS,
    },
  })
  async create(
    @Args('contactSubmissionCreateInput')
    input: ContactSubmissionCreateInput,
    @Args({ name: 'file', type: () => GraphQLUpload, nullable: true })
    file?: Promise<FileUpload> | null,
  ) {
    const resolvedFile = file ? await file : null;
    return this.contactSubmissionsService.createFromPublic(input, resolvedFile);
  }

  @Mutation(() => Boolean, { name: 'contactSubmissionsDelete' })
  @UseGuards(PermissionsGuard)
  @Permissions('contact_submissions.delete')
  delete(@CurrentUser() user: User, @Args('id', { type: () => ID }) id: string) {
    return this.contactSubmissionsService.remove(user, id);
  }

  @Mutation(() => ContactSubmission, { name: 'contactSubmissionsReply' })
  @UseGuards(PermissionsGuard)
  @Permissions('contact_submissions.reply')
  reply(
    @CurrentUser() user: User,
    @Args('contactSubmissionReplyInput') input: ContactSubmissionReplyInput,
  ) {
    return this.contactSubmissionsService.reply(user, input);
  }
}