---
layout: ../layouts/PageLayout.astro
title: "歌单"
description: "工作与阅读时的背景音乐"
---

这里可以整理你喜欢的纯音乐、古典或专注工作歌单。

使用 `{% media audio %}` 标签即可嵌入网易云音乐或 QQ 音乐歌单，并在 [site.yaml](https://github.com) 中控制右下角全局音乐控件的开关：

```markdown
{% media audio %}
- title: 专注与编码歌单
  list:
    - https://music.163.com/#/playlist?id=你的歌单ID
{% endmedia %}
```
