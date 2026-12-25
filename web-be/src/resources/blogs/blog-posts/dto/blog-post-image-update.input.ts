import { InputType, Field, ID } from '@nestjs/graphql';
import { Allow, IsUUID } from 'class-validator';
import { FileUpload, GraphQLUpload } from 'graphql-upload-ts';

@InputType()
export class BlogPostImageUpdateInput {
  @Field(() => ID)
  @IsUUID()
  id: string;

  @Field(() => GraphQLUpload, {
    description: 'JPEG or JPG image, exactly 3840x2160.',
  })
  @Allow()
  fileUpload!: Promise<FileUpload>;
}
