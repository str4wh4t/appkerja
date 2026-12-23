import { Entity, PrimaryColumn, Index } from 'typeorm';
import { SHARED_DB_SCHEMA } from '../../../common/tenancy/schema-name.js';

@Entity({ name: 'blog_post_tags', schema: SHARED_DB_SCHEMA })
export class BlogPostTag {
  @PrimaryColumn({ type: 'uuid' })
  blogId: string;

  @PrimaryColumn({ type: 'uuid' })
  @Index()
  tagId: string;
}
