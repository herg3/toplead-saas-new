import { BadRequestException } from '@nestjs/common';
import { CourseGroupService } from './course-group.service';

describe('CourseGroupService', () => {
  const uploadService = {
    createResponseSignedUrl: jest.fn((value?: string | null) => (value ? `signed:${value}` : '')),
  } as any;
  const redisService = {
    isEnabled: jest.fn(() => false),
    isAvailable: jest.fn(async () => false),
    acquireLock: jest.fn(async () => null),
    releaseLock: jest.fn(async () => false),
  } as any;

  const baseCourse = {
    id: 10,
    tenantId: 1,
    name: '柔术基础课',
    price: 199,
    coverImage: '/uploads/course/cover.jpg',
    status: 1,
  };

  const users = [
    { id: 101, nickname: '团长', avatar: '/uploads/avatar/101.jpg' },
    { id: 102, nickname: '团员', avatar: '/uploads/avatar/102.jpg' },
    { id: 103, nickname: '团员 2', avatar: '/uploads/avatar/103.jpg' },
  ];

  function createPrismaMock() {
    const state = {
      courses: [{ ...baseCourse }],
      rules: [] as any[],
      sessions: [] as any[],
      participants: [] as any[],
      orders: [] as any[],
      entitlements: [] as any[],
      tenants: [
        { id: 1, name: '测试门店', status: 1, courseGroupEnabled: true },
        { id: 2, name: '其他门店', status: 1, courseGroupEnabled: true },
      ],
      ids: {
        rule: 1,
        session: 1,
        participant: 1,
        order: 1,
        entitlement: 1,
      },
    };

    const now = () => new Date('2026-05-22T10:00:00.000Z');

    const matchesWhere = (item: any, where: any = {}) => {
      if (where.id !== undefined && item.id !== where.id) return false;
      if (where.tenantId !== undefined && item.tenantId !== where.tenantId) return false;
      if (where.courseId !== undefined && item.courseId !== where.courseId) return false;
      if (where.ruleId !== undefined && item.ruleId !== where.ruleId) return false;
      if (where.soldGroups !== undefined) {
        if (typeof where.soldGroups === 'object' && where.soldGroups.lt !== undefined) {
          if (!(Number(item.soldGroups || 0) < Number(where.soldGroups.lt))) return false;
        } else if (item.soldGroups !== where.soldGroups) {
          return false;
        }
      }
      if (where.status !== undefined) {
        if (typeof where.status === 'object' && where.status.in) {
          if (!where.status.in.includes(item.status)) return false;
        } else if (item.status !== where.status) {
          return false;
        }
      }
      if (where.courseGroupEnabled !== undefined && item.courseGroupEnabled !== where.courseGroupEnabled) {
        return false;
      }
      if (where.createdAt?.gte && !(new Date(item.createdAt).getTime() >= where.createdAt.gte.getTime())) {
        return false;
      }
      if (where.createdAt?.lte && !(new Date(item.createdAt).getTime() <= where.createdAt.lte.getTime())) {
        return false;
      }
      if (where.expiresAt?.lt && !(new Date(item.expiresAt).getTime() < where.expiresAt.lt.getTime())) {
        return false;
      }
      if (where.participants?.some?.userId !== undefined) {
        const hasUser = state.participants.some(
          (participant) => participant.sessionId === item.id && participant.userId === where.participants.some.userId,
        );
        if (!hasUser) return false;
      }
      return true;
    };

    const hydrateRule = (rule: any) => ({
      ...rule,
      course: state.courses.find((course) => course.id === rule.courseId) || null,
    });

    const hydrateParticipant = (participant: any) => ({
      ...participant,
      user: users.find((user) => user.id === participant.userId) || null,
      order: state.orders.find((order) => order.participantId === participant.id) || null,
    });

    const hydrateSession = (session: any) => ({
      ...session,
      rule: state.rules.find((rule) => rule.id === session.ruleId) || null,
      course: state.courses.find((course) => course.id === session.courseId) || null,
      leader: users.find((user) => user.id === session.leaderUserId) || null,
      participants: state.participants
        .filter((participant) => participant.sessionId === session.id)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map(hydrateParticipant),
      orders: state.orders.filter((order) => order.sessionId === session.id),
    });

    const prisma = {
      course: {
        findFirst: jest.fn(async ({ where }: any) => state.courses.find((course) => matchesWhere(course, where)) || null),
      },
      tenant: {
        findUnique: jest.fn(async ({ where }: any) => state.tenants.find((tenant) => tenant.id === where.id) || null),
        findMany: jest.fn(async ({ where = {} }: any = {}) => state.tenants.filter((tenant) => matchesWhere(tenant, where))),
        count: jest.fn(async ({ where = {} }: any = {}) => state.tenants.filter((tenant) => matchesWhere(tenant, where)).length),
      },
      courseGroupRule: {
        findMany: jest.fn(async ({ where = {} }: any) => state.rules.filter((rule) => matchesWhere(rule, where)).map(hydrateRule)),
        findFirst: jest.fn(async ({ where = {} }: any) => {
          const rule = state.rules.find((item) => {
            if (!matchesWhere(item, where)) return false;
            if (where.course?.status !== undefined) {
              const course = state.courses.find((courseItem) => courseItem.id === item.courseId);
              return course?.status === where.course.status;
            }
            return true;
          });
          return rule ? hydrateRule(rule) : null;
        }),
        create: jest.fn(async ({ data }: any) => {
          const rule = {
            id: state.ids.rule++,
            ...data,
            status: data.status || 'ACTIVE',
            soldGroups: data.soldGroups || 0,
            createdAt: now(),
            updatedAt: now(),
          };
          state.rules.push(rule);
          return hydrateRule(rule);
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const rule = state.rules.find((item) => item.id === where.id);
          Object.assign(rule, data, { updatedAt: now() });
          return hydrateRule(rule);
        }),
        updateMany: jest.fn(async ({ where = {}, data }: any) => {
          const items = state.rules.filter((item) => matchesWhere(item, where));
          items.forEach((item) => {
            if (data.soldGroups !== undefined) {
              if (typeof data.soldGroups === 'object' && data.soldGroups.increment !== undefined) {
                item.soldGroups = Number(item.soldGroups || 0) + Number(data.soldGroups.increment);
              } else {
                item.soldGroups = data.soldGroups;
              }
            }
            item.updatedAt = now();
          });
          return { count: items.length };
        }),
        count: jest.fn(async ({ where = {} }: any = {}) => state.rules.filter((rule) => matchesWhere(rule, where)).length),
      },
      courseGroupSession: {
        create: jest.fn(async ({ data }: any) => {
          const session = {
            id: state.ids.session++,
            ...data,
            succeededAt: null,
            failedAt: null,
            cancelledAt: null,
            createdAt: now(),
            updatedAt: now(),
          };
          state.sessions.push(session);
          return session;
        }),
        findFirst: jest.fn(async ({ where = {} }: any) => {
          const session = state.sessions.find((item) => matchesWhere(item, where));
          return session ? hydrateSession(session) : null;
        }),
        findUnique: jest.fn(async ({ where }: any) => {
          const session = state.sessions.find((item) => item.id === where.id);
          return session ? hydrateSession(session) : null;
        }),
        findMany: jest.fn(async ({ where = {} }: any) => state.sessions.filter((item) => matchesWhere(item, where)).map(hydrateSession)),
        update: jest.fn(async ({ where, data }: any) => {
          const session = state.sessions.find((item) => item.id === where.id);
          Object.assign(session, data, { updatedAt: now() });
          return hydrateSession(session);
        }),
        count: jest.fn(async ({ where = {} }: any) => state.sessions.filter((item) => matchesWhere(item, where)).length),
      },
      courseGroupParticipant: {
        create: jest.fn(async ({ data }: any) => {
          const participant = {
            id: state.ids.participant++,
            ...data,
            paidAt: data.paidAt || null,
            refundedAt: null,
            refundReason: null,
            createdAt: now(),
            updatedAt: now(),
          };
          state.participants.push(participant);
          return participant;
        }),
        count: jest.fn(async ({ where = {} }: any) => state.participants.filter((item) => matchesWhere(item, where)).length),
        updateMany: jest.fn(async ({ where = {}, data }: any) => {
          const items = state.participants.filter((item) => matchesWhere(item, where));
          items.forEach((item) => Object.assign(item, data, { updatedAt: now() }));
          return { count: items.length };
        }),
        findMany: jest.fn(async ({ where = {} }: any = {}) => state.participants.filter((item) => matchesWhere(item, where))),
      },
      courseGroupOrder: {
        create: jest.fn(async ({ data }: any) => {
          const order = {
            id: state.ids.order++,
            ...data,
            fulfilledAt: null,
            refundedAt: null,
            createdAt: now(),
            updatedAt: now(),
          };
          state.orders.push(order);
          return order;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const order = state.orders.find((item) => item.id === where.id);
          Object.assign(order, data, { updatedAt: now() });
          return order;
        }),
        updateMany: jest.fn(async ({ where = {}, data }: any) => {
          const items = state.orders.filter((item) => matchesWhere(item, where));
          items.forEach((item) => Object.assign(item, data, { updatedAt: now() }));
          return { count: items.length };
        }),
        findMany: jest.fn(async ({ where = {} }: any = {}) => state.orders.filter((item) => matchesWhere(item, where))),
      },
      courseEntitlement: {
        upsert: jest.fn(async ({ where, create }: any) => {
          const existing = state.entitlements.find((item) => item.sourceOrderId === where.sourceOrderId);
          if (existing) return existing;
          const entitlement = {
            id: state.ids.entitlement++,
            ...create,
            createdAt: now(),
            updatedAt: now(),
          };
          state.entitlements.push(entitlement);
          return entitlement;
        }),
        count: jest.fn(async ({ where = {} }: any = {}) => state.entitlements.filter((item) => matchesWhere(item, where)).length),
      },
      $transaction: jest.fn((callback: any) => callback(prisma)),
      __state: state,
    } as any;

    return prisma;
  }

  let prisma: any;
  let service: CourseGroupService;

  beforeEach(() => {
    jest.clearAllMocks();
    redisService.isEnabled.mockReturnValue(false);
    redisService.isAvailable.mockResolvedValue(false);
    redisService.acquireLock.mockResolvedValue(null);
    redisService.releaseLock.mockResolvedValue(false);
    prisma = createPrismaMock();
    service = new CourseGroupService(prisma, uploadService, redisService);
  });

  it('creates an owner group rule for an active course', async () => {
    const result = await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 3,
      validMinutes: 120,
      status: 'ACTIVE',
    });

    expect(result.courseId).toBe(10);
    expect(result.groupPrice).toBe(99);
    expect(result.course?.coverImage).toBe('signed:/uploads/course/cover.jpg');
    expect(prisma.__state.rules).toHaveLength(1);
  });

  it('rejects a group rule price above the course price', async () => {
    await expect(
      service.createRule(1, {
        courseId: 10,
        groupPriceCents: 29900,
        requiredParticipants: 2,
        validMinutes: 60,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.courseGroupRule.create).not.toHaveBeenCalled();
  });

  it('creates a session and adds the leader as paid participant', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
    });

    const session = await service.createSession(1, 101, 10);

    expect(session.status).toBe('PENDING');
    expect(session.currentUserJoined).toBe(true);
    expect(session.participants).toHaveLength(1);
    expect(session.participants[0].role).toBe('LEADER');
    expect(prisma.__state.orders[0].status).toBe('PAID');
  });

  it('rejects joining the same group session twice', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
    });
    const session = await service.createSession(1, 101, 10);

    await expect(service.joinSession(1, 101, session.id)).rejects.toThrow('您已参与该拼团');
  });

  it('fulfills the session and grants course entitlements when the group is full', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
    });
    const session = await service.createSession(1, 101, 10);

    const result = await service.joinSession(1, 102, session.id);

    expect(result.status).toBe('SUCCESS');
    expect(result.remainingCount).toBe(0);
    expect(prisma.__state.orders.every((order: any) => order.status === 'FULFILLED')).toBe(true);
    expect(prisma.__state.entitlements).toHaveLength(2);
    expect(prisma.courseEntitlement.upsert).toHaveBeenCalledTimes(2);
  });

  it('blocks creating a new group when max successful group inventory is sold out', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
      maxGroups: 1,
    });
    const session = await service.createSession(1, 101, 10);
    await service.joinSession(1, 102, session.id);

    expect(prisma.__state.rules[0].soldGroups).toBe(1);
    await expect(service.createSession(1, 103, 10)).rejects.toThrow('该课程拼团名额已满');
  });

  it('refunds a full pending group if inventory is gone before fulfillment', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
      maxGroups: 1,
    });
    const firstSession = await service.createSession(1, 101, 10);
    const secondSession = await service.createSession(1, 102, 10);
    const extraParticipant = await prisma.courseGroupParticipant.create({
      data: {
        tenantId: 1,
        sessionId: secondSession.id,
        userId: 103,
        role: 'MEMBER',
        status: 'PAID',
        paidAmountCents: 9900,
        paidAt: new Date(),
      },
    });
    await prisma.courseGroupOrder.create({
      data: {
        tenantId: 1,
        sessionId: secondSession.id,
        participantId: extraParticipant.id,
        userId: 103,
        courseId: 10,
        orderNo: 'CGTEST103',
        amountCents: 9900,
        paymentMode: 'MOCK',
        status: 'PAID',
      },
    });

    await service.joinSession(1, 102, firstSession.id);
    await (service as any).fulfillSession(secondSession.id, prisma);

    const failedSession = prisma.__state.sessions.find((item: any) => item.id === secondSession.id);
    const refundedParticipants = prisma.__state.participants.filter((item: any) => item.sessionId === secondSession.id);
    const refundedOrders = prisma.__state.orders.filter((item: any) => item.sessionId === secondSession.id);
    expect(failedSession.status).toBe('FAILED');
    expect(refundedParticipants.every((item: any) => item.status === 'REFUNDED')).toBe(true);
    expect(refundedParticipants.every((item: any) => item.refundReason === '拼团名额已满，系统自动退款')).toBe(true);
    expect(refundedOrders.every((item: any) => item.status === 'REFUNDED')).toBe(true);
    expect(prisma.__state.entitlements).toHaveLength(2);
    expect(prisma.__state.rules[0].soldGroups).toBe(1);
  });

  it('rejects cross-tenant session access', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
    });
    const session = await service.createSession(1, 101, 10);

    await expect(service.findUserSession(2, 101, session.id, 10)).rejects.toThrow('拼团不存在');
    await expect(service.joinSession(2, 102, session.id)).rejects.toThrow('拼团不存在');
  });

  it('keeps fulfillment idempotent when checked repeatedly', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
      maxGroups: 1,
    });
    const session = await service.createSession(1, 101, 10);
    await service.joinSession(1, 102, session.id);

    await (service as any).fulfillSession(session.id, prisma);

    expect(prisma.__state.entitlements).toHaveLength(2);
    expect(prisma.__state.orders.every((order: any) => order.status === 'FULFILLED')).toBe(true);
    expect(prisma.__state.rules[0].soldGroups).toBe(1);
  });

  it('marks an expired pending session as failed and refunded when read', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
    });
    const session = await service.createSession(1, 101, 10);
    const rawSession = prisma.__state.sessions.find((item: any) => item.id === session.id);
    rawSession.expiresAt = new Date('2000-01-01T00:00:00.000Z');

    const result = await service.findUserSession(1, 101, session.id, 10);

    expect(result.status).toBe('FAILED');
    expect(result.currentUserJoined).toBe(false);
    expect(result.participants[0].status).toBe('REFUNDED');
    expect(result.participants[0].refundReason).toContain('超时未成团');
    expect(prisma.__state.orders[0].status).toBe('REFUNDED');
  });

  it('scans expired pending sessions without waiting for a user read', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
    });
    const session = await service.createSession(1, 101, 10);
    const rawSession = prisma.__state.sessions.find((item: any) => item.id === session.id);
    rawSession.expiresAt = new Date('2000-01-01T00:00:00.000Z');

    const result = await service.scanExpiredPendingSessions();

    expect(result).toEqual({ scanned: 1, expired: 1, skipped: false });
    expect(rawSession.status).toBe('FAILED');
    expect(prisma.__state.participants[0].status).toBe('REFUNDED');
    expect(prisma.__state.orders[0].status).toBe('REFUNDED');
  });

  it('expires pending sessions before building the platform report', async () => {
    await service.createRule(1, {
      courseId: 10,
      groupPriceCents: 9900,
      requiredParticipants: 2,
      validMinutes: 120,
    });
    const session = await service.createSession(1, 101, 10);
    const rawSession = prisma.__state.sessions.find((item: any) => item.id === session.id);
    rawSession.expiresAt = new Date('2000-01-01T00:00:00.000Z');

    const report = await service.findPlatformReport({ tenantId: 1 });

    expect(report.summary.pendingSessions).toBe(0);
    expect(report.summary.failedSessions).toBe(1);
    expect(report.summary.refundedParticipants).toBe(1);
    expect(report.summary.refundedAmountCents).toBe(9900);
    expect(report.recentSessions[0].status).toBe('FAILED');
    expect(prisma.__state.participants[0].status).toBe('REFUNDED');
    expect(prisma.__state.orders[0].status).toBe('REFUNDED');
  });

  it('blocks new group operations when the tenant feature switch is off', async () => {
    prisma.__state.tenants[0].courseGroupEnabled = false;

    await expect(
      service.createRule(1, {
        courseId: 10,
        groupPriceCents: 9900,
        requiredParticipants: 2,
        validMinutes: 120,
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(service.findPublicCourseRule(1, 10)).resolves.toBeNull();
  });

  it('skips duplicated expire scan when redis lock is enabled but not acquired', async () => {
    redisService.isEnabled.mockReturnValue(true);
    redisService.isAvailable.mockResolvedValue(true);
    redisService.acquireLock.mockResolvedValue(null);

    const result = await service.scanExpiredPendingSessions();

    expect(result).toEqual({ scanned: 0, expired: 0, skipped: true });
    expect(prisma.courseGroupSession.findMany).not.toHaveBeenCalled();
  });

  it('releases the redis lock after expire scan completes', async () => {
    redisService.isEnabled.mockReturnValue(true);
    redisService.isAvailable.mockResolvedValue(true);
    redisService.acquireLock.mockResolvedValue({
      key: 'lock:course-group-expire-scan',
      value: 'token',
      ttlSeconds: 90,
    });
    redisService.releaseLock.mockResolvedValue(true);

    await service.scanExpiredPendingSessions();

    expect(redisService.releaseLock).toHaveBeenCalledWith({
      key: 'lock:course-group-expire-scan',
      value: 'token',
      ttlSeconds: 90,
    });
  });
});
