<template>
  <div class="tag-articles-page">
    <div class="tag-header-banner">
      <h2 class="tag-display-title">{{ currentTagName }}</h2>
    </div>

    <div class="image-container">
      <el-container>
        <el-aside width="75%">
          <div class="left-article">
            <el-skeleton v-show="isLoading" :rows="3" :items="5" class="article-skeleton" />

            <div
                class="el-card article-card-item"
                v-show="!isLoading"
                v-for="(article, index) in articles"
                :key="article.id"
            >
              <div :class="['article-layout', { 'image-left': index % 2 === 0, 'image-right': index % 2 === 1 }]">
                <div class="article-image-wrapper" @click="$router.push(`/homes/articleComment/${article.id}`)">
                  <img v-lazy="article.coverImg" alt="文章图片" class="articlePage">
                  <div class="article-category">{{ getCategoryName(article.categoryId) }}</div>
                </div>

                <div class="articleContent">
                  <div class="article-title-wrapper" @click="$router.push(`/homes/articleComment/${article.id}`)">
                    <span class="title-text-span">{{ article.title }}</span>
                  </div>

                  <div class="article-stats-wrapper">
                    <span>
                      <SvgIcon iconClass="icon-pinglun" style="width: 1.5em; height: 1.5em; vertical-align: -0.3em;"/>
                      评论: {{ articleCommentsCount[article.id] || 0 }}

                      <SvgIcon
                          @click="handleLike(article)"
                          icon-class="icon-dianzan"
                          :className="article.likeCount === 1 ? 'icon-dianzan-active' : 'svg-icon'"
                          style="width: 2.2em; height: 2.2em; vertical-align: -0.65em; cursor: pointer;"
                      />
                      点赞: {{ article.allLike || 0 }}

                      <SvgIcon
                          @click="handleCollect(article)"
                          iconClass="icon-shoucang2"
                          :className="article.collectCount === 1 ? 'icon-shoucang-active' : 'svg-icon'"
                          style="width: 1.5em; height: 1.5em; vertical-align: -0.3em; cursor: pointer;"
                      />
                      收藏: {{ article.allCollect || 0 }}
                    </span>
                  </div>

                  <div class="article-summary-wrapper">
                    <div v-html="getShortContent(article.content)"></div>
                  </div>

                  <div class="article-tags-row" v-if="article.tags && article.tags.length > 0">
                    <el-tag v-for="tag in article.tags" :key="tag.id" size="small" class="article-tag-yellow">
                      {{ tag.name }}
                    </el-tag>
                  </div>

                  <div class="article-time-wrapper">
                    <span>发布于: {{ article.createTime }}</span>
                  </div>
                </div>
              </div>
            </div>

            <el-empty v-if="!isLoading && articles.length === 0" description="该标签下暂无文章" />

            <el-pagination
                v-if="articles.length > 0"
                v-model:current-page="pageNum"
                v-model:page-size="pageSize"
                layout="prev, pager, next"
                background
                :total="total"
                @current-change="onCurrentChange"
                style="margin-top: 20px; justify-content: center"
            />

            <el-divider v-if="articles.length > 0">-- 到达页面底部啦 --</el-divider>
          </div>
        </el-aside>

        <el-main>
          <div class="right-userLogo">
            <home-right />
          </div>
        </el-main>
      </el-container>
    </div>
    <Footer />
  </div>
</template>

<script setup lang="js">
import { ref, onMounted, onUnmounted, nextTick, watch } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus'; // 导入消息提示
import { useTokenStore } from '@/stores/token.js'; // 导入 Token Store

import { tagList, articleTagList } from '@/api/taglist.js';
import { articleInfoServices } from '@/api/article';
import { commentList } from "@/api/comment.js";
import {
  articleAddLike, articleDeleteLike, articleLikeListService, articleListByArticleId,
  articleAddCollect, articleDeleteCollect, articleCollectListService, articleListByCollectId
} from "@/api/likeCollect.js";

import articleInfoStore from "@/stores/ArticleInfo.js";
import categoryManageStore from '@/stores/categoryInfo.js';
import HomeRight from '@/components/homeRight.vue';
import Footer from "@/components/footer.vue";
import SvgIcon from '@/components/SvgIcon.vue';

const route = useRoute();
const articleManage = articleInfoStore();
const categoryStore = categoryManageStore();
const tokenStore = useTokenStore(); // 获取 token 状态

// --- 状态变量 ---
const isLoading = ref(true);
const articles = ref([]);
const currentTagName = ref('');
const articleCommentsCount = ref({});
const observer = ref(null);

// 分页条数据
const pageNum = ref(1);
const total = ref(0);
const pageSize = ref(10);
// 存储该标签下所有符合条件的文章（用于前端分页）
const allTagArticles = ref([]);

// --- 辅助函数 ---
const getShortContent = (content) => {
  if (!content) return '';
  const text = content.replace(/<[^>]+>/g, '');
  return text.length > 80 ? text.slice(0, 80) + '...' : text;
};

const getCategoryName = (id) => {
  const cate = categoryStore.info?.find(c => c.id === id);
  return cate ? cate.categoryName : '未分类';
};

// 动画观察者
const initObserver = () => {
  if (observer.value) observer.value.disconnect();
  const options = { threshold: 0.1 };
  observer.value = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('article-fade-in');
        observer.value.unobserve(entry.target);
      }
    });
  }, options);
  document.querySelectorAll('.article-card-item').forEach(card => observer.value.observe(card));
};

// --- 核心修复：智能更新文章统计数据 ---
const refreshArticleStats = async (article) => {
  // 1. 获取【公共数据】（总点赞数、总收藏数）
  // 即使未登录，通常也可以查看文章有多少人点赞
  try {
    const [allL, allC] = await Promise.all([
      articleLikeListService(article.id),
      articleCollectListService(article.id)
    ]);
    article.allLike = allL.data.length;
    article.allCollect = allC.data.length;
  } catch (e) {
    console.error("获取文章公共数据失败", e);
    article.allLike = 0;
    article.allCollect = 0;
  }

  // 2. 获取【个人状态】（我是否点赞、我是否收藏）
  // 关键判断：只有已登录才发送请求，避免游客访问触发 401 报错
  if (tokenStore.token) {
    try {
      const [likes, collects] = await Promise.all([
        articleListByArticleId(article.id),
        articleListByCollectId(article.id)
      ]);
      // 后端返回数组，长度 > 0 表示已点赞/收藏
      article.likeCount = likes.data.length;
      article.collectCount = collects.data.length;
    } catch (e) {
      console.error("获取个人交互状态失败", e);
    }
  } else {
    // 未登录默认状态为 0
    article.likeCount = 0;
    article.collectCount = 0;
  }
};

// --- 数据加载逻辑 ---
const fetchTagArticles = async () => {
  isLoading.value = true;
  const tagId = parseInt(route.params.tagId);

  try {
    // 1. 获取标签信息 & 标签文章关联表
    const [relRes, tagRes] = await Promise.all([articleTagList({}), tagList()]);
    const targetTag = tagRes.data.find(t => t.id === tagId);
    currentTagName.value = targetTag ? targetTag.name : '未知标签';

    // 2. 筛选出属于当前标签的文章 ID
    const targetArticleIds = relRes.data
        .filter(rel => rel.tagId === tagId)
        .map(rel => rel.articleId);

    if (targetArticleIds.length === 0) {
      articles.value = [];
      total.value = 0;
      isLoading.value = false;
      return;
    }

    // 3. 获取所有“已发布”的文章
    // 注意：这里需要获取足够多的文章来进行筛选。
    // 如果文章非常多，建议后端增加按 tagId 查询的接口。
    // 目前方案：获取前1000条已发布文章进行前端筛选
    const result = await articleInfoServices({ pageNum: 1, pageSize: 1000, state: "已发布" });

    // 4. 过滤出属于当前标签的文章
    const filtered = result.data.items.filter(article => targetArticleIds.includes(article.id));
    allTagArticles.value = filtered; // 保存全量数据用于分页
    total.value = filtered.length;

    // 5. 执行当前页的数据切片
    updatePageArticles();

  } catch (error) {
    console.error("加载标签文章失败:", error);
    isLoading.value = false;
  }
};

// 更新当前页显示的 list
const updatePageArticles = async () => {
  // 前端分页计算
  const start = (pageNum.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  const pageItems = allTagArticles.value.slice(start, end);

  // 为当前页的文章加载详细数据（点赞、评论等）
  for (let article of pageItems) {
    // 初始化默认值
    if(article.likeCount === undefined) article.likeCount = 0;
    if(article.collectCount === undefined) article.collectCount = 0;

    // 加载交互数据（内部已包含登录判断）
    await refreshArticleStats(article);

    // 加载评论数
    commentList(article.id).then(res => {
      articleCommentsCount.value[article.id] = res.data.length;
    });
  }

  articles.value = pageItems;
  articleManage.setInfo(pageItems);
  isLoading.value = false;

  // DOM 更新后触发动画
  nextTick(initObserver);
};

// 分页页码改变
const onCurrentChange = (num) => {
  pageNum.value = num;
  isLoading.value = true; // 切换页码时显示骨架屏提升体验
  updatePageArticles(); // 重新切片数据
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// --- 交互处理 (带权限校验) ---

// 处理点赞点击
const handleLike = async (article) => {
  if (!tokenStore.token) {
    ElMessage.warning('请先登录后点赞');
    return;
  }
  // 已登录，执行逻辑
  if (article.likeCount === 0) {
    await articleAddLike(article.id);
  } else {
    await articleDeleteLike(article.id);
  }
  await refreshArticleStats(article);
};

// 处理收藏点击
const handleCollect = async (article) => {
  if (!tokenStore.token) {
    ElMessage.warning('请先登录后收藏');
    return;
  }
  // 已登录，执行逻辑
  if (article.collectCount === 0) {
    await articleAddCollect(article.id);
  } else {
    await articleDeleteCollect(article.id);
  }
  await refreshArticleStats(article);
};

// 监听路由参数变化（切换标签时刷新）
watch(() => route.params.tagId, () => {
  pageNum.value = 1;
  fetchTagArticles();
});

onMounted(() => {
  fetchTagArticles();
});

onUnmounted(() => {
  if (observer.value) observer.value.disconnect();
});
</script>

<style lang="scss" scoped>
/* --- 页面基础结构 --- */
.tag-articles-page {
  min-height: 100vh;
  background-color: var(--card-bg);
}

.tag-header-banner {
  padding: 120px 0 40px;
  background: var(--bg);
  text-align: center;
  .tag-display-title {
    font-size: 2.5rem;
    color: #409eff;
    font-family: "Fredericka the Great", sans-serif;
    &::before { content: '#'; color: #ccc; margin-right: 10px; }
  }
}

.image-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 0;

  .el-container {
    width: 80%;
    margin: 10px;

    /* 响应式适配 */
    @media screen and (max-width: 900px) {
      width: 95%;
      .el-aside { width: 100% !important; }
      .el-main { display: none; }
    }
  }
}

/* --- 左侧文章区域 --- */
.left-article {
  padding: 10px;
  background-color: var(--bg);
  border-radius: 15px;
}

/* --- 文章卡片样式 --- */
.article-card-item {
  margin-bottom: 30px;
  border-radius: 15px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  height: 250px;
  overflow: hidden;
  opacity: 0;
  transform: translateY(30px) scale(0.95);
  transition: all 0.8s cubic-bezier(0.25, 0.8, 0.25, 1);

  &.article-fade-in {
    opacity: 1;
    transform: translateY(0) scale(1);
  }

  &:hover {
    transform: translateY(-5px);
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.1);
  }

  /* 移动端适配卡片高度 */
  @media screen and (max-width: 900px) {
    height: auto;
    display: flex;
    flex-direction: column;
  }

  .article-layout {
    display: flex;
    width: 100%;
    height: 100%;

    &.image-left { flex-direction: row; }
    &.image-right { flex-direction: row-reverse; }

    /* 移动端强制垂直排列 */
    @media screen and (max-width: 900px) {
      flex-direction: column !important;
    }
  }
}

/* --- 封面图 --- */
.article-image-wrapper {
  position: relative;
  width: 45%;
  height: 100%;
  overflow: hidden;
  cursor: pointer;

  @media screen and (max-width: 900px) {
    width: 100%;
    height: 200px;
  }

  .articlePage {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.6s ease;
  }

  &:hover .articlePage {
    transform: scale(1.1);
  }

  .article-category {
    position: absolute;
    top: 10px;
    left: 10px;
    background: rgba(0, 0, 0, 0.5);
    color: #fff;
    padding: 4px 10px;
    border-radius: 5px;
    font-size: 12px;
  }
}

/* --- 文章文字内容 --- */
.articleContent {
  width: 55%;
  padding: 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background-color: var(--bg);

  @media screen and (max-width: 900px) {
    width: 100%;
    padding: 15px;
    gap: 10px;
  }

  .article-title-wrapper {
    .title-text-span {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--text);
      transition: color 0.3s;
      &:hover { color: #2977ef; }
    }
  }

  .article-stats-wrapper {
    font-size: 13px;
    color: #8c8c8c;
    margin: 10px 0;
    display: flex;
    align-items: center;
    gap: 15px;

    @media screen and (max-width: 900px) {
      font-size: 12px;
      gap: 10px;
    }
  }

  .article-summary-wrapper {
    font-size: 14px;
    color: #555;
    line-height: 1.6;
    height: 60px;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;

    @media screen and (max-width: 900px) {
      height: auto;
      max-height: 44px;
    }
  }

  .article-tags-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 10px 0;
    .article-tag-yellow {
      background-color: #fdf6ec;
      border-color: #f5dab1;
      color: #e6a23c;
    }
  }

  .article-time-wrapper {
    font-size: 12px;
    color: #999;
  }
}

/* --- 右侧侧边栏 --- */
.right-userLogo {
  padding-left: 20px;
}
</style>