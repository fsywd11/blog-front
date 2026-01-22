<script setup lang="js">
import { ref, onMounted } from 'vue'
import { Edit, Delete, Search, Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { tagListService, tagAddService, tagUpdateService, tagDeleteService } from '@/api/taglist.js'

// --- 数据定义 ---
const tags = ref([]) // 列表数据
const total = ref(0) // 总条数
const pageNum = ref(1) // 当前页
const pageSize = ref(10) // 每页条数
const keyword = ref('') // 搜索关键词
const loading = ref(false)

// 弹窗控制
const dialogVisible = ref(false)
const dialogTitle = ref('')
const tagForm = ref({
  id: null,
  name: ''
})
const formRef = ref(null)
const rules = {
  name: [
    { required: true, message: '请输入标签名称', trigger: 'blur' },
    { min: 2, max: 10, message: '长度在 2 到 10 个字符', trigger: 'blur' }
  ]
}

// --- 方法逻辑 ---

// 获取标签列表
const getTags = async () => {
  loading.value = true
  try {
    const params = {
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      keyword: keyword.value
    }
    let result = await tagListService(params)
    tags.value = result.data.items
    total.value = result.data.total
  } catch (error) {
    ElMessage.error('获取列表失败')
  } finally {
    loading.value = false
  }
}

// 分页处理
const onSizeChange = (size) => {
  pageSize.value = size
  getTags()
}
const onCurrentChange = (num) => {
  pageNum.value = num
  getTags()
}

// 打开弹窗（新增/修改）
const showDialog = (row) => {
  dialogVisible.value = true
  if (row) {
    dialogTitle.value = '修改标签'
    tagForm.value = { ...row } // 回显
  } else {
    dialogTitle.value = '新增标签'
    tagForm.value = { id: null, name: '' } // 重置
  }
}

// 提交表单
const submitForm = async () => {
  await formRef.value.validate()

  if (tagForm.value.id) {
    await tagUpdateService(tagForm.value)
    ElMessage.success('修改成功')
  } else {
    await tagAddService(tagForm.value)
    ElMessage.success('新增成功')
  }

  dialogVisible.value = false
  await getTags()
}

// 删除标签
const deleteTag = (row) => {
  ElMessageBox.confirm(`确认删除标签「${row.name}」吗？`, '提示', {
    confirmButtonText: '确认',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await tagDeleteService(row.id)
    ElMessage.success('删除成功')
    await getTags()
  }).catch(() => {})
}

// 重置搜索
const resetSearch = () => {
  keyword.value = ''
  getTags()
}

onMounted(() => {
  getTags()
})
</script>

<template>
  <el-card class="page-container">
    <template #header>
      <div class="header">
        <span class="title-text">标签管理</span>
        <el-button type="primary" :icon="Plus" @click="showDialog()">新增标签</el-button>
      </div>
    </template>

    <div class="search-area">
      <el-form inline @submit.prevent>
        <el-form-item label="标签名称">
          <el-input
              v-model="keyword"
              placeholder="请输入关键字"
              clearable
              @keyup.enter="getTags"
              style="width: 200px"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="getTags">搜索</el-button>
          <el-button @click="resetSearch">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-wrapper">
      <el-table :data="tags" v-loading="loading" border stripe height="100%">
        <el-table-column label="序号" type="index" width="80" align="center" />
        <el-table-column label="标签名称" prop="name" align="center">
          <template #default="{ row }">
            <el-tag>{{ row.name }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createTime" align="center" />
        <el-table-column label="操作" width="200" align="center">
          <template #default="{ row }">
            <el-button :icon="Edit" type="primary" link @click="showDialog(row)">编辑</el-button>
            <el-button :icon="Delete" type="danger" link @click="deleteTag(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="pagination-area">
      <el-pagination
          v-model:current-page="pageNum"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 30, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          background
          @size-change="onSizeChange"
          @current-change="onCurrentChange"
      />
    </div>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="400px">
      <el-form :model="tagForm" :rules="rules" ref="formRef" label-width="80px" style="padding-right: 30px">
        <el-form-item label="标签名称" prop="name">
          <el-input v-model="tagForm.name" placeholder="请输入标签名称" />
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" @click="submitForm">确认</el-button>
        </span>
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
}

.pagination-area {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding-top: 15px;
}
</style>