# 静态资源说明

## Tabbar 图标

tabbar 图标需要放置在 `static/tabbar/` 目录下，文件命名如下：

| 文件名 | 说明 | 尺寸建议 |
|--------|------|----------|
| home.png | 首页图标（未选中） | 81x81px |
| home-active.png | 首页图标（选中） | 81x81px |
| course.png | 课程图标（未选中） | 81x81px |
| course-active.png | 课程图标（选中） | 81x81px |
| booking.png | 预约图标（未选中） | 81x81px |
| booking-active.png | 预约图标（选中） | 81x81px |
| profile.png | 我的图标（未选中） | 81x81px |
| profile-active.png | 我的图标（选中） | 81x81px |

## 图标设计建议

1. **尺寸**: 建议使用 81x81 像素，实际显示为 27x27pt
2. **格式**: PNG 格式，支持透明背景
3. **颜色**: 
   - 未选中状态: #999999 (灰色)
   - 选中状态: #1890ff (主题蓝色)
4. **风格**: 线性图标，线宽 2-3px

## 其他静态资源

### images 目录
- `logo.png` - 应用 Logo (建议 200x200px)
- `avatar-default.png` - 默认头像 (建议 200x200px)
- `empty.png` - 空状态图片 (建议 400x400px)

## 推荐图标资源

1. [阿里巴巴图标库 (iconfont)](https://www.iconfont.cn/)
2. [Remix Icon](https://remixicon.com/)
3. [Phosphor Icons](https://phosphoricons.com/)
4. [Lucide Icons](https://lucide.dev/)

## 快速获取图标

可以使用以下命令从 iconfont 下载图标（需要先在 iconfont 创建项目）：

```bash
# 示例：下载图标字体
npm install -g iconfont-cli
```

或者使用在线工具将 SVG 转换为 PNG 格式。
