import { describe, expect, it } from 'bun:test';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { MessagesService } from './messages.service.js';
import { User } from '../users/entities/user.entity.js';

function makeService(): MessagesService {
  return Object.create(MessagesService.prototype) as MessagesService;
}

function sessionUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-a',
    activeTenantId: 'tenant-a',
    activeRoleCode: 'operator',
    ...overrides,
  } as User;
}

describe('MessagesService rules', () => {
  it('orders a 1:1 pair independently of sender and recipient', () => {
    const service = makeService();
    expect(service.pairIds('b', 'a')).toEqual({
      userLowId: 'a',
      userHighId: 'b',
    });
  });

  it('rejects an empty subject or body on send', () => {
    const service = makeService();
    expect(() => service.assertSendableText('', 'Hello')).toThrow(
      BadRequestException,
    );
    expect(() => service.assertSendableText('Hello', '   '.trim())).toThrow(
      BadRequestException,
    );
  });

  it('validates draft subject and body after trimming before saving', async () => {
    const service = makeService();
    (service as any).assertSenderCanMail = async () => {};
    (service as any).assertRecipientCanReceive = async () => {};
    (service as any).resolveUploads = async () => {
      throw new Error('valid draft reached upload processing');
    };
    const draft = { recipientId: 'user-b', subject: 'Hello', body: 'Message' };

    await expect(service.saveDraft(sessionUser(), { ...draft, subject: '   ' }))
      .rejects.toThrow('Subject is required.');
    await expect(service.saveDraft(sessionUser(), { ...draft, body: '   ' }))
      .rejects.toThrow('Message body is required.');
    await expect(service.saveDraft(sessionUser(), { ...draft, subject: 'x'.repeat(201) }))
      .rejects.toThrow('Subject must be at most 200 characters.');
    await expect(service.saveDraft(sessionUser(), { ...draft, body: 'x'.repeat(10001) }))
      .rejects.toThrow('Message body must be at most 10000 characters.');
    await expect(service.saveDraft(sessionUser(), draft))
      .rejects.toThrow('valid draft reached upload processing');
  });

  it('keeps the thread subject on reply and ignores a new subject', () => {
    const service = makeService();
    expect(
      service.resolveSendSubject({
        isReply: true,
        inputSubject: 'Changed subject',
        threadSubject: 'Original subject',
      }),
    ).toBe('Original subject');
  });

  it('uses the compose subject for a new letter', () => {
    const service = makeService();
    expect(
      service.resolveSendSubject({
        isReply: false,
        inputSubject: 'New letter',
        draftSubject: 'Draft subject',
      }),
    ).toBe('New letter');
  });

  it('matches thread subjects after trim and without regard to case', () => {
    const service = makeService();
    expect(service.subjectsMatch('  Uji coba  ', 'uji coba')).toBe(true);
    expect(service.subjectsMatch('Uji coba', 'Uji coba pesan lagi')).toBe(
      false,
    );
    expect(service.threadSubject('')).toBe('(No subject)');
  });

  it('requires an active role on the session', () => {
    const service = makeService();
    expect(() =>
      service.requireSession(sessionUser({ activeRoleCode: null })),
    ).toThrow(ForbiddenException);
  });

  it('rejects a recipient outside the active tenant', async () => {
    const service = makeService();
    (service as any).userRepository = {
      findOne: async () => ({
        id: 'user-b',
        deletedAt: null,
        status: { code: 'active' },
      }),
    };
    (service as any).isSuperadminUser = async () => false;
    (service as any).userBelongsToTenant = async () => false;
    (service as any).userHasRoleOnTenant = async () => true;
    await expect(
      service.assertRecipientCanReceive('user-b', 'tenant-a', 'user-a'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('blocks reply when the active tenant is not the thread tenant', async () => {
    const service = makeService();
    const allowed = await service.canReplyToThread(sessionUser(), {
      id: 'thread-1',
      tenantId: 'tenant-b',
      userLowId: 'user-a',
      userHighId: 'user-b',
      subject: 'Hello',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(allowed).toBe(false);
  });

  it('leaves unread letters unread when a thread is opened', async () => {
    const service = makeService();
    const unread = {
      id: 'msg-1',
      threadId: 'thread-1',
      senderId: 'user-b',
      recipientId: 'user-a',
      status: 'sent',
      readAt: null,
      body: 'Hello',
      subject: 'Hello',
    };
    (service as any).threadRepository = {
      findOne: async () => ({
        id: 'thread-1',
        tenantId: 'tenant-a',
        userLowId: 'user-a',
        userHighId: 'user-b',
        subject: 'Hello',
      }),
    };
    (service as any).messageRepository = {
      find: async () => [unread],
      update: async () => {
        throw new Error('findThread must not mark letters read');
      },
      save: async () => {
        throw new Error('findThread must not mark letters read');
      },
    };
    (service as any).tenantRepository = {
      findOne: async () => ({ code: 'T1', name: 'Tenant' }),
    };
    (service as any).toParty = async (id: string) => ({ id, username: id });
    (service as any).canReplyToThread = async () => true;
    (service as any).toMessageDetail = async (row: typeof unread) => row;
    (service as any).notificationsService = {
      markReadBySource: async () => {
        throw new Error('findThread must not mark notifications read');
      },
    };

    const detail = await service.findThread(sessionUser(), 'thread-1');
    expect(detail.messages[0]?.readAt).toBeNull();
  });

  it('marks one received letter read and its notification', async () => {
    const service = makeService();
    const row = {
      id: 'msg-1',
      threadId: 'thread-1',
      senderId: 'user-b',
      recipientId: 'user-a',
      status: 'sent',
      readAt: null as Date | null,
      body: 'Hello',
      subject: 'Hello',
    };
    const marked: string[] = [];
    (service as any).messageRepository = {
      findOne: async () => row,
      save: async (value: typeof row) => value,
    };
    (service as any).notificationsService = {
      markReadBySource: async (
        _userId: string,
        _sourceType: string,
        sourceId: string,
      ) => {
        marked.push(sourceId);
      },
    };
    (service as any).toMessageDetail = async (value: typeof row) => value;

    const detail = await service.markAsRead(sessionUser(), 'msg-1');
    expect(detail.readAt).toBeInstanceOf(Date);
    expect(marked).toEqual(['msg-1']);
  });

  it('rejects marking a letter the caller did not receive', async () => {
    const service = makeService();
    (service as any).messageRepository = {
      findOne: async () => ({
        id: 'msg-1',
        senderId: 'user-a',
        recipientId: 'user-b',
        status: 'sent',
        readAt: null,
      }),
    };
    await expect(service.markAsRead(sessionUser(), 'msg-1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
