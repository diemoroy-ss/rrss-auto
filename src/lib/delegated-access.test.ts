import { describe, it, expect } from 'vitest';
import {
  canAccessTargetAccount,
  canManageBilling,
  canManageCollaborators,
  extractCollaboratorEmails,
  resolveDelegatedAccessMode,
} from './delegated-access';

describe('Delegated Access & Managed by Tenvika Permissions', () => {
  it('allows owner to access own account', () => {
    const allowed = canAccessTargetAccount({
      callerUid: 'client_1',
      callerEmail: 'dueno@cafe.cl',
      callerRole: 'owner',
      targetUid: 'client_1',
    });
    expect(allowed).toBe(true);
    expect(
      resolveDelegatedAccessMode({
        callerUid: 'client_1',
        callerEmail: 'dueno@cafe.cl',
        callerRole: 'owner',
        targetUid: 'client_1',
      })
    ).toBe('own');
  });

  it('allows superadmin (santisoftai@gmail.com) to access any client account', () => {
    const allowed = canAccessTargetAccount({
      callerUid: 'super_1',
      callerEmail: 'santisoftai@gmail.com',
      callerRole: 'user',
      targetUid: 'client_1',
      targetManagedByTenvika: false,
    });
    expect(allowed).toBe(true);
    expect(
      resolveDelegatedAccessMode({
        callerUid: 'super_1',
        callerEmail: 'santisoftai@gmail.com',
        callerRole: 'user',
        targetUid: 'client_1',
        targetManagedByTenvika: false,
      })
    ).toBe('tenvika_managed');
  });

  it('allows tenvika_admin ONLY when target account has managedByTenvika = true', () => {
    expect(
      canAccessTargetAccount({
        callerUid: 'ops_1',
        callerEmail: 'cm@tenvika.cl',
        callerRole: 'tenvika_admin',
        targetUid: 'client_1',
        targetManagedByTenvika: true,
      })
    ).toBe(true);

    expect(
      canAccessTargetAccount({
        callerUid: 'ops_1',
        callerEmail: 'cm@tenvika.cl',
        callerRole: 'tenvika_admin',
        targetUid: 'client_2',
        targetManagedByTenvika: false,
      })
    ).toBe(false);
  });

  it('allows invited collaborator by collaboratorEmails or collaborators list (case-insensitive)', () => {
    expect(
      canAccessTargetAccount({
        callerUid: 'colab_1',
        callerEmail: '  Equipo@Cafe.CL ',
        callerRole: 'collaborator',
        targetUid: 'client_1',
        targetCollaboratorEmails: ['equipo@cafe.cl'],
      })
    ).toBe(true);

    expect(
      resolveDelegatedAccessMode({
        callerUid: 'colab_1',
        callerEmail: 'equipo@cafe.cl',
        callerRole: 'collaborator',
        targetUid: 'client_1',
        targetCollaborators: [
          {
            email: 'Equipo@Cafe.cl',
            role: 'collaborator',
            addedAt: '2026-12-29T00:00:00Z',
          },
        ],
      })
    ).toBe('collaborator');
  });

  it('denies unrelated users', () => {
    expect(
      canAccessTargetAccount({
        callerUid: 'other_1',
        callerEmail: 'intruso@otro.cl',
        callerRole: 'user',
        targetUid: 'client_1',
        targetManagedByTenvika: true,
        targetCollaboratorEmails: ['equipo@cafe.cl'],
      })
    ).toBe(false);
  });

  it('restricts collaborator management and billing for invited collaborators', () => {
    expect(
      canManageCollaborators({
        callerUid: 'colab_1',
        callerEmail: 'equipo@cafe.cl',
        callerRole: 'collaborator',
        targetUid: 'client_1',
        targetManagedByTenvika: false,
      })
    ).toBe(false);

    expect(
      canManageCollaborators({
        callerUid: 'client_1',
        callerEmail: 'dueno@cafe.cl',
        callerRole: 'owner',
        targetUid: 'client_1',
      })
    ).toBe(true);

    expect(
      canManageCollaborators({
        callerUid: 'ops_1',
        callerEmail: 'cm@tenvika.cl',
        callerRole: 'tenvika_admin',
        targetUid: 'client_1',
        targetManagedByTenvika: true,
      })
    ).toBe(true);

    expect(
      canManageBilling({
        callerUid: 'colab_1',
        callerEmail: 'equipo@cafe.cl',
        callerRole: 'collaborator',
        targetUid: 'client_1',
      })
    ).toBe(false);
  });

  it('normalizes and deduplicates collaborator emails', () => {
    const emails = extractCollaboratorEmails([
      { email: '  A@Test.CL ', role: 'collaborator', addedAt: '2026-01-01' },
      { email: 'a@test.cl', role: 'collaborator', addedAt: '2026-01-02' },
      { email: 'b@test.cl', role: 'collaborator', addedAt: '2026-01-03' },
    ]);
    expect(emails).toEqual(['a@test.cl', 'b@test.cl']);
  });
});
