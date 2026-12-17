import { NoShowJob } from './no-show.job';

describe('NoShowJob', () => {
  const prisma = {
    booking: { findMany: jest.fn() },
  } as any;

  const bookingService = {
    markNoShow: jest.fn().mockResolvedValue(undefined),
  } as any;

  let job: NoShowJob;

  beforeEach(() => {
    jest.clearAllMocks();
    bookingService.markNoShow.mockResolvedValue(undefined);
    job = new NoShowJob(prisma, bookingService);
  });

  it('对结束超 2 小时仍 CONFIRMED 的预约逐条调 markNoShow', async () => {
    prisma.booking.findMany.mockResolvedValue([
      { id: 30, tenantId: 5 },
      { id: 31, tenantId: 5 },
    ]);

    const result = await job.handleNoShow();

    expect(result).toEqual({ marked: 2 });
    expect(bookingService.markNoShow).toHaveBeenCalledWith(5, 30);
    expect(bookingService.markNoShow).toHaveBeenCalledWith(5, 31);
  });

  it('单条失败不影响其余（继续处理下一条）', async () => {
    prisma.booking.findMany.mockResolvedValue([
      { id: 30, tenantId: 5 },
      { id: 31, tenantId: 5 },
    ]);
    bookingService.markNoShow
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(undefined);

    const result = await job.handleNoShow();

    expect(result).toEqual({ marked: 1 });
  });
});
