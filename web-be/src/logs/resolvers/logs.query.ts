import { UseGuards } from '@nestjs/common';
import { Args, Query, Resolver } from '@nestjs/graphql';
import { Roles } from '../../resources/auth/decorators/index.js';
import { RolesGuard } from '../../resources/auth/guards/index.js';
import { SUPERADMIN_ROLE_CODE } from '../../resources/roles/entities/role.entity.js';
import {
  LogFileType,
  LogsPaginationInput,
  LogsPaginationResponse,
} from '../dto/index.js';
import { LogsService } from '../logs.service.js';

@Resolver()
@UseGuards(RolesGuard)
@Roles(SUPERADMIN_ROLE_CODE)
export class LogsQuery {
  constructor(private readonly logsService: LogsService) {}

  @Query(() => [LogFileType], {
    name: 'logsFindFiles',
    description: 'Daftar file log aplikasi yang boleh dibaca superadmin.',
  })
  async logsFindFiles(): Promise<LogFileType[]> {
    return this.logsService.findFiles();
  }

  @Query(() => LogsPaginationResponse, {
    name: 'logsFindEntriesPaginated',
    description: 'Isi satu file log aplikasi secara paginated.',
  })
  async logsFindEntriesPaginated(
    @Args('paginationInput', { nullable: true })
    paginationInput?: LogsPaginationInput,
  ): Promise<LogsPaginationResponse> {
    return this.logsService.findEntriesPaginated(paginationInput);
  }
}
