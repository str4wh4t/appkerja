import { Args, ID, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContactSubmission } from '../entities/contact-submission.entity.js';
import { ContactSubmissionsService } from '../contact-submissions.service.js';
import {
  ContactSubmissionAttachmentLimits,
  ContactSubmissionPaginationInput,
  ContactSubmissionPaginationResponse,
} from '../dto/index.js';
import { Public } from '../../auth/decorators/public.decorator.js';
import { CurrentUser, Permissions } from '../../auth/decorators/index.js';
import { PermissionsGuard } from '../../auth/guards/permissions.guard.js';
import { User } from '../../users/entities/user.entity.js';
import { getContactSubmissionAttachmentMaxFromConfig } from '../../../storage/upload.service.js';

@Resolver(() => ContactSubmission)
export class ContactSubmissionsQuery {
  constructor(
    private readonly contactSubmissionsService: ContactSubmissionsService,
    private readonly configService: ConfigService,
  ) {}

  @Query(() => ContactSubmissionAttachmentLimits, {
    name: 'contactSubmissionsAttachmentLimits',
  })
  @Public()
  attachmentLimits(): ContactSubmissionAttachmentLimits {
    const limits = getContactSubmissionAttachmentMaxFromConfig(this.configService);
    return { maxCount: 1, maxBytes: limits.maxBytes };
  }

  @Query(() => ContactSubmissionPaginationResponse, {
    name: 'contactSubmissionsFindAllPaginated',
  })
  @UseGuards(PermissionsGuard)
  @Permissions('contact_submissions.read')
  findAllPaginated(
    @CurrentUser() user: User,
    @Args('paginationInput', { nullable: true })
    paginationInput?: ContactSubmissionPaginationInput,
  ) {
    return this.contactSubmissionsService.findAllPaginated(user, paginationInput);
  }

  @Query(() => ContactSubmission, {
    name: 'contactSubmissionsFindOne',
    nullable: true,
  })
  @UseGuards(PermissionsGuard)
  @Permissions('contact_submissions.read')
  findOne(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.contactSubmissionsService.findOne(user, id);
  }
}