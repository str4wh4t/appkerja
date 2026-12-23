import { describe, expect, it, mock } from 'bun:test';
import { MessagesService } from './messages.service.js';
import { Message } from './entities/message.entity.js';

function setup() {
  const attachment = { id: 'attachment', messageId: 'message', mimeType: 'image/jpeg', storageUrl: 'old-file' };
  const files = { find: mock(async () => [attachment]), update: mock(async () => ({ affected: 1 })), count: mock(async () => 0) };
  const messages = { findOne: mock(async () => ({ id: 'message', threadId: 'old-thread' })), save: mock(async (value: any) => value) };
  const transaction = mock(async (fn: (manager: any) => Promise<any>) => fn({ getRepository: (type: unknown) => type === Message ? messages : files }));
  const upload = { copyMessageAttachmentToThread: mock(async () => 'new-file'), deleteStoredUploadByUrl: mock(async (_url: string) => {}) };
  const service = new MessagesService({} as any, { manager: { transaction }, save: messages.save } as any, files as any, {} as any, {} as any, {} as any, {} as any, upload as any, {} as any);
  return { service: service as any, files, messages, upload, transaction };
}

describe('moving draft attachments between threads', () => {
  it('updates references in the same transaction as the message, then removes old files', async () => {
    const x = setup();
    await x.service.saveMessageInThread({ id: 'message', threadId: 'new-thread' }, 'old-thread');
    expect(x.upload.copyMessageAttachmentToThread).toHaveBeenCalledWith('old-file', 'new-thread', 'image/jpeg');
    expect(x.files.update).toHaveBeenCalledWith({ id: 'attachment', storageUrl: 'old-file' }, { storageUrl: 'new-file' });
    expect(x.upload.deleteStoredUploadByUrl).toHaveBeenCalledWith('old-file');
  });

  it('cleans the new copy and retains old references if the transaction fails', async () => {
    const x = setup();
    x.messages.save.mockImplementation(async () => { throw new Error('save failed'); });
    await expect(x.service.saveMessageInThread({ id: 'message', threadId: 'new-thread' }, 'old-thread')).rejects.toThrow('save failed');
    expect(x.upload.deleteStoredUploadByUrl).toHaveBeenCalledWith('new-file');
    expect(x.upload.deleteStoredUploadByUrl).not.toHaveBeenCalledWith('old-file');
  });
});
