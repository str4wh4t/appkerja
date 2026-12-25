import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlogTag } from './entities/blog-tag.entity.js';
import { BlogsSharedModule } from '../shared/blogs-shared.module.js';
import { BlogTagsService } from './blog-tags.service.js';
import { BlogTagsQuery, BlogTagsMutation } from './resolvers/index.js';

@Module({
  imports: [TypeOrmModule.forFeature([BlogTag]), BlogsSharedModule],
  providers: [BlogTagsService, BlogTagsQuery, BlogTagsMutation],
  exports: [BlogTagsService],
})
export class BlogTagsModule {}
