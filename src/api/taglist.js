import request from "@/utils/request.js";

// -------------------------- 标签模块 API --------------------------
// 标签新增
export const tagAddService = (tagData)=>{
    return request.post('/tag/add', tagData)
}

// 标签分页列表查询
export const tagListService = (params)=>{
    return request.post('/tag/page', null,{params: params})
}

// 标签修改
export const tagUpdateService = (tagData)=>{
    return request.post(`/tag/update`, tagData)
}

// 标签删除
export const tagDeleteService = (id)=>{
    return request.post(`/tag/delete/${id}`)
}

// 标签详情（根据ID查询）
export const tagDetailService = (id)=>{
    return request.post(`/tag/${id}`)
}


// 新增文章-标签关联记录
export const articleTagAddService = (articleTagData)=>{
    return request.post('/articleTag/add', articleTagData)
}

// 文章-标签关联分页列表查询
export const articleTagListService = (params)=>{
    return request.post('/articleTag/page', null,{params: params})
}

// 文章-标签关联修改
export const articleTagUpdateService=(articleTagData)=>{
    return request.post(`/articleTag/update`, articleTagData)
}

// 文章-标签关联删除
export const articleTagDeleteService=(id)=>{
    return request.post(`/articleTag/delete/${id}`)
}

// 文章-标签关联详情（根据ID查询）
export const articleTagDetailService=(id)=>{
    return request.post(`/articleTag/${id}`)
}


// 标签列表
export const tagList=(id)=>{
    return request.post(`/tag/list`)
}

// 文章标签关联表列表
export const articleTagList=(id)=>{
    return request.post(`/articleTag/list`)
}


