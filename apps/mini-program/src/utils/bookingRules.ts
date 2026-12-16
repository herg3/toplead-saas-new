export interface BookingRules {
  advanceBookingHours: number
  latestBookingHours: number
  dailyBookingLimit: number
  weeklyBookingLimit: number
  checkInAdvanceMinutes: number
  lateCheckInGraceMinutes: number
  allowCancel: boolean
  cancelDeadlineHours: number
  dailyCancelLimit: number
  enablePenalty: boolean
  penaltyAmount: number
  monthlyNoShowLimit: number
}

export const DEFAULT_BOOKING_RULES: BookingRules = {
  advanceBookingHours: 24,
  latestBookingHours: 2,
  dailyBookingLimit: 3,
  weeklyBookingLimit: 10,
  checkInAdvanceMinutes: 30,
  lateCheckInGraceMinutes: 30,
  allowCancel: true,
  cancelDeadlineHours: 2,
  dailyCancelLimit: 1,
  enablePenalty: true,
  penaltyAmount: 1,
  monthlyNoShowLimit: 3,
}

const toNumber = (value: unknown, fallback: number) => {
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}

export const normalizeBookingRules = (input: Partial<BookingRules> | null | undefined): BookingRules => ({
  advanceBookingHours: toNumber(input?.advanceBookingHours, DEFAULT_BOOKING_RULES.advanceBookingHours),
  latestBookingHours: toNumber(input?.latestBookingHours, DEFAULT_BOOKING_RULES.latestBookingHours),
  dailyBookingLimit: toNumber(input?.dailyBookingLimit, DEFAULT_BOOKING_RULES.dailyBookingLimit),
  weeklyBookingLimit: toNumber(input?.weeklyBookingLimit, DEFAULT_BOOKING_RULES.weeklyBookingLimit),
  checkInAdvanceMinutes: toNumber(input?.checkInAdvanceMinutes, DEFAULT_BOOKING_RULES.checkInAdvanceMinutes),
  lateCheckInGraceMinutes: toNumber(input?.lateCheckInGraceMinutes, DEFAULT_BOOKING_RULES.lateCheckInGraceMinutes),
  allowCancel: input?.allowCancel !== undefined ? !!input.allowCancel : DEFAULT_BOOKING_RULES.allowCancel,
  cancelDeadlineHours: toNumber(input?.cancelDeadlineHours, DEFAULT_BOOKING_RULES.cancelDeadlineHours),
  dailyCancelLimit: toNumber(input?.dailyCancelLimit, DEFAULT_BOOKING_RULES.dailyCancelLimit),
  enablePenalty: input?.enablePenalty !== undefined ? !!input.enablePenalty : DEFAULT_BOOKING_RULES.enablePenalty,
  penaltyAmount: toNumber(input?.penaltyAmount, DEFAULT_BOOKING_RULES.penaltyAmount),
  monthlyNoShowLimit: toNumber(input?.monthlyNoShowLimit, DEFAULT_BOOKING_RULES.monthlyNoShowLimit),
})

export const buildBookingPolicyText = (rules: BookingRules, isWaitlist = false) => {
  const segments: string[] = []

  if (isWaitlist) {
    segments.push('当前排课已满，提交后将进入候补队列。')
  }

  if (!rules.allowCancel) {
    segments.push('当前门店不支持用户自主取消预约，如需处理请联系门店。')
  } else if (rules.cancelDeadlineHours > 0) {
    segments.push(`开课前${rules.cancelDeadlineHours}小时外可取消，时限内不可取消。`)
  } else {
    segments.push('开课前均可自主取消预约。')
  }

  const checkInTexts: string[] = []
  if (rules.checkInAdvanceMinutes > 0) {
    checkInTexts.push(`开课前${rules.checkInAdvanceMinutes}分钟可签到`)
  } else {
    checkInTexts.push('需到开课时间后签到')
  }

  if (rules.lateCheckInGraceMinutes > 0) {
    checkInTexts.push(`开课后迟到${rules.lateCheckInGraceMinutes}分钟内仍可签到`)
  } else {
    checkInTexts.push('开课后不支持迟到签到')
  }

  segments.push(`${checkInTexts.join('，')}。`)

  if (rules.dailyCancelLimit > 0) {
    segments.push(`每日最多可取消${rules.dailyCancelLimit}次。`)
  }

  if (rules.enablePenalty && rules.penaltyAmount > 0) {
    segments.push(`爽约将扣除${rules.penaltyAmount}次课时。`)
  }

  if (rules.enablePenalty && rules.monthlyNoShowLimit > 0) {
    segments.push(`当月爽约达到${rules.monthlyNoShowLimit}次后将限制继续预约。`)
  }

  return segments.join('')
}

export const canUserCancelBooking = (
  courseStartTime: string,
  rules: BookingRules,
  status?: string,
) => {
  if (status === 'WAITLIST') {
    return true
  }

  if (!rules.allowCancel || !courseStartTime) {
    return false
  }

  if (rules.cancelDeadlineHours <= 0) {
    return true
  }

  const startTime = new Date(courseStartTime).getTime()
  if (Number.isNaN(startTime)) {
    return false
  }

  return startTime - Date.now() > rules.cancelDeadlineHours * 60 * 60 * 1000
}

export const loadPublicBookingRules = async (apiBase: string, tenantId: string) => {
  const res: any = await uni.request({
    url: `${apiBase}/api/settings/public/booking-rules`,
    method: 'GET',
    data: {
      tenantId: tenantId || '1',
      _t: Date.now(),
    },
  })

  if (res.statusCode === 200 && res.data) {
    return normalizeBookingRules(res.data)
  }

  return DEFAULT_BOOKING_RULES
}

