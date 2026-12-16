<template>
  <view class="earnings-chart">
    <!-- 总收入 -->
    <view class="earnings-chart__summary">
      <view class="earnings-chart__summary-label">总收入</view>
      <view class="earnings-chart__summary-value">¥{{ totalAmount }}</view>
    </view>
    
    <!-- 图表容器 -->
    <view class="earnings-chart__container">
      <canvas
        canvas-id="earningsChart"
        id="earningsChart"
        class="earnings-chart__canvas"
        @touchstart="handleTouchStart"
        @touchmove="handleTouchMove"
        @touchend="handleTouchEnd"
      ></canvas>
    </view>
    
    <!-- 图例 -->
    <view class="earnings-chart__legend">
      <view class="earnings-chart__legend-item">
        <view class="earnings-chart__legend-dot earnings-chart__legend-dot--pending"></view>
        <text class="earnings-chart__legend-text">待结算</text>
      </view>
      <view class="earnings-chart__legend-item">
        <view class="earnings-chart__legend-dot earnings-chart__legend-dot--paid"></view>
        <text class="earnings-chart__legend-text">已结算</text>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
/**
 * 文件路径: src/components/coach/EarningsChart.vue
 * 功能: 收入图表
 * 
 * 使用示例:
 * <EarningsChart
 *   :data="earningsData"
 *   type="week"
 *   @detail-click="handleDetailClick"
 * />
 */

import { ref, computed, watch, onMounted } from 'vue';
import type { Earnings } from '../../types/coach';

/**
 * Props 定义
 */
interface Props {
  /** 收入数据 */
  data: Earnings[];
  /** 类型 */
  type?: 'day' | 'week' | 'month';
}

const props = withDefaults(defineProps<Props>(), {
  type: 'week'
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  'detail-click': [date: string];
}>();

/** Canvas 上下文 */
let ctx: any = null;

/** Canvas 宽度 */
const canvasWidth = ref(0);

/** Canvas 高度 */
const canvasHeight = ref(300);

/**
 * 总收入
 */
const totalAmount = computed(() => {
  return props.data.reduce((sum, item) => sum + item.amount, 0).toFixed(2);
});

/**
 * 初始化 Canvas
 */
const initCanvas = () => {
  // 获取 Canvas 上下文
  const query = uni.createSelectorQuery();
  query.select('#earningsChart').boundingClientRect();
  query.exec((res) => {
    if (res[0]) {
      canvasWidth.value = res[0].width;
      
      ctx = uni.createCanvasContext('earningsChart');
      drawChart();
    }
  });
};

/**
 * 绘制图表
 */
const drawChart = () => {
  if (!ctx || props.data.length === 0) return;
  
  // 清空画布
  ctx.clearRect(0, 0, canvasWidth.value, canvasHeight.value);
  
  // 计算数据
  const maxAmount = Math.max(...props.data.map(item => item.amount));
  const padding = 40;
  const chartWidth = canvasWidth.value - padding * 2;
  const chartHeight = canvasHeight.value - padding * 2;
  const barWidth = chartWidth / props.data.length - 10;
  
  // 绘制柱状图
  props.data.forEach((item, index) => {
    const x = padding + (chartWidth / props.data.length) * index + 5;
    const barHeight = (item.amount / maxAmount) * chartHeight;
    const y = padding + chartHeight - barHeight;
    
    // 绘制柱子
    if (item.status === 'PAID') {
      ctx.setFillStyle('#52c41a');
    } else {
      ctx.setFillStyle('#1890ff');
    }
    
    ctx.fillRect(x, y, barWidth, barHeight);
    
    // 绘制日期标签
    ctx.setFillStyle('#999999');
    ctx.setFontSize(10);
    ctx.setTextAlign('center');
    ctx.fillText(
      formatDateLabel(item.date),
      x + barWidth / 2,
      padding + chartHeight + 20
    );
  });
  
  // 绘制
  ctx.draw();
};

/**
 * 格式化日期标签
 */
const formatDateLabel = (date: string) => {
  const d = new Date(date);
  if (props.type === 'day') {
    return `${d.getHours()}:00`;
  } else if (props.type === 'week') {
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return weekDays[d.getDay()];
  } else {
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }
};

/**
 * 触摸开始
 */
const handleTouchStart = (e: any) => {
  // TODO: 实现触摸交互
};

/**
 * 触摸移动
 */
const handleTouchMove = (e: any) => {
  // TODO: 实现触摸交互
};

/**
 * 触摸结束
 */
const handleTouchEnd = (e: any) => {
  // TODO: 实现触摸交互
};

/**
 * 监听数据变化
 */
watch(() => props.data, () => {
  if (ctx) {
    drawChart();
  }
}, { deep: true });

/**
 * 组件挂载
 */
onMounted(() => {
  setTimeout(() => {
    initCanvas();
  }, 100);
});
</script>

<style lang="scss" scoped>
.earnings-chart {
  background-color: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  
  &__summary {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12rpx;
    margin-bottom: 32rpx;
  }
  
  &__summary-label {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
  
  &__summary-value {
    font-size: 48rpx;
    font-weight: 700;
    color: var(--primary-color);
  }
  
  &__container {
    width: 100%;
    height: 300rpx;
    margin-bottom: 24rpx;
  }
  
  &__canvas {
    width: 100%;
    height: 100%;
  }
  
  &__legend {
    display: flex;
    justify-content: center;
    gap: 32rpx;
  }
  
  &__legend-item {
    display: flex;
    align-items: center;
    gap: 8rpx;
  }
  
  &__legend-dot {
    width: 16rpx;
    height: 16rpx;
    border-radius: 50%;
    
    &--pending {
      background-color: var(--primary-color);
    }
    
    &--paid {
      background-color: var(--success-color);
    }
  }
  
  &__legend-text {
    font-size: 24rpx;
    color: var(--text-secondary);
  }
}
</style>


