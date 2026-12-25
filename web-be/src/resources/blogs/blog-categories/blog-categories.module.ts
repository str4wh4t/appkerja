import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlogCategory } from './entities/blog-category.entity.js';
import { BlogsSharedModule } from '../shared/blogs-shared.module.js';
import { BlogCategoriesService } from './blog-categories.service.js';
import { BlogCategoriesQuery, BlogCategoriesMutation } from './resolvers/index.js';

@Module({
  imports: [TypeOrmModule.forFeature([BlogCategory]), BlogsSharedModule],
  providers: [BlogCategoriesService, BlogCategoriesQuery, BlogCategoriesMutation],
  exports: [BlogCategoriesService],
})
export class BlogCategoriesModule {}
