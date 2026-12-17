/**
 * 闂備礁鎼崐绋棵洪敐鍛瀻闁靛繈鍨哄畷澶嬨亜閺嶃劍鐨戠紒? src/modules/member/member.service.ts
 * 闂備礁鎲″濠氬窗閺囥垹绀? 濠电偞娼欓崥瀣嚌妤ｅ啫绠熺€规洖娲ㄦ稉宥夋煥濞戞ê顏柛濠勫仱閺岋繝宕煎┑鍩裤垹鈹?
 */

import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveTenantStoreId } from '../store/store-resolver';
import * as XLSX from 'xlsx';
import { Response } from 'express';
import {
  QueryMemberDto,
  CreateMemberCardDto,
  UpdateMemberCardDto,
  UpdateMemberDto,
  AssignCoachDto,
  SendNotificationDto,
  QueryCardTemplateDto,
  CreateCardTemplateDto,
  UpdateCardTemplateDto,
} from './dto';
import { Prisma } from '@prisma/client';
import { LedgerType } from '@prisma/client';
import { EntitlementService } from '../entitlement/entitlement.service';
import { CustomerService } from '../customer/customer.service';
import { CouponService } from '../coupon/coupon.service';

@Injectable()
export class MemberService {
  constructor(
    private prisma: PrismaService,
    private readonly customerService: CustomerService,
    private readonly couponService: CouponService,
    private readonly entitlementService: EntitlementService,
  ) {}

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉ｅ妼椤曡鲸鎱ㄥ鍡楀闁哥姴鎳橀弻娑㈠箳閹垮啯鐣介梺?
   */
  async refundCard(tenantId: number, cardId: number, operatorId?: number, reason?: string) {
    return this.entitlementService.refundCard(tenantId, cardId, operatorId, reason);
  }

  async freezeCard(tenantId: number, cardId: number, days: number, operatorId?: number) {
    return this.entitlementService.freezeCard(tenantId, cardId, days, operatorId);
  }

  async unfreezeCard(tenantId: number, cardId: number, operatorId?: number) {
    return this.entitlementService.unfreezeCard(tenantId, cardId, operatorId);
  }

  async renewCard(
    tenantId: number,
    cardId: number,
    opts: { addTimes?: number; extendDays?: number; idempotencyKey?: string },
    operatorId?: number,
  ) {
    return this.entitlementService.renewCard(tenantId, cardId, opts, operatorId);
  }

  async findAll(tenantId: number, query: QueryMemberDto) {
    const { keyword, status, cardStatus, hasCard, expiringDays, page = 1, pageSize = 20 } = query;
    const skip = (page - 1) * pageSize;

    // 闂備礁鎼鍛偓姘煎墰缁辨捇骞樼紒妯轰缓闂侀潧顭粻鎴︽偂閺囥垺鐓涢悘鐐额嚙閸斻儲銇勯弴鐕佹疁鐎殿喖鐖奸崹楣冨矗婢舵ê浠?
    const userWhere: Prisma.UserWhereInput = {
      tenants: {
        some: { tenantId },
      },
      role: 'USER',
    };

    // 闂備胶顭堢换鎴炵箾婵犲洤鏋佹い鎾跺У鐎氭氨鈧箍鍎卞Λ娆撳磻濠靛牏纾?
    if (keyword) {
      userWhere.OR = [
        { phone: { contains: keyword } },
        { nickname: { contains: keyword } },
      ];
    }
    if (status === 'ACTIVE') {
      userWhere.status = 1;
    }
    if (status === 'INACTIVE') {
      userWhere.status = 0;
    }

    // 闂備礁鎼悮顐﹀磿閹绢噮鏁嬫俊銈呮噺閸嬨劑鏌曟繝蹇曠暠闁?
    const users = await this.prisma.user.findMany({
      where: userWhere,
      include: {
        memberCards: {
          where: { tenantId },
          include: { template: true },
        },
      },
      skip,
      take: pageSize,
      orderBy: { createdAt: 'desc' },
    });

    // 闂佸搫顦弲娑樏洪敃鍌氱闁靛牆妫楅杈ㄦ叏濮楀棗澧柛鐘叉嚇閺屾稑顪冪拠鎻掆拤濠电偟鈷堥崹杈╃矉?
    let filteredUsers = users;

    if (hasCard !== undefined) {
      filteredUsers = filteredUsers.filter((u) =>
        hasCard === 1 ? u.memberCards.length > 0 : u.memberCards.length === 0
      );
    }

    if (cardStatus !== undefined) {
      filteredUsers = filteredUsers.filter((u) =>
        u.memberCards.some((c) => c.status === cardStatus)
      );
    }

    if (expiringDays) {
      const expiringDate = new Date();
      expiringDate.setDate(expiringDate.getDate() + expiringDays);
      filteredUsers = filteredUsers.filter((u) =>
        u.memberCards.some(
          (c) => c.expiredAt && c.expiredAt <= expiringDate && c.status === 1
        )
      );
    }

    // 闂備礁鎼粔鍫曞储瑜忓Σ鎰版晸閻樿尙顦遍梺鍝勭▉閸撴稓绮婚弻銉︾厱闁靛／鍐ф勃闂佸搫妫涢崰鏍嵁?
    const list = filteredUsers.map((user) => {
      const activeCard = user.memberCards.find((c) => c.status === 1);
      return {
        id: user.id,
        phone: user.phone,
        nickname: user.nickname,
        avatar: user.avatar,
        gender: user.gender,
        birthday: user.birthday,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
        status: user.status === 1 ? 'ACTIVE' : 'INACTIVE',
        memberCards: user.memberCards.map((card) => ({
          id: card.id,
          name: card.template.name,
          templateName: card.template.name,
          type: card.template.type,
          totalTimes: card.template.times,
          remainingTimes: card.remainingTimes,
          startDate: card.createdAt,
          endDate: card.expiredAt,
          expiredAt: card.expiredAt,
          status: this.mapFrontendCardStatus(card.status),
        })),
        memberCard: activeCard
          ? {
              id: activeCard.id,
              cardNo: activeCard.cardNo,
              name: activeCard.template.name,
              templateName: activeCard.template.name,
              type: activeCard.template.type,
              remainingTimes: activeCard.remainingTimes,
              expiredAt: activeCard.expiredAt,
              status: activeCard.status,
            }
          : null,
      };
    });

    // 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉墮缁犳垹绱撴担鑲℃垵鈻?
    const total = await this.prisma.user.count({ where: userWhere });

    return {
      list,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉ｅ妼椤曡鲸鎱ㄥ鍡楀闁哥姴鎳橀幃褰掑炊閻戣姤顎嶉梺?
   */
  async findOne(tenantId: number, userId: number) {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        tenants: { some: { tenantId } },
      },
      include: {
        memberCards: {
          where: { tenantId },
          include: { template: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('card sale link not found');
    }

    // 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉厜缁憋綁鏌涢弴銊ュ箹妞ゆ柨锕幃瑙勬媴鐟欏嫮鍑＄紓?
    const bookings = await this.prisma.booking.findMany({
      where: { tenantId, userId },
      include: {
        schedule: {
          include: {
            course: true,
            coach: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    // 缂傚倸鍊烽懗鍫曞窗閺囥埄鏁囬柟闂寸閺嬩線鏌ｅΔ鈧悧鍡欑矈?
    const stats = await this.getStats(tenantId, userId);

    return {
      id: user.id,
      phone: user.phone,
      nickname: user.nickname,
      avatar: user.avatar,
      gender: user.gender,
      birthday: user.birthday,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
      memberCards: user.memberCards.map((card) => ({
        id: card.id,
        cardNo: card.cardNo,
        templateName: card.template.name,
        type: card.template.type,
        remainingTimes: card.remainingTimes,
        expiredAt: card.expiredAt,
        status: card.status,
        createdAt: card.createdAt,
      })),
      bookings: bookings.map((b) => ({
        id: b.id,
        bookingNo: b.bookingNo,
        courseName: b.schedule.course.name,
        coachName: b.schedule.coach.name,
        startTime: b.schedule.startTime,
        status: b.status,
        createdAt: b.createdAt,
      })),
      stats,
    };
  }

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉ｅ妼椤曡鲸鎱ㄥ鍡楀闁哥姴鎳愮槐鎾存媴閸濆嫭鐏嗗銈嗘尰閹倸顕ｉ锔藉亱闁割偅绻勯妶?
   */
  private async getStats(tenantId: number, userId: number) {
    // 闂備浇顕栭崜娆撯€﹂悜濮愨偓鍌炲煛閸愵亝锛忛梺鎸庢⒒閻℃棃宕戣閺?
    const totalBookings = await this.prisma.booking.count({
      where: { tenantId, userId },
    });

    // 闁诲海鎳撻幉陇銇愰崘顔藉仼妞ゆ帒瀚粻锝夋煙闁箑鐏遍柛銈忓缁?
    const completedBookings = await this.prisma.booking.count({
      where: { tenantId, userId, status: 'COMPLETED' },
    });

    // 闂備礁鎲￠悷锕傛偋濡ゅ啰鐭撶€瑰嫭澹嬮弸搴ㄦ煃閳轰礁鏆炴繛?
    const cancelledBookings = await this.prisma.booking.count({
      where: { tenantId, userId, status: 'CANCELLED' },
    });

    // 缂傚倸鍊搁崐鎼佸箹椤愶附鍤堥柟瀛樼妇閺嬪酣鏌嶉埡浣告殲婵?
    const noShowBookings = await this.prisma.booking.count({
      where: { tenantId, userId, status: 'NO_SHOW' },
    });

    return {
      totalBookings,
      completedBookings,
      cancelledBookings,
      noShowBookings,
    };
  }

  /**
   * 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鐘插暙椤曡鲸鎱ㄥ鍡楀闁哥姴鎳庤彁闁搞儻绲芥晶鎻捗?
   */
  async update(tenantId: number, userId: number, dto: UpdateMemberDto) {
    // 濠德板€楁慨鎾儗娓氣偓閹焦寰勯幇顓炰缓闂侀潧顭粻鎴︽偂閺囥垺鍊垫繛鎴烆仾椤忓嫸鑰?
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        tenants: { some: { tenantId } },
      },
    });

    if (!user) {
      throw new NotFoundException('card sale link not found');
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        nickname: dto.nickname,
        avatar: dto.avatar,
        gender: dto.gender,
        birthday: dto.birthday ? new Date(dto.birthday) : undefined,
      },
    });
  }

  /**
   * 濠电偞鍨堕幑浣割浖閵娧勵潟濞村吋娼欏婵囦繆椤栨碍鎯堥柣蹇ョ磿閳ь剛鍋ｉ崐娑橆浖閵娧勵潟濞村吋娼欏婵囦繆椤栨碍鎯堟?
   */
  async createMemberCard(tenantId: number, dto: CreateMemberCardDto) {
    // 濠德板€楁慨鎾儗娓氣偓閹焦寰勯幇顓炰缓闂侀潧顭粻鎴︽偂?
    const user = await this.prisma.user.findFirst({
      where: {
        id: dto.userId,
        tenants: { some: { tenantId } },
      },
    });

    if (!user) {
      throw new NotFoundException('card sale link not found');
    }

    // 濠德板€楁慨鎾儗娓氣偓閹焦寰勬繛銏㈠枛閸╁嫰宕橀埡鍐ㄥ殥
    const template = await this.prisma.cardTemplate.findFirst({
      where: { id: dto.templateId, tenantId, status: 1 },
    });

    if (!template) {
      throw new NotFoundException('card sale link not found');
    }

    const salesCoach = await this.customerService.assertCoachInTenant(tenantId, dto.salesCoachId ?? null);

    // 闂備焦鐪归崹濠氬窗閹版澘鍨傛慨妯挎硾绾偓闂佺偨鍎遍崯鎸庣箾?
    const cardNo = this.generateCardNo(tenantId);

    // 闂佽崵濮崇欢銈囨閺囥垺鍋╃紓浣股戞禍銈夋煕閵夛絽濡介柛鈺佸€块弻锟犲礃閵娧冪厽濠?
    let expiredAt: Date | null = null;
    if (template.days) {
      expiredAt = new Date();
      expiredAt.setDate(expiredAt.getDate() + template.days);
    }

    const card = await this.prisma.memberCard.create({
      data: {
        tenantId,
        userId: dto.userId,
        templateId: dto.templateId,
        storeId: await resolveTenantStoreId(this.prisma, tenantId),
        salesCoachId: salesCoach?.id ?? null,
        cardNo,
        remainingTimes: template.times == null ? null : 0,
        expiredAt,
        saleAmount: template.price,
        saleSource: 'OWNER',
        soldAt: new Date(),
        status: 1,
      },
      include: { template: true },
    });

    await this.entitlementService.apply({
      tenantId,
      memberCardId: card.id,
      memberId: card.userId,
      type: LedgerType.ISSUE,
      deltaQty: template.times ?? 0,
      idempotencyKey: `card-issue:${card.id}`,
      operatorType: 'STAFF',
      remark: '开卡',
    });

    await this.customerService.recordCardOpening(tenantId, dto.userId, {
      salesCoachId: salesCoach?.id ?? null,
      saleAmount: template.price,
      saleSource: 'OWNER',
      openedAt: card.createdAt,
    });
    if (salesCoach) {
      await this.customerService.syncCardSaleEarningForCard(tenantId, card.id);
    }

    return card;
  }

  /**
   * 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鐘插暙椤曡鲸鎱ㄥ鍡楀闁哥姴鎳橀弻?
   */
  async updateMemberCard(
    tenantId: number,
    cardId: number,
    dto: UpdateMemberCardDto
  ) {
    const card = await this.prisma.memberCard.findFirst({
      where: { id: cardId, tenantId },
    });

    if (!card) {
      throw new NotFoundException('card sale link not found');
    }

    return this.prisma.memberCard.update({
      where: { id: cardId },
      data: {
        remainingTimes: dto.remainingTimes,
        expiredAt: dto.expiredAt ? new Date(dto.expiredAt) : undefined,
        status: dto.status,
      },
      include: { template: true },
    });
  }

  /**
   * 闂備礁鎲＄敮鎺懳涘┑瀣偍闁靛牆顦弸浣圭箾閸℃ê鐏╅柣?
   */
  async assignCoach(tenantId: number, dto: AssignCoachDto) {
    // 濠德板€楁慨鎾儗娓氣偓閹焦寰勭€ｎ亶鍤ゅ┑顔斤供閸撴岸宕?
    const user = await this.prisma.user.findFirst({
      where: {
        id: dto.memberId,
        tenants: { some: { tenantId } },
      },
    });

    if (!user) {
      throw new NotFoundException('card sale link not found');
    }

    // 濠德板€楁慨鎾儗娓氣偓閹焦寰勯幇顒佺€┑鐐叉閸ㄥ綊鎯?
    const coach = await this.prisma.coach.findFirst({
      where: { id: dto.coachId, tenantId, status: 1 },
    });

    if (!coach) {
      throw new NotFoundException('card sale link not found');
    }

    // 闂備礁鎲＄敮妤冪矙閹寸姷纾介柟鎹愬煐瀹曞鏌ｉ弮鍥у惞缂佺姴顭烽幃瑙勬媴鐟欏嫮鍑＄紓?    await this.customerService.transferCustomerCoach(tenantId, dto.memberId, dto.coachId, null, `闂備礁鎲＄敮鎺懳涘┑瀣偍闁靛牆顦弸浣圭箾閸℃ê鐏╅柣? ${coach.name}`);

    return this.prisma.studentFollowUp.create({
      data: {
        tenantId,
        coachId: dto.coachId,
        studentUserId: dto.memberId,
        content: `闂備礁鎲＄敮鎺懳涘┑瀣偍闁靛牆顦弸浣圭箾閸℃ê鐏╅柣? ${coach.name}`,
      },
    });
  }

  /**
   * 闂備礁鎲￠悷锕傚垂閸ф鐒垫い鎴ｆ硶缁愭棃鏌嶈閸撴艾顫濋妸鈺傚亗?
   */
  async sendNotification(tenantId: number, dto: SendNotificationDto) {
    // 濠德板€楁慨鎾儗娓氣偓閹焦寰勭€ｎ亶鍤ゅ┑顔斤供閸撴岸宕?
    const users = await this.prisma.user.findMany({
      where: {
        id: { in: dto.memberIds },
        tenants: { some: { tenantId } },
      },
    });

    if (users.length === 0) {
      throw new BadRequestException('saleCode is required');
    }

    // 闂佸搫顦弲婊堟偡閳哄懎闂瀣岸閸嬫捇宕烽鐐版濠碉紕铏庨崹閬嶅Φ閸曨垰鎹舵い鎾跺枔閻涖儲绻涢弶鎴濇倯濞ｅ洦妞介幆鍐偄閸忕厧浠洪梺闈浤涢崨顓炵秲濠?闁诲海鏁婚崑濠囧窗閺囩喓鈹嶅┑鐘蹭迹閻旂厧鐒洪柛鎰ㄦ櫇閸戔€斥攽閻愭潙鐏ラ柣妤€锕ョ€靛ジ宕ㄩ弶鎴濈彉閻庡箍鍎遍幊搴綖?
    // 闂備胶鍎甸弲鈺呭窗閺嶃劍娅犻柣妯挎珪娴溿倝鏌￠崒娑橆嚋缂佲偓閳ь剙鈹戦埥鍡楃仚闁告挻绻勯埀顒佺閻熝呮閹烘绠婚悗鐢告櫜閸?
    return {
      success: true,
      sentCount: users.length,
      type: dto.type,
      message: 'sent ' + users.length + ' notifications',
    };
  }

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉墮绾偓闂佸憡鍔樼亸娆忊枔濞差亝鐓曢柟鐑樻煥椤ｅ吋绻濋埀顒勫焺閸愵煈鍤ゅ┑顔斤供閸撴岸宕?
   */
  async getExpiringMembers(tenantId: number, days: number = 7) {
    const expiringDate = new Date();
    expiringDate.setDate(expiringDate.getDate() + days);

    const cards = await this.prisma.memberCard.findMany({
      where: {
        tenantId,
        status: 1,
        expiredAt: {
          lte: expiringDate,
          gte: new Date(),
        },
      },
      include: {
        user: true,
        template: true,
      },
      orderBy: { expiredAt: 'asc' },
    });

    return cards.map((card) => ({
      id: card.id,
      userId: card.userId,
      phone: card.user.phone,
      nickname: card.user.nickname,
      cardNo: card.cardNo,
      templateName: card.template.name,
      expiredAt: card.expiredAt,
      daysLeft: Math.ceil(
        (card.expiredAt!.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      ),
    }));
  }

  // ==================== 闂備礁鎲￠妵娑㈠礈濠靛﹤鏆為梻浣告惈椤﹀啿鈻旈弴銏╂晣闁归棿鐒﹂崑?====================

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉墮绾偓闂佹枼鏅涢崣鈧〒姘ｅ亾鐎殿喖鐖煎畷褰掝敊閼测晙绮撮梺?
   */
  async getCardTemplates(tenantId: number, query: QueryCardTemplateDto) {
    const where: Prisma.CardTemplateWhereInput = { tenantId };

    if (query.status !== undefined) {
      where.status = query.status;
    }
    if (query.type) {
      where.type = query.type as any;
    }

    return this.prisma.cardTemplate.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * 闂備礁鎲＄敮妤冪矙閹寸姷纾介柟鎹愵嚙绾偓闂佹枼鏅涢崣鈧〒姘ｅ亾鐎?
   */
  async createCardTemplate(tenantId: number, dto: CreateCardTemplateDto) {
    return this.prisma.cardTemplate.create({
      data: {
        tenantId,
        name: dto.name,
        type: dto.type as any,
        price: dto.price,
        originalPrice: dto.originalPrice,
        times: dto.times,
        days: dto.days,
        description: dto.description,
        ...this.normalizeCardTemplateCommission(dto),
        status: 1,
      },
    });
  }

  /**
   * 闂備礁鎼ú銈夋偤閵娾晛钃熷┑鐘叉搐绾偓闂佹枼鏅涢崣鈧〒姘ｅ亾鐎?
   */
  async updateCardTemplate(
    tenantId: number,
    templateId: number,
    dto: UpdateCardTemplateDto
  ) {
    const template = await this.prisma.cardTemplate.findFirst({
      where: { id: templateId, tenantId },
    });

    if (!template) {
      throw new NotFoundException('card sale link not found');
    }

    const data = {
      ...dto,
      ...this.normalizeCardTemplateCommission(dto, template as any),
    };

    return this.prisma.cardTemplate.update({
      where: { id: templateId },
      data,
    });
  }

  /**
   * 闂備礁鎲＄敮鐐寸箾閳ь剚绻涢崨顓㈠弰鐎规洩绻濋崺鍕礂閳ヨ尙绐旂€?(闂佸搫顦遍崕鎰板垂娴兼潙鍨傜憸鐗堝笚閳?
   */
  async deleteCardTemplate(tenantId: number, templateId: number) {
    const template = await this.prisma.cardTemplate.findFirst({
      where: { id: templateId, tenantId },
    });

    if (!template) {
      throw new NotFoundException('card sale link not found');
    }

    // 婵犵妲呴崑鈧柛瀣崌閺岋紕浠︾拠鎻掑濠碘€冲级閹倸鐣烽妷鈺傛櫆闁兼亽鍎抽悾鎶芥⒑缁嬭法绠伴柣銈呮处缁傛帡宕奸妷锕€鍓梺鍛婃处娴滅偟绮ｅΔ鍛厱婵炴垶顏鍕殾?
    const cardCount = await this.prisma.memberCard.count({
      where: { templateId },
    });

    if (cardCount > 0) {
      // 闂備礁鎼悧鍡浰囬鐐茬煑鐟滄棃骞婇弴銏犳闁割煈鍠栭懓鍧楁⒑閸涘﹤绗氶柣鐔村€楃划顓㈠川閺夋垵鍤?
      return this.prisma.cardTemplate.update({
        where: { id: templateId },
        data: { status: 0 },
      });
    }

    // 闂備礁鎼崯鐗堟叏閹绢喖鐭楃憸鏃堝箠閺囥垹妫橀柛顭戝枤娴犙囨⒑閻戔晜娅呴柣掳鍔庨弫顕€骞橀鑲╊槴闂佺粯顭囩划顖炴偟?
    return this.prisma.cardTemplate.delete({
      where: { id: templateId },
    });
  }

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉墮缁€鍌涖亜閹哄棗浜剧紓浣介哺閸ㄥ潡骞嗛崘顔肩妞ゆ劑鍨归懓鍨攽閳藉棗鐏欓柛鎾寸箓椤灝顫滈埀顒€鐣峰顑╂棃宕熼埞鎯т壕?闂備焦妞垮鍧楀礉鐎ｎ剝濮虫い鎺戝€烽悞濠囩叓閸ャ劍纾甸柡灞诲€濋獮鏍级閹寸姷顔戦梺鍝ュУ钃辩紒瀣攻鐎电厧菐椤戣棄浜?
   */
  async getPublicCardTemplates(tenantId: number) {
    return this.prisma.cardTemplate.findMany({
      where: {
        tenantId,
        status: 1, // 闂備礁鎲￠悷顖涚閿濆洦宕查柟杈剧畱閻愬﹪鏌ｉ幇顓烆棆闁荤喐鍔欓弻锛勨偓锝庝簻椤ｈ櫕绻?
      },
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
      },
    });
  }

  /**
   * 闂備焦鐪归崹濠氬窗閹版澘鍨傛慨妯挎硾绾偓闂佺偨鍎遍崯鎸庣箾?
   */
  private generateCardNo(tenantId: number): string {
    const prefix = 'T' + tenantId.toString().padStart(3, '0');
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    return prefix + timestamp + random;
  }

  private normalizeSaleCode(saleCode?: string | null): string {
    return String(saleCode || '').trim().toUpperCase();
  }

  private assertCardSaleLinkUsable(link: any) {
    if (link.status !== 1) {
      throw new BadRequestException('saleCode is required');
    }
    if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) {
      throw new BadRequestException('saleCode is required');
    }
  }

  private buildSalePath(link: any) {
    const params = new URLSearchParams({
      tenantId: String(link.tenantId),
      saleCode: link.code,
    });
    if (link.templateId) {
      params.set('templateId', String(link.templateId));
    }
    return '/pages/user/buy-card/index?' + params.toString();
  }

  private async resolveCardSaleLinkForPurchase(tenantId: number, templateId: number, saleCode?: string) {
    const code = this.normalizeSaleCode(saleCode);
    if (!code) return null;

    const link = await (this.prisma as any).coachCardSaleLink.findUnique({
      where: { code },
    });
    if (!link) {
      throw new NotFoundException('card sale link not found');
    }
    if (link.tenantId !== tenantId) {
      throw new BadRequestException('saleCode is required');
    }
    this.assertCardSaleLinkUsable(link);
    if (link.templateId && link.templateId !== templateId) {
      throw new BadRequestException('saleCode is required');
    }

    const coach = await this.prisma.coach.findFirst({
      where: { id: link.coachId, tenantId, status: 1 },
      select: { id: true },
    });
    if (!coach) {
      throw new BadRequestException('saleCode is required');
    }

    return link;
  }

  private mapFrontendCardStatus(status: number) {
    if (status === 1) return 'ACTIVE';
    if (status === 2) return 'EXPIRED';
    return 'FROZEN';
  }

  /**
   * 闂備礁鍚嬮崕鎶藉床閼艰翰浜归柛銉墯閸嬨劑鏌曟繝蹇曠暠闁绘挻娲熼弻銈嗙附婢跺鐩庣紓浣筋唺缁舵岸骞嗛崘顔肩妞ゆ帊鑳堕悾鎶芥⒑鏉炴壆顦﹂柣妤€鎳愬Σ鎰閺夋垵绐涘┑鈽嗗灠閹碱偊鐛姀銈嗙叆婵炴垶顭囨晶鏇㈡煟椤垵澧扮紒顔界懅閳ь剨缍嗘禍鐐靛枈瀹ュ鐓熼柕蹇婃櫇閸樻粎绱?
   */
  async getUserCards(tenantId: number, userId: number) {
    return this.prisma.memberCard.findMany({
      where: { tenantId, userId, status: 1 },
      include: { template: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getCardSaleLinkDetail(saleCode: string) {
    const code = this.normalizeSaleCode(saleCode);
    if (!code) {
      throw new BadRequestException('saleCode is required');
    }

    const link = await (this.prisma as any).coachCardSaleLink.findUnique({
      where: { code },
    });
    if (!link) {
      throw new NotFoundException('card sale link not found');
    }
    this.assertCardSaleLinkUsable(link);

    const [tenant, coach, templates] = await Promise.all([
      this.prisma.tenant.findFirst({
        where: { id: link.tenantId, status: { in: [1, 2] } },
        select: { id: true, name: true, logo: true },
      }),
      this.prisma.coach.findFirst({
        where: { id: link.coachId, tenantId: link.tenantId, status: 1 },
        select: { id: true, name: true, avatar: true, commissionRate: true },
      }),
      this.prisma.cardTemplate.findMany({
        where: {
          tenantId: link.tenantId,
          status: 1,
          ...(link.templateId ? { id: link.templateId } : {}),
        },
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
        },
      }),
    ]);

    if (!tenant) {
      throw new BadRequestException('saleCode is required');
    }
    if (!coach) {
      throw new BadRequestException('saleCode is required');
    }
    if (templates.length === 0) {
      throw new BadRequestException('saleCode is required');
    }

    await (this.prisma as any).coachCardSaleLink.update({
      where: { id: link.id },
      data: {
        clickCount: { increment: 1 },
        lastClickedAt: new Date(),
      },
    });

    return {
      id: link.id,
      saleCode: link.code,
      tenant,
      coach: {
        id: coach.id,
        name: coach.name,
        avatar: coach.avatar,
      },
      templateId: link.templateId,
      templates,
      expiresAt: link.expiresAt,
      path: this.buildSalePath(link),
    };
  }

  /**
   * 闂備焦妞垮鍧楀礉瀹ュ鏄ユ繛鎴欏灪閸ゅ﹥銇勮箛鎾愁伀缂佺姵甯￠幃褰掑箛闂堟稑绠抽梺鍦焿妞村摜鈧數鍘ч～婵嬵敆娴ｅ憡鐎梻?   */
  async recordCardSaleLinkOpen(saleCode: string, channel?: string) {
    const code = this.normalizeSaleCode(saleCode);
    if (!code) {
      throw new BadRequestException('saleCode is required');
    }

    const link = await (this.prisma as any).coachCardSaleLink.findUnique({
      where: { code },
    });
    if (!link) {
      throw new NotFoundException('card sale link not found');
    }
    this.assertCardSaleLinkUsable(link);

    const normalizedChannel = String(channel || 'WECHAT').trim().toUpperCase();
    await (this.prisma as any).coachCardSaleShare.create({
      data: {
        tenantId: link.tenantId,
        coachId: link.coachId,
        saleLinkId: link.id,
        saleCode: link.code,
        channel: normalizedChannel,
        eventType: 'OPEN',
      },
    });

    return { success: true, saleCode: link.code, channel: normalizedChannel };
  }

  async purchaseMemberCard(tenantId: number, userId: number, templateId: number, saleCode?: string) {
    // 濠德板€楁慨鎾儗娓氣偓閹焦寰勬繛銏㈠枛閸╁嫰宕橀埡鍐ㄥ殥
    const template = await this.prisma.cardTemplate.findFirst({
      where: { id: templateId, tenantId, status: 1 },
    });

    if (!template) {
      throw new NotFoundException('card sale link not found');
    }

    const saleLink = await this.resolveCardSaleLinkForPurchase(tenantId, templateId, saleCode);
    const salesCoachId = saleLink?.coachId ?? null;
    const saleSource = saleLink ? 'COACH_LINK' : 'SELF';

    const userTenant = await this.prisma.tenantUser.findUnique({
      where: {
        tenantId_userId: { userId, tenantId },
      },
    });

    if (!userTenant) {
      // 闂備胶鍘ч〃搴㈢濠婂嫭鍙忛柍鍝勬噹缁€鍡樼箾閹寸儐鐒界紒鎲嬬畵閺岋綁锝為鈧俊浠嬫煕閳哄倻娲寸€规洦浜滈悾婵嬪焵椤掑嫸缍栭柕鍫濐槸缁狅絽顪冪€ｎ亜顒㈤柣锝変憾閺屾稖绠涢幘鑸电€繛?
      await this.prisma.tenantUser.create({
        data: { userId, tenantId },
      });
    }

    // 闂備焦鐪归崹濠氬窗閹版澘鍨傛慨妯挎硾绾偓闂佺偨鍎遍崯鎸庣箾?
    const cardNo = this.generateCardNo(tenantId);

    // 闂佽崵濮崇欢銈囨閺囥垺鍋╃紓浣股戞禍銈夋煕閵夛絽濡介柛鈺佸€块弻锟犲礃閵娧冪厽濠?
    let expiredAt: Date | null = null;
    if (template.days) {
      expiredAt = new Date();
      expiredAt.setDate(expiredAt.getDate() + template.days);
    }

    // 闂備礁鎲＄敮妤冪矙閹寸姷纾介柟鐐綑椤曡鲸鎱ㄥ鍡楀闁哥姴鎳橀弻?    const card = await this.prisma.memberCard.create({
    const card = await this.prisma.memberCard.create({
      data: {
        tenantId,
        userId,
        templateId,
        storeId: await resolveTenantStoreId(this.prisma, tenantId),
        salesCoachId,
        saleLinkId: saleLink?.id ?? null,
        saleCode: saleLink?.code ?? null,
        cardNo,
        remainingTimes: template.times == null ? null : 0,
        expiredAt,
        saleAmount: template.price,
        saleSource,
        soldAt: new Date(),
        status: 1,
      },
      include: { template: true },
    });

    await this.entitlementService.apply({
      tenantId,
      memberCardId: card.id,
      memberId: card.userId,
      type: LedgerType.ISSUE,
      deltaQty: template.times ?? 0,
      idempotencyKey: `card-issue:${card.id}`,
      operatorType: 'STAFF',
      remark: '购卡',
    });

    await this.customerService.recordCardOpening(tenantId, userId, {
      salesCoachId,
      saleAmount: template.price,
      saleSource,
      openedAt: card.createdAt,
    });
    if (salesCoachId) {
      await this.customerService.syncCardSaleEarningForCard(tenantId, card.id);
    }
    if (saleLink) {
      await (this.prisma as any).coachCardSaleLink.update({
        where: { id: saleLink.id },
        data: {
          orderCount: { increment: 1 },
          dealAmount: { increment: template.price },
          lastSoldAt: new Date(),
        },
      });
      const saleShare = await (this.prisma as any).coachCardSaleShare.create({
        data: {
          tenantId,
          coachId: saleLink.coachId,
          saleLinkId: saleLink.id,
          saleCode: saleLink.code,
          channel: 'PURCHASE',
          eventType: 'SOLD',
          viewerUserId: userId,
          memberCardId: card.id,
        },
      });
      await (this.prisma as any).coachReferralReward.upsert({
        where: { memberCardId: card.id },
        update: {},
        create: {
          tenantId,
          coachId: saleLink.coachId,
          saleLinkId: saleLink.id,
          memberCardId: card.id,
          referredUserId: userId,
          sourceShareId: saleShare.id,
          status: 'PENDING',
          rewardAmount: new Prisma.Decimal(0),
        },
      });
    }

    return {
      success: true,
      message: 'purchase success',
      card: {
        id: card.id,
        cardNo: card.cardNo,
        name: card.template.name,
        type: card.template.type,
        remainingTimes: card.remainingTimes,
        expiredAt: card.expiredAt,
        salesCoachId,
        saleSource,
      },
    };
  }

  // ==================== 闂備礁缍婂褏绱炴繝鍥ч棷闁惧繐鍘滈崑鎾绘偨闂堟稑浠橀梺?====================

  /**
   * 闂備礁缍婂褏绱炴繝鍥ч棷闁惧繐鍘滈崑鎾绘偨闂堟稑浠橀梺鍛婄懃濡瑧鈧數鍘ч～婵嬵敆娴ｅ憡鐎?
   */
  async importMembers(tenantId: number, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('file is required');
    }

    const workbook = XLSX.read(file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet) as any[];

    if (data.length === 0) {
      throw new BadRequestException('empty import file');
    }

    const results = {
      total: data.length,
      success: 0,
      failed: 0,
      errors: [] as { row: number; phone: string; reason: string }[],
    };

    const pick = (row: any, keys: string[]) => {
      for (const key of keys) {
        if (row[key] !== undefined && row[key] !== null) return row[key];
      }
      return '';
    };

    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      const rowNum = i + 2;

      try {
        const phone = String(pick(row, ['phone', 'mobile'])).trim();
        const nickname = String(pick(row, ['name', 'nickname'])).trim();
        const gender = pick(row, ['gender']);
        const birthday = pick(row, ['birthday']);

        if (!phone) {
          results.failed += 1;
          results.errors.push({ row: rowNum, phone: '', reason: 'phone is required' });
          continue;
        }

        if (!/^1[3-9]\\d{9}$/.test(phone)) {
          results.failed += 1;
          results.errors.push({ row: rowNum, phone, reason: 'invalid phone' });
          continue;
        }

        let user = await this.prisma.user.findUnique({ where: { phone } });

        if (user) {
          await this.prisma.user.update({
            where: { id: user.id },
            data: {
              nickname: nickname || user.nickname,
              gender: this.parseGender(gender) ?? user.gender,
              birthday: this.parseDate(birthday) || user.birthday,
            },
          });

          const existingRelation = await this.prisma.tenantUser.findUnique({
            where: { tenantId_userId: { userId: user.id, tenantId } },
          });

          if (!existingRelation) {
            await this.prisma.tenantUser.create({
              data: { userId: user.id, tenantId },
            });
          }
        } else {
          user = await this.prisma.user.create({
            data: {
              phone,
              nickname: nickname || ('Member' + phone.slice(-4)),
              gender: this.parseGender(gender) ?? undefined,
              birthday: this.parseDate(birthday),
              role: 'USER',
              tenants: {
                create: { tenantId },
              },
            },
          });
        }

        results.success += 1;
      } catch (error) {
        results.failed += 1;
        results.errors.push({
          row: rowNum,
          phone: String(pick(row, ['phone', 'mobile'])),
          reason: error.message || 'import failed',
        });
      }
    }

    return results;
  }

  async downloadImportTemplate(res: Response) {
    const templateData = [
      { phone: '13800138000', name: 'Example Member', gender: 'male', birthday: '1990-01-01', remark: 'sample data' },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'members');

    worksheet['!cols'] = [
      { wch: 15 },
      { wch: 18 },
      { wch: 10 },
      { wch: 12 },
      { wch: 24 },
    ];

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=member_import_template.xlsx');
    res.send(buffer);
  }

  private parseGender(value: any): number | null {
    const normalized = String(value ?? '').trim().toLowerCase();
    if (normalized === 'male' || normalized === 'm' || normalized === '1') return 1;
    if (normalized === 'female' || normalized === 'f' || normalized === '0' || normalized === '2') return 2;
    return null;
  }

  private parseDate(value: any): Date | null {
    if (!value) return null;
    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
  }

  private normalizeCardTemplateCommission(
    dto: Pick<CreateCardTemplateDto | UpdateCardTemplateDto, 'commissionMode' | 'commissionRate' | 'commissionAmount'>,
    existing?: { commissionMode?: string | null; commissionRate?: unknown; commissionAmount?: unknown } | null,
  ) {
    const mode = String(dto.commissionMode ?? existing?.commissionMode ?? 'COACH_DEFAULT').trim().toUpperCase();
    if (!['COACH_DEFAULT', 'RATE', 'FIXED', 'NONE'].includes(mode)) {
      throw new BadRequestException('会员卡抽佣模式无效');
    }

    if (mode === 'COACH_DEFAULT' || mode === 'NONE') {
      return {
        commissionMode: mode,
        commissionRate: null,
        commissionAmount: null,
      };
    }

    if (mode === 'RATE') {
      const rawRate = dto.commissionRate !== undefined ? dto.commissionRate : existing?.commissionRate;
      const rate = Number(rawRate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
        throw new BadRequestException('按比例抽佣时，比例必须在 0 到 1 之间');
      }
      return {
        commissionMode: mode,
        commissionRate: new Prisma.Decimal(rate.toFixed(4)),
        commissionAmount: null,
      };
    }

    const rawAmount = dto.commissionAmount !== undefined ? dto.commissionAmount : existing?.commissionAmount;
    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new BadRequestException('固定抽佣金额不能小于 0');
    }
    return {
      commissionMode: mode,
      commissionRate: null,
      commissionAmount: new Prisma.Decimal(amount.toFixed(2)),
    };
  }
}
