<script setup lang="js">
import { Edit, Delete, Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from "element-plus";
import { useTokenStore } from '@/stores/token.js'
import { articleCateListService } from '@/api/article.js'
import { photoAddService, photoDeleteService, photoPageListService, photoUpdateService } from "@/api/photo.js";

// --- 基础数据 ---
const tokenStore = useTokenStore()
const categorys = ref([]) // 文章分类
const categoryId = ref('') // 搜索选中的分类ID
const photos = ref([]) // 表格数据
const photoTitle = ref('') // 搜索标题
const loading = ref(false)

// 分页数据
const pageNum = ref(1)
const total = ref(0)
const pageSize = ref(10)

// --- 富文本编辑器配置 ---
import { Quill, QuillEditor } from '@vueup/vue-quill'
import '@vueup/vue-quill/dist/vue-quill.snow.css'
import ImageUploader from 'quill-image-uploader';
Quill.register('modules/imageUploader', ImageUploader);

const editorOptions = {
  modules: {
    toolbar: [
      ['bold', 'italic', 'underline', 'strike'],
      ['blockquote', 'code-block'],
      [{ 'header': 1 }, { 'header': 2 }],
      [{ 'list': 'ordered' }, { 'list': 'bullet' }],
      ['link', 'image'],
      ['clean']
    ],
    imageUploader: {
      upload: (file) => {
        return new Promise((resolve, reject) => {
          const formData = new FormData();
          formData.append('file', file);
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/upload', true);
          xhr.setRequestHeader('Authorization', tokenStore.token);
          xhr.onload = () => {
            if (xhr.status === 200) {
              const response = JSON.parse(xhr.responseText);
              resolve(response.data);
            } else {
              reject('上传失败');
            }
          };
          xhr.send(formData);
        });
      }
    }
  },
  theme: 'snow'
};

// --- 逻辑函数 ---

// 获取分类
const getArticleCategoryList = async () => {
  let result = await articleCateListService();
  categorys.value = result.data;
}

// 获取图片列表
const getPhotoList = async () => {
  loading.value = true
  try {
    let params = {
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      title: photoTitle.value || null,
      categoryId: categoryId.value || null,
    }
    let result = await photoPageListService(params)
    photos.value = result.data.items;
    total.value = result.data.total;
  } finally {
    loading.value = false
  }
}

// 分页回调
const onSizeChange = (size) => {
  pageSize.value = size
  getPhotoList()
}
const onCurrentChange = (num) => {
  pageNum.value = num
  getPhotoList()
}

// 抽屉逻辑
const visibleDrawer = ref(false)
const title = ref('')
const photoModel = ref({
  title: '', categoryId: '', url: '', thumbnailUrl: '', description: '', id: ''
})

const clearData = () => {
  photoModel.value = { title: '', categoryId: '', url: '', thumbnailUrl: '', description: '', id: '' }
}

const showDialog = (row) => {
  visibleDrawer.value = true
  title.value = '编辑相册'
  photoModel.value = { ...row }
}

// 提交（添加/更新）
const submitPhoto = async () => {
  if (!photoModel.value.title || !photoModel.value.categoryId || !photoModel.value.url) {
    ElMessage.warning('主要字段不能为空')
    return
  }
  const isEdit = title.value === '编辑相册'
  const service = isEdit ? photoUpdateService : photoAddService
  await service(photoModel.value)
  ElMessage.success(isEdit ? '修改成功' : '添加成功')
  visibleDrawer.value = false
  getPhotoList()
}

// 删除
const photoDelete = (row) => {
  ElMessageBox.confirm('确认删除该图片信息吗?', '警告', { type: 'warning' }).then(async () => {
    await photoDeleteService(row.id)
    ElMessage.success('删除成功')
    getPhotoList()
  })
}

onMounted(() => {
  getArticleCategoryList()
  getPhotoList()
})
</script>

<template>
  <el-card class="page-container">
    <template #header>
      <div class="header">
        <span class="title-text">相册管理</span>
        <div class="extra">
          <el-button type="primary" :icon="Plus" @click="visibleDrawer = true; title='添加相册'; clearData()">添加相册</el-button>
        </div>
      </div>
    </template>

    <div class="search-area">
      <el-form inline>
        <el-form-item label="图片标题">
          <el-input v-model="photoTitle" placeholder="请输入标题" clearable style="width: 200px" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select placeholder="请选择" v-model="categoryId" clearable style="width: 180px">
            <el-option v-for="c in categorys" :key="c.id" :label="c.categoryName" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="getPhotoList">搜索</el-button>
          <el-button :icon="Refresh" @click="photoTitle=''; categoryId=''; getPhotoList()">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="table-wrapper">
      <el-table :data="photos" height="100%" style="width: 100%" v-loading="loading" border stripe>
        <el-table-column label="编号" width="70" prop="id" align="center" />

        <el-table-column label="图片封面" width="130" align="center">
          <template #default="{row}">
            <el-image
                :src="row.url"
                fit="cover"
                :preview-src-list="[row.url]"
                preview-teleported
                style="width: 80px; height: 50px; border-radius: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1)"
            >
              <template #error><div class="image-slot">加载失败</div></template>
            </el-image>
          </template>
        </el-table-column>

        <el-table-column label="图片标题" prop="title" min-width="120" align="center" show-overflow-tooltip />
        <el-table-column label="分类" prop="categoryName" width="100" align="center" />

        <el-table-column label="预览地址" prop="thumbnailUrl" min-width="150" align="center" show-overflow-tooltip />

        <el-table-column label="图片描述" min-width="150" align="center">
          <template #default="{row}">
            <div class="description-cell" v-html="row.description"></div>
          </template>
        </el-table-column>

        <el-table-column label="发表时间" prop="createTime" width="160" align="center" />

        <el-table-column label="操作" width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button :icon="Edit" type="primary" link @click="showDialog(row)">编辑</el-button>
            <el-button :icon="Delete" type="danger" link @click="photoDelete(row)">删除</el-button>
          </template>
        </el-table-column>

        <template #empty>
          <el-empty description="没有找到相册记录" />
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

    <el-drawer v-model="visibleDrawer" :title="title" direction="rtl" size="50%">
      <el-form :model="photoModel" label-width="100px" style="padding-right: 20px">
        <el-form-item label="图片标题">
          <el-input v-model="photoModel.title" placeholder="请输入标题"></el-input>
        </el-form-item>
        <el-form-item label="相册分类">
          <el-select placeholder="请选择" v-model="photoModel.categoryId" style="width: 100%">
            <el-option v-for="c in categorys" :key="c.id" :label="c.categoryName" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="图片地址">
          <el-input v-model="photoModel.url" placeholder="请输入图片URL"></el-input>
        </el-form-item>
        <el-form-item label="预览地址">
          <el-input v-model="photoModel.thumbnailUrl" placeholder="请输入缩略图URL"></el-input>
        </el-form-item>
        <el-form-item label="描述内容">
          <div class="editor-container">
            <quill-editor
                theme="snow"
                v-model:content="photoModel.description"
                contentType="html"
                :options="editorOptions"
            />
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="visibleDrawer = false">取消</el-button>
        <el-button type="primary" @click="submitPhoto">确认</el-button>
      </template>
    </el-drawer>
  </el-card>
</template>

<style lang="scss" scoped>
/* 1. 容器整体高度锁定 */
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

/* 2. 搜索区域固定高度 */
.search-area {
  flex-shrink: 0;
  margin-bottom: 12px;
}

/* 3. 表格包装层自适应并滚动 */
.table-wrapper {
  flex: 1;
  overflow: hidden;
  margin-bottom: 12px;
}

/* 4. 分页固定在底部 */
.pagination-area {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding-top: 12px;
  border-top: 1px solid #f0f2f5;
}

/* 5. 单元格描述内容溢出处理 */
.description-cell {
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  color: #666;
  :deep(p) { margin: 0; display: inline; }
}

/* 图片占位符 */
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

/* 抽屉内编辑器样式 */
.editor-container {
  width: 100%;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  :deep(.ql-editor) {
    min-height: 250px;
    white-space: pre-wrap;
  }
}

:deep(.el-table__cell) {
  padding: 8px 0 !important;
}
</style>