import request from "@/utils/request.js";

//根据id获取文章详细信息
export const articleSearch = (params) => {
    return request.post(`/article/search`, null,{params: params})
}