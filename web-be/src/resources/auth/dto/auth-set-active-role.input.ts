import { InputType, Field, ID } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

@InputType({
  description:
    'Role dan unit sesi pada tenant aktif. activeRoleCode wajib. activeUnitId kosong memakai scope unit pertama, atau ditolak bila role tidak berscope.',
})
export class AuthSetActiveRoleInput {
  @Field({
    description: 'Kode role yang dimiliki user pada tenant aktif.',
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(64)
  activeRoleCode: string;

  @Field(() => ID, {
    nullable: true,
    description:
      'Unit scope untuk role yang dipilih. Kosongkan untuk scope pertama. Role tanpa scope tidak menerima unit.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  activeUnitId?: string | null;
}
