import { ScheduleCompleteJob } from './schedule-complete.job';

describe('ScheduleCompleteJob', () => {
  const prisma = {
    courseSchedule: { updateMany: jest.fn() },
  } as any;

  let job: ScheduleCompleteJob;

  beforeEach(() => {
    jest.clearAllMocks();
    job = new ScheduleCompleteJob(prisma);
  });

  it('把已结束且 SCHEDULED 的排课批量标记为 COMPLETED', async () => {
    prisma.courseSchedule.updateMany.mockResolvedValue({ count: 2 });

    const result = await job.handleScheduleComplete();

    expect(result).toEqual({ count: 2 });
    expect(prisma.courseSchedule.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'SCHEDULED', endTime: { lt: expect.any(Date) } }),
        data: { status: 'COMPLETED' },
      }),
    );
  });
});
