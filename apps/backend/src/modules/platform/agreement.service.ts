import { BadRequestException, Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PublicCacheService } from '../../common/redis/public-cache.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UpdatePlatformAgreementDto } from './dto';
import { AuditLogService } from './audit-log.service';
import { ThemeAuditService } from './theme-audit.service';

type AgreementType = 'USER' | 'PRIVACY' | 'MERCHANT';

const AGREEMENT_TYPES: AgreementType[] = ['USER', 'PRIVACY', 'MERCHANT'];

const DEFAULT_AGREEMENTS: Record<AgreementType, { title: string; content: string; version: string }> = {
  USER: {
    title: '用户协议',
    version: 'v1.0',
    content: [
      '欢迎使用跃顶小程序。本协议用于说明您使用本小程序预约课程、购买服务、参与活动、管理个人资料等功能时应遵守的规则。',
      '',
      '1. 账号与使用',
      '您应使用真实、准确的手机号和必要资料完成登录与身份识别。请妥善保管账号信息，因您主动泄露或保管不当产生的风险由您自行承担。',
      '',
      '2. 服务内容',
      '平台向您提供门店展示、课程预约、会员卡、活动报名、训练记录等线上服务。具体服务内容、价格、可预约时间、取消规则和履约安排以对应门店实际展示和通知为准。',
      '',
      '3. 用户行为',
      '您不得利用本小程序发布违法、侵权、虚假、骚扰或影响平台正常运营的内容，也不得通过恶意请求、绕过权限等方式干扰系统安全。',
      '',
      '4. 订单与预约',
      '您提交预约、报名或购买申请后，应按页面提示完成确认、支付或到店核销。因迟到、爽约、取消或门店规则产生的权益变化，以门店公示规则和双方确认结果为准。',
      '',
      '5. 协议变更',
      '平台可根据产品、法律法规或运营需要更新本协议。更新后的协议将在本页面展示，您继续使用服务即视为接受更新内容。',
    ].join('\n'),
  },
  PRIVACY: {
    title: '隐私政策',
    version: 'v1.0',
    content: [
      '本隐私政策说明跃顶小程序如何处理您的个人信息。我们会遵循合法、正当、必要、诚信原则，仅为提供服务所必需的目的收集和使用信息。',
      '',
      '1. 我们可能收集的信息',
      '为完成登录、预约、交易、消息通知、售后与安全风控，我们可能收集手机号、微信授权信息、昵称头像、预约记录、会员卡信息、订单信息、训练记录、反馈内容及设备和网络基础信息。',
      '',
      '2. 信息使用目的',
      '上述信息主要用于账号识别、门店服务履约、课程预约、订单处理、客户服务、内容安全审核、异常排查和依法留存。',
      '',
      '3. 信息共享',
      '我们仅在实现门店服务、支付结算、内容安全、技术支持或法律法规要求的必要范围内共享信息，并要求相关方按约定保护您的信息安全。',
      '',
      '4. 权限调用',
      '当您使用图片上传、位置选择、相册保存、微信手机号授权等功能时，小程序可能请求对应系统权限。拒绝授权不会影响基础浏览，但可能导致相关功能不可用。',
      '',
      '5. 您的权利',
      '您可以依法请求查询、更正、删除个人信息，或撤回部分授权。具体处理方式可通过小程序内反馈入口或平台客服提交。',
    ].join('\n'),
  },
  MERCHANT: {
    title: '商家协议',
    version: 'v1.0',
    content: [
      '本协议适用于申请入驻跃顶平台的商家。商家提交入驻申请即表示已阅读并同意遵守本协议及平台后续发布的运营规则。',
      '',
      '1. 入驻资料',
      '商家应提交真实、准确、完整的场馆名称、联系人、联系电话、经营地址、营业执照或其他必要资质。资料变化后应及时更新。',
      '',
      '2. 服务与内容责任',
      '商家对其发布的门店信息、课程、活动、商品、图片、文案、价格和履约承诺承担责任，不得发布违法、侵权、虚假宣传或误导用户的内容。',
      '',
      '3. 用户权益保护',
      '商家应按页面展示和双方约定向用户提供服务，妥善处理预约变更、退款售后、投诉反馈和到店安全等事项。',
      '',
      '4. 平台审核与处置',
      '平台有权对商家资料、装修内容、活动、商品和其他公开内容进行审核。发现违规、侵权、投诉集中或存在安全风险时，平台可要求整改、下架内容、限制功能或终止合作。',
      '',
      '5. 数据与合规',
      '商家应仅为履约和服务目的使用用户信息，采取必要保护措施，不得泄露、转让、滥用用户个人信息。',
    ].join('\n'),
  },
};

@Injectable()
export class PlatformAgreementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly publicCacheService: PublicCacheService,
    private readonly auditLogService: AuditLogService,
    private readonly themeAuditService: ThemeAuditService,
  ) {}

  async findPublic(type: string) {
    const agreementType = this.normalizeType(type);
    return this.publicCacheService.getAgreement(agreementType, async () => {
      const record = await (this.prisma as any).platformAgreement.findFirst({
        where: { type: agreementType, status: 1 },
      });
      return this.toResponse(record, agreementType);
    });
  }

  async findAll() {
    const records = await (this.prisma as any).platformAgreement.findMany({
      where: { type: { in: AGREEMENT_TYPES } },
      orderBy: { updatedAt: 'desc' },
    });
    const recordMap = new Map(records.map((item: any) => [item.type, item]));
    return AGREEMENT_TYPES.map(type => this.toResponse(recordMap.get(type), type));
  }

  async findOne(type: string) {
    const agreementType = this.normalizeType(type);
    const record = await (this.prisma as any).platformAgreement.findUnique({
      where: { type: agreementType },
    });
    return this.toResponse(record, agreementType);
  }

  async update(type: string, dto: UpdatePlatformAgreementDto, operatorId: number) {
    const agreementType = this.normalizeType(type);
    const title = String(dto.title || '').trim();
    const content = String(dto.content || '').trim();
    if (!title) {
      throw new BadRequestException('协议标题不能为空');
    }
    if (!content) {
      throw new BadRequestException('协议正文不能为空');
    }
    if (dto.status !== undefined && ![0, 1].includes(Number(dto.status))) {
      throw new BadRequestException('协议状态无效');
    }

    const before = await (this.prisma as any).platformAgreement.findUnique({
      where: { type: agreementType },
    });

    const afterData = {
      type: agreementType,
      title,
      content,
      version: dto.version?.trim() || DEFAULT_AGREEMENTS[agreementType].version,
      status: dto.status ?? 1,
      updatedBy: operatorId,
    };

    const audit = await this.themeAuditService.submitAgreementAudit(
      operatorId,
      before ? this.toResponse(before, agreementType) : this.toResponse(null, agreementType),
      afterData,
    );

    await this.auditLogService.create({
      userId: operatorId,
      userRole: UserRole.PLATFORM,
      action: 'PLATFORM_AGREEMENT_AUDIT_SUBMIT',
      module: 'agreement',
      targetId: audit.id,
      targetType: agreementType,
      beforeData: before ? JSON.stringify(this.toResponse(before, agreementType)) : undefined,
      afterData: JSON.stringify({
        auditId: audit.id,
        auditStatus: audit.status,
        autoAuditStatus: audit.autoAuditStatus,
        agreementType,
      }),
      remark: `提交${DEFAULT_AGREEMENTS[agreementType].title}审核`,
    });

    const applied = audit.status === 'APPROVED';
    return {
      ...afterData,
      id: before?.id ?? null,
      auditId: audit.id,
      auditStatus: audit.status,
      autoAuditStatus: audit.autoAuditStatus,
      applied,
      message: applied ? '协议文案已通过审核并生效' : '协议文案已提交审核，审核通过后生效',
    };
  }

  private normalizeType(type: string): AgreementType {
    const normalized = String(type || '').toUpperCase();
    if (!AGREEMENT_TYPES.includes(normalized as AgreementType)) {
      throw new BadRequestException('协议类型无效');
    }
    return normalized as AgreementType;
  }

  private toResponse(record: any, type: AgreementType) {
    const fallback = DEFAULT_AGREEMENTS[type];
    return {
      id: record?.id ?? null,
      type,
      title: record?.title || fallback.title,
      content: record?.content || fallback.content,
      version: record?.version || fallback.version,
      status: record?.status ?? 1,
      updatedBy: record?.updatedBy ?? null,
      createdAt: record?.createdAt ?? null,
      updatedAt: record?.updatedAt ?? null,
      isDefault: !record,
    };
  }
}
