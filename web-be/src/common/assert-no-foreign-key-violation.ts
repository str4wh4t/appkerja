import { ConflictException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

/** PostgreSQL: foreign_key_violation */
const POSTGRES_FOREIGN_KEY_VIOLATION = '23503';

/**
 * Memetakan pelanggaran FK ke respons API. Untuk ON DELETE CASCADE, database menghapus anak tanpa error.
 */
export function assertNoForeignKeyViolation(error: unknown): never {
  if (error instanceof QueryFailedError) {
    const code = (error.driverError as { code?: string } | undefined)?.code;
    if (code === POSTGRES_FOREIGN_KEY_VIOLATION) {
      throw new ConflictException(
        'Penghapusan permanen ditolak: masih ada data lain yang mereferensi ke record ini (constraint database).',
      );
    }
  }
  throw error;
}
