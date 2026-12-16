<template>
  <div class="member-detail-page">
    <!-- 返回按钮 -->
    <div class="back-btn" @click="router.back()">
      <el-icon><ArrowLeft /></el-icon>
      <span>返回会员列表</span>
    </div>
    
    <!-- 基本信息 -->
    <div class="info-card card">
      <div class="member-header">
        <el-avatar :size="80" :src="memberAvatarUrl">
          {{ member.nickname?.charAt(0) }}
        </el-avatar>
        <div class="member-info">
          <h2 class="member-name">{{ member.nickname }}</h2>
          <div class="member-meta">
            <span><el-icon><Phone /></el-icon>{{ formatPhone(member.phone) }}</span>
            <span><el-icon><User /></el-icon>{{ member.gender === 1 ? '男' : '女' }}</span>
            <span v-if="member.birthday"><el-icon><Calendar /></el-icon>{{ formatDate(member.birthday) }}</span>
          </div>
          <div class="member-tags">
            <el-tag v-for="tag in member.tags" :key="tag" size="small">{{ tag }}</el-tag>
            <el-button type="primary" link size="small" @click="editTags">
              <el-icon><Edit /></el-icon>编辑标签
            </el-button>
          </div>
        </div>
        <div class="member-stats">
          <div class="stat-item">
            <div class="stat-value">{{ member.totalBookings }}</div>
            <div class="stat-label">累计预约</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">{{ formatMoney(member.totalConsumption) }}</div>
            <div class="stat-label">累计消费</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">{{ member.coachName || '-' }}</div>
            <div class="stat-label">专属教练</div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 会员卡信息 -->
    <div class="section-card card">
      <div class="section-header">
        <h3 class="section-title">会员卡</h3>
      </div>
      <div class="card-list">
        <div v-for="card in member.memberCards" :key="card.id" class="member-card-item">
          <div class="card-info">
            <div class="card-name">{{ card.name }}</div>
            <div class="card-type">
              <el-tag :type="getCardTypeTag(card.type)" size="small">
                {{ getCardTypeText(card.type) }}
              </el-tag>
            </div>
          </div>
          <div class="card-detail">
            <div class="detail-item" v-if="card.type === 'TIMES'">
              <span class="label">剩余次数</span>
              <span class="value">{{ card.remainingTimes }} / {{ card.totalTimes }}</span>
            </div>
            <div class="detail-item">
              <span class="label">有效期</span>
              <span class="value">{{ formatDate(card.startDate) }} ~ {{ formatDate(card.endDate) }}</span>
            </div>
            <div class="detail-item">
              <span class="label">状态</span>
              <el-tag :type="getStatusType(card.status)" size="small">
                {{ getStatusText(card.status) }}
              </el-tag>
            </div>
          </div>
        </div>
        <el-empty v-if="!member.memberCards?.length" description="暂无会员卡" />
      </div>
    </div>
    
    <!-- 预约历史 -->
    <div class="section-card card">
      <div class="section-header">
        <h3 class="section-title">预约历史</h3>
      </div>
      <el-table :data="bookingHistory" stripe>
        <el-table-column prop="courseName" label="课程名称" />
        <el-table-column prop="coachName" label="教练" width="100" />
        <el-table-column prop="time" label="上课时间" width="180" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)" size="small">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
    </div>
    
    <!-- 消费记录 -->
    <div class="section-card card">
      <div class="section-header">
        <h3 class="section-title">消费记录</h3>
      </div>
      <el-table :data="consumptionHistory" stripe>
        <el-table-column prop="orderNo" label="订单号" width="160" />
        <el-table-column prop="productName" label="商品" />
        <el-table-column prop="amount" label="金额" width="120">
          <template #default="{ row }">{{ formatMoney(row.amount) }}</template>
        </el-table-column>
        <el-table-column prop="createdAt" label="时间" width="180" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)" size="small">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { Member } from '@/types'
import { formatPhone, formatDate, formatMoney, getStatusType, getStatusText } from '@/utils'
import { ElMessage, ElMessageBox } from 'element-plus'
import { resolvePublicAssetUrl, resolveSignedUploadUrl } from '@/utils/signed-upload-url'

const router = useRouter()
const route = useRoute()

const memberId = route.params.id as string
const memberAvatarUrl = ref('')

// 会员信息
const member = ref<Member>({
  id: 1,
  phone: '13800138001',
  nickname: '张三',
  avatar: '',
  gender: 1,
  birthday: '1990-01-15',
  memberCards: [
    { id: 1, name: '月卡', type: 'DURATION', totalTimes: null, remainingTimes: null, startDate: '2024-02-01', endDate: '2024-03-15', status: 'ACTIVE' }
  ],
  tags: ['VIP', '铁三爱好者'],
  coachId: 1,
  coachName: '李教练',
  totalBookings: 20,
  totalConsumption: 2999,
  lastVisitAt: '2024-03-01',
  createdAt: '2024-01-15',
  status: 'ACTIVE',
})

// 预约历史
const bookingHistory = ref([
  { id: 1, courseName: '晨间跑步训练', coachName: '李教练', time: '2024-03-01 06:30', status: 'COMPLETED' },
  { id: 2, courseName: '核心力量', coachName: '王教练', time: '2024-02-28 10:00', status: 'COMPLETED' },
  { id: 3, courseName: '游泳技术课', coachName: '张教练', time: '2024-02-25 14:00', status: 'CANCELLED' },
])

// 消费记录
const consumptionHistory = ref([
  { id: 1, orderNo: 'ORD20240201001', productName: '月卡', amount: 299, createdAt: '2024-02-01 10:30:00', status: 'PAID' },
  { id: 2, orderNo: 'ORD20240115001', productName: '私教课程5节', amount: 999, createdAt: '2024-01-15 14:20:00', status: 'PAID' },
])

// 获取卡类型标签
const getCardTypeTag = (type: string): 'primary' | 'success' | 'warning' | 'info' => {
  const map: Record<string, 'primary' | 'success' | 'warning' | 'info'> = {
    TIMES: 'primary',
    DURATION: 'success',
    UNLIMITED: 'warning',
  }
  return map[type] || 'info'
}

// 获取卡类型文本
const getCardTypeText = (type: string) => {
  const map: Record<string, string> = {
    TIMES: '次卡',
    DURATION: '时长卡',
    UNLIMITED: '无限卡',
  }
  return map[type] || type
}

// 编辑标签
const editTags = async () => {
  const { value } = await ElMessageBox.prompt(
    '请输入标签，多个标签用逗号分隔',
    '编辑标签',
    {
      confirmButtonText: '保存',
      cancelButtonText: '取消',
      inputValue: member.value.tags.join(','),
    }
  ).catch(() => ({ value: '' }))
  
  if (value !== undefined) {
    member.value.tags = value.split(',').filter(Boolean).map(s => s.trim())
    ElMessage.success('标签已更新')
  }
}

onMounted(() => {
  // 加载会员详情
  console.log('Load member:', memberId)
  resolveSignedUploadUrl(member.value.avatar, '')
    .then((url) => {
      memberAvatarUrl.value = url
    })
    .catch(() => {
      memberAvatarUrl.value = resolvePublicAssetUrl(member.value.avatar, '')
    })
})
</script>

<style lang="scss" scoped>
@use '@/styles/variables.scss' as *;

.member-detail-page {
  display: flex;
  flex-direction: column;
  gap: $spacing-lg;
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: $spacing-xs;
  color: $color-text-secondary;
  cursor: pointer;
  
  &:hover {
    color: $color-primary;
  }
}

.info-card {
  .member-header {
    display: flex;
    gap: $spacing-xl;
  }
  
  .member-info {
    flex: 1;
    
    .member-name {
      font-size: 24px;
      font-weight: 600;
      color: $color-text-primary;
      margin-bottom: $spacing-sm;
    }
    
    .member-meta {
      display: flex;
      gap: $spacing-lg;
      color: $color-text-secondary;
      font-size: 14px;
      margin-bottom: $spacing-md;
      
      span {
        display: flex;
        align-items: center;
        gap: 4px;
      }
    }
    
    .member-tags {
      display: flex;
      gap: $spacing-sm;
      align-items: center;
    }
  }
  
  .member-stats {
    display: flex;
    gap: $spacing-xl;
    
    .stat-item {
      text-align: center;
      
      .stat-value {
        font-size: 24px;
        font-weight: 700;
        color: $color-primary;
      }
      
      .stat-label {
        font-size: 14px;
        color: $color-text-tertiary;
        margin-top: 4px;
      }
    }
  }
}

.section-card {
  .section-header {
    margin-bottom: $spacing-md;
    
    .section-title {
      font-size: 16px;
      font-weight: 600;
      color: $color-text-primary;
    }
  }
}

.card-list {
  .member-card-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: $spacing-md;
    background-color: $color-bg-page;
    border-radius: $radius-md;
    
    .card-info {
      .card-name {
        font-size: 16px;
        font-weight: 500;
        color: $color-text-primary;
        margin-bottom: $spacing-xs;
      }
    }
    
    .card-detail {
      display: flex;
      gap: $spacing-xl;
      
      .detail-item {
        .label {
          font-size: 12px;
          color: $color-text-tertiary;
          display: block;
          margin-bottom: 2px;
        }
        
        .value {
          font-size: 14px;
          color: $color-text-primary;
        }
      }
    }
  }
}
</style>
