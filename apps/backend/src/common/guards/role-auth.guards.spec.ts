import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CoachAuthGuard } from './coach-auth.guard';
import { JwtAuthGuard, IS_PUBLIC_KEY } from './jwt-auth.guard';
import { OwnerAuthGuard } from './owner-auth.guard';
import { PlatformAuthGuard } from './platform-auth.guard';
import { RolesGuard } from './roles.guard';
import { UploadAccessGuard } from './upload-access.guard';
import { ROLES_KEY } from '../decorators/roles.decorator';

function createContext(user?: { role: string }) {
  return {
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as any;
}

describe('role auth guards', () => {
  const roleMatrix = [
    { name: 'OWNER', user: { id: 1, role: 'OWNER' } },
    { name: 'COACH', user: { id: 2, role: 'COACH' } },
    { name: 'USER', user: { id: 3, role: 'USER' } },
    { name: 'PLATFORM', user: { id: 4, role: 'PLATFORM' } },
  ];

  describe('OwnerAuthGuard', () => {
    const guard = new OwnerAuthGuard();

    it('allows OWNER only', () => {
      const owner = { id: 1, role: 'OWNER' };
      expect(guard.handleRequest(undefined, owner, undefined, createContext())).toBe(owner);
      expect(() =>
        guard.handleRequest(undefined, { id: 2, role: 'COACH' }, undefined, createContext()),
      ).toThrow(ForbiddenException);
      expect(() =>
        guard.handleRequest(undefined, { id: 3, role: 'USER' }, undefined, createContext()),
      ).toThrow(ForbiddenException);
    });

    it('rejects unauthenticated requests', () => {
      expect(() => guard.handleRequest(undefined, null, undefined, createContext())).toThrow(
        UnauthorizedException,
      );
    });

    it.each(roleMatrix.filter(({ name }) => name !== 'OWNER'))(
      'rejects %s from owner-only endpoints',
      ({ user }) => {
        expect(() => guard.handleRequest(undefined, user, undefined, createContext())).toThrow(
          ForbiddenException,
        );
      },
    );
  });

  describe('CoachAuthGuard', () => {
    const guard = new CoachAuthGuard();

    it('allows COACH only', () => {
      const coach = { id: 1, role: 'COACH' };
      expect(guard.handleRequest(undefined, coach, undefined, createContext())).toBe(coach);
      expect(() =>
        guard.handleRequest(undefined, { id: 2, role: 'OWNER' }, undefined, createContext()),
      ).toThrow(ForbiddenException);
    });

    it.each(roleMatrix.filter(({ name }) => name !== 'COACH'))(
      'rejects %s from coach-only endpoints',
      ({ user }) => {
        expect(() => guard.handleRequest(undefined, user, undefined, createContext())).toThrow(
          ForbiddenException,
        );
      },
    );

    it('rejects unauthenticated coach access', () => {
      expect(() => guard.handleRequest(undefined, null, undefined, createContext())).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('PlatformAuthGuard', () => {
    const guard = new PlatformAuthGuard();

    it('allows PLATFORM only', () => {
      const platform = { id: 1, role: 'PLATFORM' };
      expect(guard.handleRequest(undefined, platform, undefined, createContext())).toBe(platform);
      expect(() =>
        guard.handleRequest(undefined, { id: 2, role: 'OWNER' }, undefined, createContext()),
      ).toThrow(ForbiddenException);
    });

    it.each(roleMatrix.filter(({ name }) => name !== 'PLATFORM'))(
      'rejects %s from platform-only endpoints',
      ({ user }) => {
        expect(() => guard.handleRequest(undefined, user, undefined, createContext())).toThrow(
          ForbiddenException,
        );
      },
    );

    it('rejects unauthenticated platform access', () => {
      expect(() => guard.handleRequest(undefined, null, undefined, createContext())).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('UploadAccessGuard', () => {
    const guard = new UploadAccessGuard();

    it('allows OWNER and PLATFORM only', () => {
      const owner = { id: 1, role: 'OWNER' };
      const platform = { id: 2, role: 'PLATFORM' };
      expect(guard.handleRequest(undefined, owner, undefined, createContext())).toBe(owner);
      expect(guard.handleRequest(undefined, platform, undefined, createContext())).toBe(platform);
      expect(() =>
        guard.handleRequest(undefined, { id: 3, role: 'COACH' }, undefined, createContext()),
      ).toThrow(ForbiddenException);
      expect(() =>
        guard.handleRequest(undefined, { id: 4, role: 'USER' }, undefined, createContext()),
      ).toThrow(ForbiddenException);
    });

    it('rejects unauthenticated upload access', () => {
      expect(() => guard.handleRequest(undefined, null, undefined, createContext())).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('RolesGuard', () => {
    it('allows requests when no roles are required', () => {
      const reflector = {
        getAllAndOverride: jest.fn(() => undefined),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      expect(guard.canActivate(createContext())).toBe(true);
    });

    it('allows users with an allowed role', () => {
      const reflector = {
        getAllAndOverride: jest.fn((key: string) => (key === ROLES_KEY ? ['OWNER'] : undefined)),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      expect(guard.canActivate(createContext({ role: 'OWNER' }))).toBe(true);
    });

    it('rejects users without an allowed role', () => {
      const reflector = {
        getAllAndOverride: jest.fn((key: string) => (key === ROLES_KEY ? ['OWNER'] : undefined)),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      expect(() => guard.canActivate(createContext({ role: 'USER' }))).toThrow(ForbiddenException);
    });
  });

  describe('JwtAuthGuard', () => {
    it('allows public routes without JWT validation', () => {
      const reflector = {
        getAllAndOverride: jest.fn((key: string) => (key === IS_PUBLIC_KEY ? true : undefined)),
      } as unknown as Reflector;
      const guard = new JwtAuthGuard(reflector);

      expect(guard.canActivate(createContext())).toBe(true);
    });

    it('rejects missing users after JWT validation', () => {
      const reflector = {
        getAllAndOverride: jest.fn(() => false),
      } as unknown as Reflector;
      const guard = new JwtAuthGuard(reflector);

      expect(() => guard.handleRequest(undefined, null, undefined)).toThrow(UnauthorizedException);
    });
  });
});
