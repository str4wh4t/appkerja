import { registerAs } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import * as path from 'path';
import { SHARED_DB_SCHEMA } from '../common/tenancy/schema-name.js';

const projectRoot = process.cwd();

export default registerAs(
  'database',
  (): TypeOrmModuleOptions => ({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'blackpearl_user',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'blackpearl',
    schema: SHARED_DB_SCHEMA,
    migrations: [path.join(projectRoot, 'database', 'migrations', '*{.ts,.js}')],
    synchronize: false,
    logging: process.env.NODE_ENV === 'development',
    retryAttempts: 3,
    retryDelay: 3000,
    autoLoadEntities: true,
  }),
);
