<template>
  <view class="page" :style="pageStyle">
    <PageTopBar title="课程训练计划" fallback-url="/pages/coach/schedule/index" />

    <LoadingSpinner v-if="loading" text="加载计划中..." />
    <scroll-view v-else scroll-y class="page__scroll">
      <view class="page__inner">
        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <text class="page__label" :style="{ color: tc.textColor }">所属课程</text>
          <picker mode="selector" :range="courseNames" :value="selectedCourseIndex" @change="onCourseChange">
            <view class="page__picker" :style="{ background: tc.surfaceLowColor, color: tc.textColor }">
              {{ currentCourseName }}
            </view>
          </picker>
        </view>

        <view class="page__section" :style="{ background: tc.surfaceColor, borderColor: tc.outlineColor, boxShadow: tc.cardShadow }">
          <view class="page__section-head">
            <view>
              <text class="page__title" :style="{ color: tc.textColor }">模板库</text>
              <text class="page__hint" :style="{ color: tc.mutedColor }">可套用常用训练安排，也可把当前内容存成模板</text>
            </view>
            <ThemeButton type="default" size="small" plain :loading="templateLoading" @click="loadTemplates">刷新</ThemeButton>
          </view>

          <picker mode="selector" :range="templateNames" :value="selectedTemplateIndex" :disabled="!templates.length" @change="onTemplateChange">
            <view class="page__picker" :style="{ background: tc.surfaceLowColor, color: tc.textColor }">
              {{ currentTemplateName }}
            </view>
          </picker>

          <view class="page__template-actions">
            <ThemeButton type="primary" size="small" :disabled="!currentTemplate" :loading="applyingTemplate" @click="applyTemplate">
              套用模板
            </ThemeButton>
            <ThemeButton type="default" size="small" plain :loading="savingTemplate" @click="saveAsTemplate">
              存为模板
            </ThemeButton>
          </view>

          <text class="page__label" :style="{ color: tc.textColor }">计划标题</text>
          <input v-model="form.title" class="page__input" :style="{ background: tc.surfaceLowColor, color: tc.textColor }" placeholder="例如：巴西柔术基础攻防计划" />

          <text class="page__label" :style="{ color: tc.textColor }">训练目标</text>
          <textarea v-model="form.goal" class="page__textarea page__textarea--small" :style="{ background: tc.surfaceLowColor, color: tc.textColor }" placeholder="本阶段希望达成的能力目标" />

          <text class="page__label" :style="{ color: tc.textColor }">计划内容</text>
          <textarea v-model="form.content" class="page__textarea" :style="{ background: tc.surfaceLowColor, color: tc.textColor }" placeholder="训练动作、频次、重点和阶段安排" />

          <text class="page__label" :style="{ color: tc.textColor }">教练建议</text>
          <textarea v-model="form.coachNote" class="page__textarea page__textarea--small" :style="{ background: tc.surfaceLowColor, color: tc.textColor }" placeholder="补充注意事项，可选" />
        </view>
      </view>
    </scroll-view>

    <view class="page__footer" :style="{ background: tc.navBgColor }">
      <ThemeButton type="primary" size="large" block @click="savePlan">保存计划</ThemeButton>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import LoadingSpinner from '@/components/loading-spinner.vue'
import PageTopBar from '@/components/page-top-bar.vue'
import ThemeButton from '@/components/theme-button.vue'
import { getCoachCourses } from '@/services/coach-service'
import {
  createCoachTrainingPlanTemplate,
  createCoachTrainingPlan,
  getCoachTrainingPlanDetail,
  getCoachTrainingPlanTemplates,
  useCoachTrainingPlanTemplate,
  updateCoachTrainingPlan,
} from '@/services/training-plan-service'
import { coachPageGuard } from '@/utils/coach-auth'
import { usePageTheme } from '@/utils/page-theme'
import type { CoachCourse } from '@/types/coach'
import type { TrainingPlanTemplateItem } from '@/services/training-plan-service'

const { tc, pageStyle } = usePageTheme()

const loading = ref(false)
const planId = ref(0)
const initialCourseId = ref(0)
const courses = ref<CoachCourse[]>([])
const templates = ref<TrainingPlanTemplateItem[]>([])
const selectedCourseIndex = ref(0)
const selectedTemplateIndex = ref(0)
const templateLoading = ref(false)
const applyingTemplate = ref(false)
const savingTemplate = ref(false)
const form = reactive({
  title: '',
  goal: '',
  content: '',
  coachNote: '',
})

const courseOptions = computed(() => courses.value)
const courseNames = computed(() => courseOptions.value.map((item) => item.name))
const currentCourseName = computed(() => courseNames.value[selectedCourseIndex.value] || '请选择课程')
const selectedCourseId = computed(() => courseOptions.value[selectedCourseIndex.value]?.id || 0)
const templateNames = computed(() => templates.value.map((item) => `${item.title}${item.courseId ? '' : '（通用）'}`))
const currentTemplate = computed(() => templates.value[selectedTemplateIndex.value] || null)
const currentTemplateName = computed(() => templateNames.value[selectedTemplateIndex.value] || '暂无可用模板')

const onCourseChange = (event: any) => {
  selectedCourseIndex.value = Number(event.detail.value || 0)
  loadTemplates()
}

const onTemplateChange = (event: any) => {
  selectedTemplateIndex.value = Number(event.detail.value || 0)
}

const loadTemplates = async () => {
  if (!selectedCourseId.value) {
    templates.value = []
    selectedTemplateIndex.value = 0
    return
  }

  templateLoading.value = true
  try {
    const result = await getCoachTrainingPlanTemplates({
      courseId: selectedCourseId.value,
      page: 1,
      pageSize: 100,
      status: 'ACTIVE',
    })
    templates.value = result.items
    selectedTemplateIndex.value = 0
  } catch (error) {
    console.error('加载训练计划模板失败:', error)
    uni.showToast({ title: '模板加载失败', icon: 'none' })
  } finally {
    templateLoading.value = false
  }
}

const applyTemplate = async () => {
  if (!currentTemplate.value) {
    uni.showToast({ title: '请选择模板', icon: 'none' })
    return
  }

  applyingTemplate.value = true
  try {
    const template = await useCoachTrainingPlanTemplate(currentTemplate.value.id)
    form.title = template.title
    form.goal = template.goal
    form.content = template.content
    form.coachNote = template.coachNote
    uni.showToast({ title: '已套用模板', icon: 'success' })
    await loadTemplates()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '套用失败', icon: 'none' })
  } finally {
    applyingTemplate.value = false
  }
}

const saveAsTemplate = async () => {
  if (!form.title.trim() || !form.content.trim()) {
    uni.showToast({ title: '请先填写标题和内容', icon: 'none' })
    return
  }

  savingTemplate.value = true
  try {
    await createCoachTrainingPlanTemplate({
      courseId: selectedCourseId.value || undefined,
      title: form.title.trim(),
      goal: form.goal.trim(),
      content: form.content.trim(),
      coachNote: form.coachNote.trim(),
    })
    uni.showToast({ title: '模板已保存', icon: 'success' })
    await loadTemplates()
  } catch (error: any) {
    uni.showToast({ title: error?.message || '保存模板失败', icon: 'none' })
  } finally {
    savingTemplate.value = false
  }
}

const loadData = async () => {
  loading.value = true
  try {
    courses.value = await getCoachCourses()
    if (planId.value) {
      const plan = await getCoachTrainingPlanDetail(planId.value)
      form.title = plan.title
      form.goal = plan.goal
      form.content = plan.content
      form.coachNote = plan.coachNote
      const index = courseOptions.value.findIndex((item) => item.id === plan.courseId)
      selectedCourseIndex.value = index >= 0 ? index : 0
    } else if (initialCourseId.value) {
      const index = courseOptions.value.findIndex((item) => item.id === initialCourseId.value)
      selectedCourseIndex.value = index >= 0 ? index : 0
    }
    await loadTemplates()
  } catch (error) {
    console.error('加载训练计划编辑页失败:', error)
    uni.showToast({ title: '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

const savePlan = async () => {
  if (!selectedCourseId.value) {
    uni.showToast({ title: '请选择课程', icon: 'none' })
    return
  }
  if (!form.title.trim() || !form.content.trim()) {
    uni.showToast({ title: '请填写标题和计划内容', icon: 'none' })
    return
  }

  const payload = {
    courseId: selectedCourseId.value,
    title: form.title.trim(),
    goal: form.goal.trim(),
    content: form.content.trim(),
    coachNote: form.coachNote.trim(),
  }

  try {
    if (planId.value) {
      await updateCoachTrainingPlan(planId.value, payload)
    } else {
      await createCoachTrainingPlan(payload)
    }
    uni.showToast({ title: '已保存', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 600)
  } catch (error: any) {
    uni.showToast({ title: error?.message || '保存失败', icon: 'none' })
  }
}

onLoad((options: any) => {
  if (!coachPageGuard()) return
  planId.value = Number(options?.id || 0)
  initialCourseId.value = Number(options?.courseId || 0)
  loadData()
})
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
}

.page__scroll {
  height: 100vh;
}

.page__inner {
  padding: 24rpx 24rpx calc(190rpx + env(safe-area-inset-bottom));
}

.page__section {
  padding: 28rpx;
  border: 1rpx solid transparent;
  border-radius: 30rpx;
  margin-bottom: 20rpx;
}

.page__section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
  margin-bottom: 20rpx;
}

.page__title {
  display: block;
  font-size: 30rpx;
  font-weight: 900;
}

.page__hint {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.5;
}

.page__template-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 18rpx;
  flex-wrap: wrap;
}

.page__label {
  display: block;
  margin: 24rpx 0 12rpx;
  font-size: 26rpx;
  font-weight: 800;
}

.page__label:first-child {
  margin-top: 0;
}

.page__picker,
.page__input,
.page__textarea {
  box-sizing: border-box;
  width: 100%;
  border-radius: 20rpx;
  padding: 22rpx;
  font-size: 26rpx;
}

.page__input {
  height: 88rpx;
}

.page__textarea {
  min-height: 260rpx;
  line-height: 1.6;
}

.page__textarea--small {
  min-height: 150rpx;
}

.page__footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 20rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  z-index: 90;
}
</style>
