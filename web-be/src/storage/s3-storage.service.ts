import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CreateBucketCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  PutObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class S3StorageService implements OnModuleInit {
  private readonly logger = new Logger(S3StorageService.name);
  /** S3_ENDPOINT: upload/delete dari proses BE (mis. hostname Docker). */
  private readonly internalClient: S3Client;
  /** S3_PUBLIC_ENDPOINT: presigned URL yang dibuka browser / host di luar container. */
  private readonly presignClient: S3Client;
  private readonly privateBucket: string;
  private readonly publicBucket: string;
  private readonly internalEndpoint: string;
  private readonly publicEndpoint: string;
  /** Optional stable, anonymously readable URL root for objects in the public bucket. */
  private readonly publicAssetBaseUrl: string;
  private readonly presignedTtlSeconds: number;

  constructor(private readonly configService: ConfigService) {
    const uploadDisk = this.configService.get<string>('UPLOAD_DISK') ?? 'local';
    this.internalEndpoint = (this.configService.get<string>('S3_ENDPOINT') ?? '').trim();
    const publicRaw = (this.configService.get<string>('S3_PUBLIC_ENDPOINT') ?? '').trim();
    this.publicEndpoint = publicRaw || this.internalEndpoint;
    this.privateBucket = (this.configService.get<string>('S3_BUCKET') ?? '').trim();
    this.publicBucket = (this.configService.get<string>('S3_PUBLIC_BUCKET') ?? '').trim();
    this.publicAssetBaseUrl = (this.configService.get<string>('S3_PUBLIC_ASSET_BASE_URL') ?? '').trim().replace(/\/$/, '');
    this.presignedTtlSeconds = this.getPresignedTtlSeconds();

    if (uploadDisk === 's3') {
      if (!this.privateBucket || !this.publicBucket) {
        throw new Error(
          'UPLOAD_DISK=s3 requires non-empty S3_BUCKET and S3_PUBLIC_BUCKET',
        );
      }
      if (this.privateBucket === this.publicBucket) {
        throw new Error('S3_BUCKET and S3_PUBLIC_BUCKET must be different');
      }
    }

    const credentials = {
      accessKeyId: this.configService.get<string>('S3_ACCESS_KEY') ?? '',
      secretAccessKey: this.configService.get<string>('S3_SECRET_KEY') ?? '',
    };
    const region = this.configService.get<string>('S3_REGION');
    const clientOpts = (endpoint: string) => ({
      region,
      endpoint: endpoint || undefined,
      forcePathStyle: true as const,
      credentials,
    });

    this.internalClient = new S3Client(clientOpts(this.internalEndpoint));
    this.presignClient = new S3Client(clientOpts(this.publicEndpoint));
  }

  async onModuleInit(): Promise<void> {
    const uploadDisk = this.configService.get<string>('UPLOAD_DISK') ?? 'local';
    const nodeEnv = this.configService.get<string>('NODE_ENV') ?? 'development';
    if (uploadDisk !== 's3' || nodeEnv !== 'development') {
      return;
    }
    await this.ensureDevelopmentS3Buckets();
  }

  /** Upload ke bucket yang diizinkan; mengembalikan ref `s3://bucket/...`. */
  async uploadObject(
    bucket: string,
    key: string,
    body: Buffer,
    contentType: string,
  ): Promise<string> {
    this.assertAllowedBucket(bucket);
    await this.internalClient.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    return this.buildStorageRef(bucket, key);
  }

  mediaBuckets(): string[] { return this.allowedBuckets(); }

  mediaPrivateBucket(): string { return this.privateBucket; }

  async listMediaObjects(bucket: string) {
    this.assertAllowedBucket(bucket);
    const objects: { key: string; size: number; lastModified: Date | null }[] = [];
    let token: string | undefined;
    do {
      const page = await this.internalClient.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
      for (const item of page.Contents || []) if (item.Key) objects.push({ key: item.Key, size: item.Size ?? 0, lastModified: item.LastModified ?? null });
      token = page.NextContinuationToken;
    } while (token);
    return objects;
  }

  mediaRef(bucket: string, key: string): string {
    this.assertAllowedBucket(bucket);
    return this.buildStorageRef(bucket, key);
  }

  parseMediaRef(ref: string): { bucket: string; key: string } | null {
    try { return this.extractBucketAndKey(ref); } catch { return null; }
  }

  async mediaExists(bucket: string, key: string): Promise<boolean> {
    this.assertAllowedBucket(bucket);
    try { await this.internalClient.send(new HeadObjectCommand({ Bucket: bucket, Key: key })); return true; }
    catch (error: any) { if (error?.$metadata?.httpStatusCode === 404 || error?.name === 'NotFound') return false; throw error; }
  }

  async createMediaObject(bucket: string, key: string, body: Buffer, contentType: string): Promise<void> {
    this.assertAllowedBucket(bucket);
    try {
      await this.internalClient.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, IfNoneMatch: '*' }));
    } catch (error: any) {
      if (error?.$metadata?.httpStatusCode === 412 || error?.$metadata?.httpStatusCode === 409) throw new BadRequestException('A file or folder with this name already exists.');
      throw error;
    }
  }

  hasStablePublicAccess(storedValue: string): boolean {
    const parsed = this.extractBucketAndKey(storedValue);
    if (!parsed) {
      return /^https:\/\//i.test(storedValue);
    }
    return parsed.bucket === this.publicBucket && Boolean(this.publicAssetBaseUrl);
  }

  async resolveAccessUrl(storedValue: string): Promise<string> {
    const parsed = this.extractBucketAndKey(storedValue);
    if (!parsed) {
      return storedValue;
    }
    // Static site output can outlive presigned URLs. Use this only for the configured
    // public bucket; private objects must always go through the signed URL path.
    if (parsed.bucket === this.publicBucket && this.publicAssetBaseUrl) {
      const encodedKey = parsed.key.split('/').map((part) => encodeURIComponent(part)).join('/');
      return `${this.publicAssetBaseUrl}/${encodedKey}`;
    }
    return getSignedUrl(
      this.presignClient,
      new GetObjectCommand({
        Bucket: parsed.bucket,
        Key: parsed.key,
      }),
      { expiresIn: this.presignedTtlSeconds },
    );
  }

  /** Baca objek S3 dari nilai tersimpan. */
  async readByStoredValue(storedValue: string): Promise<Buffer> {
    const parsed = this.extractBucketAndKey(storedValue);
    if (!parsed) {
      throw new BadRequestException('BlogPost image file was not found.');
    }
    const result = await this.internalClient.send(
      new GetObjectCommand({
        Bucket: parsed.bucket,
        Key: parsed.key,
      }),
    );
    if (!result.Body) {
      throw new BadRequestException('BlogPost image file was not found.');
    }
    const bytes = await result.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  /** Hapus objek S3 dari nilai tersimpan (ref internal `s3://...` atau URL legacy). */
  async deleteByStoredValue(storedValue: string): Promise<void> {
    if (!storedValue) {
      return;
    }
    const parsed = this.extractBucketAndKey(storedValue);
    if (!parsed) {
      return;
    }
    await this.internalClient.send(
      new DeleteObjectCommand({
        Bucket: parsed.bucket,
        Key: parsed.key,
      }),
    );
  }

  private allowedBuckets(): string[] {
    return [this.privateBucket, this.publicBucket].filter(
      (b, i, arr) => b && arr.indexOf(b) === i,
    );
  }

  private assertAllowedBucket(bucket: string): void {
    if (!this.allowedBuckets().includes(bucket)) {
      throw new BadRequestException('Invalid S3 bucket');
    }
  }

  private buildStorageRef(bucket: string, key: string): string {
    return `s3://${bucket}/${encodeURIComponent(key)}`;
  }

  private extractBucketAndKey(
    storedValue: string,
  ): { bucket: string; key: string } | null {
    if (!storedValue) {
      return null;
    }
    const s3Scheme = 's3://';
    if (storedValue.startsWith(s3Scheme)) {
      const rest = storedValue.slice(s3Scheme.length);
      const slash = rest.indexOf('/');
      if (slash <= 0 || slash >= rest.length - 1) {
        return null;
      }
      const bucket = rest.slice(0, slash);
      const encodedKey = rest.slice(slash + 1);
      if (!this.allowedBuckets().includes(bucket)) {
        return null;
      }
      const key = encodedKey ? decodeURIComponent(encodedKey) : null;
      if (!key) {
        return null;
      }
      return { bucket, key };
    }

    const bases = [this.internalEndpoint, this.publicEndpoint]
      .map((b) => b.replace(/\/+$/, ''))
      .filter((b, i, arr) => b && arr.indexOf(b) === i);
    for (const base of bases) {
      for (const bucket of this.allowedBuckets()) {
        const legacyBaseUrl = `${base}/${bucket}/`;
        if (storedValue.startsWith(legacyBaseUrl)) {
          return {
            bucket,
            key: decodeURIComponent(storedValue.slice(legacyBaseUrl.length)),
          };
        }
      }
    }
    return null;
  }

  private getPresignedTtlSeconds(): number {
    const raw = this.configService.get<string>(
      'S3_PRESIGNED_EXPIRES_IN_SECONDS',
    );
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
    return 900;
  }

  /** Membuat bucket development yang belum ada dan policy baca publik pada bucket publik saja. */
  private async ensureDevelopmentS3Buckets(): Promise<void> {
    for (const bucket of this.allowedBuckets()) {
      try {
        await this.internalClient.send(new HeadBucketCommand({ Bucket: bucket }));
      } catch {
        try {
          await this.internalClient.send(
            new CreateBucketCommand({ Bucket: bucket }),
          );
          this.logger.log(`Created S3 bucket ${bucket}`);
        } catch (error: unknown) {
          const message =
            error instanceof Error ? error.message : String(error);
          this.logger.warn(
            `Could not create S3 bucket ${bucket}: ${message}`,
          );
        }
      }
    }

    if (!this.publicBucket) {
      return;
    }

    const policy = {
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Principal: { AWS: ['*'] },
          Action: ['s3:GetObject'],
          Resource: [`arn:aws:s3:::${this.publicBucket}/*`],
        },
      ],
    };

    try {
      await this.internalClient.send(
        new PutBucketPolicyCommand({
          Bucket: this.publicBucket,
          Policy: JSON.stringify(policy),
        }),
      );
      this.logger.log(
        `Anonymous read policy applied to public bucket ${this.publicBucket}`,
      );
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Could not apply public read policy to ${this.publicBucket}: ${message}`,
      );
    }

    if (!this.publicAssetBaseUrl) {
      this.logger.warn(
        'S3_PUBLIC_ASSET_BASE_URL is empty: public assets will use presigned URLs that expire; set a stable public bucket root URL for static sites.',
      );
    }
  }
}
