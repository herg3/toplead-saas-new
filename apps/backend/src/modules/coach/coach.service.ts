/**
 * 文件路径: src/modules/coach/coach.service.ts
 * 功能: 教练管理服务
 */

import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantStoreId } from '../store/store-resolver';
import * as XLSX from 'xlsx';
import { Response } from 'express';
import {
  QueryCoachDto,
  CreateCoachDto,
  UpdateCoachDto,
  UpdateScheduleSettingsDto,
  CreateCoachCardSaleLinkDto,
  RecordCardSaleShareDto,
  CreateCoachScheduleDto,
  BatchCreateCoachScheduleDto,
  CreateCoachScheduleChangeRequestDto,
  QueryPerformanceDto,
  CreateFollowUpDto,
  QueryFollowUpDto,
  SubmitProfileDto,
  AuditProfileDto,
  QueryProfileReviewDto,
  QueryCoachScheduleChangeRequestDto,
  AuditCoachScheduleChangeRequestDto,
} from './dto';
import { Prisma } from '@prisma/client';
import { SchedulePolicyService } from '../schedule-policy/schedule-policy.service';
import { CourseService } from '../course/course.service';
import { UploadService } from '../upload/upload.service';

@Injectable()
export class CoachService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly schedulePolicyService: SchedulePolicyService,
    private readonly courseService: CourseService,
    private readonly uploadService: UploadService,
  ) {}

  // ==================== 教练管理 ====================

  /**
   * 获取教练列表
   */
  async findPublicList(tenantId: number) {
    const now = new Date();
    const coaches = await this.prisma.coach.findMany({
      where: {
        tenantId,
        status: 1,
      },
      select: {
        id: true,
        name: true,
        avatar: true,
        specialty: true,
        introduction: true,
        profileStatus: true,
        createdAt: true,
        _count: {
          select: {
            courses: true,
            schedules: true,
          },
        },
        courses: {
          where: { status: 1 },
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
        schedules: {
          where: {
            status: 'SCHEDULED',
            startTime: { gte: now },
            course: { status: 1 },
          },
          select: {
            id: true,
            startTime: true,
            course: {
              select: {
                type: true,
              },
            },
          },
          orderBy: { startTime: 'asc' },
          take: 8,
        },
      },
      orderBy: [
        { profileStatus: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    return coaches.map((coach) => {
      const specialtyList = this.parseSpecialtyList(
        coach.profileStatus === 2 ? coach.specialty : null
      );
      const categoryTypes = Array.from(
        new Set([
          ...coach.courses.map((course) => course.type),
          ...coach.schedules.map((schedule) => schedule.course.type),
        ])
      );
      const nextPrivateSchedule = coach.schedules.find(
        (schedule) => schedule.course.type === 'PRIVATE'
      );

      return {
        id: coach.id,
        name: coach.name,
        avatar: this.uploadService.createResponseSignedUrl(coach.avatar),
        specialty: coach.profileStatus === 2 ? coach.specialty : null,
        specialtyList,
        introduction: coach.profileStatus === 2 ? coach.introduction : null,
        courseCount: coach._count.courses,
        scheduleCount: coach._count.schedules,
        categoryTypes,
        nextScheduleAt: coach.schedules[0]?.startTime ?? null,
        nextPrivateScheduleId: nextPrivateSchedule?.id ?? null,
      };
    });
  }

  /**
   * 获取教练列表
   */
  async findAll(tenantId: number, query: QueryCoachDto) {
    const { keyword, status, specialty, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CoachWhereInput = { tenantId };

    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { phone: { contains: keyword } },
      ];
    }
    if (status !== undefined) {
      where.status = status;
    }
    if (specialty) {
      where.specialty = { contains: specialty };
    }

    const [list, total] = await Promise.all([
      this.prisma.coach.findMany({
        where,
        include: {
          user: {
            select: { id: true, avatar: true, lastLoginAt: true },
          },
          _count: {
            select: { 
              courses: true,
              schedules: true,
            },
          },
        },
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.coach.count({ where }),
    ]);

    return {
      list: list.map((coach) => ({
        ...coach,
        courseCount: coach._count.courses,
        scheduleCount: coach._count.schedules,
        _count: undefined,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 获取教练详情
   */
  async findOne(tenantId: number, coachId: number, isPublic: boolean = false) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId },
      include: {
        user: {
          select: { id: true, phone: true, avatar: true, lastLoginAt: true },
        },
        courses: {
          where: { status: 1 },
          select: { id: true, name: true, type: true, price: true },
        },
      },
    });

    if (!coach) {
      throw new NotFoundException('教练不存在');
    }

    const signedAvatar = this.uploadService.createResponseSignedUrl(coach.avatar);
    const signedUserAvatar = this.uploadService.createResponseSignedUrl(coach.user?.avatar);

    // 如果是公开接口且简介未审核通过，隐藏敏感信息
    if (isPublic && coach.profileStatus !== 2) {
      return {
        ...coach,
        introduction: null,
        certifications: null,
        specialty: null,
        avatar: signedAvatar,
        user: coach.user
          ? {
              ...coach.user,
              avatar: signedUserAvatar,
            }
          : coach.user,
      };
    }

    // 获取本月业绩统计
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const monthStats = await this.getPerformanceStats(coachId, monthStart, monthEnd);

    return {
      ...coach,
      avatar: signedAvatar,
      user: coach.user
        ? {
            ...coach.user,
            avatar: signedUserAvatar,
          }
        : coach.user,
      monthStats,
    };
  }

  /**
   * 创建教练(入职)
   */
  async create(tenantId: number, dto: CreateCoachDto) {
    // 检查手机号是否已存在
    let user = await this.prisma.user.findFirst({
      where: { phone: dto.phone },
    });

    // 如果用户不存在，创建新用户
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          phone: dto.phone,
          nickname: dto.name,
          avatar: dto.avatar,
          role: 'COACH',
        },
      });
    }

    // 检查该用户是否已是该租户的教练
    const existingCoach = await this.prisma.coach.findFirst({
      where: { tenantId, userId: user.id },
    });

    if (existingCoach) {
      throw new ConflictException('该教练已存在');
    }

    // 创建教练记录
    const coach = await this.prisma.coach.create({
      data: {
        tenantId,
        userId: user.id,
        name: dto.name,
        phone: dto.phone,
        avatar: dto.avatar,
        specialty: dto.specialty,
        introduction: dto.introduction,
        certifications: dto.certifications,
        commissionRate: dto.commissionRate || 0.3,
        status: 1,
      },
    });

    // 创建租户用户关联
    await this.prisma.tenantUser.upsert({
      where: {
        tenantId_userId: { tenantId, userId: user.id },
      },
      create: {
        tenantId,
        userId: user.id,
        role: 'COACH',
      },
      update: {
        role: 'COACH',
      },
    });

    return coach;
  }

  /**
   * 更新教练信息
   */
  async update(tenantId: number, coachId: number, dto: UpdateCoachDto) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId },
    });

    if (!coach) {
      throw new NotFoundException('教练不存在');
    }

    return this.prisma.coach.update({
      where: { id: coachId },
      data: dto,
    });
  }

  /**
   * 教练离职
   */
  async resign(tenantId: number, coachId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId },
    });

    if (!coach) {
      throw new NotFoundException('教练不存在');
    }

    // 检查是否有未完成的排课
    const activeSchedules = await this.prisma.courseSchedule.count({
      where: {
        coachId,
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      },
    });

    if (activeSchedules > 0) {
      throw new BadRequestException('该教练还有未完成的排课，请先处理');
    }

    return this.prisma.coach.update({
      where: { id: coachId },
      data: { status: 0 },
    });
  }

  // ==================== 排班设置 ====================

  /**
   * 获取教练排班设置
   */
  async getScheduleSettings(tenantId: number, coachId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId },
    });

    if (!coach) {
      throw new NotFoundException('教练不存在');
    }

    return this.prisma.coachScheduleSetting.findMany({
      where: { coachId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  /**
   * 更新教练排班设置
   */
  async updateScheduleSettings(
    tenantId: number,
    coachId: number,
    dto: UpdateScheduleSettingsDto
  ) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId },
    });

    if (!coach) {
      throw new NotFoundException('教练不存在');
    }

    // 删除旧设置
    await this.prisma.coachScheduleSetting.deleteMany({
      where: { coachId },
    });

    // 创建新设置
    if (dto.settings.length > 0) {
      await this.prisma.coachScheduleSetting.createMany({
        data: dto.settings.map((setting) => ({
          coachId,
          dayOfWeek: setting.dayOfWeek,
          startTime: setting.startTime,
          endTime: setting.endTime,
          isAvailable: setting.isAvailable,
        })),
      });
    }

    return this.getScheduleSettings(tenantId, coachId);
  }

  // ==================== 业绩统计 ====================

  /**
   * 获取教练业绩
   */
  async getPerformance(tenantId: number, coachId: number, query: QueryPerformanceDto) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId },
    });

    if (!coach) {
      throw new NotFoundException('教练不存在');
    }

    const startDate = query.startDate
      ? new Date(query.startDate)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const endDate = query.endDate
      ? new Date(query.endDate)
      : new Date();

    return this.getPerformanceStats(coachId, startDate, endDate);
  }

  /**
   * 获取业绩统计数据
   */
  private async getPerformanceStats(coachId: number, startDate: Date, endDate: Date) {
    // 完成的课程数
    const completedSchedules = await this.prisma.courseSchedule.count({
      where: {
        coachId,
        status: 'COMPLETED',
        startTime: { gte: startDate, lte: endDate },
      },
    });

    // 总学员数
    const totalStudents = await this.prisma.booking.groupBy({
      by: ['userId'],
      where: {
        schedule: { coachId },
        status: 'COMPLETED',
        createdAt: { gte: startDate, lte: endDate },
      },
    });

    // 收入统计
    const earnings = await this.prisma.coachEarning.aggregate({
      where: {
        coachId,
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
    });

    // 按日期分组的收入
    const dailyEarnings = await this.prisma.coachEarning.groupBy({
      by: ['createdAt'],
      where: {
        coachId,
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
    });

    return {
      completedSchedules,
      totalStudents: totalStudents.length,
      totalEarnings: earnings._sum.amount || 0,
      dailyEarnings: dailyEarnings.map((item) => ({
        date: item.createdAt.toISOString().split('T')[0],
        amount: item._sum.amount || 0,
      })),
    };
  }

  /**
   * 获取教练排行榜
   */
  async getRanking(tenantId: number, limit: number = 10) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const coaches = await this.prisma.coach.findMany({
      where: { tenantId, status: 1 },
      include: {
        _count: {
          select: {
            schedules: {
              where: {
                status: 'COMPLETED',
                startTime: { gte: monthStart },
              },
            },
          },
        },
      },
    });

    // 获取每个教练的收入
    const coachStats = await Promise.all(
      coaches.map(async (coach) => {
        const earnings = await this.prisma.coachEarning.aggregate({
          where: {
            coachId: coach.id,
            createdAt: { gte: monthStart },
          },
          _sum: { amount: true },
        });

        return {
          id: coach.id,
          name: coach.name,
          avatar: coach.avatar,
          completedCount: coach._count.schedules,
          earnings: Number(earnings._sum.amount || 0),
        };
      })
    );

    // 按收入排序
    return coachStats
      .sort((a, b) => b.earnings - a.earnings)
      .slice(0, limit);
  }

  // ==================== 学员跟进 ====================

  /**
   * 创建学员跟进记录
   */
  async createFollowUp(tenantId: number, coachId: number, dto: CreateFollowUpDto) {
    const coach = await this.prisma.coach.findFirst({
      where: { id: coachId, tenantId },
    });

    if (!coach) {
      throw new NotFoundException('教练不存在');
    }

    return this.prisma.studentFollowUp.create({
      data: {
        tenantId,
        coachId,
        studentUserId: dto.studentUserId,
        content: dto.content,
        nextFollowDate: dto.nextFollowDate ? new Date(dto.nextFollowDate) : null,
      },
    });
  }

  /**
   * 获取学员跟进记录
   */
  async getFollowUps(tenantId: number, coachId: number, query: QueryFollowUpDto) {
    const { studentUserId, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.StudentFollowUpWhereInput = { tenantId, coachId };

    if (studentUserId) {
      where.studentUserId = studentUserId;
    }

    const [list, total] = await Promise.all([
      this.prisma.studentFollowUp.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.studentFollowUp.count({ where }),
    ]);

    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 获取待跟进学员
   */
  async getPendingFollowUps(tenantId: number, coachId: number) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return this.prisma.studentFollowUp.findMany({
      where: {
        tenantId,
        coachId,
        nextFollowDate: { lte: today },
      },
      orderBy: { nextFollowDate: 'asc' },
      take: 20,
    });
  }

  // ==================== 教练简介审核 ====================

  /**
   * 教练提交简介审核
   */
  async submitProfile(tenantId: number, userId: number, dto: SubmitProfileDto) {
    // 查找教练记录
    const coach = await this.prisma.coach.findFirst({
      where: { tenantId, userId },
    });

    if (!coach) {
      throw new NotFoundException('教练信息不存在');
    }

    // 检查是否有待审核的记录
    const pendingReview = await this.prisma.coachProfileReview.findFirst({
      where: { coachId: coach.id, status: 0 },
    });

    if (pendingReview) {
      throw new BadRequestException('已有待审核的简介，请等待审核结果');
    }

    // 创建审核记录
    const review = await this.prisma.coachProfileReview.create({
      data: {
        tenantId,
        coachId: coach.id,
        avatar: dto.avatar,
        introduction: dto.introduction,
        certifications: dto.certifications,
        specialty: dto.specialty,
        status: 0,
      },
    });

    // 更新教练简介状态为待审核
    await this.prisma.coach.update({
      where: { id: coach.id },
      data: { profileStatus: 1 },
    });

    return review;
  }

  /**
   * 教练获取自己的简介审核状态
   */
  async getMyProfileStatus(tenantId: number, userId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: { tenantId, userId },
      select: {
        id: true,
        name: true,
        avatar: true,
        specialty: true,
        introduction: true,
        certifications: true,
        profileStatus: true,
      },
    });

    if (!coach) {
      throw new NotFoundException('教练信息不存在');
    }

    // 获取最新的审核记录
    const latestReview = await this.prisma.coachProfileReview.findFirst({
      where: { coachId: coach.id },
      orderBy: { createdAt: 'desc' },
    });

    return {
      ...coach,
      avatar: this.uploadService.createResponseSignedUrl(coach.avatar),
      avatarRaw: coach.avatar,
      latestReview,
    };
  }

  /**
   * 商家获取简介审核列表
   */
  async getProfileReviews(tenantId: number, query: QueryProfileReviewDto) {
    const { status, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    const where: Prisma.CoachProfileReviewWhereInput = { tenantId };
    if (status !== undefined) {
      where.status = status;
    }

    const [list, total] = await Promise.all([
      this.prisma.coachProfileReview.findMany({
        where,
        include: {
          coach: {
            select: { id: true, name: true, phone: true, avatar: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.coachProfileReview.count({ where }),
    ]);

    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 商家审核教练简介
   */
  async auditProfile(tenantId: number, reviewId: number, dto: AuditProfileDto, auditedBy: number) {
    const review = await this.prisma.coachProfileReview.findFirst({
      where: { id: reviewId, tenantId, status: 0 },
    });

    if (!review) {
      throw new NotFoundException('审核记录不存在或已审核');
    }

    // 更新审核记录
    const updatedReview = await this.prisma.coachProfileReview.update({
      where: { id: reviewId },
      data: {
        status: dto.status,
        rejectReason: dto.status === 2 ? dto.rejectReason : null,
        auditedBy,
        auditedAt: new Date(),
      },
    });

    // 如果通过，更新教练信息
    if (dto.status === 1) {
      await this.prisma.coach.update({
        where: { id: review.coachId },
        data: {
          avatar: review.avatar || undefined,
          introduction: review.introduction || undefined,
          certifications: review.certifications || undefined,
          specialty: review.specialty || undefined,
          profileStatus: 2, // 已通过
        },
      });
    } else {
      // 驳回，更新状态
      await this.prisma.coach.update({
        where: { id: review.coachId },
        data: { profileStatus: 3 }, // 已驳回
      });
    }

    return updatedReview;
  }

  /**
   * 获取审核记录详情
   */
  async getProfileReviewDetail(tenantId: number, reviewId: number) {
    const review = await this.prisma.coachProfileReview.findFirst({
      where: { id: reviewId, tenantId },
      include: {
        coach: {
          select: { id: true, name: true, phone: true, avatar: true, specialty: true, introduction: true },
        },
      },
    });

    if (!review) {
      throw new NotFoundException('审核记录不存在');
    }

    return review;
  }

  // ==================== 批量导入 ====================

  /**
   * 教练获取自身资料（教练端）
   */
  async getMyProfile(tenantId: number, userId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: { tenantId, userId },
    });
    if (!coach) {
      return { name: '', avatar: '', specialty: '', rating: null, level: '' };
    }
    return {
      id: coach.id,
      name: coach.name,
      avatar: this.uploadService.createResponseSignedUrl(coach.avatar),
      avatarRaw: coach.avatar,
      specialty: coach.specialty,
      introduction: coach.introduction,
      rating: (coach as any).rating ?? null,
      level: (coach as any).level || '',
      profileStatus: coach.profileStatus,
    };
  }

  /**
   * 教练获取自身统计（教练端）
   */
  async getMyStats(tenantId: number, userId: number, date?: string) {
    try {
      const coach = await this.prisma.coach.findFirst({
        where: { tenantId, userId },
      });
      if (!coach) {
        return { todayCourses: 0, todayStudents: 0, monthCourses: 0 };
      }

      const targetDate = this.resolveDateInput(date);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);

      const startOfMonth = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
      const endOfMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59);

      const [todaySchedules, monthCount] = await Promise.all([
        this.prisma.courseSchedule.findMany({
          where: {
            coachId: coach.id,
            startTime: { gte: startOfDay, lte: endOfDay },
          },
          include: { _count: { select: { bookings: true } } },
        }),
        this.prisma.courseSchedule.count({
          where: {
            coachId: coach.id,
            startTime: { gte: startOfMonth, lte: endOfMonth },
          },
        }),
      ]);

      const todayStudents = todaySchedules.reduce(
        (sum: number, s: any) => sum + (s._count?.bookings || 0),
        0
      );

      return {
        todayCourses: todaySchedules.length,
        todayStudents,
        monthCourses: monthCount,
      };
    } catch (e) {
      return { todayCourses: 0, todayStudents: 0, monthCourses: 0 };
    }
  }

  // ==================== 教练端课表 ====================

  /**
   * 教练获取指定日期的课程安排（教练端）
   */
  async getMySchedule(tenantId: number, userId: number, date?: string) {
    try {
      const coach = await this.prisma.coach.findFirst({
        where: { tenantId, userId },
      });
      if (!coach) return [];

      const targetDate = this.resolveDateInput(date);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(23, 59, 59, 999);

      const schedules = await this.prisma.courseSchedule.findMany({
        where: {
          coachId: coach.id,
          startTime: { gte: startOfDay, lte: endOfDay },
        },
        include: {
          course: { select: { id: true, name: true, duration: true } },
          _count: { select: { bookings: true } },
        },
        orderBy: { startTime: 'asc' },
      });

      const now = new Date();
      return schedules.map((s: any) => {
        let status = 'upcoming';
        const start = new Date(s.startTime);
        const end = new Date(s.endTime);
        if (now > end) status = 'completed';
        else if (now >= start) status = 'ongoing';
        return {
          id: s.id,
          name: s.course?.name || '未命名课程',
          time: start.toTimeString().slice(0, 5),
          location: s.location || '待定',
          booked: s._count?.bookings ?? 0,
          capacity: s.maxStudents ?? 0,
          status,
        };
      });
    } catch (e) {
      return [];
    }
  }

  // ==================== 提现管理 ====================

  /**
   * 教练获取可提现余额（已结算未提现的收益合计）
   */
  async getMyCourses(tenantId: number, userId: number) {
    const coach = await this.getCurrentCoach(tenantId, userId);

    const courses = await this.prisma.course.findMany({
      where: {
        tenantId,
        status: 1,
      },
      select: {
        id: true,
        name: true,
        type: true,
        duration: true,
        maxStudents: true,
        price: true,
        coverImage: true,
        coachId: true,
        allowedCoachIds: true,
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return courses
      .filter((course) => this.canCoachTeachCourse(course, coach.id))
      .map((course) => ({
        ...course,
        allowedCoachIds: this.parseAllowedCoachIds(course.allowedCoachIds),
      }))
      .sort((a, b) => {
      const aAssigned = a.coachId === coach.id ? 1 : 0;
      const bAssigned = b.coachId === coach.id ? 1 : 0;
      if (aAssigned !== bAssigned) {
        return bAssigned - aAssigned;
      }
      return a.name.localeCompare(b.name, 'zh-CN');
      });
  }

  async getMyCardTemplates(tenantId: number, userId: number) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const templates = await this.prisma.cardTemplate.findMany({
      where: { tenantId, status: 1 },
      orderBy: { price: 'asc' },
      select: {
        id: true,
        name: true,
        type: true,
        price: true,
        originalPrice: true,
        times: true,
        days: true,
        description: true,
        commissionMode: true,
        commissionRate: true,
        commissionAmount: true,
      },
    });
    return templates.map((template) => ({
      ...template,
      price: this.moneyToNumber(template.price),
      originalPrice: template.originalPrice === null ? null : this.moneyToNumber(template.originalPrice),
      estimatedCommission: this.calculateCardSaleCommission(
        this.moneyToNumber(template.price),
        template,
        coach.commissionRate,
      ),
    }));
  }

  async createMyCardSaleLink(tenantId: number, userId: number, dto: CreateCoachCardSaleLinkDto) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    if (dto.templateId) {
      const template = await this.prisma.cardTemplate.findFirst({
        where: { id: dto.templateId, tenantId, status: 1 },
        select: { id: true },
      });
      if (!template) {
        throw new NotFoundException('会员卡模板不存在或已下架');
      }
    }

    const validDays = Math.min(365, Math.max(1, Number(dto.validDays) || 30));
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + validDays);

    const link = await (this.prisma as any).coachCardSaleLink.create({
      data: {
        tenantId,
        coachId: coach.id,
        templateId: dto.templateId || null,
        code: await this.generateCardSaleCode(),
        expiresAt,
        status: 1,
      },
    });

    return this.mapCardSaleLink(link);
  }

  async getMyCardSaleLinks(tenantId: number, userId: number) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const links = await (this.prisma as any).coachCardSaleLink.findMany({
      where: { tenantId, coachId: coach.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const templateIds = Array.from(
      new Set(links.map((link: any) => link.templateId).filter((id: any) => id))
    ) as number[];
    const templates = templateIds.length
      ? await this.prisma.cardTemplate.findMany({
          where: { tenantId, id: { in: templateIds } },
          select: { id: true, name: true, price: true },
        })
      : [];
    const templateMap = new Map(templates.map((template) => [template.id, template]));

    return links.map((link: any) => this.mapCardSaleLink(link, templateMap.get(link.templateId)));
  }

  async disableMyCardSaleLink(tenantId: number, userId: number, id: number) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const link = await (this.prisma as any).coachCardSaleLink.findFirst({
      where: { id, tenantId, coachId: coach.id },
    });
    if (!link) {
      throw new NotFoundException('售卡链接不存在');
    }
    const updated = await (this.prisma as any).coachCardSaleLink.update({
      where: { id },
      data: { status: 0 },
    });
    return this.mapCardSaleLink(updated);
  }

  async recordMyCardSaleShare(tenantId: number, userId: number, id: number, dto: RecordCardSaleShareDto = {}) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const link = await (this.prisma as any).coachCardSaleLink.findFirst({
      where: { id, tenantId, coachId: coach.id },
    });
    if (!link) {
      throw new NotFoundException('售卡链接不存在');
    }
    const channel = String(dto.channel || 'WECHAT').trim().toUpperCase();
    await (this.prisma as any).coachCardSaleShare.create({
      data: {
        tenantId,
        coachId: coach.id,
        saleLinkId: link.id,
        saleCode: link.code,
        channel,
        eventType: 'SHARE',
      },
    });
    const updated = await (this.prisma as any).coachCardSaleLink.update({
      where: { id: link.id },
      data: { clickCount: { increment: 1 }, lastClickedAt: new Date() },
    });
    return {
      ...this.mapCardSaleLink(updated),
      channel,
      shareRecorded: true,
    };
  }

  async getMyCardSaleAssets(tenantId: number, userId: number, id: number) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const link = await (this.prisma as any).coachCardSaleLink.findFirst({
      where: { id, tenantId, coachId: coach.id },
    });
    if (!link) {
      throw new NotFoundException('售卡链接不存在');
    }
    const path = this.buildCardSalePath(link);
    const miniCodeConfigured = !!process.env.WECHAT_APPID && !!process.env.WECHAT_SECRET && !!process.env.WECHAT_MINI_CODE_ENABLED;
    return {
      link: this.mapCardSaleLink(link),
      miniCode: miniCodeConfigured
        ? {
            status: 'PENDING_IMPLEMENTATION',
            message: '微信小程序码真实生成待接入 getUnlimitedQRCode',
            path,
          }
        : {
            status: 'PENDING_CONFIG',
            message: '缺少微信正式配置或 WECHAT_MINI_CODE_ENABLED，暂不能生成真实小程序码',
            path,
          },
      poster: {
        status: 'STRUCTURED_DATA',
        title: '专属会员卡推荐',
        coachName: coach.name,
        path,
        saleCode: link.code,
        message: '首版返回海报结构化数据，真实图片生成后续接入小程序 canvas 或服务端图片生成',
      },
    };
  }

  async getMyStudents(
    tenantId: number,
    userId: number,
    query: Pick<QueryCoachDto, 'keyword' | 'page' | 'pageSize'>,
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const keyword = query.keyword?.trim();

    const where: Prisma.BookingWhereInput = {
      tenantId,
      schedule: { coachId: coach.id },
      status: { in: ['WAITLIST', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'] },
    };

    if (keyword) {
      where.user = {
        OR: [
          { nickname: { contains: keyword } },
          { phone: { contains: keyword } },
        ],
      };
    }

    const matchedBookings = await this.prisma.booking.findMany({
      where,
      select: {
        userId: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const uniqueUserIds = Array.from(new Set(matchedBookings.map((item) => item.userId)));
    const total = uniqueUserIds.length;
    const pagedUserIds = uniqueUserIds.slice((page - 1) * pageSize, page * pageSize);

    if (!pagedUserIds.length) {
      return {
        list: [],
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      };
    }

    const [users, completedGroups, activeCards] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: pagedUserIds } },
        select: {
          id: true,
          nickname: true,
          avatar: true,
          phone: true,
        },
      }),
      this.prisma.booking.groupBy({
        by: ['userId'],
        where: {
          tenantId,
          userId: { in: pagedUserIds },
          schedule: { coachId: coach.id },
          status: 'COMPLETED',
        },
        _count: { _all: true },
      }),
      this.prisma.memberCard.findMany({
        where: {
          tenantId,
          userId: { in: pagedUserIds },
          status: 1,
        },
        select: {
          id: true,
          userId: true,
          remainingTimes: true,
          expiredAt: true,
          template: {
            select: {
              name: true,
              type: true,
            },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const userMap = new Map(users.map((item) => [item.id, item]));
    const completedMap = new Map(completedGroups.map((item) => [item.userId, item._count._all]));
    const cardMap = new Map<number, (typeof activeCards)[number]>();
    activeCards.forEach((card) => {
      if (!cardMap.has(card.userId)) {
        cardMap.set(card.userId, card);
      }
    });

    return {
      list: pagedUserIds.map((studentUserId) => {
        const user = userMap.get(studentUserId);
        const completedCourses = completedMap.get(studentUserId) || 0;
        const card = cardMap.get(studentUserId);

        return {
          id: String(studentUserId),
          name: user?.nickname || user?.phone || `学员${studentUserId}`,
          avatar: this.uploadService.createResponseSignedUrl(user?.avatar),
          phone: user?.phone || '',
          level: this.resolveStudentLevel(completedCourses),
          completedCourses,
          remainingTimes: card?.remainingTimes ?? 0,
          cardName: card?.template?.name || '',
          cardType: card?.template?.type || '',
          expireDate: card?.expiredAt || null,
        };
      }),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getMyStudentDetail(tenantId: number, userId: number, studentUserId: number) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    await this.assertStudentBelongsToCoach(tenantId, coach.id, studentUserId);

    const [user, cards, bookings, followUps, completedCourses] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: studentUserId },
        select: {
          id: true,
          nickname: true,
          avatar: true,
          phone: true,
        },
      }),
      this.prisma.memberCard.findMany({
        where: {
          tenantId,
          userId: studentUserId,
        },
        select: {
          id: true,
          cardNo: true,
          remainingTimes: true,
          expiredAt: true,
          status: true,
          template: {
            select: {
              name: true,
              type: true,
            },
          },
        },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.booking.findMany({
        where: {
          tenantId,
          userId: studentUserId,
          schedule: { coachId: coach.id },
        },
        select: {
          id: true,
          status: true,
          createdAt: true,
          schedule: {
            select: {
              startTime: true,
              course: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.studentFollowUp.findMany({
        where: {
          tenantId,
          coachId: coach.id,
          studentUserId,
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.booking.count({
        where: {
          tenantId,
          userId: studentUserId,
          schedule: { coachId: coach.id },
          status: 'COMPLETED',
        },
      }),
    ]);

    return {
      id: String(studentUserId),
      name: user?.nickname || user?.phone || `学员${studentUserId}`,
      avatar: this.uploadService.createResponseSignedUrl(user?.avatar),
      phone: user?.phone || '',
      level: this.resolveStudentLevel(completedCourses),
      completedCourses,
      cards: cards.map((card) => ({
        id: String(card.id),
        name: card.template?.name || card.cardNo || '会员卡',
        type: this.mapMiniProgramCardType(card.template?.type),
        status: this.mapMemberCardStatus(card.status),
        remainingTimes: card.remainingTimes,
        expireDate: card.expiredAt ? card.expiredAt.toISOString().slice(0, 10) : '',
      })),
      bookingHistory: bookings.map((booking) => ({
        id: String(booking.id),
        courseName: booking.schedule?.course?.name || '未命名课程',
        time: booking.schedule?.startTime ? booking.schedule.startTime.toISOString().slice(0, 16).replace('T', ' ') : '',
        status: booking.status,
        statusText: this.mapMiniProgramBookingStatus(booking.status),
        statusClass: this.mapMiniProgramBookingStatusClass(booking.status),
      })),
      followUps: followUps.map((item) => ({
        id: String(item.id),
        time: item.createdAt.toISOString().slice(0, 16).replace('T', ' '),
        content: item.content,
      })),
    };
  }

  async createMyStudentFollowUp(tenantId: number, userId: number, dto: CreateFollowUpDto) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    await this.assertStudentBelongsToCoach(tenantId, coach.id, dto.studentUserId);

    return this.prisma.studentFollowUp.create({
      data: {
        tenantId,
        coachId: coach.id,
        studentUserId: dto.studentUserId,
        content: dto.content,
        nextFollowDate: dto.nextFollowDate ? new Date(dto.nextFollowDate) : null,
      },
    });
  }

  async createMySchedule(
    tenantId: number,
    userId: number,
    dto: CreateCoachScheduleDto
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const course = await this.getCoachCourse(tenantId, coach.id, dto.courseId);
    if (dto.resourceId) {
      await this.ensureResourceExists(tenantId, dto.resourceId);
    }
    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);

    await this.schedulePolicyService.assertScheduleAllowed(
      tenantId,
      coach.id,
      startTime,
      endTime,
    );

    const hasConflict = await this.hasScheduleConflict(
      tenantId,
      coach.id,
      startTime,
      endTime,
      dto.resourceId,
    );

    if (hasConflict) {
      throw new BadRequestException('该时段的教练或场地资源已冲突，请调整后重试');
    }

    return this.prisma.courseSchedule.create({
      data: {
        tenantId,
        courseId: course.id,
        coachId: coach.id,
        storeId: await resolveTenantStoreId(this.prisma, tenantId),
        resourceId: dto.resourceId,
        startTime,
        endTime,
        location: dto.location,
        maxStudents: dto.maxStudents || course.maxStudents,
        status: 'SCHEDULED',
      },
      include: {
        course: {
          select: { id: true, name: true, duration: true, type: true },
        },
        resource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
      },
    });
  }

  async batchCreateMySchedule(
    tenantId: number,
    userId: number,
    dto: BatchCreateCoachScheduleDto
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const course = await this.getCoachCourse(tenantId, coach.id, dto.courseId);
    if (dto.resourceId) {
      await this.ensureResourceExists(tenantId, dto.resourceId);
    }

    if (!dto.dates?.length) {
      throw new BadRequestException('请选择至少一个排课日期');
    }

    const results: { success: number; failed: number; conflicts: string[] } = {
      success: 0,
      failed: 0,
      conflicts: [],
    };

    const coachBatchStoreId = await resolveTenantStoreId(this.prisma, tenantId);
    for (const dateStr of dto.dates) {
      const startTime = this.composeDateTime(dateStr, dto.startTime);
      const endTime = this.composeDateTime(dateStr, dto.endTime);

      await this.schedulePolicyService.assertScheduleAllowed(
        tenantId,
        coach.id,
        startTime,
        endTime,
      );

      const hasConflict = await this.hasScheduleConflict(
        tenantId,
        coach.id,
        startTime,
        endTime,
        dto.resourceId,
      );

      if (hasConflict) {
        results.failed++;
        results.conflicts.push(dateStr);
        continue;
      }

      await this.prisma.courseSchedule.create({
        data: {
          tenantId,
          courseId: course.id,
          coachId: coach.id,
          storeId: coachBatchStoreId,
          resourceId: dto.resourceId,
          startTime,
          endTime,
          location: dto.location,
          maxStudents: dto.maxStudents || course.maxStudents,
          status: 'SCHEDULED',
        },
      });

      results.success++;
    }

    return results;
  }

  async getScheduleDetailList(
    tenantId: number,
    userId: number,
    date?: string,
    startDate?: string,
    endDate?: string,
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const { startOfDay, endOfDay } = this.getScheduleQueryBoundary(date, startDate, endDate);

    const schedules = await this.prisma.courseSchedule.findMany({
      where: {
        tenantId,
        coachId: coach.id,
        startTime: { gte: startOfDay, lte: endOfDay },
      },
      include: {
        course: {
          select: { id: true, name: true, duration: true },
        },
        bookings: {
          where: {
            status: { in: ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
          },
          take: 4,
          include: {
            user: {
              select: { avatar: true },
            },
          },
        },
        _count: {
          select: { bookings: true },
        },
        resource: {
          select: { id: true, name: true, type: true, capacity: true },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    const now = new Date();
    return schedules.map((schedule: any) => {
      const status = this.mapMiniProgramScheduleStatus(
        schedule.status,
        schedule.startTime,
        schedule.endTime,
        now
      );

      return {
        id: String(schedule.id),
        courseId: schedule.courseId,
        seriesId: schedule.seriesId ?? null,
        scheduleDate: this.formatDateOnly(schedule.startTime),
        name: schedule.course?.name || '未命名课程',
        startTime: this.formatTime(schedule.startTime),
        endTime: this.formatTime(schedule.endTime),
        duration: schedule.course?.duration || this.diffMinutes(schedule.startTime, schedule.endTime),
        location: schedule.location || '待定',
        resourceId: schedule.resourceId ?? null,
        resourceName: schedule.resource?.name || '',
        bookedCount: schedule._count?.bookings || 0,
        maxCount: schedule.maxStudents || 0,
        status,
        students: schedule.bookings.map((booking: any) => ({
          avatar: this.uploadService.createResponseSignedUrl(booking.user?.avatar),
        })),
      };
    });
  }

  async startMySchedule(tenantId: number, userId: number, scheduleId: number) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const schedule = await this.getOwnedSchedule(tenantId, coach.id, scheduleId);

    if (schedule.status !== 'SCHEDULED') {
      throw new BadRequestException('当前课程状态不允许开始上课');
    }

    return this.prisma.courseSchedule.update({
      where: { id: scheduleId },
      data: { status: 'IN_PROGRESS' },
    });
  }

  async endMySchedule(tenantId: number, userId: number, scheduleId: number) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const schedule = await this.getOwnedSchedule(tenantId, coach.id, scheduleId);

    if (!['SCHEDULED', 'IN_PROGRESS'].includes(schedule.status)) {
      throw new BadRequestException('当前课程状态不允许结束');
    }

    return this.prisma.courseSchedule.update({
      where: { id: scheduleId },
      data: { status: 'COMPLETED' },
    });
  }

  async rescheduleMySchedule(
    tenantId: number,
    userId: number,
    scheduleId: number,
    dto: {
      startTime: string;
      endTime: string;
      location?: string;
      resourceId?: number;
      maxStudents?: number;
      applyScope?: 'single' | 'future' | 'series';
      reason?: string;
    },
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    await this.getOwnedSchedule(tenantId, coach.id, scheduleId);

    return this.courseService.rescheduleSchedule(
      tenantId,
      scheduleId,
      {
        startTime: dto.startTime,
        endTime: dto.endTime,
        location: dto.location,
        resourceId: dto.resourceId,
        maxStudents: dto.maxStudents,
        applyScope: dto.applyScope,
        reason: dto.reason,
      },
      { role: 'COACH', id: userId },
    );
  }

  async suspendMySchedule(
    tenantId: number,
    userId: number,
    scheduleId: number,
    dto: { applyScope?: 'single' | 'future' | 'series'; reason?: string },
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    await this.getOwnedSchedule(tenantId, coach.id, scheduleId);

    return this.courseService.suspendSchedule(
      tenantId,
      scheduleId,
      {
        applyScope: dto.applyScope,
        reason: dto.reason,
      },
      { role: 'COACH', id: userId },
    );
  }

  async substituteMySchedule(
    tenantId: number,
    userId: number,
    scheduleId: number,
    dto: { coachId: number; applyScope?: 'single' | 'future' | 'series'; reason?: string },
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    await this.getOwnedSchedule(tenantId, coach.id, scheduleId);

    return this.courseService.substituteSchedule(
      tenantId,
      scheduleId,
      {
        coachId: dto.coachId,
        applyScope: dto.applyScope,
        reason: dto.reason,
      },
      { role: 'COACH', id: userId },
    );
  }

  async createScheduleChangeRequest(
    tenantId: number,
    userId: number,
    dto: CreateCoachScheduleChangeRequestDto,
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const schedule = await this.getOwnedSchedule(tenantId, coach.id, dto.scheduleId);

    if (!['RESCHEDULE', 'SUBSTITUTE'].includes(dto.actionType)) {
      throw new BadRequestException('暂仅支持调课和代课申请');
    }

    if (dto.actionType === 'RESCHEDULE' && (!dto.startTime || !dto.endTime)) {
      throw new BadRequestException('调课申请必须填写新的开始和结束时间');
    }

    if (dto.actionType === 'SUBSTITUTE' && !dto.coachId) {
      throw new BadRequestException('代课申请必须选择目标教练');
    }

    const existing = await (this.prisma as any).coachScheduleChangeRequest.findFirst({
      where: {
        tenantId,
        coachId: coach.id,
        scheduleId: dto.scheduleId,
        status: 'PENDING',
      },
    });

    if (existing) {
      throw new ConflictException('当前排课已有待审核申请，请勿重复提交');
    }

    const payload = {
      startTime: dto.startTime,
      endTime: dto.endTime,
      location: dto.location,
      resourceId: dto.resourceId,
      maxStudents: dto.maxStudents,
      coachId: dto.coachId,
    };

    return (this.prisma as any).coachScheduleChangeRequest.create({
      data: {
        tenantId,
        coachId: coach.id,
        scheduleId: schedule.id,
        actionType: dto.actionType,
        applyScope: dto.applyScope || 'single',
        payloadJson: JSON.stringify(payload),
        reason: dto.reason || null,
      },
      include: {
        schedule: {
          select: {
            id: true,
            startTime: true,
            endTime: true,
            location: true,
            course: { select: { id: true, name: true } },
          },
        },
      },
    });
  }

  async getMyScheduleChangeRequests(
    tenantId: number,
    userId: number,
    query: QueryCoachScheduleChangeRequestDto,
  ) {
    const coach = await this.getCurrentCoach(tenantId, userId);
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const where: any = {
      tenantId,
      coachId: coach.id,
      ...(query.status ? { status: query.status } : {}),
    };

    const [list, total] = await Promise.all([
      (this.prisma as any).coachScheduleChangeRequest.findMany({
        where,
        include: {
          schedule: {
            select: {
              id: true,
              startTime: true,
              endTime: true,
              location: true,
              course: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).coachScheduleChangeRequest.count({ where }),
    ]);

    return {
      list: list.map((item: any) => ({
        ...item,
        payload: this.parseJson(item.payloadJson),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getScheduleChangeRequests(
    tenantId: number,
    query: QueryCoachScheduleChangeRequestDto,
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const where: any = {
      tenantId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [list, total] = await Promise.all([
      (this.prisma as any).coachScheduleChangeRequest.findMany({
        where,
        include: {
          coach: { select: { id: true, name: true, avatar: true } },
          schedule: {
            select: {
              id: true,
              startTime: true,
              endTime: true,
              location: true,
              course: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      (this.prisma as any).coachScheduleChangeRequest.count({ where }),
    ]);

    return {
      list: list.map((item: any) => ({
        ...item,
        payload: this.parseJson(item.payloadJson),
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async auditScheduleChangeRequest(
    tenantId: number,
    requestId: number,
    userId: number,
    dto: AuditCoachScheduleChangeRequestDto,
  ) {
    const request = await (this.prisma as any).coachScheduleChangeRequest.findFirst({
      where: { id: requestId, tenantId },
      include: {
        coach: { select: { id: true, userId: true } },
      },
    });

    if (!request) {
      throw new NotFoundException('申请记录不存在');
    }

    if (request.status !== 'PENDING') {
      throw new BadRequestException('当前申请已处理，不能重复审核');
    }

    if (dto.status === 'APPROVED') {
      const payload = this.parseJson(request.payloadJson) || {};

      if (request.actionType === 'RESCHEDULE') {
        await this.courseService.rescheduleSchedule(
          tenantId,
          request.scheduleId,
          {
            startTime: payload.startTime,
            endTime: payload.endTime,
            location: payload.location,
            resourceId: payload.resourceId,
            maxStudents: payload.maxStudents,
            applyScope: request.applyScope,
            reason: request.reason || dto.auditRemark,
          },
          { role: 'OWNER', id: userId },
        );
      } else if (request.actionType === 'SUBSTITUTE') {
        await this.courseService.substituteSchedule(
          tenantId,
          request.scheduleId,
          {
            coachId: payload.coachId,
            applyScope: request.applyScope,
            reason: request.reason || dto.auditRemark,
          },
          { role: 'OWNER', id: userId },
        );
      }
    }

    return (this.prisma as any).coachScheduleChangeRequest.update({
      where: { id: requestId },
      data: {
        status: dto.status,
        auditRemark: dto.auditRemark || null,
        auditedBy: userId,
        auditedAt: new Date(),
      },
    });
  }

  async getMyEarningBalance(tenantId: number, userId: number) {
    try {
      const coach = await this.prisma.coach.findFirst({
        where: { tenantId, userId },
      });
      if (!coach) return { available: '0.00', settledAmount: '0.00', pendingWithdrawAmount: '0.00', count: 0 };

      return this.getCoachEarningBalanceByCoachId(coach.id);
    } catch (e) {
      return { available: '0.00', settledAmount: '0.00', pendingWithdrawAmount: '0.00', count: 0 };
    }
  }

  async getMyEarnings(
    tenantId: number,
    userId: number,
    query: { startDate?: string; endDate?: string } = {},
  ) {
    const coach = await this.prisma.coach.findFirst({
      where: { tenantId, userId },
    });
    if (!coach) throw new NotFoundException('教练信息不存在');

    const where: Prisma.CoachEarningWhereInput = { coachId: coach.id };
    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) {
        where.createdAt.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const [list, total, pending, settled, withdrawn, balance] = await Promise.all([
      this.prisma.coachEarning.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.coachEarning.aggregate({ where, _sum: { amount: true } }),
      this.prisma.coachEarning.aggregate({ where: { ...where, status: 0 }, _sum: { amount: true } }),
      this.prisma.coachEarning.aggregate({ where: { ...where, status: 1 }, _sum: { amount: true } }),
      this.prisma.coachEarning.aggregate({ where: { ...where, status: 2 }, _sum: { amount: true } }),
      this.getCoachEarningBalanceByCoachId(coach.id),
    ]);

    return {
      list: list.map((item) => ({
        id: item.id,
        date: this.formatDateOnly(item.createdAt),
        courseName: item.description || this.mapEarningTypeText(item.type),
        amount: this.moneyToNumber(item.amount),
        status: this.mapEarningStatusText(item.status),
        paidAt: item.settledAt,
      })),
      summary: {
        totalAmount: this.moneyToNumber(total._sum.amount),
        pendingAmount: this.moneyToNumber(pending._sum.amount),
        paidAmount: this.moneyToNumber(settled._sum.amount),
        withdrawnAmount: this.moneyToNumber(withdrawn._sum.amount),
        availableAmount: Number(balance.available),
      },
    };
  }

  /**
   * 教练获取提现记录
   */
  async getMyWithdraws(tenantId: number, userId: number) {
    try {
      const coach = await this.prisma.coach.findFirst({
        where: { tenantId, userId },
      });
      if (!coach) return [];

      return this.prisma.withdrawRecord.findMany({
        where: { coachId: coach.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
    } catch (e) {
      return [];
    }
  }

  /**
   * 教练提交提现申请
   */
  async createWithdraw(
    tenantId: number,
    userId: number,
    dto: { amount: number; accountType: string; accountName: string; accountNo?: string },
  ) {
    const coach = await this.prisma.coach.findFirst({
      where: { tenantId, userId },
    });
    if (!coach) throw new NotFoundException('教练信息不存在');
    if (!Number.isFinite(Number(dto.amount)) || Number(dto.amount) <= 0) {
      throw new BadRequestException('提现金额必须大于 0');
    }
    if (!dto.accountType?.trim() || !dto.accountName?.trim()) {
      throw new BadRequestException('请填写提现账户信息');
    }

    const balance = await this.getCoachEarningBalanceByCoachId(coach.id);
    const amount = this.roundMoney(Number(dto.amount));
    if (amount > Number(balance.available)) {
      throw new BadRequestException('提现金额不能超过可提现余额');
    }

    const fee = 0; // 暂不收手续费
    const actualAmount = amount - fee;

    return this.prisma.withdrawRecord.create({
      data: {
        coachId: coach.id,
        amount,
        fee,
        actualAmount,
        accountType: dto.accountType,
        accountName: dto.accountName,
        accountNo: dto.accountNo,
        status: 0, // 待审核
      },
    });
  }

  /**
   * 商家获取提现申请列表
   */
  async getWithdrawList(tenantId: number, query?: { status?: number; page?: number; pageSize?: number }) {
    const { status, page = 1, pageSize = 20 } = query || {};
    const skip = (page - 1) * pageSize;

    const coachIds = await this.prisma.coach.findMany({
      where: { tenantId },
      select: { id: true },
    });
    const ids = coachIds.map((c: any) => c.id);

    const where: any = { coachId: { in: ids } };
    if (status !== undefined) where.status = status;

    const [list, total] = await Promise.all([
      this.prisma.withdrawRecord.findMany({
        where,
        include: {
          coach: { select: { id: true, name: true, phone: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.withdrawRecord.count({ where }),
    ]);

    return { list, total, page, pageSize };
  }

  /**
   * 商家处理提现申请（审核通过/拒绝）
   */
  async processWithdraw(
    tenantId: number,
    withdrawId: number,
    dto: { status: number; remark?: string },
    processedBy: number,
  ) {
    if (![1, 2, 3].includes(dto.status)) {
      throw new BadRequestException('提现处理状态不正确');
    }

    const coachIds = await this.prisma.coach.findMany({
      where: { tenantId },
      select: { id: true },
    });
    const ids = coachIds.map((c: any) => c.id);

    const record = await this.prisma.withdrawRecord.findFirst({
      where: { id: withdrawId, coachId: { in: ids } },
    });
    if (!record) throw new NotFoundException('提现记录不存在');
    if ([2, 3].includes(record.status)) {
      throw new BadRequestException('提现记录已处理完成，不能重复处理');
    }

    if (dto.status === 2) {
      return this.prisma.$transaction(async (tx) => {
        await this.markSettledEarningsWithdrawn(tx, record.coachId, Number(record.amount));
        return tx.withdrawRecord.update({
          where: { id: withdrawId },
          data: {
            status: dto.status,
            remark: dto.remark,
            processedAt: new Date(),
            processedBy,
          },
        });
      });
    }

    return this.prisma.withdrawRecord.update({
      where: { id: withdrawId },
      data: {
        status: dto.status,
        remark: dto.remark,
        processedAt: new Date(),
        processedBy,
      },
    });
  }

  private async getCoachEarningBalanceByCoachId(coachId: number) {
    const [settled, pendingWithdraw] = await Promise.all([
      this.prisma.coachEarning.aggregate({
        where: { coachId, status: 1 },
        _sum: { amount: true },
        _count: { id: true },
      }),
      this.prisma.withdrawRecord.aggregate({
        where: { coachId, status: { in: [0, 1] } },
        _sum: { amount: true },
      }),
    ]);

    const settledAmount = this.moneyToNumber(settled._sum.amount);
    const pendingWithdrawAmount = this.moneyToNumber(pendingWithdraw._sum.amount);
    const available = Math.max(0, this.roundMoney(settledAmount - pendingWithdrawAmount));

    return {
      available: available.toFixed(2),
      settledAmount: settledAmount.toFixed(2),
      pendingWithdrawAmount: pendingWithdrawAmount.toFixed(2),
      count: settled._count.id,
    };
  }

  private mapEarningStatusText(status: number) {
    if (status === 0) return 'PENDING';
    if (status === 1) return 'PAID';
    return 'WITHDRAWN';
  }

  private mapEarningTypeText(type: string) {
    const typeMap: Record<string, string> = {
      card_sale: '开卡销售佣金',
      course: '课程收入',
      bonus: '奖励收入',
      other: '其他收入',
    };
    return typeMap[type] || type;
  }

  private moneyToNumber(value: unknown) {
    if (value === null || value === undefined) return 0;
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  private roundMoney(value: number) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private calculateCardSaleCommission(
    saleAmount: number,
    template: { commissionMode?: string | null; commissionRate?: unknown; commissionAmount?: unknown } | null | undefined,
    coachCommissionRate: unknown,
  ) {
    const mode = String(template?.commissionMode || 'COACH_DEFAULT').toUpperCase();
    if (mode === 'NONE') return 0;
    if (mode === 'FIXED') return this.roundMoney(this.moneyToNumber(template?.commissionAmount));
    if (mode === 'RATE') return this.roundMoney(saleAmount * this.moneyToNumber(template?.commissionRate));
    return this.roundMoney(saleAmount * this.moneyToNumber(coachCommissionRate));
  }

  private async generateCardSaleCode() {
    for (let i = 0; i < 6; i += 1) {
      const code = `CS${Date.now().toString(36).toUpperCase()}${Math.random()
        .toString(36)
        .slice(2, 8)
        .toUpperCase()}`;
      const exists = await (this.prisma as any).coachCardSaleLink.count({ where: { code } });
      if (!exists) return code;
    }
    throw new ConflictException('售卡码生成失败，请重试');
  }

  private buildCardSalePath(link: any) {
    const params = new URLSearchParams({
      tenantId: String(link.tenantId),
      saleCode: String(link.code),
    });
    if (link.templateId) {
      params.set('templateId', String(link.templateId));
    }
    return `/pages/user/buy-card/index?${params.toString()}`;
  }

  private mapCardSaleLink(link: any, template?: { id: number; name: string; price: unknown } | null) {
    return {
      id: link.id,
      tenantId: link.tenantId,
      coachId: link.coachId,
      templateId: link.templateId,
      templateName: template?.name || null,
      templatePrice: template ? this.moneyToNumber(template.price) : null,
      saleCode: link.code,
      status: link.status,
      expiresAt: link.expiresAt,
      clickCount: Number(link.clickCount || 0),
      orderCount: Number(link.orderCount || 0),
      dealAmount: this.moneyToNumber(link.dealAmount),
      lastClickedAt: link.lastClickedAt,
      lastSoldAt: link.lastSoldAt,
      createdAt: link.createdAt,
      path: this.buildCardSalePath(link),
    };
  }

  private async markSettledEarningsWithdrawn(
    tx: Prisma.TransactionClient,
    coachId: number,
    amount: number,
  ) {
    let remaining = this.roundMoney(amount);
    if (remaining <= 0) {
      throw new BadRequestException('提现金额必须大于 0');
    }

    const earnings = await tx.coachEarning.findMany({
      where: { coachId, status: 1 },
      orderBy: { createdAt: 'asc' },
    });

    for (const earning of earnings) {
      if (remaining <= 0) break;

      const earningAmount = this.moneyToNumber(earning.amount);
      if (earningAmount <= 0) continue;

      if (earningAmount <= remaining + 0.000001) {
        await tx.coachEarning.update({
          where: { id: earning.id },
          data: { status: 2 },
        });
        remaining = this.roundMoney(remaining - earningAmount);
        continue;
      }

      const restAmount = this.roundMoney(earningAmount - remaining);
      await tx.coachEarning.update({
        where: { id: earning.id },
        data: {
          amount: new Prisma.Decimal(remaining.toFixed(2)),
          status: 2,
        },
      });
      await tx.coachEarning.create({
        data: {
          coachId: earning.coachId,
          bookingId: earning.bookingId,
          memberCardId: earning.memberCardId,
          amount: new Prisma.Decimal(restAmount.toFixed(2)),
          type: earning.type,
          description: earning.description,
          status: 1,
          settledAt: earning.settledAt,
          createdAt: earning.createdAt,
        },
      });
      remaining = 0;
    }

    if (remaining > 0.000001) {
      throw new BadRequestException('可提现余额不足');
    }
  }

  // ==================== 批量导入 ====================

  /**
   * 批量导入教练
   */
  async importCoaches(tenantId: number, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('请上传Excel文件');
    }

    // 解析Excel文件
    const workbook = XLSX.read(file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet) as any[];

    if (data.length === 0) {
      throw new BadRequestException('Excel文件中没有数据');
    }

    const results = {
      total: data.length,
      success: 0,
      failed: 0,
      errors: [] as { row: number; phone: string; reason: string }[],
    };

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNum = i + 2; // Excel行号(考虑表头)
      
      try {
        // 获取字段(兼容中英文表头)
        const phone = String(row['手机号'] || row['phone'] || '').trim();
        const name = String(row['姓名'] || row['name'] || '').trim();
        const gender = row['性别'] || row['gender'];
        const specialty = String(row['擅长课程'] || row['specialty'] || '').trim();
        const introduction = String(row['简介'] || row['introduction'] || '').trim();
        const contactInfo = String(row['联系方式'] || row['contact'] || '').trim();

        // 校验必填字段
        if (!phone) {
          results.failed++;
          results.errors.push({ row: rowNum, phone: '', reason: '手机号不能为空' });
          continue;
        }

        // 校验手机号格式
        if (!/^1[3-9]\d{9}$/.test(phone)) {
          results.failed++;
          results.errors.push({ row: rowNum, phone, reason: '手机号格式不正确' });
          continue;
        }

        if (!name) {
          results.failed++;
          results.errors.push({ row: rowNum, phone, reason: '姓名不能为空' });
          continue;
        }

        // 检查教练是否已存在(同一租户下同一手机号)
        const existingCoach = await this.prisma.coach.findFirst({
          where: { tenantId, phone },
        });

        if (existingCoach) {
          // 更新现有教练信息
          await this.prisma.coach.update({
            where: { id: existingCoach.id },
            data: {
              name: name || existingCoach.name,
              specialty: specialty || existingCoach.specialty,
              introduction: introduction || existingCoach.introduction,
            },
          });
        } else {
          // 检查用户是否存在
          let user = await this.prisma.user.findUnique({ where: { phone } });
          
          if (!user) {
            // 创建新用户
            user = await this.prisma.user.create({
              data: {
                phone,
                nickname: name,
                gender: this.parseGender(gender) ?? undefined,
                role: 'COACH',
                tenants: {
                  create: { tenantId },
                },
              },
            });
          } else {
            // 更新用户角色并关联租户
            await this.prisma.user.update({
              where: { id: user.id },
              data: { role: 'COACH' },
            });

            const existingRelation = await this.prisma.tenantUser.findUnique({
              where: { tenantId_userId: { userId: user.id, tenantId } },
            });

            if (!existingRelation) {
              await this.prisma.tenantUser.create({
                data: { userId: user.id, tenantId },
              });
            }
          }

          // 创建教练记录(默认待审核状态)
          await this.prisma.coach.create({
            data: {
              tenantId,
              userId: user.id,
              name,
              phone,
              specialty: specialty || null,
              introduction: introduction || null,
              status: 0, // 0=待审核
            },
          });
        }

        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push({ 
          row: rowNum, 
          phone: String(row['手机号'] || row['phone'] || ''),
          reason: error.message || '导入失败' 
        });
      }
    }

    return results;
  }

  /**
   * 下载导入模板
   */
  async downloadImportTemplate(res: Response) {
    const templateData = [
      { '手机号': '13800138001', '姓名': '李教练', '性别': '男', '擅长课程': '跑步训练,体能训练', '简介': '专业跑步教练，5年执教经验', '联系方式': '' },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '教练导入');

    // 设置列宽
    worksheet['!cols'] = [
      { wch: 15 }, // 手机号
      { wch: 10 }, // 姓名
      { wch: 6 },  // 性别
      { wch: 25 }, // 擅长课程
      { wch: 40 }, // 简介
      { wch: 15 }, // 联系方式
    ];

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=coach_import_template.xlsx');
    res.send(buffer);
  }

  private async getCurrentCoach(tenantId: number, userId: number) {
    const coach = await this.prisma.coach.findFirst({
      where: {
        tenantId,
        userId,
        status: 1,
      },
    });

    if (!coach) {
      throw new NotFoundException('教练信息不存在');
    }

    return coach;
  }

  private async getCoachCourse(tenantId: number, coachId: number, courseId: number) {
    const course = await this.prisma.course.findFirst({
      where: {
        id: courseId,
        tenantId,
        status: 1,
      },
    });

    if (!course || !this.canCoachTeachCourse(course, coachId)) {
      throw new NotFoundException('课程不存在或不可由当前教练排课');
    }

    return course;
  }

  private async assertStudentBelongsToCoach(tenantId: number, coachId: number, studentUserId: number) {
    const count = await this.prisma.booking.count({
      where: {
        tenantId,
        userId: studentUserId,
        schedule: { coachId },
      },
    });

    if (!count) {
      throw new NotFoundException('学员不存在或不属于当前教练');
    }
  }

  private parseAllowedCoachIds(value?: string | null) {
    if (!value) {
      return [] as number[];
    }

    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed.map((item) => Number(item)).filter((item) => Number.isInteger(item) && item > 0)
        : [];
    } catch {
      return [];
    }
  }

  private parseJson<T = Record<string, any>>(value?: string | null): T | null {
    if (!value) {
      return null;
    }

    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  private canCoachTeachCourse(course: { coachId?: number | null; allowedCoachIds?: string | null }, coachId: number) {
    const allowedCoachIds = this.parseAllowedCoachIds(course.allowedCoachIds);
    if (!allowedCoachIds.length) {
      return course.coachId === coachId || course.coachId === null;
    }

    return allowedCoachIds.includes(coachId);
  }

  private async getOwnedSchedule(tenantId: number, coachId: number, scheduleId: number) {
    const schedule = await this.prisma.courseSchedule.findFirst({
      where: {
        id: scheduleId,
        tenantId,
        coachId,
      },
    });

    if (!schedule) {
      throw new NotFoundException('排课不存在');
    }

    return schedule;
  }

  private async ensureResourceExists(tenantId: number, resourceId: number) {
    const resource = await this.prisma.scheduleResource.findFirst({
      where: { id: resourceId, tenantId, status: 1 },
    });

    if (!resource) {
      throw new NotFoundException('排课资源不存在');
    }

    return resource;
  }

  private async hasScheduleConflict(
    tenantId: number,
    coachId: number,
    startTime: Date,
    endTime: Date,
    resourceId?: number | null,
    excludeScheduleId?: number
  ) {
    const overlap: Prisma.CourseScheduleWhereInput = {
      OR: [
        {
          startTime: { lte: startTime },
          endTime: { gt: startTime },
        },
        {
          startTime: { lt: endTime },
          endTime: { gte: endTime },
        },
        {
          startTime: { gte: startTime },
          endTime: { lte: endTime },
        },
      ],
    };

    const where: Prisma.CourseScheduleWhereInput = {
      tenantId,
      status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      AND: [
        overlap,
        {
          OR: [
            { coachId },
            ...(resourceId ? [{ resourceId }] : []),
          ],
        },
      ],
    };

    if (excludeScheduleId) {
      where.id = { not: excludeScheduleId };
    }

    const count = await this.prisma.courseSchedule.count({ where });
    return count > 0;
  }

  private validateScheduleRange(startTime: Date, endTime: Date) {
    if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime())) {
      throw new BadRequestException('排课时间格式不正确');
    }

    if (endTime <= startTime) {
      throw new BadRequestException('结束时间必须晚于开始时间');
    }
  }

  private composeDateTime(dateStr: string, timeStr: string) {
    const [hour, minute] = timeStr.split(':').map(Number);
    const date = new Date(dateStr);
    date.setHours(hour || 0, minute || 0, 0, 0);
    return date;
  }

  private getDayBoundary(date?: string) {
    const targetDate = this.resolveDateInput(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    return { startOfDay, endOfDay };
  }

  private getScheduleQueryBoundary(date?: string, startDate?: string, endDate?: string) {
    if (!startDate || !endDate) {
      return this.getDayBoundary(date);
    }

    const startOfDay = this.resolveDateInput(startDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = this.resolveDateInput(endDate);
    endOfDay.setHours(23, 59, 59, 999);

    if (
      Number.isNaN(startOfDay.getTime()) ||
      Number.isNaN(endOfDay.getTime()) ||
      endOfDay < startOfDay
    ) {
      throw new BadRequestException('课表查询日期范围不正确');
    }

    return { startOfDay, endOfDay };
  }

  private resolveDateInput(date?: string) {
    if (!date) {
      return new Date();
    }

    const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
    if (matched) {
      const [, year, month, day] = matched;
      return new Date(Number(year), Number(month) - 1, Number(day));
    }

    return new Date(date);
  }

  private formatTime(value: Date) {
    return new Date(value).toTimeString().slice(0, 5);
  }

  private formatDateOnly(value: Date) {
    const date = new Date(value);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private diffMinutes(startTime: Date, endTime: Date) {
    return Math.max(0, Math.round((endTime.getTime() - startTime.getTime()) / 60000));
  }

  private mapMiniProgramScheduleStatus(
    status: string,
    startTime: Date,
    endTime: Date,
    now: Date
  ) {
    if (status === 'CANCELLED') {
      return 'cancelled';
    }
    if (status === 'COMPLETED') {
      return 'completed';
    }
    if (status === 'IN_PROGRESS') {
      return 'ongoing';
    }

    if (now > new Date(endTime)) {
      return 'completed';
    }

    if (now >= new Date(startTime)) {
      return 'ongoing';
    }

    return 'upcoming';
  }

  private parseGender(value: any): number | null {
    if (value === '男' || value === 'male' || value === 1 || value === '1') return 1;
    if (value === '女' || value === 'female' || value === 0 || value === '0') return 0;
    return null;
  }

  private parseSpecialtyList(value?: string | null): string[] {
    if (!value) {
      return [];
    }

    const raw = String(value).trim();
    if (!raw) {
      return [];
    }

    if (raw.startsWith('[') && raw.endsWith(']')) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => String(item || '').trim())
            .filter(Boolean);
        }
      } catch {}
    }

    return raw
      .split(/[、,，/]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  private resolveStudentLevel(completedCourses: number) {
    if (completedCourses >= 30) {
      return 4;
    }
    if (completedCourses >= 15) {
      return 3;
    }
    if (completedCourses >= 5) {
      return 2;
    }
    return 1;
  }

  private mapMiniProgramCardType(type?: string | null) {
    if (type === 'DURATION' || type === 'UNLIMITED') {
      return 'period';
    }
    return 'times';
  }

  private mapMemberCardStatus(status: number) {
    if (status === 1) {
      return '使用中';
    }
    if (status === 2) {
      return '已过期';
    }
    if (status === 3) {
      return '已退款';
    }
    return '已停用';
  }

  private mapMiniProgramBookingStatus(status: string) {
    const statusMap: Record<string, string> = {
      WAITLIST: '候补中',
      PENDING: '待确认',
      CONFIRMED: '已预约',
      CHECKED_IN: '已签到',
      COMPLETED: '已完成',
      CANCELLED: '已取消',
      NO_SHOW: '已爽约',
    };

    return statusMap[status] || status;
  }

  private mapMiniProgramBookingStatusClass(status: string) {
    const classMap: Record<string, string> = {
      WAITLIST: 'status-waitlist',
      PENDING: 'status-pending',
      CONFIRMED: 'status-confirmed',
      CHECKED_IN: 'status-confirmed',
      COMPLETED: 'status-completed',
      CANCELLED: 'status-cancelled',
      NO_SHOW: 'status-cancelled',
    };

    return classMap[status] || 'status-pending';
  }
}
