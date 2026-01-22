<script setup>
import { ref, watch } from 'vue';
import { Camera, InfoFilled, Message, Edit, Lock, Bell, Headset, Link, ArrowRight, Plus, Upload, Refresh } from '@element-plus/icons-vue';
import { userInfoServices, userAvatarUpdateService } from "@/api/user.js";
import useUserInfoStore from "@/stores/userInfo.js";
import { useTokenStore } from '@/stores/token.js';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useRouter } from 'vue-router'; // 引入路由
import Footer from "@/components/footer.vue";

// 引用功能子组件
import UserInfo from "@/views/user/UserInfo.vue";
import UserResetPassword from "@/views/user/UserResetPassword.vue";

const userInfoStore = useUserInfoStore();
const tokenStore = useTokenStore();
const router = useRouter(); // 初始化路由
const isUserInfoLoaded = ref(false);

const showAvatarDialog = ref(false);
const showEditProfile = ref(false);
const showResetPwd = ref(false);

const imgUrl = ref('');

// 获取用户信息
const getUserInfo = async () => {
  try {
    let result = await userInfoServices();
    userInfoStore.setInfo(result.data);
    imgUrl.value = userInfoStore.info.userPic;
    isUserInfoLoaded.value = true;
  } catch (error) {
    console.error('获取用户信息失败:', error);
  }
}
getUserInfo();

// 头像上传逻辑
const uploadSuccess = (result) => {
  imgUrl.value = result.data.url;
  ElMessage.info('图片已上传，请点击确认修改保存');
}

const updateAvatar = async () => {
  if (!imgUrl.value) return ElMessage.warning('请先选择并上传图片');
  try {
    let result = await userAvatarUpdateService(imgUrl.value);
    ElMessage.success(result.data ? result.data : '头像修改成功');
    userInfoStore.info.userPic = imgUrl.value;
    showAvatarDialog.value = false;
  } catch (error) {
    ElMessage.error('修改失败');
  }
};

watch(showAvatarDialog, (newVal) => {
  if (newVal) imgUrl.value = userInfoStore.info.userPic;
});

// 退出登录处理函数
const handleCommand = (command) => {
  if (command === 'logout') {
    ElMessageBox.confirm(
        '你确认要退出登录吗?',
        '温馨提示',
        {
          confirmButtonText: '确认',
          cancelButtonText: '取消',
          type: 'warning'
        }
    )
        .then(async () => {
          // 1. 清空 pinia
          tokenStore.removeToken();
          userInfoStore.removeInfo();

          // 2. 清空浏览器缓存
          if ('caches' in window) {
            caches.keys().then((cacheNames) => {
              cacheNames.forEach((cacheName) => {
                caches.delete(cacheName);
              });
            });
          }

          // 3. 跳转到主页面 (通常是 /login 或 /)
          await router.push('/');
          ElMessage.success('退出登录成功');
        })
        .catch(() => {
          ElMessage.info('用户取消了退出登录');
        });
  }
}

// 菜单配置
const menuItems = [
  { title: '编辑资料', desc: '修改个人信息', icon: Edit, action: () => showEditProfile.value = true },
  { title: '修改密码', desc: '更改登录密码', icon: Lock, action: () => showResetPwd.value = true },
  { title: '通知设置', desc: '管理通知偏好', icon: Bell, action: () => {ElMessage.warning('功能尚未实现')} },
  { title: '我的工单', desc: '查看售后咨询记录', icon: Headset, action: () => {ElMessage.warning('功能尚未实现')} },
  { title: '第三方账号', desc: '绑定/解绑第三方账号', icon: Link, action: () => {ElMessage.warning('功能尚未实现')} },
  { title: '退出登录', desc: '安全退出当前账号', icon: ArrowRight, action: () => handleCommand('logout'), type: 'logout' },
];

const getRelativeTime = (dateStr) => {
  if (!dateStr) return '';
  const now = new Date();
  const past = new Date(dateStr);
  const diffTime = Math.abs(now - past);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 30) return `${diffDays} 天前`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} 个月前`;
  return `${Math.floor(diffDays / 365)} 年前`;
};
</script>

<template>
  <div class="user-center-layout" v-if="isUserInfoLoaded">
    <div class="main-content">
      <section class="profile-banner-card">
        <div class="avatar-wrapper" @click="showAvatarDialog = true">
          <img :src="userInfoStore.info.userPic" class="user-avatar" alt="avatar">
          <div class="avatar-edit-mask">
            <el-icon><Camera /></el-icon>
          </div>
        </div>
        <div class="user-details">
          <h2 class="user-name">{{ userInfoStore.info.nickname || userInfoStore.info.username }}</h2>
          <div class="meta-tags">
            <span class="meta-item">UID: {{ userInfoStore.info.id }}</span>
            <span class="meta-item">加入于 {{ getRelativeTime(userInfoStore.info.createTime) }}</span>
          </div>
          <p class="user-email"><el-icon><Message /></el-icon> {{ userInfoStore.info.email }}</p>
          <div class="status-badge">普通用户</div>
        </div>
      </section>

      <el-row :gutter="24" class="function-grid">
        <el-col :xs="24" :sm="12" :md="8" v-for="(item, index) in menuItems" :key="index">
          <div
              :class="[
                  'function-card',
                  { 'is-primary': item.title === '编辑资料' },
                  { 'logout-item': item.type === 'logout' }
              ]"
              @click="item.action"
          >
            <div class="icon-box">
              <el-icon><component :is="item.icon" /></el-icon>
            </div>
            <div class="card-content">
              <h4>{{ item.title }}</h4>
              <p>{{ item.desc }}</p>
            </div>
            <el-icon class="arrow-right"><ArrowRight /></el-icon>
          </div>
        </el-col>
      </el-row>
    </div>

    <el-dialog v-model="showAvatarDialog" title="更换头像" width="460px" align-center destroy-on-close>
      <div class="avatar-dialog-inner">
        <div class="alert-banner">
          <el-icon><InfoFilled /></el-icon>
          <span>预览后请点击“确认修改”按钮以保存。</span>
        </div>
        <div class="preview-container">
          <el-upload
              class="inner-uploader"
              action="http://localhost:8080/upload"
              name="file"
              :headers="{ Authorization: tokenStore.token }"
              :show-file-list="false"
              :on-success="uploadSuccess"
          >
            <img v-if="imgUrl" :src="imgUrl" class="preview-img" />
            <el-icon v-else class="uploader-placeholder"><Plus /></el-icon>
            <div class="upload-tip-mask">
              <el-icon><Refresh /></el-icon>
              <span>更换图片</span>
            </div>
          </el-upload>
        </div>
        <div class="dialog-footer">
          <el-button @click="showAvatarDialog = false">取消</el-button>
          <el-button type="primary" :icon="Upload" @click="updateAvatar">确认修改</el-button>
        </div>
      </div>
    </el-dialog>

    <el-dialog v-model="showEditProfile" title="编辑资料" width="520px" align-center><UserInfo /></el-dialog>
    <el-dialog v-model="showResetPwd" title="修改密码" width="520px" align-center><UserResetPassword /></el-dialog>
  </div>
  <Footer />
</template>

<style lang="scss" scoped>
.user-center-layout {
  background-color: var(--card-bg);
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 30px 20px 60px 20px;
  .main-content { width: 100%; max-width: 1200px; }
}

.profile-banner-card {
  margin-top: 50px;
  background: var(--bg);
  border-radius: 24px;
  padding: 60px 50px;
  display: flex;
  align-items: center;
  gap: 50px;
  margin-bottom: 35px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.03);
  .avatar-wrapper {
    position: relative; width: 130px; height: 130px; cursor: pointer;
    .user-avatar { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 4px solid #fff; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
    .avatar-edit-mask {
      position: absolute; inset: 0; background: rgba(0,0,0,0.3); border-radius: 50%;
      display: flex; justify-content: center; align-items: center; color: #fff; opacity: 0; transition: opacity 0.3s;
    }
    &:hover .avatar-edit-mask { opacity: 1; }
  }
  .user-details {
    .user-name { font-size: 36px; font-weight: 700; color: var(--text); margin: 0; }
    .meta-tags { display: flex; gap: 12px; margin: 15px 0; }
    .meta-item { background: #f1f5f9; color: #64748b; padding: 6px 16px; border-radius: 8px; font-size: 14px; }
    .user-email { font-size: 16px; color: #64748b; margin-bottom: 20px; display: flex; align-items: center; gap: 8px; }
    .status-badge { background: #2563eb; color: #fff; padding: 8px 22px; border-radius: 12px; font-size: 15px; display: inline-block; font-weight: 500; }
  }
}

.function-grid .function-card {
  background: var(--bg);
  border-radius: 24px;
  padding: 42px 32px;
  margin-bottom: 24px;
  min-height: 150px;
  display: flex;
  align-items: center;
  cursor: pointer;
  transition: all 0.3s ease;
  position: relative;
  box-sizing: border-box;

  /* 默认悬浮为蓝色 */
  &:hover {
    background-color: #2563eb;
    box-shadow: 0 8px 20px rgba(37, 99, 235, 0.2);
    .card-content h4, .card-content p, .arrow-right { color: #fff; }
    .icon-box { background-color: rgba(255, 255, 255, 0.2); color: #fff; }
  }

  /* 退出登录卡片悬浮颜色修改为红色 */
  &.logout-item:hover {
    background-color: rgb(245, 97, 92);
    box-shadow: 0 8px 20px rgba(245, 97, 92, 0.2);
  }

  .icon-box {
    width: 64px; height: 64px; background: #f1f5f9; border-radius: 18px;
    display: flex; justify-content: center; align-items: center; margin-right: 22px;
    color: #334155; font-size: 26px; transition: all 0.3s;
  }
  .card-content {
    h4 { margin: 0; font-size: 19px; font-weight: 600; transition: color 0.3s; }
    p { margin: 8px 0 0; font-size: 15px; color: #94a3b8; transition: color 0.3s; }
  }
  .arrow-right { position: absolute; right: 32px; color: #cbd5e1; font-size: 20px; transition: color 0.3s; }
}

.avatar-dialog-inner {
  .preview-container {
    display: flex; justify-content: center; margin: 30px 0;
    .inner-uploader {
      width: 180px; height: 180px; border-radius: 50%; overflow: hidden;
      border: 2px dashed #dcdfe6; position: relative; cursor: pointer;
      .preview-img { width: 100%; height: 100%; object-fit: cover; }
      .upload-tip-mask {
        position: absolute; inset: 0; background: rgba(0,0,0,0.4); color: #fff;
        display: flex; flex-direction: column; justify-content: center; align-items: center;
        opacity: 0; transition: opacity 0.3s;
        .el-icon { font-size: 24px; margin-bottom: 5px; }
      }
      &:hover .upload-tip-mask { opacity: 1; }
    }
  }
  .alert-banner { display: flex; align-items: center; gap: 10px; background: #f1f5f9; padding: 12px 16px; border-radius: 10px; color: #475569; font-size: 13px; margin-bottom: 10px; }
  .dialog-footer { display: flex; justify-content: flex-end; gap: 12px; margin-top: 20px; }
}

:deep(.el-dialog) { border-radius: 24px; }
</style>