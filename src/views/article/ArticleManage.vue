<script setup lang="js">
import {  onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Edit, Delete, Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { articleDeleteService, articleUpdateService } from '@/api/article.js'
import { useArticleStore } from '@/stores/articleStore'

// 初始化路由和Store
const router = useRouter()
const route = useRoute()
const articleStore = useArticleStore()

// 每页条数变化
const onSizeChange = (size) => {
  articleStore.updatePageSize(size)
  articleStore.fetchArticleList()
}

// 当前页码变化
const onCurrentChange = (num) => {
  articleStore.updatePageNum(num)
  articleStore.fetchArticleList()
}

// 删除单篇文章
const articleDelete = (row) => {
  ElMessageBox.confirm('你确认要删除该文章信息吗?', '温馨提示', {
    confirmButtonText: '确认',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await articleDeleteService(row.id)
    ElMessage.success('删除成功')
    await articleStore.fetchArticleList()
  }).catch(() => {
    ElMessage.info('用户取消了删除')
  })
}

// 批量删除文章
const batchDeleteArticles = async () => {
  if (articleStore.selectedArticleIds.length === 0) return

  ElMessageBox.confirm(
      `确认要删除选中的 ${articleStore.selectedArticleIds.length} 篇文章吗？`,
      '批量删除确认',
      {
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        type: 'danger'
      }
  ).then(async () => {
    try {
      for (const id of articleStore.selectedArticleIds) {
        await articleDeleteService(id)
      }
      ElMessage.success('批量删除成功')
      articleStore.setSelectedArticleIds([])
      await articleStore.fetchArticleList()
    } catch (error) {
      ElMessage.error('批量删除失败')
    }
  })
}

// 处理表格选择变化
const handleSelectionChange = (selection) => {
  articleStore.setSelectedArticleIds(selection.map(row => row.id))
}

// 跳转到编辑文章页面
const toEditArticle = (row) => {
  sessionStorage.setItem('editArticle', JSON.stringify(row))
  router.push({
    path: '/article/edit',
    query: { id: row.id }
  })
}

// 处理文章状态切换
const handleStateChange = async (rowData) => {
  try {
    await articleUpdateService(rowData)
    ElMessage.success('状态更新成功')
  } catch (error) {
    rowData.state = rowData.state === '已发布' ? '草稿' : '已发布'
    ElMessage.error('状态更新失败')
  }
}

// 监听路由变化
watch(
    () => route.fullPath,
    async (_newPath, oldPath) => {
      if (oldPath?.includes('/article/edit') || oldPath?.includes('/article/add')) {
        await articleStore.fetchArticleList()
      }
    }
)

onMounted(() => {
  articleStore.fetchArticleCategoryList()
  articleStore.fetchArticleList()
})
</script>

<template>
  <el-card class="page-container">
    <template #header>
      <div class="header">
        <span class="title-text">文章管理</span>
      </div>
    </template>

    <div class="search-area">
      <el-form inline>
        <el-form-item label="文章分类">
          <el-select
              placeholder="选择分类"
              v-model="articleStore.categoryId"
              @change="articleStore.fetchArticleList"
              clearable
              style="width: 180px"
          >
            <el-option
                v-for="c in articleStore.categorys"
                :key="c.id"
                :label="c.categoryName"
                :value="c.id"
            ></el-option>
          </el-select>
        </el-form-item>

        <el-form-item label="发布状态">
          <el-select
              placeholder="选择状态"
              v-model="articleStore.state"
              @change="articleStore.fetchArticleList"
              clearable
              style="width: 150px"
          >
            <el-option label="已发布" value="已发布"></el-option>
            <el-option label="草稿" value="草稿"></el-option>
          </el-select>
        </el-form-item>

        <el-form-item>
          <el-button type="primary" :icon="Search" @click="articleStore.fetchArticleList">搜索</el-button>
          <el-button :icon="Refresh" @click="articleStore.resetSearchCondition">重置</el-button>
          <el-button
              type="danger"
              :icon="Delete"
              @click="batchDeleteArticles"
              :disabled="articleStore.selectedArticleIds.length === 0"
          >
            批量删除 ({{ articleStore.selectedArticleIds.length }})
          </el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-wrapper">
      <el-table
          :data="articleStore.articles"
          height="100%"
          style="width: 100%"
          @selection-change="handleSelectionChange"
          border
          stripe
      >
        <el-table-column type="selection" width="55" align="center"></el-table-column>
        <el-table-column label="编号" width="80" prop="id" align="center"></el-table-column>

        <el-table-column label="文章封面" width="130" align="center">
          <template #default="{ row }">
            <el-image
                :src="row.coverImg"
                fit="cover"
                style="width: 80px; height: 45px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1)"
                :preview-src-list="[row.coverImg]"
                preview-teleported
            >
              <template #error><div class="image-slot">无图</div></template>
            </el-image>
          </template>
        </el-table-column>

        <el-table-column label="文章标题" prop="title" min-width="180" align="center" show-overflow-tooltip></el-table-column>

        <el-table-column label="分类" prop="categoryName" width="100" align="center"></el-table-column>

        <el-table-column label="文章标签" min-width="150" align="center">
          <template #default="{ row }">
            <div class="tag-group">
              <el-tag
                  v-for="tag in row.tags"
                  :key="tag.id"
                  size="small"
                  effect="plain"
                  class="custom-tag"
              >
                {{ tag.name }}
              </el-tag>
              <span v-if="!row.tags || row.tags.length === 0" class="empty-text">暂无标签</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="发表时间" prop="createTime" width="160" align="center"></el-table-column>

        <el-table-column label="发布状态" width="100" align="center">
          <template #default="scope">
            <el-switch
                v-model="scope.row.state"
                active-value="已发布"
                inactive-value="草稿"
                active-color="#13ce66"
                @change="handleStateChange(scope.row)"
            />
          </template>
        </el-table-column>

        <el-table-column label="操作" width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button :icon="Edit" type="primary" link @click="toEditArticle(row)">编辑</el-button>
            <el-button :icon="Delete" type="danger" link @click="articleDelete(row)">删除</el-button>
          </template>
        </el-table-column>

        <template #empty>
          <el-empty description="暂无文章记录" />
        </template>
      </el-table>
    </div>

    <div class="pagination-area">
      <el-pagination
          v-model:current-page="articleStore.pageNum"
          v-model:page-size="articleStore.pageSize"
          :page-sizes="[5, 10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          background
          :total="articleStore.total"
          @size-change="onSizeChange"
          @current-change="onCurrentChange"
      />
    </div>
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
    display: flex; align-items: center; justify-content: space-between;
    .title-text { font-weight: bold; font-size: 16px; color: #303133; }
  }
}

.search-area { flex-shrink: 0; margin-bottom: 12px; }
.table-wrapper { flex: 1; overflow: hidden; margin-bottom: 12px; }
.pagination-area {
  flex-shrink: 0; display: flex; justify-content: flex-end;
  padding-top: 12px; border-top: 1px solid #f0f2f5;
}

/* 标签样式优化 */
.tag-group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: center;
}

.custom-tag {
  border-radius: 4px;
}

.empty-text {
  color: #c0c4cc;
  font-size: 12px;
}

:deep(.el-table__cell) { padding: 10px 0 !important; }
:deep(.el-table__header th) { background-color: #fafafa; color: #333; font-weight: bold; }

.image-slot {
  display: flex; justify-content: center; align-items: center;
  width: 100%; height: 100%; background: #f5f7fa; color: #909399; font-size: 12px;
}
</style>