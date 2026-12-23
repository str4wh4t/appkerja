import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module.js';
import { MediaResolver } from './media.resolver.js';
import { MediaService } from './media.service.js';

@Module({ imports: [StorageModule], providers: [MediaService, MediaResolver] })
export class MediaModule {}
