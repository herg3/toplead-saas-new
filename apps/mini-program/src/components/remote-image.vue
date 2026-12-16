<template>
  <view class="remote-image">
    <image
      class="remote-image__image"
      :src="displaySrc"
      :mode="mode"
      @load="emit('load', $event)"
      @error="handleError"
    />
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { materializeImage, resolveSignedImageUrl } from '@/utils/image'
import { getApiOrigin } from '@/services/api'

const props = withDefaults(defineProps<{
  src?: string
  fallback?: string
  downloadHttp?: boolean
  mode?: 'scaleToFill' | 'aspectFit' | 'aspectFill' | 'widthFix' | 'heightFix' | 'top' | 'bottom' | 'center' | 'left' | 'right' | 'top left' | 'top right' | 'bottom left' | 'bottom right'
}>(), {
  src: '',
  fallback: '',
  downloadHttp: true,
  mode: 'aspectFill',
})

const emit = defineEmits<{
  load: [event: any]
  error: [event: any]
}>()

const displaySrc = ref('')
let resolveVersion = 0

async function normalizeSrc(url: string) {
  const raw = String(url || '').trim()
  if (!raw) return ''
  return resolveSignedImageUrl(raw, getApiOrigin(), '')
}

function shouldDownload(url: string) {
  return props.downloadHttp && /^https?:\/\//i.test(url)
}

async function resolveSrc(url: string) {
  const currentVersion = ++resolveVersion
  const currentRaw = String(url || '').trim()
  const nextSrc = await normalizeSrc(currentRaw)
  if (currentVersion !== resolveVersion) return

  if (!nextSrc) {
    displaySrc.value = props.fallback || ''
    return
  }

  if (!shouldDownload(nextSrc)) {
    displaySrc.value = nextSrc
    return
  }

  displaySrc.value = nextSrc
  const localSrc = await materializeImage(nextSrc, props.fallback || nextSrc)
  if (currentVersion === resolveVersion && String(props.src || '').trim() === currentRaw) {
    displaySrc.value = localSrc
  }
}

function handleError(event: any) {
  if (props.fallback && displaySrc.value !== props.fallback) {
    displaySrc.value = props.fallback
  }
  emit('error', event)
}

watch(
  () => props.src,
  (value) => {
    void resolveSrc(value || '')
  },
  { immediate: true }
)
</script>

<style scoped>
.remote-image {
  width: 100%;
  height: 100%;
  display: block;
  overflow: hidden;
}

.remote-image__image {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
