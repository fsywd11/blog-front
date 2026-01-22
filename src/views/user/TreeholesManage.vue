<script setup lang="js">
import { Edit, Delete, Search, Refresh } from '@element-plus/icons-vue'
import { ref } from 'vue'
import { ElMessage, ElMessageBox } from "element-plus"
import {
  deleteTreeHole,
  addTreeHole,
  updateTreeHole,
  getTreeHolePage
} from "@/api/TreeHoles.js"

// --- 数据模型 ---
const treeHolesId = ref('')
const creater = ref('')
const treeHoles = ref([])
const loading = ref(false)

// 分页数据模型
const pageNum = ref(1)
const total = ref(0)
const pageSize = ref(10)

// 获取文章分页列表数据
const treeHolesList = async () => {
  loading.value = true
  try {
    let params = {
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      id: treeHolesId.value ? treeHolesId.value : null,
      creater: creater.value ? creater.value : null
    }
    let result = await getTreeHolePage(params)
    treeHoles.value = result.data.items
    total.value = result.data.total
  } finally {
    loading.value = false
  }
}

treeHolesList()

// 分页逻辑
const onSizeChange = (size) => {
  pageSize.value = size
  treeHolesList()
}
const onCurrentChange = (num) => {
  pageNum.value = num
  treeHolesList()
}

// --- 弹窗逻辑 ---
const dialogVisible = ref(false)
const title = ref('')
const treeHolesModel = ref({
  creater: '',
  content: '',
  id: ''
})

const rules = {
  creater: [{ required: true, message: '请输入树洞用户', trigger: 'blur' }],
  content: [{ required: true, message: '请输入树洞内容', trigger: 'blur' }]
}

const clearData = () => {
  treeHolesModel.value = { creater: '', content: '', id: '' }
}

const showDialog = (row) => {
  dialogVisible.value = true
  title.value = '修改树洞'
  treeHolesModel.value = { ...row }
}

// 保存逻辑
const handleConfirm = async () => {
  if (!treeHolesModel.value.creater || !treeHolesModel.value.content) {
    ElMessage.warning('主要内容不能为空')
    return
  }

  if (title.value === '新增树洞') {
    await addTreeHole(treeHolesModel.value)
    ElMessage.success('添加成功')
  } else {
    await updateTreeHole(treeHolesModel.value)
    ElMessage.success('修改成功')
  }

  await treeHolesList()
  dialogVisible.value = false
}

// 删除逻辑
const deletetreeHoles = (row) => {
  ElMessageBox.confirm('你确认要删除该树洞信息吗?', '温馨提示', {
    confirmButtonText: '确认',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteTreeHole(row.id)
    ElMessage.success('删除成功')
    await treeHolesList()
  }).catch(() => {})
}
</script>

<template>
  <el-card class="page-container">
    <template #header>
      <div class="header">
        <span class="title-text">树洞管理</span>
        <el-button type="primary" :icon="Edit" @click="dialogVisible = true; title='新增树洞'; clearData()">新增树洞</el-button>
      </div>
    </template>

    <div class="search-area">
      <el-form inline>
        <el-form-item label="树洞编号">
          <el-input v-model="treeHolesId" placeholder="输入编号" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item label="发布用户">
          <el-input v-model="creater" placeholder="输入用户名" clearable style="width: 180px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="treeHolesList">搜索</el-button>
          <el-button :icon="Refresh" @click="treeHolesId=''; creater=''; treeHolesList()">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-wrapper">
      <el-table
          :data="treeHoles"
          height="100%"
          style="width: 100%"
          v-loading="loading"
          border
          stripe
      >
        <el-table-column label="编号" prop="id" width="90" align="center" />

        <el-table-column label="发布头像" width="130" align="center">
          <template #default="{row}">
            <div class="avatar-cell">
              <el-avatar
                  shape="square"
                  :src="row.createrPic"
                  class="rect-avatar"
              >
                {{ row.creater?.charAt(0) }}
              </el-avatar>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="发布用户" prop="creater" min-width="120" align="center" show-overflow-tooltip />
        <el-table-column label="树洞内容" prop="content" min-width="250" align="center" show-overflow-tooltip />
        <el-table-column label="创建时间" prop="createTime" width="180" align="center" />
        <el-table-column label="修改时间" prop="updateTime" width="180" align="center" />

        <el-table-column label="操作" width="220" fixed="right" align="center">
          <template #default="{ row }">
            <el-button :icon="Edit" type="primary" link @click="showDialog(row)">编辑</el-button>
            <el-button :icon="Delete" type="danger" link @click="deletetreeHoles(row)">删除</el-button>
          </template>
        </el-table-column>

        <template #empty>
          <el-empty description="暂无树洞数据" />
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

    <el-dialog v-model="dialogVisible" :title="title" width="420px" destroy-on-close>
      <el-form :model="treeHolesModel" :rules="rules" label-width="80px" style="padding-right: 20px">
        <el-form-item label="发布用户" prop="creater">
          <el-input v-model="treeHolesModel.creater" placeholder="请输入用户名" />
        </el-form-item>
        <el-form-item label="树洞内容" prop="content">
          <el-input
              v-model="treeHolesModel.content"
              type="textarea"
              :rows="4"
              placeholder="写下你想说的话..."
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleConfirm">提交保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<style lang="scss" scoped>
/* 锁定页面高度 */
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

/* 表格包装区域 */
.table-wrapper {
  flex: 1;
  overflow: hidden;
  margin-bottom: 12px;
}

/* 单元格及图片居中样式 */
.avatar-cell {
  display: flex;
  justify-content: center;
  align-items: center;
}

.rect-avatar {
  width: 65px !important;
  height: 38px !important;
  border-radius: 6px;
  background-color: #409eff;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  object-fit: cover;
  color: #fff;
  font-weight: bold;
}

/* 分页条吸底 */
.pagination-area {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
  border-top: 1px solid #f0f2f5;
}

/* 表格全局对齐补丁 */
:deep(.el-table__cell) {
  padding: 12px 0 !important;
}

:deep(.el-table__header th) {
  background-color: #fafafa;
  color: #333;
  font-weight: bold;
}
</style>