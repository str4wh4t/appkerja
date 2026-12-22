import { ObjectType, Field } from '@nestjs/graphql';

@ObjectType()
export class RefreshTokenResponse {
  @Field()
  access_token: string;

  @Field()
  refresh_token: string;

  @Field()
  token_type: string;

  @Field()
  expires_in: string;

  @Field(() => String, {
    nullable: true,
    description: 'Role sesi yang dipertahankan dari refresh token sebelumnya.',
  })
  activeRoleCode?: string | null;

  @Field(() => String, {
    nullable: true,
    description: 'Dipertahankan dari refresh token sebelumnya (konteks tenancy).',
  })
  activeTenantId?: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Unit sesi yang dipertahankan. Null bila role tidak berscope, atau scope pertama bila unit lama sudah tidak ada.',
  })
  activeUnitId?: string | null;

  @Field(() => String, {
    nullable: true,
    description: 'Session id aktif (sid) untuk manajemen perangkat.',
  })
  sessionId?: string | null;
}
