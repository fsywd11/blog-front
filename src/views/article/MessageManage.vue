<script setup lang="js">
import { Edit, Delete, Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from "element-plus";
import { deleteMessagesService, getMessagePage, MessageAddService, updateMessagesService } from "@/api/message.js";

// --- 数据模型 ---
const messagesId = ref('')
const username = ref('')
const messages = ref([])
const loading = ref(false)

// 分页数据
const pageNum = ref(1)
const total = ref(0)
const pageSize = ref(10)

// 获取留言分页列表
const messagesList = async () => {
  loading.value = true
  try {
    let params = {
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      id: messagesId.value || null,
      username: username.value || null
    }
    let result = await getMessagePage(params)
    messages.value = result.data.items;
    total.value = result.data.total;
  } catch (error) {
    ElMessage.error('获取列表失败')
  } finally {
    loading.value = false
  }
}
messagesList()

// 分页回调
const onSizeChange = (size) => {
  pageSize.value = size
  messagesList()
}
const onCurrentChange = (num) => {
  pageNum.value = num
  messagesList()
}

// --- 弹窗与表单 ---
const dialogVisible = ref(false)
const title = ref('')
const messageFormRef = ref(null)
const messagesModel = ref({
  username: '',
  content: '',
  id: ''
})

const rules = {
  username: [{ required: true, message: '请输入留言用户', trigger: 'blur' }],
  content: [{ required: true, message: '请输入留言内容', trigger: 'blur' }]
}

const clearData = () => {
  messagesModel.value = { username: '', content: '', id: '' }
  if (messageFormRef.value) messageFormRef.value.resetFields()
}

const showDialog = (row) => {
  dialogVisible.value = true
  title.value = '修改留言'
  messagesModel.value = { ...row }
}

// 保存逻辑
const submitMessage = async () => {
  if (!messagesModel.value.username || !messagesModel.value.content) {
    ElMessage.warning('内容不能为空')
    return
  }

  const isEdit = title.value === '修改留言'
  const service = isEdit ? updateMessagesService : MessageAddService

  try {
    await service(messagesModel.value)
    ElMessage.success(isEdit ? '修改成功' : '添加成功')
    await messagesList()
    dialogVisible.value = false
  } catch (error) {
    ElMessage.error('操作失败')
  }
}

// --- 删除逻辑 ---
const deleteMessages = (row) => {
  ElMessageBox.confirm('确认要删除这条留言吗?', '温馨提示', {
    confirmButtonText: '确认',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteMessagesService(row.id)
    ElMessage.success('删除成功')
    await messagesList()
  }).catch(() => {})
}

// 移除 HTML 标签的工具函数
const stripHtml = (row, column, cellValue) => {
  if (!cellValue) return '';
  return cellValue.replace(/<[^>]+>/g, '');
};
</script>

<template>
  <el-card class="page-container">
    <template #header>
      <div class="header">
        <span class="title-text">留言管理</span>
        <el-button type="primary" :icon="Plus" @click="dialogVisible = true; title='新增留言'; clearData()">新增留言</el-button>
      </div>
    </template>

    <div class="search-area">
      <el-form inline>
        <el-form-item label="留言编号">
          <el-input v-model="messagesId" placeholder="输入编号" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="留言用户">
          <el-input v-model="username" placeholder="输入用户名" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="messagesList">搜索</el-button>
          <el-button :icon="Refresh" @click="messagesId=''; username=''; messagesList()">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-wrapper">
      <el-table
          :data="messages"
          height="100%"
          style="width: 100%"
          v-loading="loading"
          border
          stripe
      >
        <el-table-column label="编号" width="90" prop="id" align="center" />

        <el-table-column label="留言用户" prop="username" width="180" align="center" show-overflow-tooltip />

        <el-table-column
            label="留言内容"
            prop="content"
            min-width="300"
            align="center"
            :formatter="stripHtml"
            show-overflow-tooltip
        />

        <el-table-column label="创建时间" prop="createTime" width="180" align="center" />

        <el-table-column label="更新时间" prop="updateTime" width="180" align="center" />

        <el-table-column label="操作" width="220" fixed="right" align="center">
          <template #default="{ row }">
            <el-button :icon="Edit" type="primary" link @click="showDialog(row)">编辑</el-button>
            <el-button :icon="Delete" type="danger" link @click="deleteMessages(row)">删除</el-button>
          </template>
        </el-table-column>

        <template #empty>
          <el-empty description="暂无留言记录" />
        </template>
      </el-table>
    </div>

    <div class="pagination-area">
      <el-pagination
          v-model:current-page="pageNum"
          v-model:page-size="pageSize"
          :page-sizes="[5, 10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          background
          :total="total"
          @size-change="onSizeChange"
          @current-change="onCurrentChange"
      />
    </div>

    <el-dialog v-model="dialogVisible" :title="title" width="450px" destroy-on-close>
      <el-form ref="messageFormRef" :model="messagesModel" :rules="rules" label-width="90px" style="padding-right: 20px">
        <el-form-item label="留言用户" prop="username">
          <el-input v-model="messagesModel.username" placeholder="请输入留言用户名" />
        </el-form-item>
        <el-form-item label="留言内容" prop="content">
          <el-input
              type="textarea"
              :rows="5"
              v-model="messagesModel.content"
              placeholder="请输入留言内容..."
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitMessage">确认保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<style lang="scss" scoped>
/* 整个卡片容器锁定页面高度 */
.page-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;

  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    flex: 1;
    overflow: hidden;
    padding: 16px;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    .title-text { font-weight: bold; font-size: 16px; color: #303133; }
  }
}

/* 搜索区域 */
.search-area {
  flex-shrink: 0;
  margin-bottom: 12px;
}

/* 表格包装区域：内部滚动 */
.table-wrapper {
  flex: 1;
  overflow: hidden;
  margin-bottom: 12px;
}

/* 分页条固定底部 */
.pagination-area {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
  border-top: 1px solid #f0f2f5;
}

/* 单元格视觉一致性微调 */
:deep(.el-table__cell) {
  padding: 12px 0 !important;
}

:deep(.el-table__header th) {
  background-color: #fafafa;
  color: #333;
  font-weight: bold;
}
</style>