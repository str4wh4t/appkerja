import { InputType, Field, Int } from '@nestjs/graphql';
import { IsBoolean, IsOptional, Min, Max } from 'class-validator';

@InputType()
export class NotificationFindAllPaginationInput {
  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @Min(1)
  page?: number = 1;

  @Field(() => Int, { nullable: true, defaultValue: 10 })
  @IsOptional()
  @Min(1)
  @Max(250)
  limit?: number = 10;

  @Field(() => Boolean, { nullable: true, defaultValue: false })
  @IsOptional()
  @IsBoolean()
  unreadOnly?: boolean = false;
}
