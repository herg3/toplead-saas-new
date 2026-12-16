<template>
  <div class="course-page">
    <div class="page-header">
      <h1 class="page-title">课程管理</h1>
      <el-button type="primary" @click="handleCreate">
        <el-icon><Plus /></el-icon>创建课程
      </el-button>
    </div>

    <div class="filter-card card">
      <el-form :model="queryParams" inline>
        <el-form-item label="课程类型">
          <el-select v-model="queryParams.type" placeholder="全部" clearable style="width: 120px">
            <el-option label="团课" value="GROUP" />
            <el-option label="私教" value="PRIVATE" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="queryParams.status" placeholder="全部" clearable style="width: 120px">
            <el-option label="上架" :value="1" />
            <el-option label="下架" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">查询</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="course-grid">
      <div v-for="course in tableData" :key="course.id" class="course-card card">
        <div class="course-cover">
          <img :src="getCoverImageUrl(course)" alt="" />
          <div class="course-type">
            <el-tag :type="course.type === 'GROUP' ? 'primary' : 'warning'" size="small">
              {{ course.type === 'GROUP' ? '团课' : '私教' }}
            </el-tag>
          </div>
        </div>
        <div class="course-info">
          <h3 class="course-name">{{ course.name }}</h3>
          <p class="course-desc">{{ course.description || '暂无描述' }}</p>
          <div class="course-meta">
            <span><el-icon><Clock /></el-icon>{{ course.duration }}分钟</span>
            <span><el-icon><User /></el-icon>{{ course.maxStudents || course.capacity }}人</span>
            <span class="course-price">￥{{ course.price }}</span>
          </div>
          <div class="course-coach">
            <el-avatar :size="24">{{ course.coach?.name?.charAt(0) || '-' }}</el-avatar>
            <span>{{ course.coach?.name || course.coachName || '未分配' }}</span>
          </div>
        </div>
        <div class="course-actions">
          <el-button type="primary" link @click="handleEdit(course)">编辑</el-button>
          <el-button type="primary" link @click="handleSchedule(course)">排课</el-button>
          <el-button
            :type="isCourseActive(course.status) ? 'danger' : 'success'"
            link
            @click="handleToggleStatus(course)"
          >
            {{ isCourseActive(course.status) ? '下架' : '上架' }}
          </el-button>
        </div>
      </div>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑课程' : '创建课程'" width="600px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="课程名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入课程名称" />
        </el-form-item>
        <el-form-item label="课程类型" prop="type">
          <el-radio-group v-model="form.type">
            <el-radio value="GROUP">团课</el-radio>
            <el-radio value="PRIVATE">私教</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="课程时长" prop="duration">
          <el-input-number v-model="form.duration" :min="15" :max="180" :step="15" />
          <span class="inline-tip">分钟</span>
        </el-form-item>
        <el-form-item label="容纳人数" prop="maxStudents">
          <el-input-number v-model="form.maxStudents" :min="1" :max="50" />
        </el-form-item>
        <el-form-item label="课程价格" prop="price">
          <el-input-number v-model="form.price" :min="0" :precision="2" />
        </el-form-item>
        <el-form-item label="授课教练">
          <el-select v-model="form.coachId" placeholder="请选择教练" style="width: 100%" clearable>
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="可授课教练">
          <el-select
            v-model="form.allowedCoachIds"
            placeholder="未配置时默认按原逻辑处理"
            style="width: 100%"
            multiple
            collapse-tags
            collapse-tags-tooltip
            clearable
          >
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="课程图片">
          <div class="cover-upload-area">
            <el-upload
              class="cover-uploader"
              :show-file-list="false"
              :auto-upload="false"
              accept="image/*"
              :on-change="handleCoverChange"
            >
              <div v-if="coverImagePreview" class="cover-preview">
                <img :src="coverImagePreview" alt="课程封面" />
                <div class="cover-overlay">
                  <span>点击更换</span>
                </div>
              </div>
              <div v-else class="cover-placeholder">
                <el-icon :size="32"><Plus /></el-icon>
                <span>上传课程封面</span>
                <span class="upload-tip">建议比例 16:9，不超过 5MB</span>
              </div>
            </el-upload>
          </div>
        </el-form-item>
        <el-form-item label="课程描述">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入课程描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="uploadLoading" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="scheduleDialogVisible" :title="scheduleDialogTitle" width="880px">
      <el-form ref="scheduleFormRef" :model="scheduleForm" :rules="scheduleRules" label-width="100px">
        <el-form-item label="课程名称">
          <el-input :value="currentCourse?.name" disabled />
        </el-form-item>
        <el-form-item label="排课方式">
          <el-radio-group v-model="scheduleMode">
            <el-radio-button label="single">单次排课</el-radio-button>
            <el-radio-button label="recurring">固定排课</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="授课教练" prop="coachId">
          <el-select v-model="scheduleForm.coachId" placeholder="请选择教练" style="width: 100%">
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="排课资源">
          <el-select v-model="scheduleForm.resourceId" placeholder="可选教室/场地" clearable style="width: 100%">
            <el-option
              v-for="resource in resourceList"
              :key="resource.id"
              :label="resource.name"
              :value="resource.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="scheduleMode === 'single'" label="上课日期">
          <el-date-picker v-model="scheduleForm.date" type="date" placeholder="选择日期" style="width: 100%" />
        </el-form-item>
        <el-form-item v-else label="日期范围">
          <el-date-picker
            v-model="scheduleForm.dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item v-if="scheduleMode === 'recurring'" label="重复星期">
          <el-checkbox-group v-model="scheduleForm.weekdays">
            <el-checkbox v-for="item in weekdayOptions" :key="item.value" :label="item.value">
              {{ item.label }}
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-form-item label="开始时间" prop="startTime">
          <el-time-select
            v-model="scheduleForm.startTime"
            start="06:00"
            step="00:30"
            end="22:00"
            placeholder="选择开始时间"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-input :value="scheduleEndTime" disabled />
        </el-form-item>
        <el-form-item label="上课地点" prop="location">
          <el-input v-model="scheduleForm.location" placeholder="如：1号训练室" />
        </el-form-item>
        <el-form-item label="最大人数">
          <el-input-number v-model="scheduleForm.maxStudents" :min="1" :max="50" />
        </el-form-item>
        <div class="schedule-hint">
          <div class="schedule-hint__title">排课说明</div>
          <div class="schedule-hint__text">
            单次排课会创建 1 节课程，固定排课会按照日期范围和星期批量生成。
          </div>
          <div class="schedule-hint__text">
            当前课程时长 {{ currentCourse?.duration || 0 }} 分钟，结束时间将自动按课程时长计算。
          </div>
          <div v-if="scheduleMode === 'recurring' && recurringPreview" class="schedule-hint__text">
            预计生成：{{ recurringPreview }}
          </div>
        </div>
      </el-form>
      <div class="schedule-list-panel">
        <div class="schedule-list-panel__header">
          <div>
            <div class="schedule-list-panel__title">未来 90 天已排课</div>
            <div class="schedule-list-panel__subtitle">用于查看、编辑和取消当前课程的排课实例</div>
          </div>
          <el-button link type="primary" @click="handleRefreshScheduleList">刷新</el-button>
        </div>
        <div v-if="scheduleSeriesSummaries.length || recurringScheduleCount || singleScheduleCount" class="schedule-series-overview">
          <div class="schedule-series-overview__stats">
            <div class="schedule-series-stat">
              <span class="schedule-series-stat__value">{{ scheduleSeriesSummaries.length }}</span>
              <span class="schedule-series-stat__label">固定系列</span>
            </div>
            <div class="schedule-series-stat">
              <span class="schedule-series-stat__value">{{ recurringScheduleCount }}</span>
              <span class="schedule-series-stat__label">系列课次</span>
            </div>
            <div class="schedule-series-stat">
              <span class="schedule-series-stat__value">{{ singleScheduleCount }}</span>
              <span class="schedule-series-stat__label">单次排课</span>
            </div>
          </div>
          <div class="schedule-series-overview__filters">
            <el-button size="small" :type="scheduleListViewMode === 'all' ? 'primary' : 'default'" @click="scheduleListViewMode = 'all'">
              全部实例
            </el-button>
            <el-button size="small" :type="scheduleListViewMode === 'series' ? 'primary' : 'default'" @click="scheduleListViewMode = 'series'">
              仅看固定系列
            </el-button>
            <el-button size="small" :type="scheduleListViewMode === 'single' ? 'primary' : 'default'" @click="scheduleListViewMode = 'single'">
              仅看单次排课
            </el-button>
          </div>
          <div v-if="scheduleSeriesSummaries.length" class="schedule-series-grid">
            <div
              v-for="series in scheduleSeriesSummaries"
              :key="series.seriesId"
              class="schedule-series-card"
            >
              <div class="schedule-series-card__header">
                <span class="schedule-series-card__title">固定系列 #{{ series.seriesId }}</span>
                <el-tag size="small" type="warning">{{ series.count }} 节</el-tag>
              </div>
              <div class="schedule-series-card__meta">{{ series.dateRange }}</div>
              <div class="schedule-series-card__meta">{{ series.weekdaysText }} · {{ series.timeText }}</div>
              <div class="schedule-series-card__meta">{{ series.coachesText }} · {{ series.locationsText }}</div>
            </div>
          </div>
        </div>
        <div v-loading="scheduleSeriesRuleLoading" class="schedule-rule-panel">
          <div class="schedule-rule-panel__header">
            <div>
              <div class="schedule-rule-panel__title">固定排课规则</div>
              <div class="schedule-rule-panel__subtitle">
                当前课程共有 {{ scheduleSeriesRuleList.length }} 条规则，累计 {{ scheduleRuleExceptionCount }} 条例外记录
              </div>
            </div>
          </div>
          <div v-if="scheduleSeriesRuleList.length" class="schedule-rule-list">
            <div
              v-for="rule in scheduleSeriesRuleList"
              :key="rule.id"
              class="schedule-rule-item"
            >
              <div class="schedule-rule-item__header">
                <div>
                  <div class="schedule-rule-item__title">
                    {{ rule.name || currentCourse?.name || `规则 #${rule.id}` }}
                  </div>
                  <div class="schedule-rule-item__meta">
                    {{ dayjs(rule.startDate).format('YYYY-MM-DD') }} 至 {{ dayjs(rule.endDate).format('YYYY-MM-DD') }}
                  </div>
                </div>
                <el-tag size="small" :type="getScheduleRuleStatusTagType(rule.status)">
                  {{ getScheduleRuleStatusText(rule.status) }}
                </el-tag>
              </div>
              <div class="schedule-rule-item__meta">
                {{ formatScheduleRuleWeekdays(rule.weekdays) }} ｜ {{ formatScheduleRuleTime(rule) }}
              </div>
              <div class="schedule-rule-item__meta">
                教练：{{ rule.coach?.name || '-' }} ｜ 地点：{{ rule.location || '未设置' }}
              </div>
              <div class="schedule-rule-item__meta">
                资源：{{ rule.resource?.name || '未设置' }} ｜ 例外：{{ rule._count?.exceptionRules || 0 }} 条
              </div>
              <div class="schedule-rule-item__actions">
                <el-button link type="primary" @click="handleEditScheduleRule(rule)">
                  编辑规则
                </el-button>
                <el-button
                  link
                  :type="rule.status === 'PAUSED' ? 'success' : 'warning'"
                  @click="handleToggleRuleStatus(rule)"
                >
                  {{ rule.status === 'PAUSED' ? '恢复规则' : '暂停规则' }}
                </el-button>
                <el-button link type="primary" @click="handleCreateRuleException(rule)">
                  新增例外
                </el-button>
                <el-button
                  v-if="rule._count?.exceptionRules"
                  link
                  type="primary"
                  @click="toggleRuleExceptions(rule.id)"
                >
                  {{ isRuleExceptionExpanded(rule.id) ? '收起例外' : '查看例外' }}
                </el-button>
              </div>
              <div
                v-if="isRuleExceptionExpanded(rule.id)"
                v-loading="scheduleExceptionLoadingMap[rule.id]"
                class="schedule-rule-exception-list"
              >
                <div
                  v-for="item in getRuleExceptionList(rule.id)"
                  :key="item.id"
                  class="schedule-rule-exception-item"
                >
                  <div class="schedule-rule-exception-item__title">
                    {{ dayjs(item.targetDate).format('YYYY-MM-DD') }} · {{ getScheduleExceptionActionText(item.actionType) }}
                  </div>
                  <div class="schedule-rule-exception-item__meta">
                    {{ formatRuleExceptionSummary(item) }}
                  </div>
                  <div class="schedule-rule-exception-item__actions">
                    <el-button link type="primary" @click="handleEditRuleException(rule, item)">
                      编辑
                    </el-button>
                    <el-button link type="danger" @click="handleRemoveRuleException(rule, item)">
                      撤销
                    </el-button>
                  </div>
                </div>
                <div v-if="!getRuleExceptionList(rule.id).length" class="schedule-rule-empty">
                  当前规则暂无例外记录
                </div>
              </div>
            </div>
          </div>
          <div v-else class="schedule-rule-empty">当前课程暂无固定排课规则</div>
        </div>
        <div v-loading="scheduleNotificationLoading" class="schedule-notification-panel">
          <div class="schedule-notification-panel__header">
            <div>
              <div class="schedule-notification-panel__title">最近通知任务</div>
              <div class="schedule-notification-panel__subtitle">展示当前课程因调课、停课、代课、候补递补产生的通知任务</div>
            </div>
          </div>
          <div v-if="scheduleNotificationList.length" class="schedule-notification-list">
            <div
              v-for="item in scheduleNotificationList"
              :key="item.id"
              class="schedule-notification-item"
            >
              <div class="schedule-notification-item__header">
                <div class="schedule-notification-item__title">
                  {{ getScheduleNotificationTypeText(item.notificationType) }}
                </div>
                <el-tag size="small" :type="getScheduleNotificationStatusTagType(item.status)">
                  {{ getScheduleNotificationStatusText(item.status) }}
                </el-tag>
              </div>
              <div class="schedule-notification-item__meta">
                目标用户：{{ getNotificationTargetUser(item) }}
              </div>
              <div class="schedule-notification-item__meta">
                关联排课：{{ formatNotificationScheduleText(item) }}
              </div>
              <div class="schedule-notification-item__meta">
                创建时间：{{ dayjs(item.createdAt).format('YYYY-MM-DD HH:mm') }}
              </div>
            </div>
          </div>
          <div v-else class="schedule-notification-empty">当前课程暂无通知任务</div>
        </div>
        <el-table v-loading="scheduleListLoading" :data="visibleScheduleList" size="small" empty-text="暂无排课">
          <el-table-column label="日期时间" min-width="180">
            <template #default="{ row }">
              <div class="schedule-cell-main">{{ formatScheduleDateTime(row.startTime) }}</div>
              <div class="schedule-cell-sub">{{ formatScheduleTime(row.startTime, row.endTime) }}</div>
            </template>
          </el-table-column>
          <el-table-column label="教练" min-width="110">
            <template #default="{ row }">
              {{ getScheduleCoachName(row) }}
            </template>
          </el-table-column>
          <el-table-column prop="location" label="地点" min-width="120" />
          <el-table-column label="资源" min-width="120">
            <template #default="{ row }">
              {{ getScheduleResourceName(row) || '-' }}
            </template>
          </el-table-column>
          <el-table-column label="预约情况" min-width="100">
            <template #default="{ row }">
              {{ row.bookedCount || 0 }}/{{ row.maxStudents || row.capacity || 0 }}
            </template>
          </el-table-column>
          <el-table-column label="系列" width="90">
            <template #default="{ row }">
              <el-tag v-if="row.seriesId" size="small" type="warning">固定排课</el-tag>
              <span v-else class="schedule-empty-text">单次</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="getScheduleStatusTagType(row.status)" size="small">
                {{ getScheduleStatusText(row.status) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="180" fixed="right">
            <template #default="{ row }">
              <el-button
                type="primary"
                link
                :disabled="!canEditSchedule(row)"
                @click="handleScheduleEdit(row)"
              >
                调课
              </el-button>
              <el-button
                type="warning"
                link
                :disabled="!canEditSchedule(row)"
                @click="handleScheduleSubstitute(row)"
              >
                代课
              </el-button>
              <el-button
                type="danger"
                link
                :disabled="!canCancelSchedule(row)"
                @click="handleScheduleCancel(row)"
              >
                停课
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <template #footer>
        <el-button @click="scheduleDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="scheduleSubmitting" @click="handleScheduleSubmit">
          {{ scheduleMode === 'single' ? '创建排课' : '批量创建' }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="scheduleEditDialogVisible" title="编辑排课" width="620px">
        <el-form
        ref="scheduleEditFormRef"
        :model="scheduleEditForm"
        :rules="scheduleEditRules"
        label-width="100px"
      >
        <el-form-item label="课程名称">
          <el-input :value="currentCourse?.name" disabled />
        </el-form-item>
        <el-form-item label="授课教练">
          <el-input :value="getScheduleCoachName(editingSchedule || ({} as Schedule))" disabled />
        </el-form-item>
        <el-form-item v-if="editingSchedule?.seriesId" label="修改范围">
          <el-radio-group v-model="scheduleEditForm.applyScope">
            <el-radio value="single">仅本次</el-radio>
            <el-radio value="future">本次及后续</el-radio>
            <el-radio value="series">整个系列</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="上课日期" prop="date">
          <el-date-picker
            v-model="scheduleEditForm.date"
            type="date"
            placeholder="选择日期"
            style="width: 100%"
            :disabled="scheduleEditForm.applyScope !== 'single' && !!editingSchedule?.seriesId"
          />
        </el-form-item>
        <el-form-item label="开始时间" prop="startTime">
          <el-time-select
            v-model="scheduleEditForm.startTime"
            start="06:00"
            step="00:30"
            end="22:00"
            placeholder="选择开始时间"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-input :value="scheduleEditEndTime" disabled />
        </el-form-item>
        <el-form-item label="排课资源">
          <el-select v-model="scheduleEditForm.resourceId" placeholder="可选教室/场地" clearable style="width: 100%">
            <el-option
              v-for="resource in resourceList"
              :key="resource.id"
              :label="resource.name"
              :value="resource.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="上课地点" prop="location">
          <el-input v-model="scheduleEditForm.location" placeholder="如：1号训练室" />
        </el-form-item>
        <el-form-item label="最大人数">
          <el-input-number v-model="scheduleEditForm.maxStudents" :min="1" :max="50" />
        </el-form-item>
        <el-form-item label="调课原因">
          <el-input
            v-model="scheduleEditForm.reason"
            type="textarea"
            :rows="3"
            placeholder="选填，记录本次调课说明"
          />
        </el-form-item>
        <div v-if="editingSchedule?.seriesId" class="schedule-scope-tip">
          选择“本次及后续”或“整个系列”时，会保留各节原有日期，仅统一调整时间、教练、地点和人数。
        </div>
      </el-form>
      <template #footer>
        <el-button @click="scheduleEditDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="scheduleEditSubmitting" @click="handleScheduleEditSubmit">
          保存调课
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="scheduleSubstituteDialogVisible" title="代课安排" width="560px">
      <el-form
        ref="scheduleSubstituteFormRef"
        :model="scheduleSubstituteForm"
        :rules="scheduleSubstituteRules"
        label-width="100px"
      >
        <el-form-item label="当前课程">
          <el-input :value="currentCourse?.name" disabled />
        </el-form-item>
        <el-form-item label="代课教练" prop="coachId">
          <el-select v-model="scheduleSubstituteForm.coachId" placeholder="请选择代课教练" style="width: 100%">
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="editingSchedule?.seriesId" label="修改范围">
          <el-radio-group v-model="scheduleSubstituteForm.applyScope">
            <el-radio value="single">仅本次</el-radio>
            <el-radio value="future">本次及后续</el-radio>
            <el-radio value="series">整个系列</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="代课原因">
          <el-input
            v-model="scheduleSubstituteForm.reason"
            type="textarea"
            :rows="3"
            placeholder="如：原教练请假、课程调整"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="scheduleSubstituteDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="scheduleSubstituteSubmitting" @click="handleScheduleSubstituteSubmit">
          保存代课
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="scheduleSuspendDialogVisible" title="停课处理" width="560px">
      <el-form
        ref="scheduleSuspendFormRef"
        :model="scheduleSuspendForm"
        :rules="scheduleSuspendRules"
        label-width="100px"
      >
        <el-form-item label="当前课程">
          <el-input :value="currentCourse?.name" disabled />
        </el-form-item>
        <el-form-item v-if="editingSchedule?.seriesId" label="停课范围">
          <el-radio-group v-model="scheduleSuspendForm.applyScope">
            <el-radio value="single">仅本次</el-radio>
            <el-radio value="future">本次及后续</el-radio>
            <el-radio value="series">整个系列</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="停课原因" prop="reason">
          <el-input
            v-model="scheduleSuspendForm.reason"
            type="textarea"
            :rows="3"
            placeholder="请输入停课原因"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="scheduleSuspendDialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="scheduleSuspendSubmitting" @click="handleScheduleSuspendSubmit">
          确认停课
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="scheduleRuleDialogVisible" title="编辑固定排课规则" width="560px">
      <el-form
        ref="scheduleRuleFormRef"
        :model="scheduleRuleForm"
        :rules="scheduleRuleRules"
        label-width="100px"
      >
        <el-form-item label="规则名称">
          <el-input v-model="scheduleRuleForm.name" placeholder="请输入规则名称" />
        </el-form-item>
        <el-form-item label="教练" prop="coachId">
          <el-select v-model="scheduleRuleForm.coachId" placeholder="请选择教练" style="width: 100%">
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="资源">
          <el-select v-model="scheduleRuleForm.resourceId" placeholder="可选资源" clearable style="width: 100%">
            <el-option v-for="resource in resourceList" :key="resource.id" :label="resource.name" :value="resource.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="地点">
          <el-input v-model="scheduleRuleForm.location" placeholder="请输入地点" />
        </el-form-item>
        <el-form-item label="人数">
          <el-input-number v-model="scheduleRuleForm.maxStudents" :min="1" :max="50" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="scheduleRuleDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleScheduleRuleSubmit">保存规则</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="scheduleExceptionDialogVisible" :title="exceptionDialogMode === 'edit' ? '编辑例外' : '新增例外'" width="620px">
      <el-form
        ref="scheduleExceptionFormRef"
        :model="scheduleExceptionForm"
        :rules="scheduleExceptionRules"
        label-width="100px"
      >
        <el-form-item label="目标日期" prop="targetDate">
          <el-date-picker v-model="scheduleExceptionForm.targetDate" type="date" placeholder="选择日期" style="width: 100%" />
        </el-form-item>
        <el-form-item label="例外类型" prop="actionType">
          <el-select v-model="scheduleExceptionForm.actionType" placeholder="请选择例外类型" style="width: 100%">
            <el-option label="停课" value="CANCEL" />
            <el-option label="调课" value="RESCHEDULE" />
            <el-option label="代课" value="SUBSTITUTE" />
            <el-option label="换资源" value="CHANGE_RESOURCE" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="scheduleExceptionForm.actionType === 'SUBSTITUTE'" label="新教练">
          <el-select v-model="scheduleExceptionForm.newCoachId" placeholder="请选择教练" style="width: 100%">
            <el-option v-for="coach in coachList" :key="coach.id" :label="coach.name" :value="coach.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="scheduleExceptionForm.actionType === 'CHANGE_RESOURCE'" label="新资源">
          <el-select v-model="scheduleExceptionForm.newResourceId" placeholder="请选择资源" style="width: 100%">
            <el-option v-for="resource in resourceList" :key="resource.id" :label="resource.name" :value="resource.id" />
          </el-select>
        </el-form-item>
        <template v-if="scheduleExceptionRequiresTime">
          <el-form-item label="开始时间">
            <el-time-select
              v-model="scheduleExceptionForm.startTime"
              start="06:00"
              step="00:30"
              end="22:00"
              placeholder="开始时间"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="结束时间">
            <el-time-select
              v-model="scheduleExceptionForm.endTime"
              start="06:30"
              step="00:30"
              end="23:00"
              placeholder="结束时间"
              style="width: 100%"
            />
          </el-form-item>
        </template>
        <el-form-item label="原因">
          <el-input v-model="scheduleExceptionForm.reason" type="textarea" :rows="3" placeholder="请输入例外原因" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="scheduleExceptionDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleScheduleExceptionSubmit">
          {{ exceptionDialogMode === 'edit' ? '保存修改' : '创建例外' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import dayjs from 'dayjs'
import type {
  Course,
  Coach,
  Schedule,
  ScheduleExceptionRule,
  ScheduleNotificationTask,
  ScheduleResource,
  ScheduleSeriesRule,
} from '@/types'
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type FormRules,
  type UploadFile,
  type UploadProps,
} from 'element-plus'
import {
  coachApi,
  courseApi,
  scheduleNotificationApi,
  scheduleResourceApi,
  scheduleSeriesRuleApi,
  settingsApi,
} from '@/api'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

type ScheduleMode = 'single' | 'recurring'
type ScheduleApplyScope = 'single' | 'future' | 'series'
type ScheduleListViewMode = 'all' | 'series' | 'single'
type ExceptionActionType = 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'CHANGE_RESOURCE'
type ExceptionDialogMode = 'create' | 'edit'

const loading = ref(false)
const uploadLoading = ref(false)
const scheduleSubmitting = ref(false)
const scheduleListLoading = ref(false)
const scheduleNotificationLoading = ref(false)
const scheduleSeriesRuleLoading = ref(false)
const scheduleEditSubmitting = ref(false)
const scheduleSubstituteSubmitting = ref(false)
const scheduleSuspendSubmitting = ref(false)
const scheduleListViewMode = ref<ScheduleListViewMode>('all')

const queryParams = reactive({
  type: '',
  status: undefined as number | undefined,
  page: 1,
  pageSize: 20,
})

const tableData = ref<Course[]>([])
const coachList = ref<Coach[]>([])
const resourceList = ref<ScheduleResource[]>([])
const coverImageUrls = reactive<Record<number, string>>({})

const dialogVisible = ref(false)
const scheduleDialogVisible = ref(false)
const scheduleEditDialogVisible = ref(false)
const scheduleSubstituteDialogVisible = ref(false)
const scheduleSuspendDialogVisible = ref(false)
const scheduleRuleDialogVisible = ref(false)
const scheduleExceptionDialogVisible = ref(false)
const isEdit = ref(false)
const scheduleMode = ref<ScheduleMode>('single')
const exceptionDialogMode = ref<ExceptionDialogMode>('create')

const formRef = ref<FormInstance>()
const scheduleFormRef = ref<FormInstance>()
const scheduleEditFormRef = ref<FormInstance>()
const scheduleSubstituteFormRef = ref<FormInstance>()
const scheduleSuspendFormRef = ref<FormInstance>()
const scheduleRuleFormRef = ref<FormInstance>()
const scheduleExceptionFormRef = ref<FormInstance>()
const currentCourse = ref<Course | null>(null)
const editingSchedule = ref<Schedule | null>(null)
const editingRule = ref<ScheduleSeriesRule | null>(null)
const editingException = ref<ScheduleExceptionRule | null>(null)

const form = reactive({
  id: 0,
  name: '',
  type: 'GROUP' as 'GROUP' | 'PRIVATE',
  duration: 60,
  maxStudents: 10,
  price: 0,
  coachId: null as number | null,
  description: '',
  difficulty: 1,
  coverImage: '',
  allowedCoachIds: [] as number[],
})

const scheduleForm = reactive({
  coachId: null as number | null,
  resourceId: null as number | null,
  date: new Date(),
  dateRange: [] as Date[],
  weekdays: [] as number[],
  startTime: '09:00',
  location: '1号训练室',
  maxStudents: 10,
})

const scheduleList = ref<Schedule[]>([])
const scheduleNotificationList = ref<ScheduleNotificationTask[]>([])
const scheduleSeriesRuleList = ref<ScheduleSeriesRule[]>([])
const scheduleExceptionMap = ref<Record<number, ScheduleExceptionRule[]>>({})
const scheduleExceptionLoadingMap = ref<Record<number, boolean>>({})

const scheduleEditForm = reactive({
  id: 0,
  coachId: null as number | null,
  resourceId: null as number | null,
  date: new Date(),
  startTime: '09:00',
  location: '1号训练室',
  maxStudents: 10,
  applyScope: 'single' as ScheduleApplyScope,
  reason: '',
})

const scheduleSubstituteForm = reactive({
  coachId: null as number | null,
  applyScope: 'single' as ScheduleApplyScope,
  reason: '',
})

const scheduleSuspendForm = reactive({
  applyScope: 'single' as ScheduleApplyScope,
  reason: '',
})

const scheduleRuleForm = reactive({
  id: 0,
  name: '',
  coachId: null as number | null,
  resourceId: null as number | null,
  location: '',
  maxStudents: 10,
})

const scheduleExceptionForm = reactive({
  id: 0,
  seriesRuleId: 0,
  scheduleId: null as number | null,
  targetDate: new Date(),
  actionType: 'CANCEL' as ExceptionActionType,
  newCoachId: null as number | null,
  newResourceId: null as number | null,
  startTime: '',
  endTime: '',
  reason: '',
})

const weekdayOptions = [
  { label: '周一', value: 1 },
  { label: '周二', value: 2 },
  { label: '周三', value: 3 },
  { label: '周四', value: 4 },
  { label: '周五', value: 5 },
  { label: '周六', value: 6 },
  { label: '周日', value: 0 },
]

const coverImageFile = ref<File | null>(null)
const coverImagePreview = ref('')

const rules: FormRules = {
  name: [{ required: true, message: '请输入课程名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择课程类型', trigger: 'change' }],
  duration: [{ required: true, message: '请设置课程时长', trigger: 'blur' }],
  maxStudents: [{ required: true, message: '请设置容纳人数', trigger: 'blur' }],
}

const scheduleRules: FormRules = {
  coachId: [{ required: true, message: '请选择教练', trigger: 'change' }],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  location: [{ required: true, message: '请输入上课地点', trigger: 'blur' }],
}

const scheduleEditRules: FormRules = {
  date: [{ required: true, message: '请选择上课日期', trigger: 'change' }],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  location: [{ required: true, message: '请输入上课地点', trigger: 'blur' }],
}

const scheduleSubstituteRules: FormRules = {
  coachId: [{ required: true, message: '请选择代课教练', trigger: 'change' }],
}

const scheduleSuspendRules: FormRules = {
  reason: [{ required: true, message: '请输入停课原因', trigger: 'blur' }],
}

const scheduleRuleRules: FormRules = {
  coachId: [{ required: true, message: '请选择教练', trigger: 'change' }],
}

const scheduleExceptionRules: FormRules = {
  targetDate: [{ required: true, message: '请选择目标日期', trigger: 'change' }],
  actionType: [{ required: true, message: '请选择例外类型', trigger: 'change' }],
}

const scheduleDialogTitle = computed(() =>
  scheduleMode.value === 'single' ? '创建单次排课' : '创建固定排课'
)

const scheduleEndTime = computed(() => {
  const duration = Number(currentCourse.value?.duration || 0)
  return duration ? addMinutesToTime(scheduleForm.startTime, duration) : ''
})

const scheduleEditEndTime = computed(() => {
  const duration = Number(currentCourse.value?.duration || 0)
  return duration ? addMinutesToTime(scheduleEditForm.startTime, duration) : ''
})

const scheduleExceptionRequiresTime = computed(() => (
  scheduleExceptionForm.actionType === 'RESCHEDULE'
))

const recurringPreview = computed(() => {
  if (scheduleMode.value !== 'recurring') return ''
  const dates = generateRecurringDates(scheduleForm.dateRange, scheduleForm.weekdays)
  if (!dates.length) return ''
  if (dates.length <= 4) return dates.join('、')
  return `${dates.slice(0, 4).join('、')} 等 ${dates.length} 天`
})

const activeScheduleList = computed(() => (
  scheduleList.value.filter((item) => item.status !== 'CANCELLED')
))

const recurringScheduleCount = computed(() => (
  activeScheduleList.value.filter((item) => !!item.seriesId).length
))

const singleScheduleCount = computed(() => (
  activeScheduleList.value.filter((item) => !item.seriesId).length
))

const scheduleRuleExceptionCount = computed(() => (
  scheduleSeriesRuleList.value.reduce((sum, item) => sum + Number(item._count?.exceptionRules || 0), 0)
))

const visibleScheduleList = computed(() => {
  if (scheduleListViewMode.value === 'series') {
    return activeScheduleList.value.filter((item) => !!item.seriesId)
  }
  if (scheduleListViewMode.value === 'single') {
    return activeScheduleList.value.filter((item) => !item.seriesId)
  }
  return activeScheduleList.value
})

/*
const scheduleSeriesSummaries = computed(() => {
  const groups = new Map<number, Schedule[]>()

  activeScheduleList.value.forEach((item) => {
    if (!item.seriesId) return
    const list = groups.get(item.seriesId) || []
    list.push(item)
    groups.set(item.seriesId, list)
  })

  return Array.from(groups.entries())
    .map(([seriesId, items]) => {
      const sorted = [...items].sort((a, b) => dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf())
      const weekdayText = Array.from(new Set(
        sorted.map((item) => weekdayOptions.find((option) => option.value === dayjs(item.startTime).day())?.label || '')
      )).filter(Boolean).join('、')
      const timeText = Array.from(new Set(
        sorted.map((item) => formatScheduleTime(item.startTime, item.endTime))
      )).join(' / ')
      const coachesText = Array.from(new Set(
        sorted.map((item) => getScheduleCoachName(item))
      )).filter(Boolean).join('、')
      const locationsText = Array.from(new Set(
        sorted.map((item) => item.location || '未设置地点')
      )).filter(Boolean).join('、')

      return {
        seriesId,
        count: sorted.length,
        dateRange: `${dayjs(sorted[0].startTime).format('MM-DD')} 至 ${dayjs(sorted[sorted.length - 1].startTime).format('MM-DD')}`,
        weekdaysText: weekdayText || '未设置重复日',
        timeText: timeText || '--',
        coachesText: coachesText || '未分配教练',
        locationsText,
      }
    })
    .sort((a, b) => a.seriesId - b.seriesId)
})

*/

const scheduleSeriesSummaries = computed(() => {
  const groups = new Map<number, Schedule[]>()

  activeScheduleList.value.forEach((item) => {
    if (!item.seriesId) return
    const list = groups.get(item.seriesId) || []
    list.push(item)
    groups.set(item.seriesId, list)
  })

  return Array.from(groups.entries())
    .map(([seriesId, items]) => {
      const sorted = [...items].sort((a, b) => dayjs(a.startTime).valueOf() - dayjs(b.startTime).valueOf())
      const weekdayText = Array.from(new Set(
        sorted.map((item) => weekdayOptions.find((option) => option.value === dayjs(item.startTime).day())?.label || '')
      )).filter(Boolean).join('、')
      const timeText = Array.from(new Set(
        sorted.map((item) => formatScheduleTime(item.startTime, item.endTime))
      )).join(' / ')
      const coachesText = Array.from(new Set(
        sorted.map((item) => getScheduleCoachName(item))
      )).filter(Boolean).join('、')
      const locationsText = Array.from(new Set(
        sorted.map((item) => item.location || '未设置地点')
      )).filter(Boolean).join('、')

      return {
        seriesId,
        count: sorted.length,
        dateRange: `${dayjs(sorted[0].startTime).format('MM-DD')} 至 ${dayjs(sorted[sorted.length - 1].startTime).format('MM-DD')}`,
        weekdaysText: weekdayText || '未设置重复日',
        timeText: timeText || '--',
        coachesText: coachesText || '未分配教练',
        locationsText,
      }
    })
    .sort((a, b) => a.seriesId - b.seriesId)
})

const getCoverImageUrl = (course: Course): string => {
  return coverImageUrls[course.id] || resolvePublicAssetUrl(course.coverImage, '/placeholder-course.png')
}

const resolveCourseCoverUrls = async (courses: Course[]) => {
  await Promise.all(
    courses.map(async (course) => {
      try {
        coverImageUrls[course.id] = await resolveSignedUploadUrl(course.coverImage, '/placeholder-course.png')
      } catch (error) {
        coverImageUrls[course.id] = resolvePublicAssetUrl(course.coverImage, '/placeholder-course.png')
      }
    })
  )
}

const handleCoverChange: UploadProps['onChange'] = (uploadFile: UploadFile) => {
  if (!uploadFile.raw) return

  const file = uploadFile.raw
  const isImage = file.type.startsWith('image/')
  const isLt5M = file.size / 1024 / 1024 < 5

  if (!isImage) {
    ElMessage.error('只能上传图片文件')
    return
  }

  if (!isLt5M) {
    ElMessage.error('图片大小不能超过 5MB')
    return
  }

  coverImageFile.value = file
  coverImagePreview.value = URL.createObjectURL(file)
}

const loadData = async () => {
  loading.value = true
  try {
    const params: Record<string, unknown> = {
      page: queryParams.page,
      pageSize: queryParams.pageSize,
    }
    if (queryParams.type) params.type = queryParams.type
    if (queryParams.status !== undefined) params.status = queryParams.status

    const res = await courseApi.getList(params as any)
    tableData.value = res.list || (res as any)
    await resolveCourseCoverUrls(tableData.value)
  } catch (error) {
    console.error('加载课程失败:', error)
    ElMessage.error('加载课程失败')
  } finally {
    loading.value = false
  }
}

const loadCoaches = async () => {
  try {
    const res = await coachApi.getList({ page: 1, pageSize: 100 })
    coachList.value = res.list || (res as any)
  } catch (error) {
    console.error('加载教练失败:', error)
  }
}

const loadResources = async () => {
  try {
    const res = await scheduleResourceApi.getList({ page: 1, pageSize: 100, status: 1 })
    resourceList.value = res.list || []
  } catch (error) {
    console.error('加载排课资源失败:', error)
  }
}

const loadScheduleList = async (courseId?: number) => {
  if (!courseId) {
    scheduleList.value = []
    return
  }

  scheduleListLoading.value = true
  try {
    const res = await courseApi.getSchedules({
      courseId,
      startDate: dayjs().format('YYYY-MM-DD'),
      endDate: dayjs().add(90, 'day').format('YYYY-MM-DD'),
      page: 1,
      pageSize: 100,
    })
    scheduleList.value = res.list || []
  } catch (error) {
    console.error('加载排课列表失败:', error)
    ElMessage.error('加载排课列表失败')
  } finally {
    scheduleListLoading.value = false
  }
}

const loadScheduleNotifications = async (courseId?: number) => {
  if (!courseId) {
    scheduleNotificationList.value = []
    return
  }

  scheduleNotificationLoading.value = true
  try {
    const res = await scheduleNotificationApi.getList({
      courseId,
      page: 1,
      pageSize: 8,
    })
    scheduleNotificationList.value = res.list || []
  } catch (error) {
    console.error('加载通知任务失败:', error)
  } finally {
    scheduleNotificationLoading.value = false
  }
}

const loadScheduleSeriesRules = async (courseId?: number) => {
  if (!courseId) {
    scheduleSeriesRuleList.value = []
    scheduleExceptionMap.value = {}
    scheduleExceptionLoadingMap.value = {}
    return
  }

  scheduleSeriesRuleLoading.value = true
  try {
    const res = await scheduleSeriesRuleApi.getList({
      courseId,
      page: 1,
      pageSize: 12,
    })
    scheduleSeriesRuleList.value = res.list || []
  } catch (error) {
    console.error('加载固定排课规则失败:', error)
  } finally {
    scheduleSeriesRuleLoading.value = false
  }
}

const toggleRuleExceptions = async (ruleId: number, force = false) => {
  const current = scheduleExceptionMap.value[ruleId]
  if (current && !force) {
    const nextMap = { ...scheduleExceptionMap.value }
    delete nextMap[ruleId]
    scheduleExceptionMap.value = {
      ...nextMap,
    }
    return
  }

  scheduleExceptionLoadingMap.value = {
    ...scheduleExceptionLoadingMap.value,
    [ruleId]: true,
  }
  try {
    const list = await scheduleSeriesRuleApi.getExceptions(ruleId)
    scheduleExceptionMap.value = {
      ...scheduleExceptionMap.value,
      [ruleId]: list || [],
    }
  } catch (error) {
    console.error('加载排课例外失败:', error)
  } finally {
    scheduleExceptionLoadingMap.value = {
      ...scheduleExceptionLoadingMap.value,
      [ruleId]: false,
    }
  }
}

const resetScheduleRuleForm = (rule: ScheduleSeriesRule) => {
  editingRule.value = rule
  scheduleRuleForm.id = rule.id
  scheduleRuleForm.name = rule.name || currentCourse.value?.name || ''
  scheduleRuleForm.coachId = rule.coachId ? Number(rule.coachId) : null
  scheduleRuleForm.resourceId = rule.resourceId ? Number(rule.resourceId) : null
  scheduleRuleForm.location = rule.location || ''
  scheduleRuleForm.maxStudents = Number(rule.maxStudents || 10)
}

const resetScheduleExceptionForm = (rule: ScheduleSeriesRule, exception?: ScheduleExceptionRule) => {
  exceptionDialogMode.value = exception ? 'edit' : 'create'
  editingRule.value = rule
  editingException.value = exception || null
  scheduleExceptionForm.id = exception?.id || 0
  scheduleExceptionForm.seriesRuleId = rule.id
  scheduleExceptionForm.scheduleId = exception?.scheduleId ? Number(exception.scheduleId) : null
  scheduleExceptionForm.targetDate = normalizeDate(exception?.targetDate || rule.startDate) || new Date()
  scheduleExceptionForm.actionType = (exception?.actionType || 'CANCEL') as ExceptionActionType
  scheduleExceptionForm.newCoachId = exception?.newCoachId ? Number(exception.newCoachId) : null
  scheduleExceptionForm.newResourceId = exception?.newResourceId ? Number(exception.newResourceId) : null
  scheduleExceptionForm.startTime = exception?.newStartTime ? dayjs(exception.newStartTime).format('HH:mm') : rule.startTime
  scheduleExceptionForm.endTime = exception?.newEndTime ? dayjs(exception.newEndTime).format('HH:mm') : rule.endTime
  scheduleExceptionForm.reason = exception?.reason || ''
}

const handleEditScheduleRule = (rule: ScheduleSeriesRule) => {
  resetScheduleRuleForm(rule)
  scheduleRuleDialogVisible.value = true
}

const handleCreateRuleException = async (rule: ScheduleSeriesRule) => {
  if (!isRuleExceptionExpanded(rule.id)) {
    await toggleRuleExceptions(rule.id)
  }
  resetScheduleExceptionForm(rule)
  scheduleExceptionDialogVisible.value = true
}

const handleEditRuleException = (rule: ScheduleSeriesRule, exception: ScheduleExceptionRule) => {
  resetScheduleExceptionForm(rule, exception)
  scheduleExceptionDialogVisible.value = true
}

const handleToggleRuleStatus = async (rule: ScheduleSeriesRule) => {
  const action = rule.status === 'PAUSED' ? '恢复' : '暂停'
  await ElMessageBox.confirm(`确认${action}该固定排课规则吗？`, '提示', { type: 'warning' })

  try {
    if (rule.status === 'PAUSED') {
      await scheduleSeriesRuleApi.resume(rule.id)
    } else {
      await scheduleSeriesRuleApi.pause(rule.id)
    }
    ElMessage.success(`${action}成功`)
    await loadScheduleSeriesRules(currentCourse.value?.id)
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || `${action}失败`)
  }
}

const handleScheduleRuleSubmit = async () => {
  const valid = await scheduleRuleFormRef.value?.validate().catch(() => false)
  if (!valid || !editingRule.value) return

  try {
    await scheduleSeriesRuleApi.update(editingRule.value.id, {
      name: scheduleRuleForm.name,
      coachId: scheduleRuleForm.coachId || undefined,
      resourceId: scheduleRuleForm.resourceId || undefined,
      location: scheduleRuleForm.location,
      maxStudents: scheduleRuleForm.maxStudents,
    })
    scheduleRuleDialogVisible.value = false
    ElMessage.success('规则更新成功')
    await Promise.all([
      loadScheduleSeriesRules(currentCourse.value?.id),
      loadScheduleList(currentCourse.value?.id),
    ])
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '规则更新失败')
  }
}

const handleScheduleExceptionSubmit = async () => {
  const valid = await scheduleExceptionFormRef.value?.validate().catch(() => false)
  if (!valid || !editingRule.value) return

  const targetDate = formatDateValue(scheduleExceptionForm.targetDate)
  if (!targetDate) {
    ElMessage.error('请选择目标日期')
    return
  }

  const payload = {
    seriesRuleId: editingRule.value.id,
    scheduleId: scheduleExceptionForm.scheduleId || undefined,
    targetDate,
    actionType: scheduleExceptionForm.actionType,
    newCoachId: scheduleExceptionForm.newCoachId || undefined,
    newResourceId: scheduleExceptionForm.newResourceId || undefined,
    newStartTime: scheduleExceptionRequiresTime.value
      ? buildLocalDateTime(targetDate, scheduleExceptionForm.startTime)
      : undefined,
    newEndTime: scheduleExceptionRequiresTime.value
      ? buildLocalDateTime(targetDate, scheduleExceptionForm.endTime)
      : undefined,
    reason: scheduleExceptionForm.reason || undefined,
  } as const

  try {
    if (exceptionDialogMode.value === 'edit' && editingException.value) {
      await scheduleSeriesRuleApi.updateException(editingException.value.id, {
        actionType: payload.actionType,
        newCoachId: payload.newCoachId,
        newResourceId: payload.newResourceId,
        newStartTime: payload.newStartTime,
        newEndTime: payload.newEndTime,
        reason: payload.reason,
      })
    } else {
      await scheduleSeriesRuleApi.createException(payload)
    }
    scheduleExceptionDialogVisible.value = false
    ElMessage.success(exceptionDialogMode.value === 'edit' ? '例外更新成功' : '例外创建成功')
    await loadScheduleSeriesRules(currentCourse.value?.id)
    await toggleRuleExceptions(editingRule.value.id, true)
    await Promise.all([
      loadScheduleList(currentCourse.value?.id),
      loadScheduleNotifications(currentCourse.value?.id),
    ])
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '例外保存失败')
  }
}

const handleRemoveRuleException = async (rule: ScheduleSeriesRule, exception: ScheduleExceptionRule) => {
  await ElMessageBox.confirm('确认撤销该例外并恢复基线排课吗？', '提示', { type: 'warning' })

  try {
    await scheduleSeriesRuleApi.removeException(exception.id)
    ElMessage.success('例外已撤销')
    await loadScheduleSeriesRules(currentCourse.value?.id)
    await toggleRuleExceptions(rule.id, true)
    await Promise.all([
      loadScheduleList(currentCourse.value?.id),
      loadScheduleNotifications(currentCourse.value?.id),
    ])
  } catch (error: any) {
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '撤销例外失败')
  }
}

const handleRefreshScheduleList = async () => {
  const courseId = currentCourse.value?.id
  await Promise.all([
    loadScheduleList(courseId),
    loadScheduleNotifications(courseId),
    loadScheduleSeriesRules(courseId),
  ])
}

const resetEditorForm = () => {
  Object.assign(form, {
    id: 0,
    name: '',
    type: 'GROUP',
    duration: 60,
    maxStudents: 10,
    price: 0,
    coachId: null,
    description: '',
    difficulty: 1,
    coverImage: '',
    allowedCoachIds: [],
  })
  coverImageFile.value = null
  coverImagePreview.value = ''
}

const handleCreate = () => {
  isEdit.value = false
  resetEditorForm()
  dialogVisible.value = true
}

const handleEdit = (course: Course) => {
  isEdit.value = true
  Object.assign(form, {
    id: course.id,
    name: course.name,
    type: course.type,
    duration: Number(course.duration) || 60,
    maxStudents: Number(course.maxStudents || course.capacity) || 10,
    price: Number(course.price) || 0,
    coachId: course.coachId ? Number(course.coachId) : null,
    description: course.description,
    difficulty: Number(course.difficulty) || 1,
    coverImage: course.coverImage || '',
    allowedCoachIds: Array.isArray(course.allowedCoachIds) ? course.allowedCoachIds.map((id) => Number(id)) : [],
  })
  coverImageFile.value = null
  coverImagePreview.value = coverImageUrls[course.id] || resolvePublicAssetUrl(course.coverImage, '')
  dialogVisible.value = true
}

const resetScheduleForm = (course: Course) => {
  scheduleMode.value = 'single'
  scheduleForm.coachId = course.coachId ? Number(course.coachId) : (coachList.value[0]?.id ?? null)
  scheduleForm.resourceId = null
  scheduleForm.date = new Date()
  scheduleForm.dateRange = []
  scheduleForm.weekdays = []
  scheduleForm.startTime = '09:00'
  scheduleForm.location = course.location || '1号训练室'
  scheduleForm.maxStudents = Number(course.maxStudents || course.capacity) || 10
}

const resetScheduleEditForm = (schedule: Schedule) => {
  scheduleEditForm.id = schedule.id
  scheduleEditForm.coachId = schedule.coachId ? Number(schedule.coachId) : null
  scheduleEditForm.resourceId = schedule.resourceId ? Number(schedule.resourceId) : null
  scheduleEditForm.date = normalizeDate(schedule.startTime) || new Date()
  scheduleEditForm.startTime = dayjs(schedule.startTime).format('HH:mm')
  scheduleEditForm.location = schedule.location || currentCourse.value?.location || '1号训练室'
  scheduleEditForm.maxStudents = Number(schedule.maxStudents || schedule.capacity) || 10
  scheduleEditForm.applyScope = 'single'
  scheduleEditForm.reason = ''
}

const resetScheduleSubstituteForm = (schedule: Schedule) => {
  scheduleSubstituteForm.coachId = schedule.coachId ? Number(schedule.coachId) : null
  scheduleSubstituteForm.applyScope = 'single'
  scheduleSubstituteForm.reason = ''
}

const resetScheduleSuspendForm = () => {
  scheduleSuspendForm.applyScope = 'single'
  scheduleSuspendForm.reason = ''
}

const handleSchedule = (course: Course) => {
  currentCourse.value = course
  scheduleListViewMode.value = 'all'
  resetScheduleForm(course)
  scheduleDialogVisible.value = true
  loadScheduleList(course.id)
  loadScheduleNotifications(course.id)
  loadScheduleSeriesRules(course.id)
}

const formatScheduleDateTime = (value: string) => dayjs(value).format('YYYY-MM-DD HH:mm')

const formatScheduleTime = (startTime: string, endTime: string) => {
  return `${dayjs(startTime).format('HH:mm')} - ${dayjs(endTime).format('HH:mm')}`
}

const getScheduleCoachName = (schedule: Schedule) => {
  return schedule.coach?.name || schedule.coachName || '-'
}

const getScheduleResourceName = (schedule: Schedule) => {
  return schedule.resource?.name || schedule.resourceName || ''
}

const getScheduleNotificationTypeText = (value: string) => {
  const map: Record<string, string> = {
    RESCHEDULE_NOTICE: '调课通知',
    SUBSTITUTE_NOTICE: '代课通知',
    SUSPEND_NOTICE: '停课通知',
    WAITLIST_PROMOTED: '候补递补',
  }
  return map[value] || value
}

const getScheduleNotificationStatusTagType = (value: string) => {
  const map: Record<string, '' | 'success' | 'warning' | 'info' | 'danger'> = {
    PENDING: 'warning',
    READ: 'info',
    SUCCESS: 'success',
    FAILED: 'danger',
  }
  return map[value] || 'info'
}

const getScheduleNotificationStatusText = (value: string) => {
  const map: Record<string, string> = {
    PENDING: '待发送',
    READ: '已读',
    SUCCESS: '已送达',
    FAILED: '发送失败',
  }
  return map[value] || value
}

const formatNotificationScheduleText = (item: ScheduleNotificationTask) => {
  const startTime = item.schedule?.startTime
  const endTime = item.schedule?.endTime
  if (!startTime || !endTime) return '-'
  return `${dayjs(startTime).format('MM-DD HH:mm')} · ${formatScheduleTime(startTime, endTime)}`
}

const getNotificationTargetUser = (item: ScheduleNotificationTask) => {
  return item.user?.nickname || item.user?.phone || `用户 #${item.userId}`
}

const getScheduleRuleStatusTagType = (value: string) => {
  const map: Record<string, 'success' | 'info' | 'warning' | 'danger'> = {
    ACTIVE: 'success',
    PAUSED: 'warning',
    ENDED: 'info',
  }
  return map[value] || 'info'
}

const getScheduleRuleStatusText = (value: string) => {
  const map: Record<string, string> = {
    ACTIVE: '生效中',
    PAUSED: '已暂停',
    ENDED: '已结束',
  }
  return map[value] || value
}

const getScheduleExceptionActionText = (value: string) => {
  const map: Record<string, string> = {
    CANCEL: '停课',
    RESCHEDULE: '调课',
    SUBSTITUTE: '代课',
    CHANGE_RESOURCE: '换资源',
  }
  return map[value] || value
}

const formatScheduleRuleWeekdays = (value: string) => {
  if (!value) return '未设置'
  return value
    .split(',')
    .map((item) => Number(item))
    .map((day) => weekdayOptions.find((option) => option.value === day)?.label || '')
    .filter(Boolean)
    .join('、') || '未设置'
}

const formatScheduleRuleTime = (rule: ScheduleSeriesRule) => {
  return `${rule.startTime || '--'} - ${rule.endTime || '--'}`
}

const getRuleExceptionList = (ruleId: number) => {
  return scheduleExceptionMap.value[ruleId] || []
}

const isRuleExceptionExpanded = (ruleId: number) => {
  return ruleId in scheduleExceptionMap.value
}

const formatRuleExceptionSummary = (item: ScheduleExceptionRule) => {
  const pieces: string[] = []
  if (item.newStartTime && item.newEndTime) {
    pieces.push(`${dayjs(item.newStartTime).format('HH:mm')} - ${dayjs(item.newEndTime).format('HH:mm')}`)
  }
  if (item.newCoach?.name) {
    pieces.push(`教练：${item.newCoach.name}`)
  }
  if (item.newResource?.name) {
    pieces.push(`资源：${item.newResource.name}`)
  }
  if (item.reason) {
    pieces.push(`原因：${item.reason}`)
  }
  return pieces.join(' ｜ ') || '无附加说明'
}

const getScheduleStatusText = (status: string) => {
  switch (status) {
    case 'SCHEDULED':
      return '待上课'
    case 'IN_PROGRESS':
      return '进行中'
    case 'COMPLETED':
      return '已完成'
    case 'CANCELLED':
      return '已取消'
    default:
      return status || '-'
  }
}

const getScheduleStatusTagType = (status: string) => {
  switch (status) {
    case 'SCHEDULED':
      return 'primary'
    case 'IN_PROGRESS':
      return 'warning'
    case 'COMPLETED':
      return 'success'
    case 'CANCELLED':
      return 'info'
    default:
      return 'info'
  }
}

const canEditSchedule = (schedule: Schedule) => {
  return !['COMPLETED', 'CANCELLED'].includes(schedule.status)
}

const canCancelSchedule = (schedule: Schedule) => {
  return schedule.status === 'SCHEDULED'
}

const handleScheduleEdit = (schedule: Schedule) => {
  editingSchedule.value = schedule
  resetScheduleEditForm(schedule)
  scheduleEditDialogVisible.value = true
}

const handleScheduleSubstitute = (schedule: Schedule) => {
  editingSchedule.value = schedule
  resetScheduleSubstituteForm(schedule)
  scheduleSubstituteDialogVisible.value = true
}

const handleScheduleCancel = (schedule: Schedule) => {
  editingSchedule.value = schedule
  resetScheduleSuspendForm()
  scheduleSuspendDialogVisible.value = true
}

const getScopeLabel = (scope: string) => {
  const scopeMap: Record<string, string> = {
    single: '仅本次',
    future: '本次及后续',
    series: '整个系列',
  }
  return scopeMap[scope] || scope
}

const buildScopeValue = (seriesId?: number | null, scope?: ScheduleApplyScope) => {
  return seriesId ? (scope || 'single') : 'single'
}

const showScheduleScopeResult = async (action: string, result: { affected?: number; scope?: string; seriesId?: number | null }) => {
  const affected = result.affected || 0
  const scopeText = getScopeLabel(result.scope || 'single')
  const seriesText = result.seriesId ? `<br/>固定系列：#${result.seriesId}` : ''

  if (affected <= 1 && !result.seriesId) {
    ElMessage.success(`${action}已生效`)
    return
  }

  await ElMessageBox.alert(
    `${action}已生效，共影响 ${affected} 条排课实例。<br/>作用范围：${scopeText}${seriesText}`,
    `${action}结果`,
    { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' }
  )
}

const confirmScheduleChangePreview = async (
  action: string,
  scheduleId: number,
  payload: {
    actionType: 'RESCHEDULE' | 'SUBSTITUTE' | 'SUSPEND'
    coachId?: number
    startTime?: string
    endTime?: string
    location?: string
    resourceId?: number | null
    maxStudents?: number
    applyScope?: 'single' | 'future' | 'series'
    reason?: string
  },
) => {
  const preview = await courseApi.previewScheduleChange(scheduleId, payload)

  if (!preview.canApply) {
    const errors = preview.validationErrors?.length
      ? `<br/><br/>阻塞原因：<br/>${preview.validationErrors.map((item) => `- ${item}`).join('<br/>')}`
      : ''

    await ElMessageBox.alert(
      `${action}预检未通过，暂时不能提交。${errors}`,
      `${action}预检结果`,
      { dangerouslyUseHTMLString: true, confirmButtonText: '知道了', type: 'warning' }
    )
    return false
  }

  await ElMessageBox.confirm(
    `${action}即将生效：<br/>影响排课：${preview.affectedSchedules} 节<br/>影响有效预约：${preview.affectedBookings} 人次<br/>影响候补：${preview.affectedWaitlists} 人次<br/>需通知用户：${preview.notifyUsers} 人<br/>作用范围：${getScopeLabel(preview.scope || 'single')}`,
    `${action}影响预览`,
    {
      dangerouslyUseHTMLString: true,
      confirmButtonText: '确认执行',
      cancelButtonText: '取消',
      type: preview.requiresConfirmation ? 'warning' : 'info',
    }
  )

  return true
}

const showScheduleScopeResultV2 = async (
  action: string,
  result: { affected?: number; scope?: string; seriesId?: number | null },
) => {
  const affected = result.affected || 0
  const scopeText = getScopeLabel(result.scope || 'single')
  const seriesText = result.seriesId ? `<br/>固定系列：${result.seriesId}` : ''

  if (affected <= 1 && !result.seriesId) {
    ElMessage.success(`${action}已生效`)
    return
  }

  await ElMessageBox.alert(
    `${action}已生效，共影响 ${affected} 节排课实例。<br/>作用范围：${scopeText}${seriesText}`,
    `${action}结果`,
    {
      dangerouslyUseHTMLString: true,
      confirmButtonText: '知道了',
    },
  )
}

const confirmScheduleChangePreviewV2 = async (
  action: string,
  scheduleId: number,
  payload: {
    actionType: 'RESCHEDULE' | 'SUBSTITUTE' | 'SUSPEND'
    coachId?: number
    startTime?: string
    endTime?: string
    location?: string
    resourceId?: number | null
    maxStudents?: number
    applyScope?: 'single' | 'future' | 'series'
    reason?: string
  },
) => {
  const preview = await courseApi.previewScheduleChange(scheduleId, payload)

  if (!preview.canApply) {
    const errors = preview.validationErrors?.length
      ? `<br/><br/>阻塞原因：<br/>${preview.validationErrors.map((item) => `- ${item}`).join('<br/>')}`
      : ''

    await ElMessageBox.alert(
      `${action}预检未通过，暂时不能提交。${errors}`,
      `${action}预检结果`,
      {
        dangerouslyUseHTMLString: true,
        confirmButtonText: '知道了',
        type: 'warning',
      },
    )
    return false
  }

  await ElMessageBox.confirm(
    `${action}即将生效：<br/>影响排课：${preview.affectedSchedules} 节<br/>影响有效预约：${preview.affectedBookings} 人次<br/>影响候补：${preview.affectedWaitlists} 人次<br/>需要通知用户：${preview.notifyUsers} 人<br/>作用范围：${getScopeLabel(preview.scope || 'single')}`,
    `${action}影响预览`,
    {
      dangerouslyUseHTMLString: true,
      confirmButtonText: '确认执行',
      cancelButtonText: '取消',
      type: preview.requiresConfirmation ? 'warning' : 'info',
    },
  )

  return true
}

const handleScheduleSubstituteSubmit = async () => {
  const valid = await scheduleSubstituteFormRef.value?.validate().catch(() => false)
  if (!valid || !editingSchedule.value || !scheduleSubstituteForm.coachId) return

  scheduleSubstituteSubmitting.value = true
  try {
    const nextPayload = {
      coachId: scheduleSubstituteForm.coachId,
      applyScope: buildScopeValue(editingSchedule.value.seriesId, scheduleSubstituteForm.applyScope),
      reason: scheduleSubstituteForm.reason,
    } as const

    const confirmed = await confirmScheduleChangePreviewV2('代课', editingSchedule.value.id, {
      ...nextPayload,
      actionType: 'SUBSTITUTE',
    })
    if (!confirmed) return

    const applyResult = await courseApi.substituteSchedule(editingSchedule.value.id, nextPayload)
    scheduleSubstituteDialogVisible.value = false
    await loadScheduleList(currentCourse.value?.id)
    await showScheduleScopeResultV2('代课', applyResult)
    return

  } catch (error: any) {
    console.error('代课失败:', error)
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '代课失败')
  } finally {
    scheduleSubstituteSubmitting.value = false
  }
}

const handleScheduleSuspendSubmit = async () => {
  const valid = await scheduleSuspendFormRef.value?.validate().catch(() => false)
  if (!valid || !editingSchedule.value) return

  scheduleSuspendSubmitting.value = true
  try {
    const nextPayload = {
      applyScope: buildScopeValue(editingSchedule.value.seriesId, scheduleSuspendForm.applyScope),
      reason: scheduleSuspendForm.reason,
    } as const

    const confirmed = await confirmScheduleChangePreviewV2('停课', editingSchedule.value.id, {
      ...nextPayload,
      actionType: 'SUSPEND',
    })
    if (!confirmed) return

    const applyResult = await courseApi.suspendSchedule(editingSchedule.value.id, nextPayload)
    scheduleSuspendDialogVisible.value = false
    await loadScheduleList(currentCourse.value?.id)
    await showScheduleScopeResultV2('停课', applyResult)
    return

  } catch (error: any) {
    console.error('停课失败:', error)
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '停课失败')
  } finally {
    scheduleSuspendSubmitting.value = false
  }
}

const isCourseActive = (status: Course['status']) => status === 1 || status === 'ACTIVE'

const handleToggleStatus = async (course: Course) => {
  const newStatus = isCourseActive(course.status) ? 0 : 1
  const action = newStatus === 0 ? '下架' : '上架'

  await ElMessageBox.confirm(`确定要${action}该课程吗？`, '提示', { type: 'warning' })

  try {
    await courseApi.update(course.id, { status: newStatus })
    ElMessage.success(`${action}成功`)
    loadData()
  } catch (error) {
    console.error(`${action}失败:`, error)
    ElMessage.error(`${action}失败`)
  }
}

const handleSubmit = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  uploadLoading.value = true
  try {
    let coverImageUrl = form.coverImage
    if (coverImageFile.value) {
      const uploadRes = await settingsApi.uploadFile(coverImageFile.value, 'images')
      coverImageUrl = uploadRes.url
    }

    const rawData: Record<string, unknown> = {
      name: form.name,
      type: form.type,
      duration: form.duration,
      maxStudents: form.maxStudents,
      price: form.price,
      coachId: form.coachId,
      allowedCoachIds: form.allowedCoachIds,
      description: form.description,
      difficulty: form.difficulty,
      coverImage: coverImageUrl,
    }

    const data: Record<string, unknown> = {}
    Object.keys(rawData).forEach((key) => {
      const value = rawData[key]
      if (value !== null && value !== undefined && value !== '') {
        data[key] = value
      }
    })

    if (isEdit.value) {
      await courseApi.update(form.id, data as any)
      ElMessage.success('编辑成功')
    } else {
      await courseApi.create(data as any)
      ElMessage.success('创建成功')
    }

    dialogVisible.value = false
    loadData()
  } catch (error: any) {
    console.error('保存失败:', error)
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '保存失败')
  } finally {
    uploadLoading.value = false
  }
}

const handleScheduleSubmit = async () => {
  const valid = await scheduleFormRef.value?.validate().catch(() => false)
  if (!valid || !currentCourse.value || !scheduleForm.coachId) return

  const course = currentCourse.value
  const endTime = scheduleEndTime.value
  if (!endTime) {
    ElMessage.error('课程时长异常，无法计算结束时间')
    return
  }

  if (scheduleMode.value === 'single' && !scheduleForm.date) {
    ElMessage.error('请选择上课日期')
    return
  }

  if (scheduleMode.value === 'recurring') {
    if (scheduleForm.dateRange.length !== 2) {
      ElMessage.error('请选择日期范围')
      return
    }
    if (!scheduleForm.weekdays.length) {
      ElMessage.error('请至少选择一个重复星期')
      return
    }
  }

  scheduleSubmitting.value = true
  try {
    if (scheduleMode.value === 'single') {
      const dateStr = formatDateValue(scheduleForm.date)
      await courseApi.createSchedule({
        courseId: course.id,
        coachId: scheduleForm.coachId,
        resourceId: scheduleForm.resourceId || undefined,
        startTime: buildLocalDateTime(dateStr, scheduleForm.startTime),
        endTime: buildLocalDateTime(dateStr, endTime),
        location: scheduleForm.location,
        maxStudents: scheduleForm.maxStudents,
      } as any)

      ElMessage.success('排课成功')
      await loadScheduleList(course.id)
      return
    }

    const dates = generateRecurringDates(scheduleForm.dateRange, scheduleForm.weekdays)
    if (!dates.length) {
      ElMessage.error('当前日期范围内没有匹配的排课日期')
      return
    }

    const result = await courseApi.batchCreateSchedule({
      courseId: course.id,
      coachId: scheduleForm.coachId,
      resourceId: scheduleForm.resourceId || undefined,
      dates,
      startTime: scheduleForm.startTime,
      endTime,
      location: scheduleForm.location,
      maxStudents: scheduleForm.maxStudents,
    })

    const conflictText = result.conflicts?.length
      ? `<br/>冲突日期：${result.conflicts.join('、')}`
      : ''

    await ElMessageBox.alert(
      `成功创建 ${result.success} 节，失败 ${result.failed} 节${conflictText}`,
      '批量排课结果',
      { dangerouslyUseHTMLString: true, confirmButtonText: '知道了' }
    )
    await loadScheduleList(course.id)
  } catch (error: any) {
    console.error('排课失败:', error)
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '排课失败')
  } finally {
    scheduleSubmitting.value = false
  }
}

const handleScheduleEditSubmit = async () => {
  const valid = await scheduleEditFormRef.value?.validate().catch(() => false)
  if (!valid || !editingSchedule.value) return

  const endTime = scheduleEditEndTime.value
  if (!endTime) {
    ElMessage.error('课程时长异常，无法计算结束时间')
    return
  }

  const dateStr = formatDateValue(scheduleEditForm.date)
  if (!dateStr) {
    ElMessage.error('请选择上课日期')
    return
  }

  scheduleEditSubmitting.value = true
  try {
    const nextPayload = {
      startTime: buildLocalDateTime(dateStr, scheduleEditForm.startTime),
      endTime: buildLocalDateTime(dateStr, endTime),
      resourceId: scheduleEditForm.resourceId ?? null,
      location: scheduleEditForm.location,
      maxStudents: scheduleEditForm.maxStudents,
      applyScope: buildScopeValue(editingSchedule.value.seriesId, scheduleEditForm.applyScope),
      reason: scheduleEditForm.reason,
    }

    const confirmed = await confirmScheduleChangePreviewV2('调课', editingSchedule.value.id, {
      ...nextPayload,
      actionType: 'RESCHEDULE',
    })
    if (!confirmed) return

    const applyResult = await courseApi.rescheduleSchedule(scheduleEditForm.id, nextPayload)
    scheduleEditDialogVisible.value = false
    await loadScheduleList(currentCourse.value?.id)
    await showScheduleScopeResultV2('调课', applyResult)
    return

  } catch (error: any) {
    console.error('调课失败:', error)
    const msg = error?.response?.data?.message
    ElMessage.error(Array.isArray(msg) ? msg[0] : msg || '调课失败')
  } finally {
    scheduleEditSubmitting.value = false
  }
}

const addMinutesToTime = (startTime: string, minutes: number) => {
  const [hour, minute] = startTime.split(':').map(Number)
  const totalMinutes = hour * 60 + minute + minutes
  const nextHour = Math.floor(totalMinutes / 60) % 24
  const nextMinute = totalMinutes % 60
  return `${String(nextHour).padStart(2, '0')}:${String(nextMinute).padStart(2, '0')}`
}

const normalizeDate = (value: Date | string | number | null | undefined) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const formatDateValue = (value: Date | string | number | null | undefined) => {
  const date = normalizeDate(value)
  if (!date) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const buildLocalDateTime = (dateStr: string, timeStr: string) => `${dateStr}T${timeStr}:00`

const generateRecurringDates = (range: Date[], weekdays: number[]) => {
  if (!Array.isArray(range) || range.length !== 2 || !weekdays.length) return []

  const start = normalizeDate(range[0])
  const end = normalizeDate(range[1])
  if (!start || !end || start > end) return []

  const enabledDays = new Set(weekdays)
  const cursor = new Date(start)
  cursor.setHours(0, 0, 0, 0)

  const finalDate = new Date(end)
  finalDate.setHours(0, 0, 0, 0)

  const dates: string[] = []
  while (cursor <= finalDate) {
    if (enabledDays.has(cursor.getDay())) {
      dates.push(formatDateValue(cursor))
    }
    cursor.setDate(cursor.getDate() + 1)
  }

  return dates
}

onMounted(() => {
  loadData()
  loadCoaches()
  loadResources()
})
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.course-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;

  .page-title {
    font-size: 20px;
    font-weight: 600;
  }
}

.inline-tip {
  margin-left: 8px;
}

.course-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: $spacing-lg;
}

.course-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .course-cover {
    position: relative;
    height: 160px;
    background-color: $color-bg-page;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .course-type {
      position: absolute;
      top: $spacing-sm;
      left: $spacing-sm;
    }
  }

  .course-info {
    padding: $spacing-md;
    flex: 1;

    .course-name {
      font-size: 16px;
      font-weight: 600;
      color: $color-text-primary;
      margin-bottom: $spacing-xs;
    }

    .course-desc {
      font-size: 13px;
      color: $color-text-tertiary;
      margin-bottom: $spacing-md;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .course-meta {
      display: flex;
      gap: $spacing-md;
      font-size: 13px;
      color: $color-text-secondary;
      margin-bottom: $spacing-md;

      span {
        display: flex;
        align-items: center;
        gap: 4px;
      }

      .course-price {
        color: $color-accent;
        font-weight: 600;
        margin-left: auto;
      }
    }

    .course-coach {
      display: flex;
      align-items: center;
      gap: $spacing-sm;
      font-size: 13px;
      color: $color-text-secondary;
    }
  }

  .course-actions {
    padding: $spacing-md;
    border-top: 1px solid $color-border;
    display: flex;
    justify-content: flex-end;
    gap: $spacing-sm;
  }
}

.cover-upload-area {
  width: 100%;

  .cover-uploader {
    width: 100%;

    :deep(.el-upload) {
      width: 100%;
    }
  }

  .cover-preview {
    position: relative;
    width: 100%;
    height: 160px;
    border-radius: $radius-md;
    overflow: hidden;
    cursor: pointer;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .cover-overlay {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.2s;

      span {
        color: #fff;
        font-size: 14px;
      }
    }

    &:hover .cover-overlay {
      opacity: 1;
    }
  }

  .cover-placeholder {
    width: 100%;
    height: 160px;
    border: 2px dashed $color-border;
    border-radius: $radius-md;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: $spacing-sm;
    cursor: pointer;
    color: $color-text-tertiary;
    transition: border-color 0.2s, color 0.2s;

    &:hover {
      border-color: $color-primary;
      color: $color-primary;
    }

    .upload-tip {
      font-size: 12px;
      color: $color-text-placeholder;
    }
  }
}

.schedule-hint {
  margin-left: 100px;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba($color-primary, 0.06);
  border: 1px solid rgba($color-primary, 0.12);
}

.schedule-hint__title {
  font-size: 13px;
  font-weight: 600;
  color: $color-text-primary;
  margin-bottom: 4px;
}

.schedule-hint__text {
  font-size: 12px;
  line-height: 1.7;
  color: $color-text-secondary;
}

.schedule-list-panel {
  margin-top: $spacing-lg;
  padding-top: $spacing-lg;
  border-top: 1px solid $color-border;
}

.schedule-list-panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: $spacing-md;
  margin-bottom: $spacing-md;
}

.schedule-list-panel__title {
  font-size: 15px;
  font-weight: 600;
  color: $color-text-primary;
}

.schedule-list-panel__subtitle {
  margin-top: 4px;
  font-size: 12px;
  color: $color-text-secondary;
}

.schedule-series-overview {
  margin-bottom: $spacing-md;
  display: flex;
  flex-direction: column;
  gap: $spacing-md;
}

.schedule-series-overview__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $spacing-sm;
}

.schedule-series-overview__filters {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-sm;
}

.schedule-series-stat {
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba($color-primary, 0.06);
  border: 1px solid rgba($color-primary, 0.12);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.schedule-series-stat__value {
  font-size: 18px;
  font-weight: 600;
  color: $color-text-primary;
}

.schedule-series-stat__label {
  font-size: 12px;
  color: $color-text-secondary;
}

.schedule-series-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: $spacing-sm;
}

.schedule-series-card {
  padding: 14px 16px;
  border-radius: 14px;
  background: $color-bg-page;
  border: 1px solid $color-border;
}

.schedule-series-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $spacing-sm;
  margin-bottom: 8px;
}

.schedule-series-card__title {
  font-size: 13px;
  font-weight: 600;
  color: $color-text-primary;
}

.schedule-series-card__meta {
  font-size: 12px;
  line-height: 1.7;
  color: $color-text-secondary;
}

.schedule-rule-panel {
  margin-bottom: $spacing-md;
  padding: 16px;
  border-radius: 14px;
  background: rgba($color-success, 0.04);
  border: 1px solid rgba($color-success, 0.12);
}

.schedule-rule-panel__header {
  margin-bottom: 12px;
}

.schedule-rule-panel__title {
  font-size: 14px;
  font-weight: 600;
  color: $color-text-primary;
}

.schedule-rule-panel__subtitle {
  margin-top: 4px;
  font-size: 12px;
  color: $color-text-secondary;
}

.schedule-rule-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: $spacing-sm;
}

.schedule-rule-item {
  padding: 14px 16px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid $color-border;
}

.schedule-rule-item__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: $spacing-sm;
  margin-bottom: 8px;
}

.schedule-rule-item__title {
  font-size: 13px;
  font-weight: 600;
  color: $color-text-primary;
}

.schedule-rule-item__meta {
  font-size: 12px;
  line-height: 1.7;
  color: $color-text-secondary;
}

.schedule-rule-item__actions {
  margin-top: 8px;
}

.schedule-rule-exception-list {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed $color-border;
}

.schedule-rule-exception-item {
  padding: 8px 0;
}

.schedule-rule-exception-item + .schedule-rule-exception-item {
  border-top: 1px dashed rgba($color-border, 0.8);
}

.schedule-rule-exception-item__title {
  font-size: 12px;
  font-weight: 600;
  color: $color-text-primary;
}

.schedule-rule-exception-item__meta {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: $color-text-secondary;
}

.schedule-rule-exception-item__actions {
  margin-top: 6px;
}

.schedule-rule-empty {
  font-size: 12px;
  color: $color-text-tertiary;
}

.schedule-notification-panel {
  margin-bottom: $spacing-md;
  padding: 16px;
  border-radius: 14px;
  background: rgba($color-primary, 0.04);
  border: 1px solid rgba($color-primary, 0.12);
}

.schedule-notification-panel__header {
  margin-bottom: 12px;
}

.schedule-notification-panel__title {
  font-size: 14px;
  font-weight: 600;
  color: $color-text-primary;
}

.schedule-notification-panel__subtitle {
  margin-top: 4px;
  font-size: 12px;
  color: $color-text-secondary;
}

.schedule-notification-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: $spacing-sm;
}

.schedule-notification-item {
  padding: 14px 16px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid $color-border;
}

.schedule-notification-item__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $spacing-sm;
  margin-bottom: 8px;
}

.schedule-notification-item__title {
  font-size: 13px;
  font-weight: 600;
  color: $color-text-primary;
}

.schedule-notification-item__meta {
  font-size: 12px;
  line-height: 1.7;
  color: $color-text-secondary;
}

.schedule-notification-empty {
  font-size: 12px;
  color: $color-text-tertiary;
}

.schedule-cell-main {
  font-size: 13px;
  font-weight: 500;
  color: $color-text-primary;
}

.schedule-cell-sub {
  margin-top: 2px;
  font-size: 12px;
  color: $color-text-tertiary;
}

.schedule-empty-text {
  font-size: 12px;
  color: $color-text-tertiary;
}

.schedule-scope-tip {
  margin-left: 100px;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba($color-warning, 0.08);
  border: 1px solid rgba($color-warning, 0.18);
  font-size: 12px;
  line-height: 1.7;
  color: $color-text-secondary;
}
</style>
