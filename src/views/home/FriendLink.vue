<script setup lang="js">
import { ref, reactive, computed, onMounted } from 'vue';
import { FriendLinksAddService, FriendLinksListService } from "@/api/friendLinks.js";
import Footer from "@/components/footer.vue";
import { ElMessage, ElLoading } from "element-plus";

// --- 数据处理 ---
const friendLinks = ref([]);
const loading = ref(false);
const showAddForm = ref(false);
const previewImage = ref(false);

const fetchLinks = async () => {
  loading.value = true;
  try {
    const result = await FriendLinksListService();
    // 确保数据是数组
    friendLinks.value = Array.isArray(result.data) ? result.data : [];
  } catch (error) {
    ElMessage.error("获取列表失败");
  } finally {
    loading.value = false;
  }
};

onMounted(() => {
  fetchLinks();
});

// 计算属性：只展示已通过审核的
const passedLinks = computed(() => {
  return friendLinks.value.filter(link => link.passed);
});

// --- 表单逻辑 ---
const initialForm = {
  name: '',
  url: '',
  imageUrl: '',
  description: '',
  passed: false
};

const formData = reactive({ ...initialForm });

const resetForm = () => {
  Object.assign(formData, initialForm);
  previewImage.value = false;
};

const submitForm = async () => {
  if (!formData.url.startsWith('http')) {
    ElMessage.warning("请输入完整的 URL (包含 http/https)");
    return;
  }

  const loadingInstance = ElLoading.service({ text: '提交中...' });
  try {
    const result = await FriendLinksAddService(formData);
    ElMessage.success(result.data || '申请成功，请耐心等待审核');
    showAddForm.value = false;
    await fetchLinks();
  } catch (err) {
    ElMessage.error("提交失败，请稍后再试");
  } finally {
    loadingInstance.close();
  }
};

// --- 功能函数 ---
const openLink = (url) => {
  if (!url) return;
  const formattedUrl = url.startsWith('http') ? url : `https://${url}`;
  window.open(formattedUrl, '_blank');
};

const backgroundImage = ref('https://s.panlai.com/zb_users/upload/2025/04/20250425102713174554803319683.jpg-arthumbs');
</script>

<template>
  <div class="page-wrapper">
    <header class="header" :style="{ backgroundImage: `url('${backgroundImage}')` }">
      <div class="header-content">
        <h1 class="title">友情链接</h1>
        <p class="subtitle">🔗 志同道合者，共话技术长</p>
      </div>
    </header>

    <main class="friend-links-container">
      <div class="toolbar">
        <div class="info-badge">已入驻 {{ passedLinks.length }} 位小伙伴</div>
        <button @click="showAddForm = true; resetForm()" class="add-button">
          <i class="fa fa-paper-plane"></i> 申请加入
        </button>
      </div>

      <div class="links-grid" v-loading="loading">
        <div
            v-for="link in passedLinks"
            :key="link.id"
            class="link-card"
            @click="openLink(link.url)"
        >
          <div class="link-image-wrapper">
            <img :src="link.imageUrl" :alt="link.name" class="link-image" loading="lazy">
          </div>
          <div class="link-info">
            <h3 class="link-name">{{ link.name }}</h3>
            <p class="link-desc" :title="link.description">{{ link.description || '这个博主很懒，还没写描述~' }}</p>
            <div class="link-footer">
              <span class="link-date"><i class="fa fa-clock-o"></i> {{ link.createTime?.split(' ')[0] || '刚刚' }}</span>
              <span class="link-tag">进入官网</span>
            </div>
          </div>
        </div>

        <div v-if="!loading && passedLinks.length === 0" class="empty-state">
          <i class="fa fa-link-slash"></i>
          <h3>虚位以待</h3>
          <p>目前还没有友链，要不要做第一个？</p>
          <button @click="showAddForm = true; resetForm()" class="empty-action-btn">立即申请</button>
        </div>
      </div>

      <transition name="fade-in">
        <div v-if="showAddForm" class="overlay" @click.self="showAddForm = false">
          <div class="form-container">
            <div class="form-header">
              <h3><i class="fa fa-edit"></i> 提交申请</h3>
              <button @click="showAddForm = false" class="close-btn"><i class="fa fa-times"></i></button>
            </div>

            <form @submit.prevent="submitForm" class="link-form">
              <div class="form-group">
                <label>网站名称</label>
                <input v-model="formData.name" placeholder="例如：我的技术博客" required class="form-input">
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label>网站 URL</label>
                  <input v-model="formData.url" type="url" placeholder="https://..." required class="form-input">
                </div>
                <div class="form-group">
                  <label>Logo 地址</label>
                  <input v-model="formData.imageUrl" type="url" placeholder="图片链接" required class="form-input">
                </div>
              </div>

              <div class="preview-section" :class="{ 'has-img': formData.imageUrl }">
                <div v-if="formData.imageUrl" class="preview-box">
                  <img :src="formData.imageUrl" alt="预览">
                </div>
                <div v-else class="preview-placeholder">待输入图片地址</div>
              </div>

              <div class="form-group">
                <label>网站描述</label>
                <textarea v-model="formData.description" rows="2" placeholder="简单介绍一下吧..." class="form-textarea"></textarea>
              </div>

              <div class="form-actions">
                <button type="button" @click="showAddForm = false" class="cancel-btn">取消</button>
                <button type="submit" class="submit-btn">发送申请</button>
              </div>
            </form>
          </div>
        </div>
      </transition>
    </main>

    <Footer />
  </div>
</template>

<style scoped lang="scss">
// 变量定义
$primary-color: #dca130;
$text-main: #2c3e50;
$text-light: #7f8c8d;
$card-bg: #ffffff;
$radius: 12px;
$shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08);

.page-wrapper {
  background-color: var(--card-bg);
  min-height: 100vh;
}

.header {
  height: 300px;
  background-size: cover;
  background-position: center;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(to bottom, rgba(0,0,0,0.2), rgba(0,0,0,0.4));
  }

  .header-content {
    position: relative;
    z-index: 1;
    text-align: center;
    color: white;

    .title { font-size: 3rem; font-weight: 800; text-shadow: 0 2px 10px rgba(0,0,0,0.3); margin-bottom: 10px; }
    .subtitle { font-size: 1.1rem; opacity: 0.9; letter-spacing: 1px; }
  }
}

.friend-links-container {
  max-width: 1200px;
  margin: -50px auto 40px;
  padding: 0 20px;
  position: relative;
  z-index: 10;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: white;
  padding: 15px 25px;
  border-radius: $radius;
  box-shadow: $shadow;
  margin-bottom: 30px;

  .info-badge {
    background: rgba($primary-color, 0.1);
    color: $primary-color;
    padding: 6px 15px;
    border-radius: 20px;
    font-size: 0.9rem;
    font-weight: 600;
  }
}

.add-button {
  background: $primary-color;
  color: white;
  border: none;
  padding: 10px 24px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.3s;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 5px 15px rgba($primary-color, 0.4);
  }
}

// 列表网格
.links-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 25px;
  min-height: 200px;
}

.link-card {
  background: $card-bg;
  border-radius: $radius;
  padding: 20px;
  display: flex;
  gap: 15px;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  border: 1px solid transparent;
  box-shadow: $shadow;

  &:hover {
    transform: translateY(-5px);
    border-color: rgba($primary-color, 0.3);
    box-shadow: 0 15px 30px rgba(0,0,0,0.1);

    .link-image { transform: scale(1.1); }
    .link-tag { background: $primary-color; color: white; }
  }
}

.link-image-wrapper {
  width: 65px;
  height: 65px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
  background: #f9f9f9;

  .link-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.4s;
  }
}

.link-info {
  flex-grow: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;

  .link-name {
    margin: 0 0 6px;
    font-size: 1.15rem;
    color: $text-main;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }

  .link-desc {
    font-size: 0.9rem;
    color: $text-light;
    line-height: 1.4;
    height: 2.8em;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    margin-bottom: 12px;
  }
}

.link-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: auto;

  .link-date { font-size: 0.8rem; color: #b2bec3; }
  .link-tag {
    font-size: 0.75rem;
    padding: 2px 10px;
    border-radius: 4px;
    background: #f1f2f6;
    color: $text-light;
    transition: 0.3s;
  }
}

/* 模态框优化 */
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.6);
  backdrop-filter: blur(4px);
  z-index: 1000;
  display: flex;
  justify-content: center;
  align-items: center;
}

.form-container {
  background: white;
  width: 95%;
  max-width: 550px;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5);
}

.form-header {
  padding: 20px 25px;
  background: #f8f9fa;
  border-bottom: 1px solid #eee;
  display: flex;
  justify-content: space-between;
  align-items: center;

  h3 { margin: 0; color: $text-main; font-size: 1.25rem; }
  .close-btn { background: none; border: none; font-size: 1.2rem; cursor: pointer; color: #ccc; &:hover { color: #f44336; } }
}

.link-form {
  padding: 25px;

  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
  .form-group {
    margin-bottom: 18px;
    label { display: block; margin-bottom: 8px; font-weight: 600; font-size: 0.9rem; color: #555; }
    .form-input, .form-textarea {
      width: 100%; padding: 12px; border: 1.5px solid #eee; border-radius: 8px; transition: 0.3s;
      &:focus { border-color: $primary-color; outline: none; background: #fffcf5; }
    }
  }
}

.preview-section {
  background: #fdfdfd;
  border: 1px dashed #ddd;
  border-radius: 8px;
  height: 80px;
  margin-bottom: 18px;
  display: flex;
  justify-content: center;
  align-items: center;

  &.has-img { height: 120px; border-style: solid; border-color: #eee; }
  .preview-box img { max-height: 100px; border-radius: 4px; }
  .preview-placeholder { color: #bbb; font-size: 0.85rem; }
}

.form-actions {
  display: flex;
  gap: 12px;
  margin-top: 10px;

  button { flex: 1; padding: 12px; border-radius: 8px; cursor: pointer; font-weight: 600; border: none; transition: 0.3s; }
  .cancel-btn { background: #f1f2f6; color: #57606f; &:hover { background: #dfe4ea; } }
  .submit-btn { background: $primary-color; color: white; &:hover { background: darken($primary-color, 5%); } }
}

/* 动画效果 */
.fade-in-enter-active, .fade-in-leave-active { transition: opacity 0.3s; }
.fade-in-enter-from, .fade-in-leave-to { opacity: 0; }

@media (max-width: 768px) {
  .header { height: 200px; .title { font-size: 2rem; } }
  .links-grid { grid-template-columns: 1fr; }
  .form-row { grid-template-columns: 1fr; }
}
</style>