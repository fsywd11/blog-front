<script setup lang="js">
import { ref, computed, onMounted } from 'vue';
import { photoListService } from "@/api/photo.js";
import { articleCateListService } from "@/api/article.js";
import {useRouter} from 'vue-router';
// --- 数据状态 ---
const photos = ref([]);
const categories = ref([]);
const loadedMap = ref({});
const currentCategory = ref('all');
const router = useRouter();

// --- 分页状态 ---
const currentPage = ref(1);
const pageSize = ref(12);

// --- 优化：预加载核心逻辑 ---
const preloadImage = (url) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = url;
    img.onload = resolve;
    img.onerror = resolve;
  });
};

// --- 获取数据 ---
const initData = async () => {
  try {
    const [photoRes, cateRes] = await Promise.all([
      photoListService(),
      articleCateListService()
    ]);
    photos.value = photoRes.data;
    categories.value = cateRes.data;

    const firstPage = photos.value.slice(0, pageSize.value);
    firstPage.forEach(p => preloadImage(p.thumbnailUrl));
  } catch (error) {
    console.error("Failed to fetch data:", error);
  }
};

onMounted(() => {
  initData();
});

// --- 计算属性 ---
const filteredPhotos = computed(() => {
  if (currentCategory.value === 'all') return photos.value;
  return photos.value.filter(p => p.categoryName === currentCategory.value);
});

const paginatedPhotos = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  return filteredPhotos.value.slice(start, start + pageSize.value);
});

const totalPages = computed(() => Math.ceil(filteredPhotos.value.length / pageSize.value));

// --- 交互逻辑 ---
const changeCategory = (name) => {
  currentCategory.value = name;
  currentPage.value = 1;
};

const goToPage = (page) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
};

// --- 模态框逻辑 ---
const modalOpen = ref(false);
const currentPhoto = ref({});
const currentIndex = ref(0);

const openModal = (photo) => {
  currentPhoto.value = photo;
  currentIndex.value = filteredPhotos.value.findIndex(p => p.id === photo.id);
  modalOpen.value = true;
  document.body.style.overflow = 'hidden';
  prefetchNeighbors(currentIndex.value);
};

const prefetchNeighbors = (index) => {
  const next = filteredPhotos.value[index + 1];
  const prev = filteredPhotos.value[index - 1];
  if (next) preloadImage(next.url);
  if (prev) preloadImage(prev.url);
};

const closeModal = () => {
  modalOpen.value = false;
  document.body.style.overflow = '';
};

const shiftPhoto = (step) => {
  const newIdx = currentIndex.value + step;
  if (newIdx >= 0 && newIdx < filteredPhotos.value.length) {
    currentIndex.value = newIdx;
    currentPhoto.value = filteredPhotos.value[newIdx];
    const prefetchIdx = step > 0 ? newIdx + 1 : newIdx - 1;
    if (filteredPhotos.value[prefetchIdx]) preloadImage(filteredPhotos.value[prefetchIdx].url);
  }
};

const downloadImage = (url) => {
  window.open(url, '_blank');
};
</script>

<template>
  <div class="gallery-app">
    <main class="main-content">
      <div class="photo-grid">
        <div
            v-for="photo in paginatedPhotos"
            :key="photo.id"
            class="photo-card"
            @click="openModal(photo)"
        >
          <div class="img-box" :class="{ loaded: loadedMap[photo.id] }">
            <img :src="photo.thumbnailUrl" @load="loadedMap[photo.id] = true" loading="lazy" decoding="async" />
            <div class="info-mask">
              <span>{{ photo.title }}</span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="paginatedPhotos.length === 0" class="empty-hint">暂无图片数据</div>

      <div class="pagination-section">
        <span class="total-count">共 {{ filteredPhotos.length }} 条</span>
        <div class="pager">
          <button :disabled="currentPage === 1" @click="goToPage(currentPage - 1)">
            <i class="fa fa-chevron-left"></i>
          </button>
          <div class="page-numbers">
            <button v-for="p in totalPages" :key="p" :class="{ active: p === currentPage }" @click="goToPage(p)">{{ p }}</button>
          </div>
          <button :disabled="currentPage === totalPages" @click="goToPage(currentPage + 1)">
            <i class="fa fa-chevron-right"></i>
          </button>
        </div>
        <div class="jump-box">
          前往 <input type="number" v-model.number="currentPage" @keyup.enter="goToPage(currentPage)"> 页
        </div>
      </div>
    </main>

    <footer class="bottom-controls">
      <div class="black-bar">
        <div class="user-info">
          <img src="http://youke.xn--y7xa690gmna.cn/s1/2026/01/17/696b5300c39e0.jpg" class="avatar-photo" @click="router.push('/homes/home')" />
          <span class="username">我的相册</span>
        </div>
        <div class="bar-links">
          <div class="category-trigger">
            <span class="trigger-label">分类: {{ currentCategory === 'all' ? '全部' : currentCategory }}</span>
            <div class="category-popover">
              <div class="popover-inner">
                <div class="cate-item" :class="{ active: currentCategory === 'all' }" @click="changeCategory('all')">全部图片</div>
                <div v-for="item in categories" :key="item.id" class="cate-item" :class="{ active: currentCategory === item.categoryName }" @click="changeCategory(item.categoryName)">{{ item.categoryName }}</div>
              </div>
            </div>
          </div>
          <span class="bar-item" @click="router.push('/homes/about')">关于</span>
          <span class="bar-item icp">备案信息号-2</span>
        </div>
      </div>
    </footer>

    <Transition name="fade">
      <div class="lightbox" v-if="modalOpen" @click="closeModal">
        <div class="lightbox-container" @click.stop>
          <button class="close-lightbox" @click="closeModal">&times;</button>

          <button class="nav-arrow prev" @click="shiftPhoto(-1)" :v-show="currentIndex > 0" :disabled="currentIndex === 0">
            <i class="fa fa-chevron-left"></i>
          </button>

          <div class="view-stage">
            <div class="image-wrapper">
              <img :src="currentPhoto.url" class="full-img" decoding="async" />

              <div class="img-info-bar">
                <div class="info-left">
                  <span class="info-item"><i class="fa fa-bolt"></i> 热度 {{ currentPhoto.viewCount || Math.floor(Math.random()*100) }}</span>
                  <span class="info-item"><i class="fa fa-download"></i> 下载量 {{ currentPhoto.downloadCount || Math.floor(Math.random()*20) }}</span>
                  <span v-if="currentPhoto.size" class="info-item"><i class="fa fa-image"></i> 大小 {{ currentPhoto.size }}</span>
                  <span v-if="currentPhoto.createTime" class="info-item"><i class="fa fa-clock-o"></i> {{ currentPhoto.createTime }}</span>
                </div>

                <button class="btn-download-raw" @click="downloadImage(currentPhoto.url)">
                  <i class="fa fa-cloud-download"></i> 原图下载
                </button>
              </div>
            </div>
          </div>

          <button class="nav-arrow next" @click="shiftPhoto(1)" :v-show="currentIndex < filteredPhotos.length - 1" :disabled="currentIndex === filteredPhotos.length - 1">
            <i class="fa fa-chevron-right"></i>
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped lang="scss">
/* --- 基础样式保持不变 --- */
.gallery-app { margin-top: 57px; min-height: 100vh; background: var(--bg); display: flex; flex-direction: column; }
.main-content { flex: 1;padding-bottom: 80px;
  .pagination-section { height: 80px; display: flex; align-items: center; justify-content: center; gap: 20px; font-size: 13px; color: #666; border-top: 1px solid #eee;
    .pager { display: flex; align-items: center; gap: 5px;
      button { border: 1px solid #ddd; background: white; padding: 4px 10px; border-radius: 3px; cursor: pointer; &.active { background: #409eff; color: white; border-color: #409eff; } &:disabled { opacity: 0.4; cursor: not-allowed; } }
    }
    .jump-box input { width: 40px; text-align: center; border: 1px solid #ddd; border-radius: 3px; }
  }
}
.photo-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; }
@media (max-width: 1024px) { .photo-grid { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 600px) { .photo-grid { grid-template-columns: repeat(2, 1fr); } }

.photo-card {
  aspect-ratio: 4 / 3; overflow: hidden; cursor: pointer; background: transparent; /* 改为透明，防止灰色背景在边缘产生微小色差 */margin: -0.1px; /* 极其微小的负边距可以对冲渲染缝隙 */
  .img-box {
    width: 100%; height: 100%; position: relative; opacity: 0; transition: opacity 0.4s;
    &.loaded { opacity: 1; }
    img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s; transform: scale(1.01); /* 稍微放大一点点图片，填补可能的计算空隙 */}
    &:hover img { transform: scale(1.08); }
    .info-mask { position: absolute; inset: 0; background: rgba(0,0,0,0.2); display: flex; align-items: center; justify-content: center; color: white; opacity: 0; transition: 0.3s; }
    &:hover .info-mask { opacity: 1; }
  }
}

.bottom-controls { position: fixed; bottom: 0; left: 0; width: 100%; z-index: 100; }

.black-bar { background: #121212cc;backdrop-filter: saturate(180%) blur(20px);color: #eee; height: 80px; padding: 0 30px; display: flex; align-items: center; justify-content: space-between;
  .user-info { display: flex; align-items: center; gap: 10px; .avatar-photo { width: 24px; height: 24px; border-radius: 50%;&:hover { cursor: pointer;} } }
  .bar-links { display: flex; gap: 20px; font-size: 13px; .bar-item { cursor: pointer; &:hover { color: #fff; } } }
}
.category-trigger {
  position: relative; cursor: pointer;
  .category-popover { position: absolute; bottom: 40px; right: 0; width: 160px; background: #333; border-radius: 4px; box-shadow: 0 -5px 15px rgba(0,0,0,0.3); padding: 8px 0; visibility: hidden; opacity: 0; transform: translateY(10px); transition: 0.3s; z-index: 110; }
  &:hover .category-popover { visibility: visible; opacity: 1; transform: translateY(0); }
  .popover-inner { max-height: 300px; overflow-y: auto; &::-webkit-scrollbar { width: 4px; } &::-webkit-scrollbar-thumb { background: #555; border-radius: 2px; }
    .cate-item { padding: 10px 20px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: 0.2s; color: #bbb; &:hover { background: #444; color: #fff; } &.active { color: #409eff; font-weight: bold; } }
  }
}

/* --- 优化后的 Lightbox 样式 --- */
.lightbox {
  position: fixed; inset: 0; background: rgba(0,0,0,0.92); z-index: 2000; display: flex; align-items: center; justify-content: center;

  .lightbox-container {
    position: relative; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
  }

  .view-stage {
    position: relative; width: 85%; height: 85%; display: flex; justify-content: center; align-items: center;

    .image-wrapper {
      position: relative; display: inline-block; max-width: 100%; max-height: 100%; box-shadow: 0 0 30px rgba(0,0,0,0.5); border-radius: 4px; overflow: hidden;
    }
  }

  .full-img {
    display: block; max-width: 100%; max-height: 85vh; object-fit: contain;
  }

  /* 底部信息条 - 对应图片效果 */
  .img-info-bar {
    position: absolute; bottom: 0; left: 0; right: 0;
    background: rgba(0, 0, 0, 0.45); /* 半透明背景 */
    backdrop-filter: blur(4px);
    padding: 12px 20px;
    display: flex; justify-content: space-between; align-items: center;
    color: #e0e0e0; font-size: 13px;

    .info-left {
      display: flex; gap: 18px; align-items: center;
      .info-item {
        display: flex; align-items: center; gap: 6px; opacity: 0.9;
        i { font-size: 14px; }
      }
    }

    .btn-download-raw {
      background: rgba(255, 255, 255, 0.15); border: 1px solid rgba(255, 255, 255, 0.2);
      color: #fff; padding: 6px 14px; border-radius: 18px; cursor: pointer;
      font-size: 12px; display: flex; align-items: center; gap: 6px; transition: 0.2s;
      &:hover { background: rgba(255, 255, 255, 0.25); border-color: #fff; }
    }
  }

  /* 侧边切换箭头 */
  .nav-arrow {
    position: absolute; top: 50%; transform: translateY(-50%);
    background: none; border: none; color: #fff; font-size: 44px;
    cursor: pointer; padding: 40px; opacity: 0.4; transition: 0.3s; z-index: 10;
    &:hover:not(:disabled) { opacity: 1; transform: translateY(-50%) scale(1.1); }
    &:disabled { opacity: 0; cursor: default; }
    &.prev { left: 20px; }
    &.next { right: 20px; }
  }

  /* 右上角关闭按钮 */
  .close-lightbox {
    position: absolute; top: 30px; right: 40px;
    background: none; border: none; color: #fff; font-size: 36px;
    cursor: pointer; opacity: 0.6; transition: 0.2s; z-index: 100;
    &:hover { opacity: 1; transform: rotate(90deg); }
  }
}

.fade-enter-active, .fade-leave-active { transition: opacity 0.3s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>