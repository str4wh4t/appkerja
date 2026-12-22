import { ObjectType, Field } from '@nestjs/graphql';
import { User } from '../../users/entities/user.entity.js';

@ObjectType()
export class LoginResponse {
  @Field()
  access_token: string;

  @Field()
  refresh_token: string;

  @Field()
  token_type: string;

  @Field()
  expires_in: string;

  @Field(() => User)
  user: User;

  @Field(() => String, {
    nullable: true,
    description:
      'Role sesi pada access token. Izin API mengikuti role ini. Null bila user tidak punya role pada tenant aktif.',
  })
  activeRoleCode?: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Sama dengan claim activeTenantId di access token (konteks tenancy).',
  })
  activeTenantId?: string | null;

  @Field(() => String, {
    nullable: true,
    description:
      'Unit sesi bila role aktif punya scope. Null bila role tidak berscope.',
  })
  activeUnitId?: string | null;

  @Field(() => String, {
    nullable: true,
    description: 'Session id aktif (sid) untuk manajemen perangkat.',
  })
  sessionId?: string | null;
}
