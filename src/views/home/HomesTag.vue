<template>
  <div class="page-layout">
    <div class="tag-explorer-container">
      <h2 class="section-title">标签</h2>

      <div class="tags-wrapper">
        <div
            v-for="tag in processedTags"
            :key="tag.id"
            class="custom-tag"
            :class="{ 'is-active': selectedTagId === tag.id }"
            @click="handleTagClick(tag.id)"
        >
          <span class="hash">#</span>
          <span class="tag-name">{{ tag.name }}</span>
          <span class="tag-count">{{ tag.count }}</span>
        </div>
      </div>
    </div>

    <Footer />
  </div>
</template>

<script setup lang="js">
import { ref, onMounted, computed } from 'vue'
import { tagList, articleTagList } from '@/api/taglist.js'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import Footer from "@/components/footer.vue";

const router = useRouter()

// --- 响应式数据 ---
const rawTags = ref([])
const allRelations = ref([])
const selectedTagId = ref(null)
const loading = ref(false)

// --- 逻辑计算 ---
const processedTags = computed(() => {
  return rawTags.value.map(tag => {
    const count = allRelations.value.filter(rel => rel.tagId === tag.id).length
    return { ...tag, count }
  })
})

const initData = async () => {
  loading.value = true
  try {
    const [tagsRes, relationsRes] = await Promise.all([
      tagList(),
      articleTagList({})
    ])
    rawTags.value = tagsRes.data || []
    allRelations.value = relationsRes.data || []
  } catch (error) {
    ElMessage.error('获取数据失败')
  } finally {
    loading.value = false
  }
}

const handleTagClick = (id) => {
  router.push(`/homes/tagArticles/${id}`)
}

onMounted(() => {
  initData()
})
</script>

<style lang="scss" scoped>
/* 1. 实现 Sticky Footer 布局 */
.page-layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh; /* 保证至少占满一屏高度 */
  background-color: var(--card-bg); /* 稍微给一点点底色，更有质感 */
}

.tag-explorer-container {
  flex: 1; /* 自动撑开，将 Footer 推到底部 */
  max-width: 1100px;
  width: 100%;
  margin: 0 auto;
  padding: 80px 20px; /* 增加上下间距 */

  .section-title {
    text-align: center;
    font-size: 40px;
    font-weight: 800;
    margin-bottom: 50px;
    color: var(--text);

  }

  /* 2. 仿照图片设计的标签云 */
  .tags-wrapper {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 16px; /* 加大每个方框之间的间距 */
    margin-bottom: 60px;

    .custom-tag {
      display: flex;
      align-items: center;
      /* 加大方框内边距，让方框看起来更大 */
      padding: 18px 20px;
      background: #ffffff;
      border: 1px solid #eef1f6;
      border-radius: 14px; /* 更圆润的边角 */
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 2px 5px rgba(0,0,0,0.02);

      .hash {
        color: #9aa5b1;
        margin-right: 6px;
        font-weight: 600;
        font-size: 18px; /* 加大 # 符号 */
      }

      .tag-name {
        color: #323f4b;
        font-size: 17px; /* 加大文字大小 */
        margin-right: 12px;
        font-weight: 500;
      }

      .tag-count {
        background: #f1f3f7;
        color: #000000;
        font-size: 13px;
        padding: 2px 9px;
        border-radius: 8px;
        min-width: 24px;
        text-align: center;
      }

      &:hover {
        transform: translateY(-4px); /* 向上浮动更明显一点 */
        box-shadow: 0 8px 20px rgba(0,0,0,0.06);
        border-color: #2b5aed;

        .hash { color: #2b5aed; }
      }

      &.is-active {
        background: #2b5aed;
        border-color: #2b5aed;
        box-shadow: 0 4px 12px rgba(43,90,237,0.3);
        .hash, .tag-name, .tag-count { color: #ffffff; }
        .tag-count { background: rgba(255,255,255,0.2); }
      }
    }
  }
}

/* 适配手机端，稍微调小一点 */
@media (max-width: 600px) {
  .tag-explorer-container {
    padding: 40px 15px;
    .custom-tag {
      padding: 10px 16px;
      .tag-name { font-size: 15px; }
    }
  }
}
</style>