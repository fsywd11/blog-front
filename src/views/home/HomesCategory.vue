<script setup>
import { ref, onMounted, computed } from 'vue';
import { articleCateListService, articleListController } from "@/api/article.js";
import Footer from "@/components/footer.vue";
// 假设您的 HomeRight 组件路径如下，请根据实际情况调整
// import HomeRight from "./homeRight.vue";
import { Timer, User, CollectionTag, ArrowRight } from '@element-plus/icons-vue';
import HomeRight from '@/components/homeRight.vue';
// --- 状态定义 ---
const categoryLoading = ref(true);
const articleLoading = ref(true);
const moreLoading = ref(false);

const categories = ref([]);
const allArticles = ref([]);
const filteredArticles = ref([]);
const displayedArticles = ref([]);

const currentCategory = ref(null);

// --- 分页配置 ---
const pageSize = 5;
const currentPage = ref(1);

// --- 计算属性 ---
const hasCategories = computed(() => categories.value.length > 0);
const hasMore = computed(() => displayedArticles.value.length < filteredArticles.value.length);

// --- 逻辑处理 ---
const handleSelect = async (key) => {
  articleLoading.value = true;
  currentPage.value = 1;
  const categoryId = parseInt(key);
  currentCategory.value = categories.value.find(cat => cat.id === categoryId);

  setTimeout(() => {
    filteredArticles.value = allArticles.value.filter(article => article.categoryId === categoryId);
    displayedArticles.value = filteredArticles.value.slice(0, pageSize);
    articleLoading.value = false;
  }, 450);
};

const loadMore = () => {
  if (moreLoading.value) return;
  moreLoading.value = true;
  setTimeout(() => {
    const start = currentPage.value * pageSize;
    const end = start + pageSize;
    displayedArticles.value.push(...filteredArticles.value.slice(start, end));
    currentPage.value++;
    moreLoading.value = false;
  }, 600);
};

const fetchInitialData = async () => {
  try {
    const [cateRes, articleRes] = await Promise.all([
      articleCateListService(),
      articleListController()
    ]);
    categories.value = cateRes.data || [];
    allArticles.value = articleRes.data || [];
    if (hasCategories.value) {
      currentCategory.value = categories.value[0];
      handleSelect(currentCategory.value.id.toString());
    }
  } catch (error) {
    console.error('初始化失败:', error);
  } finally {
    categoryLoading.value = false;
  }
};

onMounted(() => fetchInitialData());

const stripHtml = (html) => html ? html.replace(/<[^>]+>/g, '').trim() : '';
const getShortContent = (content, length = 100) => {
  const text = stripHtml(content);
  return text.length > length ? `${text.slice(0, length)}...` : text;
};
const formatDate = (dateStr) => new Date(dateStr).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
</script>

<template>
  <div class="page-wrapper">
    <div class="main-container">

      <div class="notice-bar-category glass-card">
        <p>分类</p>
      </div>

      <el-row :gutter="25">
        <el-col :xs="24" :md="5" :lg="5">
          <div class="sticky-sidebar left-side">
            <el-card class="glass-card nav-card" shadow="never">
              <template #header>
                <div class="menu-header">
                  <el-icon><CollectionTag /></el-icon>
                  <span>文章分类</span>
                </div>
              </template>
              <el-skeleton :loading="categoryLoading" animated>
                <template #default>
                  <el-menu :default-active="currentCategory?.id?.toString()" class="custom-menu" @select="handleSelect">
                    <el-menu-item v-for="cat in categories" :key="cat.id" :index="cat.id.toString()">
                      <span class="menu-text">{{ cat.categoryName }}</span>
                      <el-icon class="arrow-icon"><ArrowRight /></el-icon>
                    </el-menu-item>
                  </el-menu>
                </template>
              </el-skeleton>
            </el-card>
          </div>
        </el-col>

        <el-col :xs="24" :md="14" :lg="14">
          <div class="content-area" v-loading="articleLoading">

            <transition name="el-fade-in">
              <div class="category-hero" v-if="currentCategory && !categoryLoading">
                <el-tag effect="dark" round class="category-badge">当前分类</el-tag>
                <h1 class="hero-title">{{ currentCategory.categoryName }}</h1>
                <div class="hero-meta">
                  <span>共 {{ filteredArticles.length }} 篇文章</span>
                </div>
              </div>
            </transition>

            <el-skeleton :loading="articleLoading && displayedArticles.length === 0" animated :count="2">
              <template #default>
                <div v-if="displayedArticles.length > 0">
                  <transition-group name="staggered-list">
                    <el-card
                        v-for="(article, index) in displayedArticles"
                        :key="article.id"
                        class="glass-card article-item-card"
                        :style="{ '--delay': (index % pageSize) * 0.1 + 's' }"
                        @click="$router.push(`/homes/articleComment/${article.id}`)"
                    >
                      <h3 class="article-title">{{ article.title }}</h3>
                      <p class="article-excerpt">{{ getShortContent(article.content) }}</p>
                      <div class="article-footer">
                        <div class="footer-left">
                          <span class="meta-item"><el-icon><Timer /></el-icon>{{ formatDate(article.createTime) }}</span>
                          <span class="meta-item" v-if="article.createUser"><el-icon><User /></el-icon>{{ article.createUser }}</span>
                        </div>
                        <span class="read-more">阅读原文 <el-icon><ArrowRight /></el-icon></span>
                      </div>
                    </el-card>
                  </transition-group>

                  <div class="pagination-trigger" v-if="hasMore">
                    <el-button :loading="moreLoading" round class="load-more-btn" @click="loadMore">
                      {{ moreLoading ? '正在加载' : '点击加载更多' }}
                    </el-button>
                  </div>
                </div>
                <el-empty v-else-if="!articleLoading" description="空空如也" :image-size="150" />
              </template>
            </el-skeleton>
          </div>
        </el-col>

        <el-col :xs="24" :md="5" :lg="5">
          <div class="sticky-sidebar right-side">
            <div class="home-right-wrapper">

              <HomeRight/>

            </div>
          </div>
        </el-col>
      </el-row>
    </div>
    <Footer />
  </div>
</template>

<style scoped lang="scss">
/* 基础变量复用 */
.page-wrapper {
  background-color: var(--card-bg);
  min-height: 100vh;
}

.main-container {
  display: flex;
  flex-direction: column;
  max-width: 1400px; // 加宽容器以容纳三栏
  margin: 60px auto;
  padding: 0 20px;
}

/* 顶部公告栏 */
.notice-bar-category {
  margin-top: 30px;
  margin-bottom: 25px;
  padding: 20px;
  text-align: center;
  font-weight: bold;
  font-size: 18px;
  color: var(--text);
  background: rgba(var(--bg-rgb), 0.6);
}

.glass-card {
  background: var(--bg);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 12px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.05);
  transition: 0.3s;
}

/* 侧边栏吸顶 */
.sticky-sidebar {
  position: sticky;
  top: 80px;
}

/* 文章分类菜单 */
.custom-menu {
  border: none;
  background: transparent;
  .el-menu-item {
    height: 45px;
    color: var(--text);
    border-radius: 8px;
    margin-bottom: 5px;
    &.is-active {
      background: linear-gradient(90deg, #764ba21a, transparent) !important;
      color: #764ba2;
      font-weight: bold;
    }
  }
}

/* 中间 Hero */
.category-hero {
  background: linear-gradient(135deg, #667eea, #764ba2);
  padding: 30px;
  border-radius: 16px;
  color: #fff;
  margin-bottom: 20px;
  .hero-title { font-size: 26px; margin: 10px 0; }
  .hero-meta { font-size: 13px; opacity: 0.8; }
}

/* 文章卡片级联动画 */
.article-item-card {
  margin-bottom: 18px;
  cursor: pointer;
  opacity: 0;
  animation: cardFadeIn 0.5s ease forwards;
  animation-delay: var(--delay);
  &:hover { transform: translateY(-3px); border-color: #764ba2; }

  .article-title { font-size: 19px; color: var(--text); margin-bottom: 10px; }
  .article-excerpt { font-size: 14px; color: var(--text); opacity: 0.7; line-height: 1.5; margin-bottom: 15px; }

  .article-footer {
    display: flex; justify-content: space-between; border-top: 1px solid rgba(0,0,0,0.04); padding-top: 12px;
    .meta-item { font-size: 12px; color: #909399; margin-right: 15px; display: inline-flex; align-items: center; gap: 4px; }
    .read-more { font-size: 12px; color: #764ba2; }
  }
}

/* 右侧栏特定样式 */
.info-card {
  padding: 20px;
  text-align: center;
  .avatar-placeholder { width: 80px; height: 80px; background: #ddd; border-radius: 50%; margin: 0 auto 15px; border: 3px solid #fff; }
  h4 { color: var(--text); margin-bottom: 5px; }
  .motto { font-size: 12px; color: #909399; margin-bottom: 20px; }
  .stats {
    display: flex; justify-content: space-around;
    .stat-item {
      display: flex; flex-direction: column;
      span { font-weight: bold; color: var(--text); }
      label { font-size: 12px; color: #909399; }
    }
  }
}

/* 动画定义 */
@keyframes cardFadeIn {
  from { opacity: 0; transform: translateY(15px); }
  to { opacity: 1; transform: translateY(0); }
}

.staggered-list-enter-active { transition: all 0.4s; }
.staggered-list-enter-from { opacity: 0; transform: scale(0.98); }

.pagination-trigger { display: flex; justify-content: center; margin-top: 20px; }
.load-more-btn { border-color: #764ba2; color: #764ba2; }

/* 响应式调整 */
@media (max-width: 992px) {
  .main-container { margin-top: 20px; }
  .right-side { margin-top: 20px; position: static; }
}
</style>