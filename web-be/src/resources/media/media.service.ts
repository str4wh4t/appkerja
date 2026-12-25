import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { FileUpload } from 'graphql-upload-ts';
import { S3StorageService } from '../../storage/s3-storage.service.js';
import { getDocumentUploadMaxFromConfig } from '../../storage/upload.service.js';
import { User } from '../users/entities/user.entity.js';
import { isActiveSuperadmin } from '../auth/session-access.js';

type RefRow = { ref: string; tenantId: string | null; kind: string; senderId?: string; recipientId?: string; fileName?: string | null };

@Injectable()
export class MediaService {
  constructor(private readonly storage: S3StorageService, private readonly db: DataSource, private readonly config: ConfigService) {}

  private tenant(user: User): string {
    if (!user.activeTenantId) throw new ForbiddenException('Tenant context is required.');
    return user.activeTenantId;
  }

  private async references(): Promise<RefRow[]> {
    return this.db.query(`
      SELECT b."imageUrl" AS ref, b."tenantId", 'blog' AS kind, NULL::uuid AS "senderId", NULL::uuid AS "recipientId", NULL::text AS "fileName" FROM blog_posts b WHERE b."imageUrl" IS NOT NULL
      UNION ALL SELECT i.url, b."tenantId", 'blog', NULL::uuid, NULL::uuid, NULL::text FROM blog_post_images i JOIN blog_posts b ON b.id=i."blogPostId"
      UNION ALL SELECT a."storageUrl", m."tenantId", 'message', m."senderId", m."recipientId", a."fileName" FROM message_attachments a JOIN messages m ON m.id=a."messageId"
      UNION ALL SELECT u."avatarUrl", ut."tenantId", 'avatar', NULL::uuid, NULL::uuid, NULL::text FROM users u LEFT JOIN user_tenants ut ON ut."userId"=u.id WHERE u."avatarUrl" IS NOT NULL
    `);
  }

  private async inventory(user: User) {
    const tenant = this.tenant(user);
    const superadmin = isActiveSuperadmin(user);
    const refs = await this.references();
    const byRef = new Map<string, RefRow[]>();
    for (const row of refs) {
      const parsed = this.storage.parseMediaRef(row.ref);
      if (!parsed) continue;
      const id = `${parsed.bucket}\0${parsed.key}`;
      byRef.set(id, [...(byRef.get(id) || []), row]);
    }
    const objects = (await Promise.all(this.storage.mediaBuckets().map(async (bucket) =>
      (await this.storage.listMediaObjects(bucket)).map((object) => ({ ...object, bucket })),
    ))).flat();
    return objects.flatMap((object) => {
      const matches = byRef.get(`${object.bucket}\0${object.key}`) || [];
      const owned = object.bucket === this.storage.mediaPrivateBucket() && this.isOwnedPath(user, object.key);
      const permitted = matches.some((row) => row.tenantId === tenant && (row.kind !== 'message' || row.senderId === user.id || row.recipientId === user.id));
      if (!superadmin && !owned && !permitted) return [];
      const visibleRef = matches.find((row) => superadmin || (row.tenantId === tenant && (row.kind !== 'message' || row.senderId === user.id || row.recipientId === user.id)));
      return [{ ...object, managed: owned && matches.length === 0, referenced: matches.length > 0, kind: visibleRef?.kind || (owned ? 'media' : 'unknown'), fileName: visibleRef?.fileName || null }];
    });
  }

  async list(user: User) {
    return (await this.inventory(user)).sort((a, b) => a.bucket.localeCompare(b.bucket) || a.key.localeCompare(b.key));
  }

  context(user: User) { return { bucket: this.storage.mediaPrivateBucket(), root: this.userRoot(user) }; }

  private userRoot(user: User): string {
    const tenantId = this.tenant(user);
    if (!user.id || !/^[a-zA-Z0-9-]+$/.test(user.id)) throw new ForbiddenException('User context is required.');
    return `media/${tenantId}/${user.id}/`;
  }

  private destination(user: User, parent: string): string {
    this.path(user, parent, true);
    if (!parent.startsWith(this.userRoot(user)) || !parent.endsWith('/')) throw new BadRequestException('Select a folder in My media.');
    return parent;
  }

  async url(user: User, bucket: string, key: string): Promise<string> {
    const tenant = this.tenant(user);
    if (!this.storage.mediaBuckets().includes(bucket) || key.endsWith('/')) throw new ForbiddenException('File is not available.');
    const owned = bucket === this.storage.mediaPrivateBucket() && this.isOwnedPath(user, key);
    if (!isActiveSuperadmin(user) && !owned) {
      const refs = await this.references();
      const permitted = refs.some((row) => {
        const ref = this.storage.parseMediaRef(row.ref);
        return ref?.bucket === bucket && ref.key === key && row.tenantId === tenant && (row.kind !== 'message' || row.senderId === user.id || row.recipientId === user.id);
      });
      if (!permitted) throw new ForbiddenException('File is not available.');
    }
    if (!(await this.storage.mediaExists(bucket, key))) throw new ForbiddenException('File is not available.');
    return this.storage.resolveAccessUrl(this.storage.mediaRef(bucket, key));
  }

  private path(user: User, path: string, allowEmpty = false): string {
    const base = `media/${this.tenant(user)}/`;
    if (!path.startsWith(base) || path.includes('\\') || path.includes('//')) throw new BadRequestException('Invalid media path.');
    const tail = path.slice(base.length).replace(/\/$/, '');
    if ((!tail && !allowEmpty) || tail.split('/').some((part) => part === '.' || part === '..' || /[\x00-\x1f]/.test(part))) throw new BadRequestException('Invalid media path.');
    return path;
  }

  private isOwnedPath(user: User, path: string): boolean {
    try { this.path(user, path); return true; } catch { return false; }
  }

  private name(name: string): string {
    const value = String(name || '').trim();
    if (!value || value.length > 160 || value === '.' || value === '..' || /[\/\\\x00-\x1f]/.test(value)) throw new BadRequestException('Invalid file or folder name.');
    return value;
  }

  async folder(user: User, parent: string, name: string) {
    const prefix = this.destination(user, parent);
    const key = `${prefix}${this.name(name)}/`;
    const bucket = this.storage.mediaPrivateBucket();
    if ((await this.storage.listMediaObjects(bucket)).some((row) => row.key.startsWith(key))) throw new BadRequestException('Folder already exists.');
    await this.storage.createMediaObject(bucket, key, Buffer.alloc(0), 'application/octet-stream');
    return true;
  }

  async upload(user: User, parent: string, upload: FileUpload) {
    const prefix = this.destination(user, parent);
    const key = `${prefix}${this.name(upload.filename)}`;
    const bucket = this.storage.mediaPrivateBucket();
    if (await this.storage.mediaExists(bucket, key)) throw new BadRequestException('A file with this name already exists.');
    const { maxBytes, label } = getDocumentUploadMaxFromConfig(this.config);
    const chunks: Buffer[] = []; let size = 0;
    for await (const chunk of upload.createReadStream()) {
      const bytes = Buffer.from(chunk); size += bytes.length;
      if (size > maxBytes) throw new BadRequestException(`File must be at most ${label} MB.`);
      chunks.push(bytes);
    }
    const body = Buffer.concat(chunks);
    const mime = body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'image/jpeg' : body.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) ? 'image/png' : 'application/octet-stream';
    await this.storage.createMediaObject(bucket, key, body, mime);
    return true;
  }

  async remove(user: User, key: string) {
    this.path(user, key);
    const bucket = this.storage.mediaPrivateBucket();
    const item = (await this.inventory(user)).find((row) => row.bucket === bucket && row.key === key);
    if (!item?.managed) throw new ForbiddenException('File is protected or unavailable.');
    if (key.endsWith('/') && (await this.storage.listMediaObjects(bucket)).some((row) => row.key !== key && row.key.startsWith(key))) throw new BadRequestException('Folder must be empty.');
    await this.storage.deleteByStoredValue(this.storage.mediaRef(bucket, key));
    return true;
  }
}
