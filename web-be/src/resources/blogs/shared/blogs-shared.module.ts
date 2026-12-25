import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tenant } from '../../tenants/entities/tenant.entity.js';
import { BlogAccessService } from './blog-access.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Tenant])],
  providers: [BlogAccessService],
  exports: [BlogAccessService],
})
export class BlogsSharedModule {}
