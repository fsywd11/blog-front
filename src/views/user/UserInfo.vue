<script setup>
import { ref } from 'vue'
import useUserInfoStore from '@/stores/userInfo.js'
import { userUpdateInfoServices } from '@/api/user.js'
import { ElMessage } from "element-plus";

const userInfoStore = useUserInfoStore();
// 浅拷贝当前 store 信息
const userInfo = ref({ ...userInfoStore.info })

const rules = {
  nickname: [
    { required: true, message: '请输入用户昵称', trigger: 'blur' },
    { pattern: /^\S{2,10}$/, message: '昵称必须是2-10位的非空字符串', trigger: 'blur' }
  ],
  email: [
    { required: true, message: '请输入用户邮箱', trigger: 'blur' },
    { type: 'email', message: '邮箱格式不正确', trigger: 'blur' }
  ]
}

const updateUserInfoStore = async () => {
  // 调用接口更新后台
  let result = await userUpdateInfoServices(userInfo.value)
  ElMessage.success(result.data ? result.data : '修改成功')

  // 【核心修改】：合并数据，保留原有的 userPic 等其他不属于表单的字段
  const updatedInfo = {
    ...userInfoStore.info,       // 旧的完整数据（包含头像）
    nickname: userInfo.value.nickname, // 新的昵称
    email: userInfo.value.email        // 新的邮箱
  }

  // 更新 Pinia 状态
  userInfoStore.setInfo(updatedInfo)
}
</script>

<template>
  <el-card class="page-container">
    <template #header>
      <div class="header"><span>基本资料</span></div>
    </template>
    <el-row>
      <el-col :span="20">
        <el-form :model="userInfo" :rules="rules" label-width="100px" size="large">
          <el-form-item label="登录名称">
            <el-input v-model="userInfo.username" disabled></el-input>
          </el-form-item>
          <el-form-item label="用户昵称" prop="nickname">
            <el-input v-model="userInfo.nickname"></el-input>
          </el-form-item>
          <el-form-item label="用户邮箱" prop="email">
            <el-input v-model="userInfo.email"></el-input>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="updateUserInfoStore">提交修改</el-button>
          </el-form-item>
        </el-form>
      </el-col>
    </el-row>
  </el-card>
</template>

<style scoped>
.page-container { border: none; box-shadow: none; }
</style>