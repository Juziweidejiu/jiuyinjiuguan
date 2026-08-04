---
title: "不夜城暗涌"
description: "在这个霓虹与钢铁的世界，每一次改造都在蚕食你的人性。"
attributes:
  - key: "sanity"
    name: "理智"
    default: 100
    min: 0
    max: 100
  - key: "implants"
    name: "义体负荷"
    default: 10
    min: 0
    max: 100
npcs:
  - id: "npc-k"
    name: "老K"
    description: "黑市义体医生，抽着劣质合成烟，双手被机械改造。"
    favorability: 60
triggers:
  - id: "low_sanity_event"
    once: true
    attr_sanity_lt: 30
    prompt: "主角理智过低导致赛博精神病早期征兆发作，视野中出现乱码并伴随耳鸣低语。请在GM推演中重点渲染其精神失控状态，并削减其5点理智。"
  - id: "backdoor_event"
    once: true
    keyword: "后巷"
    prompt: "主角触发了后巷暗哨。有两个身穿防弹风衣的荒坂特工在巷子口堵住了主角。请推演他们冷酷的拦截、逼问并交火的过程，增加主角10点义体负荷。"
---

## start
老K递给你一个未知芯片，低声说：'这里有件关乎你命门的好差事，敢接吗？'
- [插进脑机接口](--> accept)
- [警惕地推开芯片](--> reject)

## accept
芯片载入的瞬间，过载警报响起。老K咧嘴笑了：'很好，荒坂派了莉莉丝来追回它，我们得快跑！'
+ implants: 15
- sanity: 10
- [冲向巷子](--> start)

## reject
你拒绝了。老K叹了口气收起芯片，但此时门外突然传来了沉重的脚步声...
- sanity: 5
- [藏身在实验台下](--> start)
