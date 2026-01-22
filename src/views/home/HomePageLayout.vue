<script lang="js" setup>
import {ref, onMounted, onUnmounted, watch} from 'vue';
import {
  HomeFilled,
  Files,
  Avatar,
  User,
  SwitchButton,
  Close,
  Clock,
  DocumentCopy,
  IceCreamRound,
  Fries,
  Postcard,
  Link,
  PictureFilled,
  Operation, Headset, Moon, Sunny, Search, Ticket, ChatDotRound // 引入 Search 图标
} from '@element-plus/icons-vue';
import userlogin from "@/assets/default.png"
import {useRouter,useRoute} from 'vue-router';
import {useTokenStore} from "@/stores/token.js"
import useUserInfoStore from "@/stores/userInfo.js";
import {ElMessage, ElMessageBox, ElTooltip} from "element-plus";
import {userInfoServices} from "@/api/user.js";
import {articleListController} from "@/api/article.js";
import articleInfoStore from "@/stores/ArticleInfo.js";
import MoveMenu from "@/components/MoveMenu.vue";
import commentInfoStore from '@/stores/CommentInfo.js'
import {commentCountService} from "@/api/comment.js";
import SvgIcon from "@/components/SvgIcon.vue";

const route = useRoute();
const activeMenu = ref(route.path)
const userInfoStore = useUserInfoStore();
const tokenStore = useTokenStore();
const mobileMenuVisible = ref(false);

// 搜索对话框控制
const searchDialogVisible = ref(false);
const searchQuery = ref('');

const getUserInfo = async () => {
  try {
    if (tokenStore) {
      let result = await userInfoServices();
      userInfoStore.setInfo(result.data);
    }
  } catch (error) {
    console.error('获取用户信息失败:', error);
  }
}

onMounted(() => {
  if (tokenStore.token === '') return;
  getUserInfo();
})

const commentInfo = commentInfoStore();
const CommentList = async () => {
  let result = await commentCountService();
  commentInfo.setInfo(result.data);
};
CommentList();

const articleManage = articleInfoStore();
const getArticleInfo = async () => {
  let result = await articleListController();
  articleManage.setInfo(result.data);
};
getArticleInfo();

const router = useRouter();
const lastScrollTop = ref(0);
const isScrollingDown = ref(false);

const handleScroll = () => {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  isScrollingDown.value = scrollTop > lastScrollTop.value && scrollTop > 56;
  lastScrollTop.value = scrollTop;
};

onMounted(() => {
  window.addEventListener('scroll', handlePageScroll);
  window.addEventListener('scroll', handleScroll);
});

onUnmounted(() => {
  window.removeEventListener('scroll', handlePageScroll);
  window.removeEventListener('scroll', handleScroll);
});

const handleCommand = (command) => {
  if (command === 'logout') {
    ElMessageBox.confirm('你确认要退出登录吗?', '温馨提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
        .then(async () => {
          tokenStore.removeToken()
          userInfoStore.removeInfo()
          if ('caches' in window) {
            caches.keys().then((cacheNames) => {
              cacheNames.forEach((cacheName) => { caches.delete(cacheName) })
            })
          }
          await router.push('/')
          ElMessage.success('退出登录成功')
        })
        .catch(() => {
          ElMessage.info('用户取消了退出登录')
        })
  } else {
    router.push('/homes/' + command)
  }
}

const isShow = ref(true)
let timer = null
onMounted(() => {
  timer = setTimeout(() => { isShow.value = false }, 4000)
})
onUnmounted(() => { clearTimeout(timer) })

const isMobile = ref(window.innerWidth <= 1200);
const drawer = ref(false);
watch(() => window.innerWidth, (newWidth) => {
  isMobile.value = newWidth <= 1200;
  if (!isMobile.value) mobileMenuVisible.value = false;
});

import {darkStore} from "@/stores/darkInfo.js";
const darkstore = darkStore();
const isDark = ref(darkstore.isDark)

const showBackTop = ref(false);
const handlePageScroll = () => {
  const scrollTop = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
  showBackTop.value = scrollTop > 300;
};

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
};


import { articleSearch } from "@/api/search.js"; // 引入搜索API

// 1. 定义搜索相关的响应式数据
const searchResults = ref([]); // 存储搜索结果列表
const isSearching = ref(false); // 加载状态
const hasSearched = ref(false); // 新增：标记是否执行过搜索动作
// 2. 搜索执行函数
const pageNum = ref(1); // 当前页码
const total = ref(0);   // 总条数，用于判断是否还有更多

// 修改后的搜索执行函数
const handleSearch = async () => {
  if (!searchQuery.value.trim()) return;

  isSearching.value = true;
  hasSearched.value = true;
  pageNum.value = 1; // 重新搜索时重置页码

  try {
    const params = {
      pageNum: pageNum.value,
      pageSize: 10,
      keyword: searchQuery.value
    };
    const result = await articleSearch(params);
    searchResults.value = result.data.items || [];
    total.value = result.data.total; // 假设后端返回了总数 total
  } catch (error) {
    console.error('搜索失败:', error);
    searchResults.value = [];
  } finally {
    isSearching.value = false;
  }
};

// 新增：加载更多函数
const loadMore = async () => {
  if (isSearching.value) return;

  pageNum.value++;
  isSearching.value = true;

  try {
    const params = {
      pageNum: pageNum.value,
      pageSize: 10,
      keyword: searchQuery.value
    };
    const result = await articleSearch(params);
    // 将新结果追加到现有列表末尾
    if (result.data.items) {
      searchResults.value.push(...result.data.items);
    }
  } catch (error) {
    console.error('加载更多失败:', error);
    pageNum.value--; // 失败时回滚页码
  } finally {
    isSearching.value = false;
  }
};

// 3. 跳转到详情页并关闭对话框
const goToDetail = (id) => {
  searchDialogVisible.value = false;
  router.push(`/homes/articleComment/${id}`); // 根据你的路由配置调整
};

// ... watch 中记得重置 total ...
watch(searchDialogVisible, (val) => {
  if (!val) {
    searchQuery.value = '';
    searchResults.value = [];
    hasSearched.value = false;
    total.value = 0; // 重置
  }
});



</script>

<template>
  <div class="el-alter">
    <transition name="slide-up-down">
      <el-alert title="欢迎来到我的个人博客" effect="light" v-show="isShow"/>
    </transition>
    <transition name="slide-up-down">
      <el-alert title="部分网页功能还未完善" effect="light" v-show="isShow"/>
    </transition>
  </div>
  <el-container class="layout-container">
    <div class="common-layout">
      <el-menu
          class="nav-bar"
          mode="horizontal"
          router
          :style="{ transform: isScrollingDown ? 'translateY(-100%)' : 'translateY(0)' }"
          :default-active="activeMenu"
      >
        <span class="menu-icon" @click="drawer = !drawer">
          <el-icon><Operation /></el-icon>
        </span>

        <div class="left-container" >
          <div class="desktop-menu" v-if="!mobileMenuVisible">
            <el-tooltip placement="bottom" content="点击返回首页">
              <div class="logo" @click="router.push('/')">My-blog</div>
            </el-tooltip>
            <el-menu-item index="/homes/home"><el-icon><HomeFilled/></el-icon>首页</el-menu-item>
            <el-sub-menu index="1" popper-class="custom-submenu-popper">
              <template #title><el-icon><Files/></el-icon>归档</template>
              <el-menu-item index="/homes/timeline"><el-icon><Clock/></el-icon>时间轴</el-menu-item>
              <el-menu-item index="/homes/category"><el-icon><DocumentCopy/></el-icon>分类</el-menu-item>
              <el-menu-item index="/homes/tag"><el-icon><Ticket /></el-icon>标签</el-menu-item>
            </el-sub-menu>
            <el-sub-menu index="2" popper-class="custom-submenu-popper">
              <template #title><el-icon><IceCreamRound/></el-icon>其他</template>
              <el-menu-item index="/tree-hole"><el-icon><Fries/></el-icon>树洞</el-menu-item>
              <el-menu-item index="/message"><el-icon><Postcard/></el-icon>留言板</el-menu-item>
              <el-menu-item index="/homes/music"><el-icon><Headset /></el-icon>音乐</el-menu-item>
            </el-sub-menu>
            <el-menu-item index="/homes/friendLink"><el-icon><Link/></el-icon>友链</el-menu-item>
            <el-menu-item index="/homes/about"><el-icon><Avatar/></el-icon>关于</el-menu-item>
            <el-menu-item index="/homes/photo"><el-icon><PictureFilled/></el-icon>相册</el-menu-item>
          </div>
        </div>

        <div class="right-container">
          <div class="theme-wrapper">
            <el-switch
                v-model="isDark"
                size="large"
                inline-prompt
                :active-icon="Moon"
                :inactive-icon="Sunny"
                active-color="#30354d"
                inactive-color="#f7d046"
                @change="darkstore.toggleDark()"
            />
          </div>

          <el-tooltip content="搜索文章" placement="bottom">
            <div class="search-btn-wrapper" @click="searchDialogVisible = true">
              <SvgIcon icon-class="icon-sousuo" style="width: 22px; height: 22px;"></SvgIcon>
            </div>
          </el-tooltip>

          <el-dropdown placement="bottom-end" @command="handleCommand">
            <div class="user-avatar-wrapper" @click="tokenStore.token===''?router.push('/homes/login'):null">
              <el-avatar :size="36" :src="userInfoStore.info.userPic ? userInfoStore.info.userPic : userlogin"/>
            </div>
            <template v-if="tokenStore.token!==''" #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logined" :icon="User">个人主页</el-dropdown-item>
                <el-dropdown-item command="logout" :icon="SwitchButton">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-menu>

      <el-main style="padding: 0;margin: 0;">
        <router-view></router-view>
      </el-main>
    </div>
  </el-container>

  <el-dialog
      v-model="searchDialogVisible"
      title="搜索文章"
      width="550px"
      :append-to-body="true"
      destroy-on-close
      class="custom-search-dialog"
  >
    <el-input
        v-model="searchQuery"
        placeholder="请输入搜索关键词..."
        :prefix-icon="Search"
        clearable
        @keyup.enter="handleSearch"
        @clear="searchResults = []"
    >
      <template #append>
        <el-button :icon="Search" @click="handleSearch" />
      </template>
    </el-input>

    <div class="search-results-container" v-loading="isSearching">

      <div v-if="searchResults.length > 0" class="result-list">
        <div
            v-for="item in searchResults"
            :key="item.id"
            class="result-item"
            @click="goToDetail(item.id)"
        >
          <img :src="item.coverImg" class="result-cover" alt="文章封面" />
          <div class="result-info">
            <div class="result-title" v-html="item.title"></div>
            <div class="result-meta">
              <span><el-icon><Clock /></el-icon> {{ item.createTime.split(' ')[0] }}</span>
              <span><el-icon><ChatDotRound /></el-icon> {{ item.commentCount }}</span>
            </div>
          </div>
        </div>

        <div v-if="searchResults.length < total" class="load-more-wrapper">
          <el-button link :loading="isSearching" @click="loadMore">
            {{ isSearching ? '加载中...' : '点击加载更多' }}
          </el-button>
        </div>
        <div v-else class="no-more-tips">已经到底啦 ~</div>
      </div>

      <div v-else-if="!hasSearched" style="margin-top: 30px; text-align: center;">
        <el-empty :image-size="80" description="开启你的搜索之旅吧" />
      </div>

      <div v-else style="margin-top: 30px; text-align: center;">
        <el-empty :image-size="80" description="未找到相关文章，换个词试试？" />
      </div>
    </div>
  </el-dialog>

  <el-drawer v-model="drawer" :with-header="true" size="50%" direction="ltr" :show-close="false" class="drawer-panel">
    <template #header>
      <span style="font-size: 1.2rem">导航</span>
      <el-button :icon="Close" style="background: none;font-size: 1.5rem;width: 30px;border: none" @click="drawer = false"/>
    </template>
    <template #default>
      <MoveMenu @update:closeDrawer="drawer = false"/>
    </template>
  </el-drawer>

  <div v-if="showBackTop" class="custom-backtop" @click="scrollToTop">
    <SvgIcon icon-class="icon-xiangsufeng_huojian" style="width: 40px; height: 40px;" />
  </div>
</template>

<style scoped lang="scss">
// 基础样式
.custom-backtop {
  position: fixed;
  right: 30px;
  bottom: 30px;
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 1000;
  transition: all 0.3s ease;
  &:hover { transform: translateY(-2px); }
}

.el-alter {
  display: flex;
  width: 300px;
  position: fixed;
  top: 70px;
  right: 0;
  z-index: 1000;
  flex-direction: column;
  gap: 10px;
  .el-alert {
    height: 60px;
    width: 100%;
    background-color: var(--card-bg);
    color: var(--text);
    border-radius: 10px;
    box-shadow: 0 2px 4px var(--shadow);
  }
  .slide-up-down-enter-from, .slide-up-down-leave-to { transform: translateY(-100%); opacity: 0; }
  .slide-up-down-enter-to, .slide-up-down-leave-from { transform: translateY(0); opacity: 1; }
  .slide-up-down-enter-active, .slide-up-down-leave-active { transition: all 0.6s ease; position: absolute; }
}

.common-layout { height: 100%; width: 100%; }

.nav-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: var(--nav-bg);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border);
  position: fixed;
  top: 0; left: 0; right: 0;
  height: 56px;
  z-index: 1000;
  transition: transform 0.3s ease;
  .menu-icon { display: none; }
  .desktop-menu {
    display: flex;
    align-items: center;
    width: 100%;
    height: 56px;
    @media screen and (max-width: 1200px) { display: none !important; }
  }

  @media screen and (max-width: 1200px) {
    .menu-icon { display: block; font-size: 20px; font-weight: bold; margin: 10px; cursor: pointer; }
  }

  .left-container {
    height: 100%;
    display: flex;
    align-items: center;
    .logo {
      font-size: 20px;
      font-weight: bold;
      cursor: pointer;
      height: 100%;
      line-height: 56px;
      padding: 0 20px;
      color: var(--text);
    }
    .el-menu-item {
      height: 100%;
      line-height: 56px;
      padding: 0 20px;
      position: relative;
      &::after {
        content: '';
        position: absolute;
        bottom: 0; left: 0;
        width: 0; height: 2px;
        background-color: var(--accent);
        transition: width 0.3s ease;
      }
      &:hover::after { width: 100%; }
      &.is-active { color: var(--text); }
      &:hover { color: var(--text); background-color: rgba(255, 255, 255, 0); }
    }
    .el-sub-menu{
      .el-menu-item {
        height: 100%;
        line-height: 56px;
        position: relative;
        &.is-active { color: var(--text); }
        &:hover { background-color: rgba(255, 255, 255, 0); }
      }
      :hover{ background-color: rgba(255, 255, 255, 0); }
    }
  }

  .right-container {
    height: 100%;
    display: flex;
    align-items: center;
    padding-right: 20px;
    gap: 16px;

    .theme-wrapper {
      display: flex;
      align-items: center;
      border-radius: 30%;
      transition: all 0.3s ease;
      &:hover {
        border: 1px solid rgb(255, 255, 255);
        transform: scale(1.1);
      }
    }

    .search-btn-wrapper {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border-radius: 40%;
      cursor: pointer;
      transition: all 0.3s ease;
      color: var(--text);

      &:hover {
        border: 1px solid rgb(255, 255, 255);
        transform: scale(1.1);
      }
    }

    .user-avatar-wrapper {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 2px;
      border-radius: 50%;
      cursor: pointer;
      transition: all 0.3s ease;
      border: 2px solid transparent;

      &:hover {
        border-color: var(--accent);
        transform: translateY(-2px);
      }

      .el-avatar {
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }
    }

    :deep(.el-tooltip__trigger:focus-visible) {
      outline: none;
    }
  }
}

// 搜索对话框样式
:deep(.custom-search-dialog) {
  border-radius: 12px;
  overflow: hidden;
  .el-dialog__header {
    margin-right: 0;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }
  .el-input__wrapper {
    box-shadow: 0 0 0 1px var(--el-border-color) inset;
    &:hover { box-shadow: 0 0 0 1px var(--accent) inset; }
    &.is-focus { box-shadow: 0 0 0 1px var(--accent) inset !important; }
  }
}

.custom-submenu-popper {
  border: 1px solid #e0e0e0 !important;
  border-radius: 6px !important;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1) !important;
  .el-menu-item {
    color: #333 !important;
    &:hover { background-color: #eee !important; color: #824af1 !important; }
    &.is-active { background-color: #f0eef8 !important; color: #824af1 !important; }
  }
}

.el-menu--horizontal .el-menu-item:not(.is-disabled):focus,
.el-menu--horizontal .el-menu-item:not(.is-disabled):hover {
  background-color: transparent !important;
  outline: none;
}


.search-results-container {
  margin-top: 20px;
  max-height: 400px;
  overflow-y: auto;
  padding-right: 5px;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: var(--el-border-color-lighter);
    border-radius: 10px;
  }

  .result-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .result-item {
    display: flex;
    gap: 15px;
    padding: 10px;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.2s ease;
    border: 1px solid transparent;

    &:hover {
      background-color: var(--el-fill-color-light);
      border-color: var(--accent);
    }

    .result-cover {
      width: 80px;
      height: 60px;
      object-fit: cover;
      border-radius: 4px;
    }

    .result-info {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;

      .result-title {
        font-weight: bold;
        font-size: 14px;
        color: var(--text);
        // 如果想做标题高亮，可以在后端处理或前端正则替换
      }

      .result-meta {
        font-size: 12px;
        color: var(--el-text-color-secondary);
        display: flex;
        gap: 15px;
        align-items: center;
      }
    }
  }
}

.load-more-wrapper {
  text-align: center;
  padding: 15px 0;
  .el-button {
    color: var(--accent);
    font-size: 13px;
  }
}

.no-more-tips {
  text-align: center;
  padding: 15px 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  opacity: 0.7;
}
</style>