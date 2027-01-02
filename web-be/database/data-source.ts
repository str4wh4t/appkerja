import { DataSource, DataSourceOptions } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { config } from 'dotenv';
import * as path from 'path';
import { SHARED_DB_SCHEMA } from '../src/common/tenancy/schema-name.js';

config();

const configService = new ConfigService();
const projectRoot = process.cwd();

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: configService.get<string>('DB_HOST') || 'localhost',
  port: parseInt(configService.get<string>('DB_PORT') || '5432', 10),
  username: configService.get<string>('DB_USERNAME') || 'blackpearl_user',
  password: configService.get<string>('DB_PASSWORD') || '',
  database: configService.get<string>('DB_NAME') || 'blackpearl',
  schema: SHARED_DB_SCHEMA,
  entities: [path.join(projectRoot, 'src', '**', '*.entity{.ts,.js}')],
  migrations: [path.join(projectRoot, 'database', 'migrations', '*{.ts,.js}')],
  synchronize: false,
  logging: configService.get<string>('NODE_ENV') === 'development',
};

const dataSource = new DataSource(dataSourceOptions);

export default dataSource;
