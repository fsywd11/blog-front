<script setup lang="js">
import { ref, computed, onMounted, watch } from 'vue';
import { playlistApi, songApi } from '@/api/music.js';

// 工具类 - 颜色处理
const colorUtils = {
  isLightColor(color) {
    const lightColors = ['#ffffff', '#f5f5f7', '#fde68a', '#dbeafe', '#e0e7ff', '#fef2f2'];
    return lightColors.includes(color);
  }
};

// 工具类 - 时间格式化
const timeUtils = {
  formatTime(ms) {
    if (!ms) return '0:00';

    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }
};

// 解析歌词
const parseLyrics = (lyricString) => {
  if (!lyricString) return [];

  const lines = lyricString.split('\n');
  const lyrics = [];

  // 匹配歌词时间的正则表达式
  const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})/;

  lines.forEach(line => {
    const result = timeRegex.exec(line);
    if (!result) return;

    // 解析时间
    const minutes = parseInt(result[1], 10);
    const seconds = parseInt(result[2], 10);
    const milliseconds = result[3].length === 3
        ? parseInt(result[3], 10)
        : parseInt(result[3], 10) * 10; // 处理两位数的毫秒

    const time = minutes * 60 * 1000 + seconds * 1000 + milliseconds;

    // 获取歌词文本
    const text = line.replace(timeRegex, '').trim();

    if (text) {
      lyrics.push({ time, text });
    }
  });

  // 按时间排序
  return lyrics.sort((a, b) => a.time - b.time);
};

// 背景颜色设置
const bgColors = [
  '#ffffff',       // 白色
  '#f5f5f7',       // 浅灰
  '#121212',       // 深黑
  '#fde68a',       // 浅黄
  '#dbeafe',       // 浅蓝
  '#e0e7ff',       // 淡紫
  '#fef2f2',       // 淡红
];
const colorNames = [
  '白色', '浅灰', '深黑', '浅黄', '浅蓝', '淡紫', '淡红'
];
const currentBgIndex = ref(0);
const currentBgColor = ref('#ffffff');

// 歌单分类数据
const categories = ref({
  main: [],    // 主分类
  sub: []      // 子分类
});
const activeCategoryType = ref('main'); // 'main' 或 'sub'
const activeCategory = ref('');
const loadingCategories = ref(false);

// 歌单数据
const playlists = ref([]);
const currentPlaylistId = ref(null);
const currentPlaylistName = ref('');
const showPlaylists = ref(true);

// 歌曲数据 - 始终保留歌曲列表
const songs = ref([]);
const currentSongIndex = ref(-1);
const currentSong = ref(null);
const currentSongUrl = ref('');
const searchQuery = ref('');

// 播放状态 - 初始音量设置为20
const isPlaying = ref(false);
const currentTime = ref(0);
const progress = ref(0);
const volume = ref(20); // 初始音量修改为20
const loopMode = ref('all'); // 'all', 'single', 'none'
const shuffleMode = ref(false);

// 歌词相关 - 始终保留歌词容器
const showLyrics = ref(false);
const lyrics = ref([]);
const currentLyricIndex = ref(-1);
const lyricsOffset = ref(0);
const loadingLyrics = ref(false);
const lyricsError = ref(false);

// 加载状态
const loading = ref(false);
const error = ref('');

// 音频元素引用
const audioPlayer = ref(null);

// 动态样式计算 - 优化颜色透明度和混合模式
const headerStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    backgroundColor: isLight ? 'rgba(245, 245, 247, 0.85)' : 'rgba(40, 40, 40, 0.85)',
    borderBottom: `1px solid ${isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'}`,
    backdropFilter: 'blur(20px)'
  };
});

const sidebarStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    backgroundColor: isLight ? 'rgba(248, 249, 250, 0.8)' : 'rgba(30, 30, 30, 0.8)',
    color: isLight ? '#333' : '#eee',
    borderRight: `1px solid ${isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'}`
  };
});

const contentStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    backgroundColor: currentBgColor.value,
    color: isLight ? '#333' : '#ddd'
  };
});

const footerStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    backgroundColor: isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(35, 35, 35, 0.9)',
    borderTop: `1px solid ${isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'}`,
    backdropFilter: 'blur(20px)',
    boxShadow: isLight ? '0 -4px 20px rgba(0,0,0,0.05)' : '0 -4px 20px rgba(0,0,0,0.2)'
  };
});

const textStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    color: isLight ? '#2c3e50' : '#f0f0f0'
  };
});

const secondaryTextStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    color: isLight ? '#7f8c8d' : '#999'
  };
});

const inputStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    backgroundColor: isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.1)',
    color: isLight ? '#000' : '#fff',
    border: `1px solid ${isLight ? 'transparent' : 'transparent'}`
  };
});

const categoryItemStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    color: isLight ? '#555' : '#ccc',
    backgroundColor: 'transparent'
  };
});

const songItemStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    borderBottom: `1px solid ${isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.03)'}`
  };
});

const controlBtnStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    color: isLight ? '#444' : '#ccc'
  };
});

const cardStyle = computed(() => {
  const isLight = colorUtils.isLightColor(currentBgColor.value);
  return {
    backgroundColor: isLight ? '#ffffff' : '#2a2a2a',
    boxShadow: isLight ? '0 4px 12px rgba(0, 0, 0, 0.04)' : '0 4px 12px rgba(0, 0, 0, 0.2)'
  };
});

// 歌词高亮样式 - 增强的视觉效果
const activeLyricStyle = computed(() => {
  return {
    color: '#1db954',  // 网易云绿色作为高亮主色
    fontWeight: '700',
    fontSize: '1.2rem',
    transform: 'scale(1.05)',  // 轻微放大
    textShadow: '0 4px 12px rgba(29, 185, 84, 0.4)',  // 添加发光效果
    transition: 'all 0.4s cubic-bezier(0.25, 0.8, 0.25, 1)'  // 平滑过渡动画
  };
});

// 根据当前激活的分类类型显示对应的分类
const displayedCategories = computed(() => {
  return categories.value[activeCategoryType.value] || [];
});

// 方法定义
function changeBgColor(index) {
  currentBgIndex.value = index;
  currentBgColor.value = bgColors[index];
}

async function loadPlaylistCategories() {
  loadingCategories.value = true;
  try {
    const data = await playlistApi.getCategories();

    // 重置分类数据
    categories.value = { main: [], sub: [] };

    // 处理主分类
    if (Array.isArray(data.categories)) {
      categories.value.main = data.categories.map((name, id) => ({
        id,
        name
      }));
    } else if (typeof data.categories === 'object' && data.categories !== null) {
      categories.value.main = Object.entries(data.categories).map(([id, name]) => ({
        id,
        name
      }));
    } else {
      // 未知格式，使用默认分类
      categories.value.main = [
        { id: 1, name: '华语' },
        { id: 2, name: '流行' },
        { id: 3, name: '摇滚' },
        { id: 4, name: '电子' }
      ];
      console.warn('歌单主分类格式未知，使用默认分类');
    }

    // 处理子分类
    if (typeof data.sub === 'object' && data.sub !== null) {
      // 将子分类对象转换为数组
      for (const key in data.sub) {
        if (data.sub.hasOwnProperty(key) && Array.isArray(data.sub[key])) {
          categories.value.sub.push(...data.sub[key]);
        }
      }
    } else {
      console.warn('歌单子分类格式不正确');
    }

    // 默认选择第一个主分类
    if (categories.value.main.length > 0) {
      activeCategory.value = categories.value.main[0].name;
      await loadPlaylistsByCategory(activeCategory.value);
    }
  } catch (err) {
    console.error('加载歌单分类失败:', err);
    error.value = '无法加载歌单分类，请检查API服务';
  } finally {
    loadingCategories.value = false;
  }
}

async function loadPlaylistsByCategory(category) {
  loading.value = true;
  error.value = '';
  showPlaylists.value = true;
  currentPlaylistId.value = null;

  try {
    const data = await playlistApi.getByCategory(category);
    playlists.value = data.playlists || [];
    activeCategory.value = category;
  } catch (err) {
    console.error('加载歌单失败:', err);
    error.value = '加载歌单失败，请检查API服务';
    playlists.value = [];
  } finally {
    loading.value = false;
  }
}

async function loadSongsFromPlaylist(playlistId) {
  loading.value = true;
  error.value = '';

  try {
    const data = await playlistApi.getSongs(playlistId);

    if (data.songs) {
      songs.value = data.songs;
      currentPlaylistId.value = playlistId;

      // 获取歌单名称
      const playlistInfo = playlists.value.find(p => p.id === playlistId);
      currentPlaylistName.value = playlistInfo ? playlistInfo.name : '歌单';

      showPlaylists.value = false;
    } else {
      error.value = '未找到歌曲';
      songs.value = [];
    }
  } catch (err) {
    console.error('加载歌单歌曲失败:', err);
    error.value = '加载歌曲失败，请检查API服务';
    songs.value = [];
  } finally {
    loading.value = false;
  }
}

function switchToHotSongs() {
  loadSongsByType('hot');
}

function switchToNewSongs() {
  loadSongsByType('new');
}

async function loadSongsByType(type) {
  loading.value = true;
  error.value = '';
  showPlaylists.value = false;
  currentPlaylistId.value = null;
  currentPlaylistName.value = '';

  try {
    const data = await songApi.getSongsByType(type);
    songs.value = data.songs || [];
    activeCategory.value = type;
  } catch (err) {
    console.error('加载歌曲失败:', err);
    error.value = '无法加载歌曲，请检查API服务';
  } finally {
    loading.value = false;
  }
}

async function searchMusic() {
  if (!searchQuery.value.trim()) return;

  loading.value = true;
  error.value = '';
  showPlaylists.value = false;
  currentPlaylistId.value = null;

  try {
    const data = await songApi.search(searchQuery.value);

    if (data.result && data.result.songs) {
      songs.value = data.result.songs;
      activeCategory.value = 'search';
    } else {
      songs.value = [];
      error.value = '未找到匹配的歌曲';
    }
  } catch (err) {
    console.error('搜索失败:', err);
    error.value = '搜索失败，请检查API服务';
  } finally {
    loading.value = false;
  }
}

async function fetchLyrics(songId) {
  loadingLyrics.value = true;
  lyricsError.value = false;

  try {
    const data = await songApi.getLyric(songId);

    if (data.lrc && data.lrc.lyric) {
      lyrics.value = parseLyrics(data.lrc.lyric);
      currentLyricIndex.value = -1; // 重置歌词索引
    } else {
      lyrics.value = [];
    }
  } catch (err) {
    console.error('获取歌词失败:', err);
    lyricsError.value = true;
    lyrics.value = [];
  } finally {
    loadingLyrics.value = false;
  }
}

async function playSong(index) {
  if (index < 0 || index >= songs.value.length) return;

  loading.value = true;
  error.value = '';

  try {
    const song = songs.value[index];
    const data = await songApi.getPlayUrl(song.id);

    if (data.data && data.data[0] && data.data[0].url) {
      currentSongIndex.value = index;
      currentSong.value = song;
      currentSongUrl.value = data.data[0].url;

      // 获取歌词
      await fetchLyrics(song.id);

      // 加载并播放歌曲
      const audio = audioPlayer.value;
      if (audio) {
        // 先暂停当前播放（如果有）
        if (isPlaying.value) {
          audio.pause();
        }

        // 设置新的音频源并播放
        audio.src = data.data[0].url;
        await audio.play();
        isPlaying.value = true; // 直接设置为播放状态
      }
    } else {
      error.value = '无法获取播放地址，可能是版权限制';
    }
  } catch (err) {
    console.error('播放失败:', err);
    error.value = '播放失败，请重试';
    // 处理浏览器自动播放限制
    if (err.name === 'NotAllowedError' || err.message.includes('autoplay')) {
      error.value = '由于浏览器限制，请点击播放按钮开始播放';
      // 仍然更新当前歌曲信息，只是不自动播放
      currentSongIndex.value = index;
      currentSong.value = songs.value[index];
      isPlaying.value = false;
    }
  } finally {
    loading.value = false;
  }
}

function togglePlayPause() {
  const audio = audioPlayer.value;
  if (!audio) return;

  if (isPlaying.value) {
    audio.pause();
  } else {
    audio.play().catch(err => {
      console.error('播放失败:', err);
      error.value = '需要用户交互才能播放音乐';
    });
  }
  isPlaying.value = !isPlaying.value;
}

async function playPrevious() {
  if (songs.value.length === 0) return;

  // 暂停当前播放
  const audio = audioPlayer.value;
  if (audio && isPlaying.value) {
    audio.pause();
    isPlaying.value = false;
  }

  // 计算上一首索引
  let index;
  if (currentSongIndex.value <= 0) {
    index = songs.value.length - 1;
  } else {
    index = currentSongIndex.value - 1;
  }

  // 播放上一首
  await playSong(index);
}

async function playNext() {
  if (songs.value.length === 0) return;

  // 暂停当前播放
  const audio = audioPlayer.value;
  if (audio && isPlaying.value) {
    audio.pause();
    isPlaying.value = false;
  }

  // 计算下一首索引
  let index;
  if (shuffleMode.value) {
    // 随机播放
    index = Math.floor(Math.random() * songs.value.length);
  } else {
    // 顺序播放
    if (currentSongIndex.value >= songs.value.length - 1) {
      index = 0;
    } else {
      index = currentSongIndex.value + 1;
    }
  }

  // 播放下一首
  await playSong(index);
}

function updateProgress() {
  const audio = audioPlayer.value;
  if (!audio || !audio.duration) return;

  currentTime.value = audio.currentTime * 1000; // 转换为毫秒
  progress.value = (audio.currentTime / audio.duration) * 100;

  // 更新歌词显示
  updateLyricsPosition();
}

// 优化歌词同步逻辑，更精确地匹配当前播放时间
function updateLyricsPosition() {
  if (lyrics.value.length === 0) return;

  // 找到当前时间对应的歌词索引
  let currentIndex = -1;
  for (let i = 0; i < lyrics.value.length; i++) {
    // 歌词时间在当前时间点前，且下一句歌词时间在当前时间点后
    if (lyrics.value[i].time <= currentTime.value) {
      currentIndex = i;
    } else {
      break;
    }
  }

  // 只有当索引变化时才更新，减少不必要的重渲染
  if (currentIndex !== currentLyricIndex.value) {
    currentLyricIndex.value = currentIndex;

    // 计算滚动偏移量，使当前歌词居中
    if (currentIndex !== -1) {
      const lineHeight = 44; // 每行歌词的高度 (根据CSS调整)
      const containerHeight = 400; // 歌词容器高度
      const centerOffset = containerHeight / 2 - lineHeight / 2;

      lyricsOffset.value = centerOffset - currentIndex * lineHeight;
    }
  }
}

function seek(e) {
  const audio = audioPlayer.value;
  if (!audio || !audio.duration) return;

  const progressBar = e.currentTarget;
  const rect = progressBar.getBoundingClientRect();
  const position = (e.clientX - rect.left) / rect.width;

  audio.currentTime = position * audio.duration;
  progress.value = position * 100;
}

function setVolume() {
  const audio = audioPlayer.value;
  if (audio) {
    audio.volume = volume.value / 100;
  }
}

function toggleLoop() {
  const modes = ['all', 'single', 'none'];
  const currentIndex = modes.indexOf(loopMode.value);
  loopMode.value = modes[(currentIndex + 1) % modes.length];
}

function toggleShuffle() {
  shuffleMode.value = !shuffleMode.value;
}

function handleSongEnd() {
  if (loopMode.value === 'single') {
    // 单曲循环
    const audio = audioPlayer.value;
    if (audio) {
      audio.currentTime = 0;
      audio.play();
    }
  } else {
    // 播放下一首
    playNext();
  }
}

function handleAudioError() {
  error.value = '播放出错，尝试播放下一首';
  console.error('音频播放错误');

  // 自动尝试下一首
  setTimeout(() => {
    playNext();
  }, 2000);
}

function retryLoad() {
  if (showPlaylists.value) {
    loadPlaylistsByCategory(activeCategory.value);
  } else if (currentPlaylistId.value) {
    loadSongsFromPlaylist(currentPlaylistId.value);
  } else if (activeCategory.value === 'hot' || activeCategory.value === 'new') {
    loadSongsByType(activeCategory.value);
  } else {
    loadPlaylistCategories();
  }
}

// 时间格式化方法（对外暴露工具类方法）
function formatTime(ms) {
  return timeUtils.formatTime(ms);
}

// 监听当前歌曲变化，自动加载歌词
watch(currentSong, (newSong) => {
  if (newSong && newSong.id) {
    fetchLyrics(newSong.id);
  }
});

// 初始化时加载歌单分类
onMounted(() => {
  loadPlaylistCategories();
  if (audioPlayer.value) {
    audioPlayer.value.volume = volume.value / 100;
  }
});

</script>

<template>
  <div class="music-player-wrapper">
    <div class="music-player" :style="{'background-color': currentBgColor}">
      <!-- 苹果风格标题栏 -->
      <div class="apple-titlebar">
        <div class="traffic-lights">
          <div class="light red"></div>
          <div class="light yellow"></div>
          <div class="light green"></div>
        </div>
        <div class="window-title">Music</div>
        <div class="bg-controls">
          <button
              v-for="(color, index) in bgColors"
              :key="index"
              :style="{'background-color': color}"
              @click="changeBgColor(index)"
              class="color-btn"
              :class="{ 'active': currentBgIndex === index }"
              :title="colorNames[index]"
          ></button>
        </div>
      </div>

      <!-- 播放器头部 -->
      <div class="player-header" :style="headerStyle">
        <div class="logo-area" :style="textStyle">
          <i class="fas fa-headphones-alt"></i>
          <span>CloudMusic</span>
        </div>
        <div class="search-box">
          <i class="fas fa-search search-icon" :style="{color: textStyle.color}"></i>
          <input
              v-model="searchQuery"
              @keyup.enter="searchMusic"
              type="text"
              placeholder="Search music..."
              class="search-input"
              :style="inputStyle"
          >
        </div>
      </div>

      <!-- 内容区域 -->
      <div class="player-content">
        <!-- 左侧边栏：歌单分类 -->
        <div class="sidebar" :style="sidebarStyle">
          <div class="sidebar-scroll">
            <h3 :style="secondaryTextStyle" class="sidebar-title">发现音乐</h3>

            <ul class="quick-links">
              <li
                  :class="{ active: activeCategory === 'hot' }"
                  @click="switchToHotSongs"
                  :style="categoryItemStyle"
              >
                <i class="fas fa-fire-alt"></i> 热门推荐
              </li>
              <li
                  :class="{ active: activeCategory === 'new' }"
                  @click="switchToNewSongs"
                  :style="categoryItemStyle"
              >
                <i class="fas fa-clock"></i> 最新单曲
              </li>
            </ul>

            <h3 :style="secondaryTextStyle" class="sidebar-title mt-4">歌单分类</h3>
            <div v-if="loadingCategories" class="category-loading">
              <div class="skeleton-line w-3/4 mb-2"></div>
              <div class="skeleton-line w-1/2"></div>
            </div>
            <ul v-else class="category-list">
              <li
                  v-for="category in displayedCategories"
                  :key="category.id || category.name"
                  :class="{ active: activeCategory === category.name }"
                  @click="loadPlaylistsByCategory(category.name)"
                  :style="categoryItemStyle"
              >
                <span class="category-name">{{ category.name }}</span>
              </li>
            </ul>
          </div>
        </div>

        <!-- 主内容区：始终显示的容器 -->
        <div class="main-content" :style="contentStyle">
          <!-- 切换视图的按钮 - 始终显示 -->
          <div class="view-toggle-wrapper">
            <div class="view-toggle" :style="{backgroundColor: colorUtils.isLightColor(currentBgColor) ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.1)'}">
              <button
                  @click="showLyrics = false"
                  :class="{ 'active': !showLyrics }"
                  class="view-btn"
              >
                <i class="fas fa-list"></i> 列表
              </button>
              <button
                  @click="showLyrics = true"
                  :class="{ 'active': showLyrics }"
                  class="view-btn"
              >
                <i class="fas fa-music"></i> 歌词
              </button>
            </div>
          </div>

          <!-- 歌曲列表视图 - 始终保持容器存在 -->
          <div v-if="!showLyrics" class="content-view fade-in">
            <div v-if="loading" class="loading-state">
              <div class="spinner"></div>
              <p :style="secondaryTextStyle">正在加载精彩内容...</p>
            </div>

            <div v-else-if="error" class="error-state">
              <div class="error-icon">
                <i class="fas fa-wifi"></i>
              </div>
              <p :style="textStyle">{{ error }}</p>
              <button @click="retryLoad" class="retry-btn">重新加载</button>
            </div>

            <!-- 歌单列表视图 -->
            <div v-else-if="showPlaylists && playlists.length > 0" class="playlist-grid">
              <div
                  v-for="playlist in playlists"
                  :key="playlist.id"
                  class="playlist-card"
                  @click="loadSongsFromPlaylist(playlist.id)"
                  :style="cardStyle"
              >
                <div class="playlist-image-container">
                  <img :src="playlist.coverImgUrl" alt="歌单封面" class="playlist-image">
                  <div class="playlist-overlay">
                    <button class="play-icon-btn"><i class="fas fa-play"></i></button>
                  </div>
                  <div class="playlist-song-count">
                    <i class="fas fa-headphones"></i> {{ playlist.trackCount }}
                  </div>
                </div>
                <div class="playlist-info">
                  <h3 class="playlist-name" :style="textStyle" :title="playlist.name">{{ playlist.name }}</h3>
                  <p class="playlist-creator" :style="secondaryTextStyle">
                    {{ playlist.creator.nickname }}
                  </p>
                </div>
              </div>
            </div>

            <!-- 歌曲列表视图 -->
            <div v-else-if="songs.length > 0" class="song-list-container">
              <div class="list-header-bar">
                <div class="header-left">
                  <button
                      @click="showPlaylists = true"
                      class="back-btn"
                      v-if="currentPlaylistId"
                      :style="textStyle"
                  >
                    <i class="fas fa-arrow-left"></i>
                  </button>
                  <div class="header-title-group">
                    <h2 :style="textStyle" class="main-title">
                      {{ currentPlaylistName || (activeCategory === 'hot' ? '热门歌曲' : '最新歌曲') }}
                    </h2>
                    <span :style="secondaryTextStyle" class="sub-title">{{ songs.length }} 首歌曲</span>
                  </div>
                </div>
                <button class="play-all-btn">
                  <i class="fas fa-play"></i> 播放全部
                </button>
              </div>

              <div class="song-table-header" :style="{borderBottom: songItemStyle.borderBottom}">
                <span class="col-index">#</span>
                <span class="col-title">标题</span>
                <span class="col-artist">歌手</span>
                <span class="col-album">专辑</span>
                <span class="col-time">时长</span>
              </div>

              <ul class="song-list">
                <li
                    v-for="(song, index) in songs"
                    :key="song.id"
                    @click="playSong(index)"
                    class="song-item"
                    :class="{ playing: currentSongIndex === index }"
                    :style="songItemStyle"
                >
                  <div class="song-number" :style="secondaryTextStyle">
                    <span v-if="currentSongIndex !== index">{{ String(index + 1).padStart(2, '0') }}</span>
                    <div v-else class="playing-indicator">
                      <span class="bar"></span>
                      <span class="bar"></span>
                      <span class="bar"></span>
                    </div>
                  </div>

                  <div class="song-info-main">
                    <img :src="song.al.picUrl" alt="专辑封面" class="song-small-cover">
                    <span class="song-title-text" :style="textStyle">{{ song.name }}</span>
                    <span v-if="song.alia && song.alia.length" class="song-alias" :style="secondaryTextStyle">
                      ({{ song.alia[0] }})
                    </span>
                  </div>

                  <div class="song-artist-col" :style="secondaryTextStyle">
                    {{ song.ar.map(artist => artist.name).join(' / ') }}
                  </div>

                  <div class="song-album-col" :style="secondaryTextStyle">
                    {{ song.al.name }}
                  </div>

                  <div class="song-duration" :style="secondaryTextStyle">
                    {{ formatTime(song.dt) }}
                  </div>
                </li>
              </ul>
            </div>

            <div v-else class="empty-state">
              <div class="empty-icon-bg">
                <i class="fas fa-compact-disc"></i>
              </div>
              <h3 :style="textStyle">暂无内容</h3>
              <p :style="secondaryTextStyle">去发现更多好音乐吧</p>
            </div>
          </div>

          <!-- 歌词视图 - 始终保持容器存在 -->
          <div v-if="showLyrics" class="content-view lyrics-view fade-in">
            <!-- 模糊背景 -->
            <div class="lyrics-bg-blur" v-if="currentSong" :style="{backgroundImage: `url(${currentSong.al.picUrl})`}"></div>
            <div class="lyrics-bg-mask" :style="{backgroundColor: currentBgColor, opacity: 0.85}"></div>

            <div class="lyrics-container-inner">
              <div v-if="!currentSong" class="no-song-selected">
                <i class="fas fa-headphones" :style="secondaryTextStyle"></i>
                <p :style="textStyle">选择一首歌曲开始播放</p>
              </div>

              <div v-else class="lyrics-layout">
                <div class="lyrics-left-panel">
                  <div class="rotating-cover" :class="{paused: !isPlaying}">
                    <img :src="currentSong.al.picUrl" alt="专辑封面">
                    <div class="cover-center"></div>
                  </div>
                  <div class="current-song-details">
                    <h2 :style="textStyle" class="detail-title">{{ currentSong.name }}</h2>
                    <p :style="secondaryTextStyle" class="detail-artist">
                      歌手：{{ currentSong.ar.map(artist => artist.name).join(', ') }}
                    </p>
                    <p :style="secondaryTextStyle" class="detail-album">
                      专辑：{{ currentSong.al.name }}
                    </p>
                  </div>
                </div>

                <div class="lyrics-right-panel">
                  <div v-if="loadingLyrics" class="lyrics-status">
                    <div class="spinner"></div>
                    <p :style="textStyle">歌词加载中...</p>
                  </div>

                  <div v-else-if="lyricsError || lyrics.length === 0" class="lyrics-status">
                    <p :style="textStyle">暂无歌词</p>
                  </div>

                  <div v-else class="lyrics-scroll-mask">
                    <div class="lyrics-content" :style="{ transform: `translateY(${lyricsOffset}px)` }">
                      <p
                          v-for="(line, index) in lyrics"
                          :key="index"
                          :class="{ 'active': currentLyricIndex === index }"
                          :style="[
                            textStyle,
                            currentLyricIndex === index ? activeLyricStyle : { opacity: 0.4 }
                          ]"
                      >
                        {{ line.text }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部播放控制栏 -->
      <div class="player-footer" :style="footerStyle" :class="{ 'has-song': currentSong }">
        <div class="now-playing">
          <template v-if="currentSong">
            <div class="footer-cover-wrapper">
              <img :src="currentSong.al.picUrl" alt="封面" class="now-playing-cover">
              <div class="cover-glow" :style="{backgroundImage: `url(${currentSong.al.picUrl})`}"></div>
            </div>
            <div class="now-playing-info">
              <h4 class="now-playing-title" :style="textStyle">{{ currentSong.name }}</h4>
              <p class="now-playing-artist" :style="secondaryTextStyle">{{ currentSong.ar.map(artist => artist.name).join(' / ') }}</p>
            </div>
            <button class="like-btn" :style="controlBtnStyle">
              <i class="far fa-heart"></i>
            </button>
          </template>
        </div>

        <div class="play-controls-wrapper">
          <div class="play-controls">
            <button @click="toggleShuffle" class="control-btn sm" :class="{ active: shuffleMode }" :style="controlBtnStyle" title="随机播放">
              <i class="fas fa-random"></i>
            </button>

            <button @click="playPrevious" class="control-btn" :style="controlBtnStyle" title="上一首">
              <i class="fas fa-step-backward"></i>
            </button>

            <button @click="togglePlayPause" class="play-pause-btn">
              <i v-if="isPlaying" class="fas fa-pause"></i>
              <i v-else class="fas fa-play" style="margin-left: 2px;"></i>
            </button>

            <button @click="playNext" class="control-btn" :style="controlBtnStyle" title="下一首">
              <i class="fas fa-step-forward"></i>
            </button>

            <button @click="toggleLoop" class="control-btn sm" :class="{ active: loopMode !== 'none' }" :style="controlBtnStyle" title="循环模式">
              <i :class="loopMode === 'single' ? 'fas fa-redo-alt' : 'fas fa-redo'"></i>
            </button>
          </div>
          <div class="progress-container">
            <span class="time-label" :style="secondaryTextStyle">{{ formatTime(currentTime) }}</span>
            <div class="progress-bar-wrapper" @click="seek">
              <div class="progress-bg"></div>
              <div class="progress-fill" :style="{ width: `${progress}%` }"></div>
              <div class="progress-handle" :style="{ left: `${progress}%` }"></div>
            </div>
            <span class="time-label" :style="secondaryTextStyle">{{ currentSong ? formatTime(currentSong.dt) : '0:00' }}</span>
          </div>
        </div>

        <div class="volume-control">
          <i class="fas fa-volume-up" :style="secondaryTextStyle"></i>
          <div class="volume-slider-container">
            <input
                type="range"
                min="0"
                max="100"
                v-model="volume"
                @input="setVolume"
                class="volume-slider"
                :style="{backgroundSize: `${volume}% 100%`}"
            >
          </div>
        </div>
      </div>

      <!-- 音频元素 -->
      <audio
          ref="audioPlayer"
          :src="currentSongUrl"
          @timeupdate="updateProgress"
          @ended="handleSongEnd"
          @error="handleAudioError"
      ></audio>
    </div>
  </div>
</template>

<style scoped lang="scss">
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');

/* 全局重置 */
* {
  box-sizing: border-box;
}

/* 基础样式 */
.music-player-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 20px;
  background-image: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}

.music-player {
  width: 100%;
  max-width: 1280px;
  height: 80vh;
  min-height: 600px;
  border-radius: 16px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  position: relative;
  transition: background-color 0.4s ease;
}

/* 标题栏 */
.apple-titlebar {
  height: 38px;
  background-color: transparent;
  display: flex;
  align-items: center;
  padding: 0 20px;
  z-index: 100;
  position: relative;
}

.traffic-lights {
  display: flex;
  gap: 8px;
  margin-right: 20px;
}

.light {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  transition: transform 0.2s ease;
}

.light:hover { transform: scale(1.1); }
.light.red { background-color: #ff5f58; box-shadow: 0 0 0 0.5px #e0443e; }
.light.yellow { background-color: #ffbd2e; box-shadow: 0 0 0 0.5px #dea123; }
.light.green { background-color: #28c940; box-shadow: 0 0 0 0.5px #1aab29; }

.window-title {
  font-size: 12px;
  font-weight: 500;
  color: inherit;
  opacity: 0.6;
  flex: 1;
  text-align: center;
  letter-spacing: 0.5px;
}

.bg-controls {
  display: flex;
  gap: 8px;
}

.color-btn {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid rgba(0,0,0,0.1);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.color-btn:hover {
  transform: scale(1.2);
}

.color-btn.active {
  transform: scale(1.1);
  box-shadow: 0 0 0 2px #1db954;
}

/* 播放器头部 */
.player-header {
  height: 64px;
  padding: 0 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: all 0.3s ease;
  z-index: 50;
}

.logo-area {
  font-size: 1.2rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-area i {
  color: #1db954;
  font-size: 1.4rem;
}

.search-box {
  position: relative;
  width: 300px;
}

.search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 14px;
  opacity: 0.5;
  transition: opacity 0.3s;
}

.search-input {
  width: 100%;
  height: 36px;
  border-radius: 18px;
  padding: 0 16px 0 40px;
  font-size: 14px;
  outline: none;
  transition: all 0.3s ease;
  font-family: inherit;
}

.search-input:focus {
  box-shadow: 0 0 0 2px rgba(29, 185, 84, 0.3);
}

.search-input:focus + .search-icon {
  opacity: 1;
}

/* 内容区域 */
.player-content {
  flex: 1;
  display: flex;
  overflow: hidden;
  position: relative;
}

/* 侧边栏 */
.sidebar {
  width: 220px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  transition: all 0.3s ease;
  backdrop-filter: blur(10px);
}

.sidebar-scroll {
  padding: 24px 16px;
  overflow-y: auto;
  height: 100%;
}

.sidebar-title {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 12px;
  padding-left: 12px;
  opacity: 0.7;
}

.mt-4 { margin-top: 24px; }

.category-list, .quick-links {
  list-style: none;
  margin: 0;
  padding: 0;
}

.category-list li, .quick-links li {
  padding: 10px 16px;
  margin-bottom: 4px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 10px;
}

.category-list li:hover, .quick-links li:hover {
  background-color: rgba(0, 0, 0, 0.04);
}

.category-list li.active, .quick-links li.active {
  background-color: rgba(29, 185, 84, 0.2);
  color: #000000 !important;
  box-shadow: 0 4px 12px rgba(29, 185, 84, 0.3);
}

/* 骨架屏效果 */
.skeleton-line {
  height: 16px;
  background: rgba(0,0,0,0.06);
  border-radius: 4px;
}

/* 主内容区 */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  transition: background-color 0.3s ease;
}

.view-toggle-wrapper {
  padding: 16px 32px 0;
  z-index: 10;
}

.view-toggle {
  display: inline-flex;
  padding: 4px;
  border-radius: 10px;
}

.view-btn {
  padding: 6px 20px;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: inherit;
  opacity: 0.7;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 6px;
}

.view-btn.active {
  background-color: white;
  color: #1db954;
  opacity: 1;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.content-view {
  flex: 1;
  overflow-y: auto;
  padding: 24px 32px 100px; /* 底部留白给播放条 */
}

.fade-in {
  animation: fadeIn 0.4s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

/* 歌单网格 */
.playlist-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 24px;
}

.playlist-card {
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  height: 100%;
  display: flex;
  flex-direction: column;
}

.playlist-card:hover {
  transform: translateY(-8px);
}

.playlist-image-container {
  position: relative;
  width: 100%;
  padding-bottom: 100%; /* 1:1 Aspect Ratio */
  overflow: hidden;
}

.playlist-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s ease;
}

.playlist-card:hover .playlist-image {
  transform: scale(1.08);
}

.playlist-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.2);
  opacity: 0;
  transition: opacity 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.playlist-card:hover .playlist-overlay {
  opacity: 1;
}

.play-icon-btn {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  background-color: #1db954;
  border: none;
  color: white;
  font-size: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: scale(0.8);
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
}

.playlist-card:hover .play-icon-btn {
  transform: scale(1);
}

.playlist-song-count {
  position: absolute;
  top: 8px;
  right: 8px;
  background-color: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  color: white;
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 12px;
  font-weight: 500;
}

.playlist-info {
  padding: 16px;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.playlist-name {
  font-size: 15px;
  font-weight: 600;
  margin: 0 0 8px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.playlist-creator {
  margin: auto 0 0;
  font-size: 12px;
  opacity: 0.8;
}

/* 歌曲列表 */
.list-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 24px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.back-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid rgba(0,0,0,0.1);
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.back-btn:hover {
  background: rgba(0,0,0,0.05);
}

.main-title {
  font-size: 2rem;
  font-weight: 700;
  margin: 0;
  line-height: 1.2;
}

.sub-title {
  font-size: 0.9rem;
  margin-top: 4px;
  display: block;
}

.play-all-btn {
  background-color: #1db954;
  color: white;
  border: none;
  padding: 10px 24px;
  border-radius: 24px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: transform 0.2s, background-color 0.2s;
  box-shadow: 0 4px 12px rgba(29, 185, 84, 0.4);
}

.play-all-btn:hover {
  background-color: #1ed760;
  transform: scale(1.03);
}

.song-table-header {
  display: flex;
  padding: 0 16px 12px;
  font-size: 12px;
  color: #888;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.song-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.song-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.song-item:hover {
  background-color: rgba(0, 0, 0, 0.04) !important;
}

.song-item.playing {
  background-color: rgba(29, 185, 84, 0.1) !important;
}

/* 表格列宽控制 */
.col-index, .song-number { width: 40px; text-align: center; color: #999; }
.col-title, .song-info-main { flex: 4; display: flex; align-items: center; gap: 12px; min-width: 0; }
.col-artist, .song-artist-col { flex: 2; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.col-album, .song-album-col { flex: 2; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: none; }
.col-time, .song-duration { width: 60px; text-align: right; font-variant-numeric: tabular-nums; }

@media (min-width: 900px) {
  .col-album, .song-album-col { display: block; }
}

.song-number { font-size: 13px; font-weight: 500; }
.playing-indicator {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 2px;
  height: 12px;
}

.playing-indicator .bar {
  width: 3px;
  background-color: #1db954;
  animation: equalize 1s infinite alternate;
}
.playing-indicator .bar:nth-child(2) { animation-delay: 0.2s; height: 60%; }
.playing-indicator .bar:nth-child(3) { animation-delay: 0.4s; height: 30%; }

@keyframes equalize {
  0% { height: 20%; }
  100% { height: 100%; }
}

.song-small-cover {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  object-fit: cover;
}

.song-title-text {
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.song-alias {
  opacity: 0.6;
  font-size: 0.9em;
  margin-left: 4px;
}

.song-item.playing .song-title-text {
  color: #1db954 !important;
}

/* 歌词界面 */
.lyrics-view {
  position: relative;
  overflow: hidden;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.lyrics-bg-blur {
  position: absolute;
  top: -10%;
  left: -10%;
  width: 120%;
  height: 120%;
  background-size: cover;
  background-position: center;
  filter: blur(60px);
  z-index: 1;
}

.lyrics-bg-mask {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 2;
}

.lyrics-container-inner {
  position: relative;
  z-index: 5;
  height: 100%;
  padding: 40px;
}

.lyrics-layout {
  display: flex;
  height: 100%;
  gap: 60px;
  align-items: center;
}

.lyrics-left-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  max-width: 400px;
}

.rotating-cover {
  width: 300px;
  height: 300px;
  border-radius: 50%;
  position: relative;
  box-shadow: 0 0 0 10px rgba(255, 255, 255, 0.1), 0 20px 50px rgba(0, 0, 0, 0.4);
  animation: rotate 20s linear infinite;
  margin-bottom: 40px;
}

.rotating-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.cover-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 40px;
  height: 40px;
  background-color: rgba(255,255,255,0.1);
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.2);
  backdrop-filter: blur(5px);
}

.rotating-cover.paused {
  animation-play-state: paused;
}

@keyframes rotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.detail-title {
  font-size: 24px;
  font-weight: 700;
  margin-bottom: 8px;
}

.detail-artist, .detail-album {
  font-size: 15px;
  margin-bottom: 4px;
  opacity: 0.8;
}

.lyrics-right-panel {
  flex: 1.5;
  height: 100%;
  position: relative;
}

.lyrics-scroll-mask {
  height: 400px;
  overflow: hidden;
  mask-image: linear-gradient(to bottom, transparent, black 15%, black 85%, transparent);
  -webkit-mask-image: linear-gradient(to bottom, transparent, black 15%, black 85%, transparent);
}

.lyrics-content {
  text-align: left;
  transition: transform 0.5s cubic-bezier(0.25, 1, 0.5, 1);
}

.lyrics-content p {
  margin: 0;
  padding: 10px 0;
  font-size: 16px;
  transition: all 0.4s ease;
  transform-origin: left center;
}

.lyrics-status {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

/* 底部播放控制栏 */
.player-footer {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 90px;
  padding: 0 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 100;
  transform: translateY(100%);
  transition: transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
}

.player-footer.has-song {
  transform: translateY(0);
}

.now-playing {
  flex: 1;
  display: flex;
  align-items: center;
  min-width: 0;
}

.footer-cover-wrapper {
  position: relative;
  width: 56px;
  height: 56px;
  margin-right: 16px;
  flex-shrink: 0;
}

.now-playing-cover {
  width: 100%;
  height: 100%;
  border-radius: 6px;
  object-fit: cover;
  position: relative;
  z-index: 2;
  box-shadow: 0 4px 10px rgba(0,0,0,0.2);
}

.cover-glow {
  position: absolute;
  top: 5px;
  left: 5px;
  width: 100%;
  height: 100%;
  background-size: cover;
  filter: blur(10px);
  opacity: 0.6;
  z-index: 1;
}

.now-playing-title {
  font-size: 14px;
  margin: 0 0 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.now-playing-artist {
  font-size: 12px;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.like-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  margin-left: 16px;
  font-size: 18px;
  transition: color 0.2s;
}

.like-btn:hover { color: #1db954 !important; }

/* 播放控制器 */
.play-controls-wrapper {
  flex: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.play-controls {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 8px;
}

.control-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 16px;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
}

.control-btn:hover {
  background-color: rgba(0,0,0,0.05);
  transform: scale(1.1);
}

.control-btn.sm {
  font-size: 14px;
  opacity: 0.6;
}

.control-btn.active {
  color: #1db954 !important;
  opacity: 1;
  position: relative;
}

.control-btn.active::after {
  content: '';
  position: absolute;
  bottom: -4px;
  width: 4px;
  height: 4px;
  background-color: #1db954;
  border-radius: 50%;
}

.play-pause-btn {
  width: 40px;
  height: 40px;
  background-color: #fff;
  color: #000;
  border: none;
  border-radius: 50%;
  font-size: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  box-shadow: 0 4px 10px rgba(0,0,0,0.2);
}

.play-pause-btn:hover {
  transform: scale(1.1);
  box-shadow: 0 6px 14px rgba(0,0,0,0.25);
}

/* 进度条 */
.progress-container {
  width: 100%;
  max-width: 500px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.time-label {
  font-size: 11px;
  min-width: 35px;
  font-variant-numeric: tabular-nums;
}

.progress-bar-wrapper {
  flex: 1;
  height: 12px; /* 增加点击热区 */
  display: flex;
  align-items: center;
  cursor: pointer;
  position: relative;
}

.progress-bar-wrapper:hover .progress-fill {
  background-color: #1db954;
}

.progress-bg {
  width: 100%;
  height: 4px;
  background-color: rgba(0,0,0,0.1); /* 在深色模式下自适应 */
  border-radius: 2px;
}

.progress-fill {
  position: absolute;
  left: 0;
  height: 4px;
  background-color: #555;
  border-radius: 2px;
  pointer-events: none;
  transition: background-color 0.2s;
}

.progress-handle {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  background-color: #fff;
  border-radius: 50%;
  transform: translate(-50%, -50%) scale(0);
  box-shadow: 0 2px 4px rgba(0,0,0,0.3);
  transition: transform 0.1s;
  pointer-events: none;
}

.progress-bar-wrapper:hover .progress-handle {
  transform: translate(-50%, -50%) scale(1);
}

/* 音量控制 */
.volume-control {
  flex: 1;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
}

.volume-slider-container {
  width: 100px;
}

.volume-slider {
  -webkit-appearance: none;
  width: 100%;
  height: 4px;
  border-radius: 2px;
  background-color: rgba(0,0,0,0.1);
  background-image: linear-gradient(#555, #555);
  background-repeat: no-repeat;
  outline: none;
  cursor: pointer;
}

.volume-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 4px rgba(0,0,0,0.3);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
}

.volume-slider-container:hover .volume-slider::-webkit-slider-thumb {
  opacity: 1;
}

/* 滚动条美化 */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(128, 128, 128, 0.2);
  border-radius: 3px;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(128, 128, 128, 0.4);
}

/* 响应式调整 */
@media (max-width: 768px) {
  .music-player {
    height: 100vh;
    border-radius: 0;
    max-width: none;
  }

  .sidebar {
    position: absolute;
    left: 0;
    top: 64px;
    bottom: 90px;
    z-index: 40;
    transform: translateX(-100%);
  }

  .sidebar.active {
    transform: translateX(0);
  }

  .lyrics-layout {
    flex-direction: column;
    gap: 20px;
  }

  .lyrics-left-panel {
    max-height: 40%;
  }

  .rotating-cover {
    width: 200px;
    height: 200px;
    margin-bottom: 20px;
  }

  .lyrics-right-panel {
    width: 100%;
  }
}

/* Loading & Empty States */
.loading-state, .error-state, .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
  text-align: center;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(29, 185, 84, 0.1);
  border-radius: 50%;
  border-top-color: #1db954;
  animation: spin 0.8s ease-in-out infinite;
  margin-bottom: 16px;
}

@keyframes spin { to { transform: rotate(360deg); } }

.empty-icon-bg {
  width: 80px;
  height: 80px;
  background-color: rgba(0,0,0,0.03);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  color: #ccc;
  margin-bottom: 16px;
}

.retry-btn {
  margin-top: 16px;
  padding: 8px 20px;
  background: #1db954;
  color: white;
  border: none;
  border-radius: 20px;
  cursor: pointer;
}
</style>