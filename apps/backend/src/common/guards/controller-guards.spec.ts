import { GUARDS_METADATA } from '@nestjs/common/constants';
import { OwnerAuthGuard } from './owner-auth.guard';
import { CoachAuthGuard } from './coach-auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PlatformAuthGuard } from './platform-auth.guard';
import { CouponController } from '../../modules/coupon/coupon.controller';
import {
  CoachCustomerController,
  CoachSalesController,
  CustomerOwnerController,
  CustomerTagController,
} from '../../modules/customer/customer.controller';
import {
  CourseGroupEntitlementController,
  CourseGroupOwnerRuleController,
  CourseGroupOwnerSessionController,
  CourseGroupPlatformController,
  CourseGroupPublicController,
  CourseGroupUserController,
} from '../../modules/course-group/course-group.controller';
import {
  AgreementPublicController,
  PlatformAgreementController,
} from '../../modules/platform/agreement.controller';
import { PlatformDigitalAssetsController } from '../../modules/platform/digital-assets.controller';
import { TenantController } from '../../modules/platform/tenant.controller';
import { ThemeAuditController } from '../../modules/platform/theme-audit.controller';

function getClassGuards(target: Function): Function[] {
  return Reflect.getMetadata(GUARDS_METADATA, target) || [];
}

function getMethodGuards(target: Function, methodName: string): Function[] {
  const method = Object.getOwnPropertyDescriptor(target.prototype, methodName)?.value;
  return Reflect.getMetadata(GUARDS_METADATA, method) || [];
}

describe('controller guard metadata regression', () => {
  it.each([
    TenantController,
    ThemeAuditController,
    PlatformAgreementController,
    PlatformDigitalAssetsController,
    CourseGroupPlatformController,
  ])('keeps %p platform-only', (controller) => {
    expect(getClassGuards(controller)).toContain(PlatformAuthGuard);
  });

  it.each([
    CustomerOwnerController,
    CustomerTagController,
    CoachSalesController,
    CourseGroupOwnerRuleController,
    CourseGroupOwnerSessionController,
  ])('keeps %p owner-only', (controller) => {
    expect(getClassGuards(controller)).toContain(OwnerAuthGuard);
  });

  it('keeps coach customer workspace coach-only', () => {
    expect(getClassGuards(CoachCustomerController)).toContain(CoachAuthGuard);
  });

  it.each([
    'getPointStats',
    'getPointRewardRules',
    'updatePointRewardRule',
    'togglePointRewardRule',
    'getOwnerPointRecords',
    'getPointReports',
    'getOwnerPointRedeemItems',
    'createPointRedeemItem',
    'updatePointRedeemItem',
    'togglePointRedeemItem',
  ])('keeps coupon owner method %s owner-only', (methodName) => {
    expect(getMethodGuards(CouponController, methodName)).toContain(OwnerAuthGuard);
  });

  it.each([
    'getMyCoupons',
    'getMyPoints',
    'dailyCheckIn',
    'getMyPointTasks',
    'getMyPointRedeemItems',
    'getMyPointRedeemOrders',
    'redeemPointItem',
  ])('keeps coupon user method %s jwt-protected', (methodName) => {
    expect(getMethodGuards(CouponController, methodName)).toContain(JwtAuthGuard);
  });

  it.each([CourseGroupUserController, CourseGroupEntitlementController])(
    'keeps %p current-user endpoints jwt-protected',
    (controller) => {
      expect(getClassGuards(controller)).toContain(JwtAuthGuard);
    },
  );

  it('keeps public lookup controllers without class-level guards', () => {
    expect(getClassGuards(CourseGroupPublicController)).toEqual([]);
    expect(getClassGuards(AgreementPublicController)).toEqual([]);
  });
});
