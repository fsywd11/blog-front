<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import QuillEditor from '@/components/QuillEditor.vue'
import { articleCateListService, articleAddService } from '@/api/article.js'
import { tagListService } from '@/api/taglist.js'
import { useTokenStore } from '@/stores/token.js'
import { useArticleStore } from '@/stores/articleStore'
import { useTagsViewStore } from '@/stores/tagsView.js'

const articleStore = useArticleStore()
const tagsViewStore = useTagsViewStore()
const router = useRouter()
const tokenStore = useTokenStore()

const categorys = ref([])
const allTags = ref([])
const coverFileName = ref('')

const articleModel = ref({
  id: '',
  title: '',
  categoryId: '',
  tagIds: [],
  coverImg: '',
  content: '',
  state: '已发布',
})

const getCategoryList = async () => {
  try {
    const result = await articleCateListService()
    categorys.value = result.data
  } catch (error) {
    ElMessage.error('获取分类失败')
  }
}

const getTagList = async () => {
  try {
    const result = await tagListService({ pageNum: 1, pageSize: 100 })
    allTags.value = result.data.items
  } catch (error) {
    console.error('获取标签失败', error)
  }
}

const uploadSuccess = (response) => {
  articleModel.value.coverImg = response.data.url
  coverFileName.value = response.data.originName
  ElMessage.success('封面上传成功')
}
const uploadError = () => {
  ElMessage.error('封面上传失败，请重试')
}

const submitArticle = async (stateType) => {
  if (!articleModel.value.title ||
      !articleModel.value.categoryId ||
      !articleModel.value.coverImg ||
      !articleModel.value.content) {
    ElMessage.warning('请完善标题、分类、封面和内容(不包含标签)')
    return
  }

  articleModel.value.state = stateType
  try {
    await articleAddService(articleModel.value)
    await articleStore.fetchArticleList()
    ElMessage.success('文章发布成功')
    handleClose(router.currentRoute.value.path)
  } catch (error) {
    ElMessage.error('发布失败')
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

  coverFileName.value = ''
  articleModel.value.coverImg = ''
  tagsViewStore.delTagsItem(index)
}

onMounted(() => {
  getCategoryList()
  getTagList()
})
</script>

<template>
  <div class="article-form-container">
    <div class="breadcrumbs">文章管理 / 发布文章</div>

    <el-card class="page-container">
      <el-form :model="articleModel" class="article-form" inline label-width="60px">
        <el-form-item label="标题">
          <el-input v-model="articleModel.title" placeholder="输入文章标题" style="width: 200px" />
        </el-form-item>

        <el-form-item label="分类">
          <el-select v-model="articleModel.categoryId" placeholder="选择分类" style="width: 150px">
            <el-option v-for="c in categorys" :key="c.id" :label="c.categoryName" :value="c.id" />
          </el-select>
        </el-form-item>

        <el-form-item label="状态">
          <el-select v-model="articleModel.state" style="width: 120px">
            <el-option label="已发布" value="已发布" />
            <el-option label="草稿" value="草稿" />
          </el-select>
        </el-form-item>

        <div class="line-break"></div>

        <el-form-item label="标签">
          <el-select
              v-model="articleModel.tagIds"
              multiple
              collapse-tags
              collapse-tags-indicator
              placeholder="选择标签"
              style="width: 250px"
          >
            <el-option
                v-for="tag in allTags"
                :key="tag.id"
                :label="tag.name"
                :value="tag.id"
            />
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

        <el-form-item class="button-item">
          <el-button type="primary" @click="submitArticle(articleModel.state)">发布文章</el-button>
          <el-button type="warning" @click="handleClose(router.currentRoute.value.path)">关闭</el-button>
        </el-form-item>
      </el-form>

      <div class="editor-container">
        <QuillEditor v-model="articleModel.content" previewTheme="vuepress" codeTheme="atom" :height="450" />
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.article-form-container {
  padding: 10px 20px;
  min-height: 100vh;
  box-sizing: border-box;

  .breadcrumbs {
    font-size: 14px;
    color: #666;
    margin-bottom: 10px;
  }
}

.page-container {
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  padding: 20px;
}

.article-form {
  margin-bottom: 20px;
  display: flex;
  flex-wrap: wrap; /* 允许换行 */
  align-items: center;
  gap: 10px;

  /* 核心修改：利用 flex-basis 强制换行 */
  .line-break {
    flex-basis: 100%;
    height: 0;
    margin: 0;
  }

  .button-item {
    margin-left: auto; /* 将按钮推向右侧 */
  }

  :deep(.el-select__tags) {
    max-width: 200px;
  }

  .file-name {
    font-size: 14px;
    color: #666;
    margin-left: 10px;
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    display: inline-block;
    vertical-align: middle;
  }
}

.editor-container {
  border: 1px solid #ebeef5;
  border-radius: 4px;
  overflow: hidden;
  :deep(.ql-container) {
    min-height: 450px;
  }
}
</style>