import { InputType, Field, ID } from '@nestjs/graphql';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsBoolean,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

@InputType()
export class UnitCreateInput {
  @Field()
  @IsNotEmpty()
  @IsString()
  @MaxLength(50)
  @Matches(/^[A-Za-z0-9.-]+$/, {
    message:
      'Code hanya boleh huruf, angka, titik, dan tanda hubung. Spasi tidak diperbolehkan.',
  })
  code: string;

  @Field()
  @IsNotEmpty()
  @IsString()
  @Matches(/\S/, { message: 'Name is required.' })
  @MaxLength(100)
  name: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  @Field({ nullable: true, defaultValue: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
