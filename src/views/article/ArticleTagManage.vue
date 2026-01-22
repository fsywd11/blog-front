<script setup lang="js">
import { ref, onMounted, computed } from 'vue'
import { Edit, Delete, Search, Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  articleTagListService,
  articleTagAddService,
  articleTagUpdateService,
  articleTagDeleteService
} from '@/api/taglist.js' // 确保路径正确
import { articleInfoServices } from '@/api/article.js'
import { tagListService } from '@/api/taglist.js'

// --- 数据定义 ---
const articleTagList = ref([])
const total = ref(0)
const pageNum = ref(1)
const pageSize = ref(10)
const loading = ref(false)

// 基础原始数据
const articleOptions = ref([])
const tagOptions = ref([])

// --- 核心：ID 到 名称的映射转换 ---
// 使用计算属性生成 Map，查询速度为 O(1)
const articleMap = computed(() => {
  return new Map(articleOptions.value.map(item => [item.id, item.title]))
})

const tagMap = computed(() => {
  return new Map(tagOptions.value.map(item => [item.id, item.name]))
})

const searchParams = ref({
  articleId: '',
  tagId: ''
})

const dialogVisible = ref(false)
const dialogTitle = ref('')
const formRef = ref(null)
const articleTagForm = ref({
  id: null,
  articleId: '',
  tagId: ''
})

const rules = {
  articleId: [{ required: true, message: '请选择文章', trigger: 'change' }],
  tagId: [{ required: true, message: '请选择标签', trigger: 'change' }]
}

// --- 方法逻辑 ---

// 获取基础数据并存入 options
const getBaseOptions = async () => {
  try {
    const [resArticle, resTag] = await Promise.all([
      articleInfoServices({ pageNum: 1, pageSize: 1000 }), // 尽量多取一点用于匹配
      tagListService({ pageNum: 1, pageSize: 1000 })
    ])
    articleOptions.value = resArticle.data.items
    tagOptions.value = resTag.data.items
  } catch (error) {
    console.error('加载基础数据失败', error)
  }
}

// 获取关联列表
const getArticleTags = async () => {
  loading.value = true
  try {
    const params = {
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      articleId: searchParams.value.articleId,
      tagId: searchParams.value.tagId
    }
    const result = await articleTagListService(params)
    articleTagList.value = result.data.items
    total.value = result.data.total
  } catch (error) {
    ElMessage.error('获取关联列表失败')
  } finally {
    loading.value = false
  }
}

const onSizeChange = (size) => { pageSize.value = size; getArticleTags() }
const onCurrentChange = (num) => { pageNum.value = num; getArticleTags() }

const showDialog = (row) => {
  dialogVisible.value = true
  if (row) {
    dialogTitle.value = '修改关联关系'
    articleTagForm.value = { ...row }
  } else {
    dialogTitle.value = '新增关联关系'
    articleTagForm.value = { id: null, articleId: '', tagId: '' }
  }
}

const submitForm = async () => {
  await formRef.value.validate()
  try {
    if (articleTagForm.value.id) {
      await articleTagUpdateService(articleTagForm.value)
      ElMessage.success('修改成功')
    } else {
      await articleTagAddService(articleTagForm.value)
      ElMessage.success('关联成功')
    }
    dialogVisible.value = false
    await getArticleTags()
  } catch (error) {
    ElMessage.error('操作失败')
  }
}

const deleteLink = (row) => {
  ElMessageBox.confirm('确定取消该文章与标签的关联吗？', '警告', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await articleTagDeleteService(row.id)
    ElMessage.success('删除成功')
    await getArticleTags()
  })
}

const resetSearch = () => {
  searchParams.value = { articleId: '', tagId: '' }
  getArticleTags()
}

onMounted(async () => {
  await getBaseOptions() // 先加载基础数据，确保 Map 有值
  await getArticleTags()
})
</script>

<template>
  <el-card class="page-container">
    <template #header>
      <div class="header">
        <span class="title-text">文章标签关联管理</span>
        <el-button type="primary" :icon="Plus" @click="showDialog()">新增关联</el-button>
      </div>
    </template>

    <div class="search-area">
      <el-form inline @submit.prevent>
        <el-form-item label="所属文章">
          <el-select v-model="searchParams.articleId" placeholder="选择文章" clearable filterable style="width: 200px">
            <el-option v-for="a in articleOptions" :key="a.id" :label="a.title" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="对应标签">
          <el-select v-model="searchParams.tagId" placeholder="选择标签" clearable filterable style="width: 150px">
            <el-option v-for="t in tagOptions" :key="t.id" :label="t.name" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="getArticleTags">查询</el-button>
          <el-button @click="resetSearch">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-wrapper">
      <el-table :data="articleTagList" v-loading="loading" border stripe height="100%">
        <el-table-column label="序号" type="index" width="80" align="center" />

        <el-table-column label="文章标题" align="center" show-overflow-tooltip>
          <template #default="{ row }">
            {{ articleMap.get(row.articleId) || '加载中...' }}
          </template>
        </el-table-column>

        <el-table-column label="标签名称" align="center">
          <template #default="{ row }">
            <el-tag type="warning">
              {{ tagMap.get(row.tagId) || '未知标签' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="关联时间" prop="createTime" align="center" />
        <el-table-column label="操作" width="200" align="center">
          <template #default="{ row }">
            <el-button :icon="Edit" type="primary" link @click="showDialog(row)">编辑</el-button>
            <el-button :icon="Delete" type="danger" link @click="deleteLink(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="pagination-area">
      <el-pagination
          v-model:current-page="pageNum"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          background
          @size-change="onSizeChange"
          @current-change="onCurrentChange"
      />
    </div>

    <el-dialog v-model="dialogVisible" :title="dialogTitle" width="450px">
      <el-form :model="articleTagForm" :rules="rules" ref="formRef" label-width="100px" style="padding-right: 30px">
        <el-form-item label="选择文章" prop="articleId">
          <el-select v-model="articleTagForm.articleId" placeholder="请选择文章" filterable style="width: 100%">
            <el-option v-for="a in articleOptions" :key="a.id" :label="a.title" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="选择标签" prop="tagId">
          <el-select v-model="articleTagForm.tagId" placeholder="请选择标签" filterable style="width: 100%">
            <el-option v-for="t in tagOptions" :key="t.id" :label="t.name" :value="t.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" @click="submitForm">提交</el-button>
        </span>
      </template>
    </el-dialog>
  </el-card>
</template>

<style lang="scss" scoped>
/* 样式部分保持不变 */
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
.search-area { flex-shrink: 0; margin-bottom: 12px; }
.table-wrapper { flex: 1; overflow: hidden; }
.pagination-area { flex-shrink: 0; display: flex; justify-content: flex-end; padding-top: 15px; }
</style>