<script setup lang="js">
import { Edit, Delete, Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from "element-plus";
import {
  deletefriendLinksService,
  FriendLinksAddService,
  getfriendLinksPage,
  updatefriendLinksService,
  updateFriendLinkStatus
} from "@/api/friendLinks.js";

// --- 数据模型 ---
const friendLinksName = ref('')
const passed = ref('')
const friendLinks = ref([])
const loading = ref(false)

// 分页数据
const pageNum = ref(1)
const total = ref(0)
const pageSize = ref(10)

// 获取分页列表
const friendLinksList = async () => {
  loading.value = true
  try {
    let params = {
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      name: friendLinksName.value || null,
      passed: passed.value || null
    }
    let result = await getfriendLinksPage(params)
    friendLinks.value = result.data.items;
    total.value = result.data.total;
  } finally {
    loading.value = false
  }
}
friendLinksList()

// 分页回调
const onSizeChange = (size) => {
  pageSize.value = size
  friendLinksList()
}
const onCurrentChange = (num) => {
  pageNum.value = num
  friendLinksList()
}

// --- 弹窗与表单 ---
const dialogVisible = ref(false)
const title = ref('')
const friendLinksModel = ref({
  name: '',
  url: '',
  imageUrl: '',
  description: '',
  passed: '',
  id: ''
})

const rules = {
  name: [{ required: true, message: '请输入友链名称', trigger: 'blur' }],
  url: [{ required: true, message: '请输入网站URL', trigger: 'blur' }],
  imageUrl: [{ required: true, message: '请输入图标URL', trigger: 'blur' }],
  description: [{ required: true, message: '请输入网站描述', trigger: 'blur' }]
}

const clearData = () => {
  friendLinksModel.value = {
    name: '', url: '', imageUrl: '', description: '', passed: false, id: ''
  }
}

const showDialog = (row) => {
  dialogVisible.value = true
  title.value = '修改友链'
  friendLinksModel.value = { ...row }
}

// --- 操作逻辑 ---
const submitForm = async () => {
  if (!friendLinksModel.value.name || !friendLinksModel.value.url) {
    ElMessage.warning('名称和URL不能为空')
    return
  }
  const isEdit = title.value === '修改友链'
  const service = isEdit ? updatefriendLinksService : FriendLinksAddService

  await service(friendLinksModel.value)
  ElMessage.success(isEdit ? '修改成功' : '申请成功')
  await friendLinksList()
  dialogVisible.value = false
}

const deletefriendLinks = (row) => {
  ElMessageBox.confirm('确认删除该友链吗?', '温馨提示', {
    confirmButtonText: '确认',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deletefriendLinksService(row.id)
    ElMessage.success('删除成功')
    await friendLinksList()
  })
}

const handleStatusChange = async (rowData) => {
  try {
    await updateFriendLinkStatus({
      id: rowData.id,
      passed: rowData.passed
    });
    ElMessage.success('状态更新成功');
  } catch (error) {
    rowData.passed = !rowData.passed;
    ElMessage.error('状态更新失败');
  }
}
</script>

<template>
  <el-card class="page-container">
    <template #header>
      <div class="header">
        <span class="title-text">友链管理</span>
        <div class="extra">
          <el-button type="primary" :icon="Plus" @click="dialogVisible = true; title='新增友链'; clearData()">新增友链</el-button>
        </div>
      </div>
    </template>

    <div class="search-area">
      <el-form inline>
        <el-form-item label="友链名称">
          <el-input v-model="friendLinksName" placeholder="输入关键字" clearable style="width: 200px" />
        </el-form-item>
        <el-form-item label="审核状态">
          <el-select placeholder="全部" v-model="passed" clearable style="width: 150px">
            <el-option label="通过" value="true" />
            <el-option label="未通过" value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="friendLinksList">搜索</el-button>
          <el-button :icon="Refresh" @click="friendLinksName=''; passed=''; friendLinksList()">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-wrapper">
      <el-table
          :data="friendLinks"
          height="100%"
          style="width: 100%"
          v-loading="loading"
          border
          stripe
      >
        <el-table-column label="编号" width="80" prop="id" align="center" />

        <el-table-column label="封面" width="130" align="center">
          <template #default="{row}">
            <el-image
                :src="row.imageUrl"
                fit="cover"
                style="width: 80px; height: 40px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1)"
                :preview-src-list="[row.imageUrl]"
                preview-teleported
            >
              <template #error><div class="image-slot">加载中</div></template>
            </el-image>
          </template>
        </el-table-column>

        <el-table-column label="友链名称" prop="name" min-width="120" align="center" show-overflow-tooltip />
        <el-table-column label="友链地址" prop="url" min-width="180" align="center" show-overflow-tooltip />
        <el-table-column label="描述" prop="description" min-width="200" align="center" show-overflow-tooltip />

        <el-table-column label="通过审核" width="120" align="center">
          <template #default="scope">
            <el-switch
                v-model="scope.row.passed"
                active-color="#13ce66"
                inactive-color="#ff4949"
                @change="handleStatusChange(scope.row)"
            />
          </template>
        </el-table-column>

        <el-table-column label="申请时间" prop="createTime" width="170" align="center" />

        <el-table-column label="操作" width="160" fixed="right" align="center">
          <template #default="{ row }">
            <el-button :icon="Edit" type="primary" link @click="showDialog(row)">编辑</el-button>
            <el-button :icon="Delete" type="danger" link @click="deletefriendLinks(row)">删除</el-button>
          </template>
        </el-table-column>

        <template #empty>
          <el-empty description="暂无友链数据" />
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
      <el-form :model="friendLinksModel" :rules="rules" label-width="80px" style="padding-right: 20px">
        <el-form-item label="名称" prop="name">
          <el-input v-model="friendLinksModel.name" placeholder="网站名称" />
        </el-form-item>
        <el-form-item label="地址" prop="url">
          <el-input v-model="friendLinksModel.url" placeholder="https://..." />
        </el-form-item>
        <el-form-item label="图标" prop="imageUrl">
          <el-input v-model="friendLinksModel.imageUrl" placeholder="封面图片链接" />
        </el-form-item>
        <el-form-item label="描述" prop="description">
          <el-input type="textarea" :rows="4" v-model="friendLinksModel.description" placeholder="请输入网站描述..." />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitForm">确认</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<style lang="scss" scoped>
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
    .title-text { font-weight: bold; font-size: 16px; }
  }
}

.search-area {
  flex-shrink: 0;
  margin-bottom: 12px;
}

.table-wrapper {
  flex: 1;
  overflow: hidden;
  margin-bottom: 12px;
}

.pagination-area {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
  border-top: 1px solid #f0f2f5;
}

.image-slot {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
  background: #f5f7fa;
  color: #909399;
  font-size: 12px;
}

/* 单元格内容强制垂直居中对齐 */
:deep(.el-table__cell) {
  padding: 10px 0 !important;
}

:deep(.el-table__header th) {
  background-color: #fafafa;
  color: #333;
  font-weight: bold;
}
</style>