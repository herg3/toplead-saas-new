type ThemeLike = {
  coachLabel?: string | null
}

const DEFAULT_COACH_LABEL = '教练'
const LEGACY_LABEL_MAP: Record<string, string> = {
  教练: '教练',
  老师: '老师',
  疗养师: '疗养师',
  治疗师: '治疗师',
  导师: '导师',
  '鏁欑粌': '教练',
  '鑰佸笀': '老师',
  '鐤楀吇甯�': '疗养师',
  '鐤楀吇甯坾': '疗养师',
  '娌荤枟甯�': '治疗师',
  '娌荤枟甯坾': '治疗师',
  '瀵煎笀': '导师',
}

export function normalizeCoachLabel(value?: string | null): string {
  const label = String(value || '').trim()
  if (!label) {
    return DEFAULT_COACH_LABEL
  }

  return LEGACY_LABEL_MAP[label] || label
}

function readCachedCoachLabel(): string | null {
  try {
    const cached = uni.getStorageSync('themeConfig')
    if (!cached) {
      return null
    }

    const config = typeof cached === 'string' ? JSON.parse(cached) : cached
    const label = String(config?.coachLabel || '').trim()
    return label ? normalizeCoachLabel(label) : null
  } catch (error) {
    return null
  }
}

export function getCoachLabel(theme?: ThemeLike): string {
  const themeLabel = String(theme?.coachLabel || '').trim()
  const cachedLabel = readCachedCoachLabel()

  if (themeLabel) {
    const normalizedThemeLabel = normalizeCoachLabel(themeLabel)

    if (
      normalizedThemeLabel !== DEFAULT_COACH_LABEL ||
      !cachedLabel ||
      cachedLabel === DEFAULT_COACH_LABEL
    ) {
      return normalizedThemeLabel
    }

    return cachedLabel
  }

  if (cachedLabel) {
    return cachedLabel
  }

  return DEFAULT_COACH_LABEL
}

export function coachText(template: string, theme?: ThemeLike): string {
  return template.replace(/\{coach\}/g, getCoachLabel(theme))
}

export function formatCoachDisplayName(name?: string | null, theme?: ThemeLike): string {
  const raw = String(name || '').trim()
  const coachLabel = getCoachLabel(theme)

  if (!raw) {
    return coachLabel
  }

  const normalized = raw.replace(
    /(教练|老师|疗养师|治疗师|导师|鏁欑粌|鑰佸笀|鐤楀吇甯�|鐤楀吇甯坾|娌荤枟甯�|娌荤枟甯坾|瀵煎笀)$/u,
    '',
  )
  return `${normalized}${coachLabel}`
}
