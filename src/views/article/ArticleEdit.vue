<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import QuillEditor from '@/components/QuillEditor.vue'
import { articleCateListService, articleUpdateService, articleAddService } from '@/api/article.js'
import { tagListService } from '@/api/taglist.js' // 确保接口路径正确
import { useTokenStore } from '@/stores/token.js'
import { useArticleStore } from '@/stores/articleStore'
import { useTagsViewStore } from '@/stores/tagsView.js'

const router = useRouter()
const route = useRoute()
const tokenStore = useTokenStore()
const articleStore = useArticleStore()
const tagsViewStore = useTagsViewStore()

// 响应式数据
const categorys = ref([])
const allTags = ref([]) // 所有可选标签
const coverFileName = ref('')
const title = ref('添加文章')

// 文章表单数据模型
const articleModel = ref({
  id: '',
  title: '',
  categoryId: '',
  tagIds: [],     // 新增：标签ID数组
  coverImg: '',
  content: '',
  state: '',
  publicState: '公开'
})

// 获取文章分类列表
const getCategoryList = async () => {
  try {
    const result = await articleCateListService()
    categorys.value = result.data || []
  } catch (error) {
    ElMessage.error('获取文章分类失败')
  }
}

// 获取所有标签列表
const getTagList = async () => {
  try {
    const result = await tagListService({ pageNum: 1, pageSize: 100 })
    allTags.value = result.data.items || []
  } catch (error) {
    console.error('获取标签失败', error)
  }
}

// 上传封面回调
const uploadSuccess = (response) => {
  articleModel.value.coverImg = response.data.url
  coverFileName.value = response.data.originName
  ElMessage.success('封面上传成功')
}
const uploadError = () => {
  ElMessage.error('封面上传失败，请重试')
}

// 提交文章（添加/编辑）
const submitArticle = async (stateType) => {
  if (!articleModel.value.title || !articleModel.value.categoryId || !articleModel.value.coverImg || !articleModel.value.content) {
    ElMessage.warning('请完善所有必填字段（不包含标签）')
    return
  }

  articleModel.value.state = stateType

  try {
    if (articleModel.value.id) {
      await articleUpdateService(articleModel.value)
      ElMessage.success('文章编辑成功')
    } else {
      await articleAddService(articleModel.value)
      ElMessage.success('文章发布成功')
    }
    await articleStore.fetchArticleList()
    handleClose(router.currentRoute.value.path)
  } catch (error) {
    ElMessage.error(articleModel.value.id ? '操作失败' : '发布失败')
  }
}

// 初始化编辑数据
const initEditData = () => {
  const articleStr = sessionStorage.getItem('editArticle')
  if (!articleStr) {
    title.value = '添加文章'
    articleModel.value = { id: '', title: '', categoryId: '', tagIds: [], coverImg: '', content: '', state: '', publicState: '公开' }
    coverFileName.value = ''
    return
  }

  try {
    const articleData = JSON.parse(articleStr)
    title.value = '编辑文章'

    // 赋值数据，并处理标签回显
    articleModel.value = {
      id: articleData.id || '',
      title: articleData.title || '',
      categoryId: articleData.categoryId ? articleData.categoryId + '' : '',
      // 如果后端返回了tags对象列表，提取出ID数组
      tagIds: articleData.tags ? articleData.tags.map(t => t.id) : (articleData.tagIds || []),
      coverImg: articleData.coverImg || '',
      content: articleData.content || '',
      state: articleData.state || '',
      publicState: articleData.publicState || '公开'
    }

    if (articleModel.value.coverImg) {
      coverFileName.value = articleModel.value.coverImg.split('/').pop()
    }
  } catch (error) {
    console.error('解析错误：', error)
  }
}

const handleClose = (path) => {
  const index = tagsViewStore.tagsList.findIndex(tag => tag.path === path)
  if (index === -1) return
  if (tagsViewStore.tagsList.length <= 1) {
    router.push('/article/manage')
    return
  }
  if (path === router.currentRoute.value.path) {
    const prevTag = tagsViewStore.tagsList[index - 1] || tagsViewStore.tagsList[index + 1]
    router.push(prevTag.path)
  }
  tagsViewStore.delTagsItem(index)
}

watch(() => route.fullPath, () => { initEditData() }, { immediate: true })

onMounted(() => {
  getCategoryList()
  getTagList()
})

onUnmounted(() => {
  sessionStorage.removeItem('editArticle')
})
</script>

<template>
  <div class="article-form-container">
    <div class="breadcrumbs">
      文章管理 / {{ title === '添加文章' ? '发布文章' : '编辑文章' }}
    </div>

    <el-card class="page-container">
      <el-form :model="articleModel" class="article-form" inline label-width="60px">

        <el-form-item label="标题">
          <el-input v-model="articleModel.title" placeholder="输入文章标题" style="width: 200px" />
        </el-form-item>

        <el-form-item label="分类">
          <el-select v-model="articleModel.categoryId" placeholder="选择分类" style="width: 150px">
            <el-option v-for="c in categorys" :key="c.id" :label="c.categoryName" :value="c.id + ''" />
          </el-select>
        </el-form-item>

        <el-form-item label="状态">
          <el-select v-model="articleModel.publicState" style="width: 120px">
            <el-option label="公开" value="公开" />
            <el-option label="私密" value="私密" />
          </el-select>
        </el-form-item>

        <div class="line-break"></div>

        <el-form-item label="标签">
          <el-select
              v-model="articleModel.tagIds"
              multiple
              collapse-tags
              placeholder="选择标签"
              style="width: 250px"
          >
            <el-option v-for="tag in allTags" :key="tag.id" :label="tag.name" :value="tag.id" />
          </el-select>
        </el-form-item>

        <el-form-item label="封面">
          <el-upload
              class="upload-btn"
              :auto-upload="true"
              :show-file-list="false"
              action="http://localhost:8080/upload"
              name="file"
              :headers="{ Authorization: tokenStore.token }"
              :on-success="uploadSuccess"
              :on-error="uploadError"
          >
            <el-button type="primary" plain>上传封面</el-button>
          </el-upload>
          <span class="file-name" v-if="coverFileName">{{ coverFileName }}</span>
        </el-form-item>

        <el-form-item class="button-group">
          <el-button type="primary" @click="submitArticle('已发布')">发布</el-button>
          <el-button type="info" @click="submitArticle('草稿')">草稿</el-button>
          <el-button type="warning" @click="handleClose(router.currentRoute.value.path)">关闭</el-button>
        </el-form-item>
      </el-form>

      <div class="editor-container">
        <QuillEditor v-model="articleModel.content" :height="400" />
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.article-form-container {
  padding: 10px 20px;
  .breadcrumbs { font-size: 14px; color: #666; margin-bottom: 10px; }
}

.page-container {
  padding: 20px;
  .article-form {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;

    // 核心换行逻辑
    .line-break {
      flex-basis: 100%;
      height: 0;
    }

    .button-group {
      margin-left: auto; // 将按钮推向右侧
    }

    .file-name {
      font-size: 14px;
      color: #666;
      margin-left: 10px;
    }
  }
}

.editor-container {
  margin-top: 20px;
  border: 1px solid #ebeef5;
  border-radius: 4px;
  :deep(.ql-container) { min-height: 400px; }
}
</style>