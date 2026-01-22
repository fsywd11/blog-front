<script setup lang="js">
import { onMounted, onUnmounted, ref, watch, nextTick } from 'vue';
import HomeRight from '@/components/homeRight.vue';
import { useRoute } from 'vue-router';
import Footer from "@/components/footer.vue";
import { ElMessage } from 'element-plus';
import Comment from "@/components/Comment.vue";
import { articleInfoById } from "@/api/article.js";
import router from "@/router/index.js";
import { commentList } from "@/api/comment.js";
import { articleCollectListService, articleLikeListService } from "@/api/likeCollect.js";
import 'highlight.js/styles/github.css';
// 引入封装的Markdown预览组件
import MarkdownDisplay from "@/components/MarkdownDisplay.vue";
import qrCodeImg from '@/assets/weixing.png'
const loading = ref(false);
// 获取当前路由信息
const route = useRoute();
const articleId = ref(Number(route.params.id));
// 文章数据
const articleDetail = ref({
  id: 0,
  title: '',
  content: '',
  coverImg: '',
  state: '',
  categoryId: 0,
  createUser: '',
  createTime: '',
  updateTime: '',
});

// 打赏二维码显示控制
const isQrCodeShow = ref(false); // 控制二维码显示/隐藏

// 打赏二维码显示逻辑
const clickAll = () => {
  isQrCodeShow.value = !isQrCodeShow.value; // 切换显示/隐藏状态
};



// ========== 新增：目录悬浮相关响应式数据 ==========
const isDirFixed = ref(false); // 目录是否悬浮
const dirRef = ref(null); // 目录容器的ref
const dirOffsetTop = ref(0); // 目录距离页面顶部的初始距离
const dirWidth = ref(0); // 目录的初始宽度

// 监听路由变化
watch(() => route.params.id, async (newId) => {
  articleId.value = Number(newId);
  await getArticleDetailById();
  await updateAdjacentArticles();
}, { immediate: false });

// ========== 核心优化：生成唯一锚点ID（避免冲突） ==========
const generateAnchorId = (title, index) => {
  // 加入文章ID确保全局唯一
  const cleanTitle = title.replace(/[^\w\s]/gi, '').replace(/\s+/g, '-').toLowerCase();
  return `article-${articleId.value}-anchor-${cleanTitle}-${index}`;
};

// ========== 解析Markdown标题并注入锚点（优化版） ==========
const parseAndInjectAnchors = async () => {
  if (!articleDetail.value.content || !articleContentRef.value) return [];

  // 步骤1：解析Markdown标题
  const lines = articleDetail.value.content.split('\n');
  const titles = [];
  let inCodeBlock = false;
  let titleIndex = 0;

  lines.forEach((line) => {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      return;
    }
    if (inCodeBlock) return;

    const titleMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (titleMatch) {
      const level = titleMatch[1].length;
      const titleText = titleMatch[2].trim();
      if (!titleText) return;

      const anchorId = generateAnchorId(titleText, titleIndex);
      titles.push({
        title: titleText,
        id: anchorId,
        level: level,
        tagName: `H${level}`,
        indent: level - 1
      });
      titleIndex++;
    }
  });

  // 步骤2：等待MdPreview完全渲染
  await new Promise(resolve => setTimeout(resolve, 300));

  // 步骤3：为标题标签手动添加ID（强制注入，避免渲染丢失）
  const contentEl = articleContentRef.value.querySelector('.article-content-text');
  if (contentEl) {
    const headingElements = contentEl.querySelectorAll('h1, h2, h3, h4, h5, h6');
    // 按标题级别过滤，避免非文章标题干扰
    const validHeadings = Array.from(headingElements).filter(el =>
        titles.some(t => t.level === Number(el.tagName.slice(1)))
    );

    validHeadings.forEach((el, idx) => {
      if (idx < titles.length) {
        el.id = titles[idx].id;
        el.dataset.anchor = titles[idx].id; // 额外标记，方便调试
        el.tabIndex = -1; // 确保可聚焦
      }
    });
  }

  // ========== 新增：获取目录的初始位置和宽度 ==========
  await nextTick();
  if (dirRef.value) {
    const rect = dirRef.value.getBoundingClientRect();
    dirOffsetTop.value = rect.top + window.scrollY; // 距离页面顶部的绝对距离
    dirWidth.value = rect.width; // 初始宽度
  }

  return titles;
};

// ========== 新增：监听滚动事件，控制目录悬浮 ==========
const handleScroll = () => {
  const scrollTop = window.scrollY;
  // 判断是否滚动到目录顶部
  isDirFixed.value = scrollTop >= dirOffsetTop.value - 20; // 20px偏移量，提前悬浮
};

onMounted(async () => {
  await getArticleDetailById();
  await updateAdjacentArticles();
  window.addEventListener('resize', handleResize);
  handleResize();
  // ========== 新增：添加滚动监听 ==========
  window.addEventListener('scroll', handleScroll);
});

// 根据ID查找文章信息
async function getArticleDetailById() {
  try {
    const res = await articleInfoById(route.params.id);
    if (!res.data) {
      ElMessage.warning('没有更多的文章了');
      await router.push({ path: '/' });
      return;
    }
    res.data.createTime = res.data.createTime.split(' ')[0];
    res.data.updateTime = res.data.updateTime.split(' ')[0];
    articleDetail.value = res.data;
    loading.value = true;

    await nextTick();

    titles.value = await parseAndInjectAnchors(); // 替换原fetchMarkdownTitles
    // 延迟初始化监听，确保DOM完全渲染
    setTimeout(() => {
      initScrollListener();
    }, 100);
  } catch (error) {
    ElMessage.error('加载文章失败');
    console.error('文章加载错误:', error);
  }
}

// 查找上一篇/下一篇文章ID
const findPreviousPublishedArticle = async () => {
  let prevId = articleId.value - 1;
  while (prevId > 0) {
    try {
      const res = await articleInfoById(prevId);
      if (res.data && res.data.state === '已发布') return prevId;
    } catch (error) { console.log(`检查文章ID ${prevId} 出错:`, error); }
    prevId--;
  }
  return null;
};

const findNextPublishedArticle = async () => {
  let nextId = articleId.value + 1;
  const maxCheckCount = 100;
  let checkCount = 0;
  while (checkCount < maxCheckCount) {
    try {
      const res = await articleInfoById(nextId);
      if (res.data && res.data.state === '已发布') return nextId;
    } catch (error) { console.log(`检查文章ID ${nextId} 出错:`, error); }
    nextId++;
    checkCount++;
  }
  return null;
};

// 存储上一篇和下一篇ID
const previousArticleId = ref(null);
const nextArticleId = ref(null);
const updateAdjacentArticles = async () => {
  previousArticleId.value = await findPreviousPublishedArticle();
  nextArticleId.value = await findNextPublishedArticle();
};

// 评论相关
const comments = ref([]);
const loadComments = async () => {
  try {
    const result = await commentList(route.params.id);
    comments.value = result.data;
  } catch (error) {
    ElMessage.error('加载评论失败');
    console.error('评论加载错误:', error);
  }
};
watch(() => route.params.id, loadComments, { immediate: true });

// 字数统计
const countWords = (content) => {
  if (!content) return 0;
  const textWithoutHtml = content.replace(/<[^>]*>/g, '');
  const chineseCount = textWithoutHtml.match(/[\u4e00-\u9fa5\uff00-\uffff]/g)?.length || 0;
  const englishCount = textWithoutHtml.match(/[a-zA-Z0-9_-]+/g)?.length || 0;
  return chineseCount + englishCount;
};

// 点赞收藏计数
const likeCount = ref(0);
const collectCount = ref(0);
const loadLikeAndCollectCount = async () => {
  try {
    const [likeResult, collectResult] = await Promise.all([
      articleLikeListService(route.params.id),
      articleCollectListService(route.params.id)
    ]);
    likeCount.value = likeResult.data.length;
    collectCount.value = collectResult.data.length;
  } catch (error) {
    console.error('加载点赞收藏数据错误:', error);
  }
};
loadLikeAndCollectCount();

// 锚点目录相关
const isVisible = ref(true);
let scrollHandler = null;
const titles = ref([]);
const currentIndex = ref(0);
const articleContentRef = ref(null);

// ========== 锚点跳转函数（精准定位） ==========
const handleAnchorClick = async (anchor, idx) => {
  await nextTick();
  const targetEl = document.getElementById(anchor.id);
  if (!targetEl || !articleContentRef.value) return;

  const contentEl = articleContentRef.value;
  const isWindowScroll = contentEl.scrollHeight <= contentEl.clientHeight;
  const offsetTop = 80; // 偏移量（适配导航栏/悬浮目录高度）

  // 手动计算滚动位置，替代原生scrollIntoView
  if (isWindowScroll) {
    // 页面整体滚动
    const elTop = targetEl.getBoundingClientRect().top;
    window.scrollTo({
      top: window.scrollY + elTop - offsetTop,
      behavior: 'smooth'
    });
  } else {
    // 文章容器滚动
    const elTop = targetEl.getBoundingClientRect().top - contentEl.getBoundingClientRect().top;
    contentEl.scrollTo({
      top: elTop - offsetTop,
      behavior: 'smooth'
    });
  }

  // 立即更新高亮索引
  currentIndex.value = idx;
};

// ========== 滚动监听（实时更新当前标题） ==========
const initScrollListener = () => {
  // 移除旧的监听事件
  if (scrollHandler) {
    articleContentRef.value?.removeEventListener('scroll', scrollHandler);
    window.removeEventListener('scroll', scrollHandler);
  }

  scrollHandler = () => {
    if (!articleContentRef.value || titles.value.length === 0) return;

    const contentEl = articleContentRef.value;
    // 确定滚动容器和滚动距离
    const isWindowScroll = contentEl.scrollHeight <= contentEl.clientHeight;
    const scrollTop = isWindowScroll ? window.scrollY : contentEl.scrollTop;
    const viewportTop = isWindowScroll ? 0 : contentEl.getBoundingClientRect().top;
    const offsetTop = 80; // 和跳转用同一个偏移量

    let closestIndex = 0;
    let minDistance = Infinity;

    // 遍历所有标题，找到距离滚动位置最近的标题
    titles.value.forEach((title, idx) => {
      const el = document.getElementById(title.id);
      if (!el) return;

      // 计算标题顶部到滚动容器顶部的绝对距离
      const elTop = el.getBoundingClientRect().top - viewportTop + scrollTop - offsetTop;
      // 计算标题与当前滚动位置的距离
      const distance = Math.max(0, scrollTop - elTop);

      // 找到距离最近的标题
      if (distance < minDistance) {
        minDistance = distance;
        closestIndex = idx;
      }
      // 特殊情况：标题在滚动位置下方，选中该标题
      if (elTop > scrollTop && elTop - scrollTop < minDistance) {
        minDistance = elTop - scrollTop;
        closestIndex = idx;
      }
    });

    // 仅在索引变化时更新
    if (currentIndex.value !== closestIndex) {
      currentIndex.value = closestIndex;
    }
  };

  // 绑定到容器和window，兼容所有滚动场景
  articleContentRef.value?.addEventListener('scroll', scrollHandler);
  window.addEventListener('scroll', scrollHandler);
  // 初始化执行一次
  scrollHandler();
};

// 窗口大小监听
const handleResize = () => {
  // 窗口大小变化时重新计算目录位置和宽度
  if (dirRef.value) {
    const rect = dirRef.value.getBoundingClientRect();
    dirOffsetTop.value = rect.top + window.scrollY;
    dirWidth.value = rect.width;
  }
};
// 组件卸载清理
onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  window.removeEventListener('scroll', handleScroll);
  if (scrollHandler) {
    articleContentRef.value?.removeEventListener('scroll', scrollHandler);
    window.removeEventListener('scroll', scrollHandler);
  }
});
</script>

<template>
  <div class="login-container">
    <el-container>
      <el-header></el-header>
      <div class="all-container">
        <!-- 左边博客文章 -->
        <el-aside>
          <div class="left-article-comment">
            <div class="head_title" :style="`background-image: url('${articleDetail.coverImg}')`">
              <div class="head_title_text">
                <div class="title">{{ articleDetail.title }}</div>
                <div class="statistics">
                  <div>字数统计:{{ countWords(articleDetail.content) }}</div>
                </div>
                <div class="statistics">
                  <div>访问量:0</div>
                  <div>评论数:{{ comments.length }}</div>
                  <div>点赞量:{{ likeCount }}</div>
                  <div>收藏量:{{ collectCount }}</div>
                </div>
                <div class="time">
                  <div>发布：{{ articleDetail.createTime }}</div>
                  <div>更新：{{ articleDetail.updateTime }}</div>
                </div>
              </div>
            </div>

            <!-- 文章内容容器 -->
            <div ref="articleContentRef">
              <MarkdownDisplay
                  :content="articleDetail.content"
                  :isHtml="false"
                  class="article-content-text"
              />
            </div>

            <div class="copyright">
              <div class="author"><strong>本文作者： 神名代理人</strong></div>
              <div class="link"><strong>本文链接： http://localhost:5173/homes/home</strong></div>
              <div class="license">
                <div><strong>版权声明： </strong></div>
                <div class="license_text">
                  本站所有文章除特别声明外，均采用
                  <a class="copyright_a" href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh" target="_blank">
                    CC BY - NC - SA 4.0
                  </a>
                  许可协议。转载请注明文章出处！
                </div>
              </div>
            </div>

            <div class="tipping" :class="{ 'show-qrcode': isQrCodeShow }">
              <div class="tipping_text" @click="clickAll()">
                <span>{{ isQrCodeShow ? '收起二维码' : 'ヾ(≧▽≦*)o！' }}</span>
              </div>
              <!-- 二维码显示区域 -->
              <div class="qrCode-container" v-if="isQrCodeShow">
                <div class="qrCode">
                  <div>
                    <img :src="qrCodeImg" alt="微信二维码" />
                  </div>
                </div>
              </div>
            </div>

            <div class="goOn">
              <div v-if="previousArticleId">
                <el-link @click="$router.push(`/homes/articleComment/${previousArticleId}`)">上一篇</el-link>
              </div>
              <div v-if="nextArticleId">
                <el-link @click="$router.push(`/homes/articleComment/${nextArticleId}`)">下一篇</el-link>
              </div>
            </div>

            <Comment :articleId="articleId" v-if="loading" :key="articleId" />
          </div>
        </el-aside>

        <!-- 右边用户栏和目录 -->
        <el-main>
          <div class="right-userLogo">
            <home-right />
            <!-- 文章目录组件 -->
            <div
                ref="dirRef"
                class="anchor-directory"
                v-if="isVisible && titles.length"
                :style="{
                position: isDirFixed ? 'fixed' : 'static',
                top: isDirFixed ? '55px' : 'auto',
                right: isDirFixed ? 'auto' : 'auto',
                width: isDirFixed ? `${dirWidth}px` : 'auto',
                zIndex: isDirFixed ? 999 : 'auto',
                overflowX: 'hidden'
              }"
            >
              <div class="directory-title">文章目录</div>
              <div class="directory-content">
                <ul class="heading-list">
                  <li
                      class="heading-item"
                      v-for="(anchor, index) in titles"
                      :key="anchor.id"
                      :class="[`level-${anchor.tagName.toLowerCase()}`, currentIndex === index ? 'active' : '']"
                      @click="handleAnchorClick(anchor, index)"
                  >
                    {{ anchor.title }}
                  </li>
                </ul>
              </div>
            </div>
            <div class="anchor-directory empty-tip" v-if="isVisible && !titles.length">
              暂无目录
            </div>
          </div>
        </el-main>
      </div>
    </el-container>
  </div>
  <div style="width: 100%">
    <Footer />
  </div>
</template>

<style scoped lang="scss">
// 全局样式
.login-container {
  width: 100%;
  min-height: 100vh;
  background-color: var(--card-bg);
  display: flex;
  flex-direction: column;
  align-items: center;

  box-sizing: border-box;

  .el-container {
    width: 80%;
    display: flex;
    flex-direction: column;

    .all-container {
      display: flex;
      gap: 20px;
      flex: 1;
    }
  }
}

// 左侧文章区域
.el-aside {
  width: 75%;
  flex: none;

  .left-article-comment {
    background-color: var(--bg);
    border-radius: 15px;
    padding: 10px;
    box-sizing: border-box;
    box-shadow: 0 10px 20px rgba(0, 0, 0, 0.1);
  }
}

// 右侧目录区域
.el-main {
  width: 25%;
  flex: none;
  padding: 0;

  .right-userLogo {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
}

// 文章标题区域
.head_title {
  width: 100%;
  height: 20rem;
  border-radius: 10px;
  background-size: cover;
  background-position: center;
  margin-bottom: 20px;
  position: relative;

  .head_title_text {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    padding: 20px;
    box-sizing: border-box;
    background: linear-gradient(transparent, rgba(0,0,0,0.7));
    color: white;

    .title {
      font-size: 2.5rem;
      font-weight: bold;
      margin-bottom: 15px;
      text-shadow: 0 2px 4px rgba(0,0,0,0.5);
    }

    .statistics {
      display: flex;
      gap: 15px;
      margin-bottom: 8px;
      font-size: 0.9rem;

      div {
        background-color: rgba(255,255,255,0.2);
        padding: 5px 10px;
        border-radius: 4px;
      }
    }

    .time {
      display: flex;
      gap: 15px;
      font-size: 0.8rem;
      opacity: 0.9;
    }
  }
}

// 版权信息样式
.copyright {
  font-size: 0.8rem;
  padding: 15px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  margin-bottom: 20px;

  .author, .link {
    margin-bottom: 10px;
    display: flex;
    align-items: center;
  }

  .license {
    display: flex;
    gap: 10px;
    align-items: flex-start;

    @media (max-width: 900px) {
      flex-direction: column;
      gap: 5px;
    }
  }

  .copyright_a {
    color: var(--el-color-primary);
    text-decoration: none;
    &:hover {
      text-decoration: underline;
    }
  }
}

// 上下篇导航
.goOn {
  display: flex;
  justify-content: space-between;
  padding: 15px 0;
  border-top: 1px dashed #eee;
  margin-bottom: 20px;

  .el-link {
    color: var(--el-text-color-secondary);
    &:hover {
      color: var(--el-color-primary);
    }
  }
}

// 目录样式
.anchor-directory {
  background-color: var(--bg);
  border: 2px solid #ccc;
  border-radius: 15px;
  padding: 15px;
  animation: directoryEnter 0.5s ease forwards;
  opacity: 0;
  transform: translateY(20px);
  transition: all 0.3s ease;

  .directory-title {
    font-size: 1.1rem;
    font-weight: bold;
    margin-bottom: 15px;
    padding-bottom: 8px;
    border-bottom: 1px solid #eee;
    position: relative;
    padding-left: 15px;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      height: 100%;
      width: 4px;
      background-color: #9744fd;
      border-radius: 2px;
    }
  }

  .directory-content {
    max-height: 500px;

    .heading-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }

    .heading-item {
      padding: 8px 10px;
      margin-bottom: 5px;
      border-radius: 4px;
      cursor: pointer;
      font-size: 0.9rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: all 0.2s;

      &:hover {
        background-color: #f5f7fa;
        transform: translateX(2px);
      }

      &.active {
        background-color: #e6f7ff;
        color: #a42bf4;
        font-weight: 600;
        border-left: 3px solid #a42bf4;
        padding-left: calc(10px - 3px);
      }

      &.level-h1 { padding-left: 10px; }
      &.level-h2 { padding-left: 20px; }
      &.level-h3 { padding-left: 30px; }
      &.level-h4 { padding-left: 40px; }
      &.level-h5 { padding-left: 50px; }
      &.level-h6 { padding-left: 60px; }
    }
  }

  .empty-tip {
    text-align: center;
    padding: 20px;
    color: #999;
    font-size: 0.9rem;
  }
}

// 目录进入动画
@keyframes directoryEnter {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

// 移动端适配
@media screen and (max-width: 900px) {
  .login-container .el-container {
    width: 95%;
  }

  .all-container {
    flex-direction: column !important;
  }

  .el-aside, .el-main {
    width: 100% !important;
  }

  .el-main {
    display: none;
  }

  .head_title {
    height: 15rem;
  }

  .head_title_text .title {
    font-size: 2rem;
  }
}

/* 上下篇导航 */
.goOn {
  display: flex;
  justify-content: space-between;
  margin: 1rem 0;
  padding: 1rem 0;
  border-top: 1px dashed #eee;

  div {
    display: flex;
    align-items: center;
    color: var(--el-text-color-secondary);
    cursor: pointer;
    transition: color 0.2s ease;

    &:hover {
      color: var(--el-color-primary);
    }

    .el-link {
      font-size: 0.9em;
    }
  }
}

/* 打赏区域样式 */
.tipping {
  display: flex;
  flex-direction: column;
  text-align: center;
  font-size: 0.86em;
  font-weight: bold;
  align-items: center;
  justify-content: flex-start;
  margin: 1rem 0;
  height: 60px; /* 默认高度（仅显示按钮） */
  overflow: hidden; /* 隐藏超出部分 */
  transition: height 0.5s ease; /* 高度过渡动画 */

  // 展开状态的样式
  &.show-qrcode {
    height: 280px; /* 展开后高度（包含二维码） */
  }

  .tipping_text {
    margin-top: 0.5em;
    display: flex;
    color: white;
    background-color: #C0A46B;
    width: 20%;
    border: 1px solid var(--el-border-color);
    height: 40px;
    border-radius: 5px;
    justify-content: center;
    align-items: center;
    cursor: pointer;
    transition: background-color 0.3s ease;

    span {
      margin-left: 0.6em;
    }

    &:hover {
      background-color: #fc7444;
    }
  }

  // 二维码容器样式
  .qrCode-container {
    margin-top: 15px;
    width: 100%;
    display: flex;
    justify-content: center; /* 水平居中 */
    align-items: center; /* 垂直居中 */
    flex: 1; /* 占满剩余高度，确保垂直居中 */
    animation: fadeIn 0.5s ease forwards; /* 二维码淡入动画 */
    opacity: 0;
    transform: translateY(10px);
  }

  .qrCode {
    div {
      display: flex;
      flex-direction: column; /* 文字在上，图片在下 */
      align-items: center; /* 文字+图片水平居中 */
      justify-content: center; /* 文字+图片垂直居中 */
      gap: 8px; /* 文字和图片间距 */
    }

    img {
      width: 180px;
      height: 180px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      border-radius: 8px; /* 图片圆角 */
    }
  }

  @media screen and (max-width: 500px) {
    .tipping_text {
      width: 50%;
    }

    &.show-qrcode {
      height: 250px; /* 移动端调整展开高度 */
    }

    .qrCode img {
      width: 150px;
      height: 150px; /* 移动端缩小二维码 */
    }
  }
}

// 二维码淡入动画
@keyframes fadeIn {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* 文章标题区域 */
.head_title {
  border-radius: 0.4rem;
  height: 20rem;
  width: 100%;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;

  .head_title_text {
    display: flex;
    flex-direction: column;
    align-items: self-start;
    color: white;
    font-size: 15px;
    padding: 5%;

    div div {
      background-color: rgba(255, 255, 255, 0.3);
      border-radius: 5px;
      margin: 5px;
      padding: 5px;
    }
    div {
      display: flex;
    }

    .title {
      font-size: 40px;
      margin: 10px 0;
      text-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
  }
}

/* 文章内容样式 */
.article-content {
  margin-bottom: 20px;
  overflow: hidden;
}

/* 版权信息样式 */
.copyright {
  font-size: 0.8em;
  margin: 1rem 0;
  padding: 1rem 2rem;
  border-radius: 0.625rem;
  border: 1px solid var(--el-border-color);

  .license {
    display: flex;

    & > div:nth-child(1) {
      @media screen and (max-width: 910px) {
        width: 100%;
        display: flex;
      }
    }

    @media screen and (max-width: 910px) {
      flex-direction: column;
    }
  }

  .license_text {
    display: flex;
    @media screen and (max-width: 910px) {
      width: 100%;
      margin-top: 0.5rem;
    }
  }

  .copyright_a {
    color: var(--el-text-color-secondary);

    &:hover {
      color: var(--el-color-primary);
      text-decoration: underline;
    }
  }

  & > div {
    margin: 1rem 0;
    display: flex;
    align-items: center;

    strong {
      margin: 0 0.5rem;
      font-weight: bold;
      word-break: break-all;
    }
  }
}
</style>