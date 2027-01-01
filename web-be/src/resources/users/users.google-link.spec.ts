import { describe, expect, it, mock } from 'bun:test';
import { UsersService } from './users.service.js';

const profile = {
  googleId: 'native-google-subject',
  email: 'account@gmail.com',
  isEmailVerified: true,
};

function setup(googleId: string | null, affected = 1, matchBySubject = false) {
  const user = { id: 'existing-user-id', googleId };
  const userRepository = {
    update: mock(async (_where: unknown, _value: unknown) => ({ affected })),
  };
  const service = Object.assign(Object.create(UsersService.prototype), {
    userRepository,
    configService: { get: () => undefined },
    findByGoogleId: mock(async () => (matchBySubject ? user : null)),
    findByEmail: mock(async () => user),
    findOne: mock(async () => user),
    invalidateUserCache: mock(),
  }) as UsersService;
  return { service, userRepository };
}

describe('shared Google account linking', () => {
  it('rejects a trusted matching email when its account already belongs to a different subject', async () => {
    const { service, userRepository } = setup('different-subject');
    await expect(service.syncFromGoogle(profile)).rejects.toThrow(
      'Unable to link',
    );
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('rejects untrusted email before any link write', async () => {
    const { service, userRepository } = setup(null);
    await expect(
      service.syncFromGoogle({ ...profile, isEmailVerified: false }),
    ).rejects.toThrow('Verify this email address');
    expect(userRepository.update).not.toHaveBeenCalled();
  });

  it('claims a trusted unlinked email only once and does not rewrite matched subjects', async () => {
    const unlinked = setup(null);
    await expect(
      unlinked.service.syncFromGoogle(profile),
    ).resolves.toMatchObject({ created: false });
    expect(unlinked.userRepository.update.mock.calls[0]).toEqual([
      expect.objectContaining({
        id: 'existing-user-id',
        email: profile.email,
        googleId: expect.anything(),
      }),
      { googleId: profile.googleId },
    ]);

    const linked = setup(profile.googleId, 1, true);
    await expect(linked.service.syncFromGoogle(profile)).resolves.toMatchObject(
      { created: false },
    );
    expect(linked.service.findByEmail).not.toHaveBeenCalled();
    expect(linked.userRepository.update.mock.calls[0]?.[1]).not.toHaveProperty(
      'googleId',
    );
  });

  it('rejects a concurrently changed account without writing its profile', async () => {
    const { service, userRepository } = setup(null, 0);
    await expect(service.syncFromGoogle(profile)).rejects.toThrow(
      'Unable to link',
    );
    expect(userRepository.update).toHaveBeenCalledTimes(1);
  });
});
