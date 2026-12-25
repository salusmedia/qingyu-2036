/* 《晴屿 2036 · 同班共居版》· 剧情、角色、互助与奇想数据（零外部依赖） */
window.QINGYU_DATA = {
  /* 全局品牌配置（未来改名只需改这一处） */
  brand: {
    name: "晴屿",
    fullTitle: "晴屿 2036",
    osBadge: "晴屿 OS · 同班共居版 v3.1",
    edition: "v3.1"
  },

  meta: {
    title: "晴屿 2036",
    dateText: "2036 年 5 月 14 日 · 晴 · 23°C",
    greeting: "外面的未来系统礼貌又高效，可它不会真的想念你。好在我们同班，还是能一起把晴屿晒暖。",
    clockText: "14:20"
  },

  traits: [
    { key: "curiosity", label: "好奇心", color: "#2563EB", fillClass: "fill-curiosity", desc: "爱问“如果……会怎样？”" },
    { key: "empathy", label: "共情力", color: "#D97706", fillClass: "fill-empathy", desc: "能听懂人心与日常烟火气" },
    { key: "judgment", label: "独立判断", color: "#059669", fillClass: "fill-judgment", desc: "有自己的节奏与主意" }
  ],

  avatars: {
    acheng: { bg: "#FEF3C7", fg: "#92400E", accent: "#D97706", name: "阿诚", role: "转角面包房 · 老面点师" },
    xiaoman: { bg: "#E0F2FE", fg: "#1E40AF", accent: "#2563EB", name: "小满", role: "海风工坊 · 插画师" },
    zhoujie: { bg: "#D1FAE5", fg: "#065F46", accent: "#059669", name: "周姐", role: "邻里诊所 · 社区护士" },
    linshu: { bg: "#FFEDD5", fg: "#9A3412", accent: "#EA580C", name: "林叔", role: "旧学校博物馆 · 馆长" },
    ale: { bg: "#E0E7FF", fg: "#3730A3", accent: "#4F46E5", name: "阿乐", role: "天台电台 · 中学生主播" },
    grid: { bg: "#ECFDF5", fg: "#047857", accent: "#10B981", name: "晴屿站务", role: "社区能源与算力站" }
  },

  /* 6 个可探索地点（含地图坐标与多轮分支故事） */
  locations: [
    {
      id: "bakery",
      name: "转角面包房与智能食谱台",
      shortName: "转角面包房",
      npcId: "acheng",
      emoji: "🥐",
      pinX: 112,
      pinY: 162,
      accent: "#D97706",
      softBg: "#FEF3C7",
      tagline: "云朵太阳能烤炉 & 气味明信片",
      unlockJobId: "job_flavor",
      unlockObsId: "obs_scent_card",
      steps: [
        {
          speaker: "阿诚",
          text: "海风一吹，屋顶那片云朵形状的太阳能帆就亮起来啦！我刚烤出第一炉海盐可颂，旁边的“智能食谱台”却悄悄弹了个气泡：它算出全城最受欢迎的配方，是要把边角再削匀称一点、海盐再减半克。柜台角落还摆着一叠“气味明信片”，能把刚出炉的麦香封进去寄给远方的朋友。",
          choices: [
            {
              text: "留一盘“歪歪扭扭但焦香”的手作款，再留一盘智能匀称款",
              hint: "看看大家今天更想咬哪一口",
              traits: { empathy: 2, curiosity: 1 },
              nextText: "我把两盘并排摆在一起，没想到小朋友先抓走了边角微焦的那只——他说像一块晒暖的礁石。阿诚乐得直拍围裙：“智能食谱能算出标准甜度，可它不知道谁喜欢把边角留给同桌先咬一口呀。”",
              feedPatch: {
                id: "feed_bakery_choice",
                author: "阿诚面包房",
                tag: "街角香气",
                tagColor: "amber",
                time: "刚刚",
                title: "今天起，柜台并排摆出“云朵匀称款”与“礁石焦边款”",
                body: "两盘同时出炉，礁石款比预计早二十分钟被抢光。阿诚说，明天打算在气味明信片背面印上一句：“如果面包也会做梦，它大概梦见海浪。”"
              }
            },
            {
              text: "试试把气味明信片和食谱台连起来，寄一张“潮汐海盐味”",
              hint: "如果明信片能记录当天的风，会是什么味道？",
              traits: { curiosity: 3 },
              nextText: "食谱台真的跟着今天的潮汐湿度调出了一张“五月微咸”香气卡！凑近一闻，像晒过太阳的帆布混着黄油。阿诚眼睛一亮：“哎呀，这下连在外地读大学的小侄子，也能闻到晴屿今天的天气了！”",
              feedPatch: {
                id: "feed_bakery_choice",
                author: "晴屿邮递角",
                tag: "奇想发明",
                tagColor: "sky",
                time: "刚刚",
                title: "第一批“晴屿潮汐气味明信片”试寄成功",
                body: "封口处轻捏一下就能散出 15 秒的海盐黄油香。有人在留言栏问：“下次能不能寄晒过太阳的被子味？”"
              }
            }
          ]
        },
        {
          speaker: "阿诚",
          text: "临走前，阿诚在窗边贴了张新便签：“如果明天烤炉突然想加一种奇怪的食材，你觉得它会选什么？”",
          choices: [
            {
              text: "选“一点点橘子皮和薄荷海风”，咬下去像放假",
              hint: "听起来就很有夏天的味道",
              traits: { curiosity: 1, empathy: 1 },
              endingNote: "阿诚把“海风橘皮卷”画在了黑板右上角，还给你盖了个可颂印章。"
            },
            {
              text: "选“留给街坊自己投稿”，每周五做一次未知盲盒",
              hint: "让整个社区一起玩味觉猜谜",
              traits: { empathy: 2, judgment: 1 },
              endingNote: "“周五未知面包”成了转角最受欢迎的小仪式，大家都开始偷偷想新点子。"
            }
          ]
        }
      ],
      chatTrigger: {
        npcId: "acheng",
        message: "嘿，你刚才挑的那个主意太对胃口了！我刚留了一只热乎乎的试吃卷在窗台，顺手问一句——你觉得下一张气味明信片该封进哪种晴屿味道？",
        replies: [
          {
            label: "刚下过太阳雨的柏油路和青草味！",
            replyText: "刚下过太阳雨的柏油路和青草味，一闻就想奔跑！",
            npcResponse: "哈哈，懂行！那我得拜托能源站那边的传感器，下次下太阳雨时多帮我“接”两瓶风回来。",
            traits: { curiosity: 2 }
          },
          {
            label: "晒透了的棉被和柑橘香～",
            replyText: "想封进晒透了的棉被味，再带一点柑橘香，寄给晚归的人。",
            npcResponse: "哎呦，这句话听得我心里暖烘烘的。谁晚上加完班闻到，肯定能睡个好觉！",
            traits: { empathy: 2 }
          }
        ]
      }
    },
    {
      id: "studio",
      name: "海风创作工坊",
      shortName: "海风工坊",
      npcId: "xiaoman",
      emoji: "🎨",
      pinX: 256,
      pinY: 132,
      accent: "#2563EB",
      softBg: "#E0F2FE",
      tagline: "梦境速写灯 & 半本咖啡角",
      unlockJobId: "job_dream_sketch",
      unlockObsId: "obs_half_book",
      steps: [
        {
          speaker: "小满",
          text: "工坊的玻璃顶挂着会随风转色的云帆天窗，窗边还有台新到的“梦境速写灯”。昨天阿婆来说她梦见一只会骑单车的蓝鲸，速写灯听着她的描述，几秒钟就铺出了十张草稿。可小满捏着铅笔发呆：“画得真快啊……但哪一笔才算我和阿婆真的一起画下来的呢？”",
          choices: [
            {
              text: "用速写灯当“灵感起风器”，最后一笔由你和阿婆亲手描",
              hint: "让光影负责抛砖引玉，让手掌留住温度",
              traits: { judgment: 2, empathy: 1 },
              nextText: "小满立刻调暗了屏幕，把阿婆最喜欢的那道弯弯鲸鱼尾印在棉纸上。阿婆拿蓝蜡笔歪歪扭扭涂了三颗星星，还坚持要在右下角按个小红手印：“瞧，这样才像我梦里那只！”",
              feedPatch: {
                id: "feed_studio_choice",
                author: "海风创作工坊",
                tag: "手艺与灵感",
                tagColor: "sky",
                time: "10 分钟前",
                title: "工坊推出“半画布合作夜”：灯画风，人画心跳",
                body: "第一幅作品《骑单车的蓝鲸》已挂在橱窗，角落里还贴着阿婆用蓝蜡笔补上去的三颗星星。"
              }
            },
            {
              text: "把十张草稿都钉在墙上，请邻居像“猜谜”一样投票接力",
              hint: "一张画也可以是全城一起做的一场白日梦",
              traits: { curiosity: 2, empathy: 1 },
              nextText: "路过的快递小哥说第三张云像棉花糖，小学女生给单车后座加了个小篮子装着两只海鸥！小满笑出声：“机器一秒就能画完十张，可大家挤在一起你一笔我一笔的笑声，只有人能留得住。”",
              feedPatch: {
                id: "feed_studio_choice",
                author: "半本咖啡角",
                tag: "奇想连载",
                tagColor: "amber",
                time: "10 分钟前",
                title: "橱窗里的蓝鲸突然多了一篮子搭便车的海鸥",
                body: "大家路过都会顺手添一笔小故事，工坊门口已经排起了“给我留个角落画画”的小队。"
              }
            }
          ]
        },
        {
          speaker: "小满",
          text: "旁边“半本咖啡角”的书架上，全是没有结尾的小册子——读者喝一口拿铁，就能和桌面上的协作模型一起把下一章续下去。小满递给你一支笔：“今天你最想翻开哪一本？”",
          choices: [
            {
              text: "《会打喷嚏的灯塔》：每次打喷嚏，海湾就下起糖果雾",
              hint: "往最天马行空的方向狂奔",
              traits: { curiosity: 2 },
              endingNote: "你在第 14 页添上了一句：“于是船长决定把雨伞换成漏勺。”小满拍手大笑。"
            },
            {
              text: "《给十年后自己的海螺留言》：每翻一页都能换一种心情",
              hint: "留一段温柔的空白给未来的读者",
              traits: { empathy: 2, judgment: 1 },
              endingNote: "你写下一句轻轻的提问，等着下一位路过的人接上属于他的答案。"
            }
          ]
        }
      ],
      chatTrigger: {
        npcId: "xiaoman",
        message: "蓝鲸画展火啦！阿婆今天还问我，梦境速写灯能不能顺便帮她画“昨晚忘了买的那把葱”😂 对了，你平时有灵感时，更喜欢先听点声音还是先随便乱涂？",
        replies: [
          {
            label: "先乱涂几笔歪线条，越怪越好",
            replyText: "先乱涂几笔歪线条！画着画着脑袋里就冒出新故事了。",
            npcResponse: "太对了我也是！机器总爱把线拉直，可好玩的念头偏偏藏在歪掉的拐角里。",
            traits: { judgment: 2 }
          },
          {
            label: "听海浪或街角聊天，让画面自己飘出来",
            replyText: "先听海浪声和街角聊天，画面常常自己飘出来。",
            npcResponse: "那你肯定会爱上工坊三楼的露台，下次风大的时候，我帮你留个靠窗位！",
            traits: { curiosity: 2 }
          }
        ]
      }
    },
    {
      id: "clinic",
      name: "邻里小诊所",
      shortName: "邻里诊所",
      npcId: "zhoujie",
      emoji: "🩺",
      pinX: 168,
      pinY: 256,
      accent: "#059669",
      softBg: "#D1FAE5",
      tagline: "潮汐音乐步道 & 跨物种声音手账",
      unlockJobId: "job_care_translator",
      unlockObsId: "obs_tide_walk",
      steps: [
        {
          speaker: "周姐",
          text: "诊所门前铺着一条“潮汐发电音乐步道”，涨潮时踩上去会发出木琴一样轻快的叮咚声。周姐指着窗台上一本厚厚的“跨物种声音手账”：“那是我们和海边志愿者一起做的，它能记录橘猫的呼噜和海鸥的叫声，提醒大家哪只小家伙需要晒晒太阳。今天倒是有个小难题：健康助手建议陈爷爷把早茶改成无糖温水，可老爷子最开心的就是清晨摇着扇子喝半杯淡茶、听海鸥吵架。”",
          choices: [
            {
              text: "把冷冰冰的数据改成“能喝的妥协”：淡一点、慢一点，照样晒太阳",
              hint: "既照顾指标，也照顾一天里最盼望的小快乐",
              traits: { empathy: 2, judgment: 1 },
              nextText: "周姐笑着点头，在手账里把建议改写成：“早茶保留三分茶香，配两段潮汐步道散步。”陈爷爷一看就乐了：“系统再准也只是屏幕上的数字，还是有人肯坐下来陪我喝半杯淡茶最暖和。”",
              feedPatch: {
                id: "feed_clinic_choice",
                author: "邻里小诊所",
                tag: "暖心日常",
                tagColor: "sage",
                time: "22 分钟前",
                title: "健康助手更新“晴屿口吻”：把指标翻成晒太阳与散步",
                body: "很多爷爷奶奶说，自从提示语不再蹦百分比，而是提醒“今天潮汐步道的琴声特别脆，走五分钟刚好”，大家出门勤快多了。"
              }
            },
            {
              text: "带陈爷爷踩一段潮汐音乐步道，边走边录一条海鸥早安日记",
              hint: "把健康提醒变成一次好玩的小探险",
              traits: { curiosity: 2, empathy: 1 },
              nextText: "陈爷爷一脚踩出个高音，吓得屋顶上的肥海鸥歪着头“嘎”了一声，声音手账居然翻译出四个字：“谁踩我歌！”老爷子笑得眼角全是褶子，不知不觉多走了两百步。",
              feedPatch: {
                id: "feed_clinic_choice",
                author: "声音手账小组",
                tag: "萌趣观察",
                tagColor: "sage",
                time: "22 分钟前",
                title: "海鸥抗议人类踩错节拍，录音登上本镇热听榜",
                body: "跨物种声音手账今天收录到一条超清晰的海鸥吐槽，据说它的音量堪比早高峰的汽笛。"
              }
            }
          ]
        },
        {
          speaker: "周姐",
          text: "周姐泡了杯温热的洋甘菊茶，指着声音手账最后空白的一页：“你觉得这本手账下次还应该偷偷听懂谁的声音？”",
          choices: [
            {
              text: "巷口那棵老榕树——想知道风吹过时它在哼什么歌",
              hint: "给整条街道多添一点诗意",
              traits: { curiosity: 2 },
              endingNote: "周姐在空白页画了片小树叶：“好呀，下次台风天前，先问问榕树伯伯要带几把伞。”"
            },
            {
              text: "夜班归来的快递车和路灯——帮安静干活的角落打个招呼",
              hint: "看见那些平时不太被注意的陪伴",
              traits: { empathy: 2 },
              endingNote: "手账第一页悄悄多了一栏“深夜晚安频道”，专门留给城市里的小灯火。"
            }
          ]
        }
      ],
      chatTrigger: {
        npcId: "zhoujie",
        message: "陈爷爷刚才在诊所门口连踩了三遍高音键，海鸥都记住他啦！顺手问你一句，如果以后步道也能随天气换乐器，下雨天你希望踩出什么声音？",
        replies: [
          {
            label: "像踩在水洼里的清脆木琴声！",
            replyText: "踩在水洼里的清脆木琴声，配着雨滴肯定特别治愈。",
            npcResponse: "太妙了，听起来像整条街都在跟着雨点打拍子！我这就记在社区建议板上。",
            traits: { curiosity: 2 }
          },
          {
            label: "轻柔的小提琴，让撑伞的人慢点走",
            replyText: "想听轻柔的小提琴，提醒赶路的人撑稳伞、别着急。",
            npcResponse: "嗯，晴屿最需要这样温柔的小节奏。下次下雨你记得来踩踩看！",
            traits: { empathy: 2 }
          }
        ]
      }
    },
    {
      id: "museum",
      name: "旧学校博物馆",
      shortName: "旧学校博物馆",
      npcId: "linshu",
      emoji: "🏫",
      pinX: 62,
      pinY: 274,
      accent: "#EA580C",
      softBg: "#FFEDD5",
      tagline: "会飘云朵粉笔灰的老教室",
      unlockJobId: "job_memory_curator",
      unlockObsId: "obs_chalk_cloud",
      steps: [
        {
          speaker: "林叔",
          text: "推开嘎吱作响的木门，迎面就是 2020 年代的老教室：绿黑板、红笔批注的旧试卷，还有一排刻着涂鸦的课桌。馆长林叔按下桌角的小按钮，粉笔灰竟然在空气里聚成一朵轻轻漂浮的云，投影出当年学生偷偷写下的白日梦——“希望以后书包会自己飞回家”。林叔笑眯眯地说：“以前大家总比谁背得又快又全，现在很多答案一秒就有，你觉得什么才叫‘真正学会’？”",
          choices: [
            {
              text: "能用自己的话问出一个新问题，还敢动手试错",
              hint: "把知识当成搭积木，而不是背说明书",
              traits: { judgment: 2, curiosity: 1 },
              nextText: "林叔开心得连连拍手，把你的回答折成一只纸飞机放进风洞陈列柜里。纸飞机兜了个漂亮的圈，停在了一张画着“太阳能滑板”的旧草图旁边！",
              feedPatch: {
                id: "feed_museum_choice",
                author: "旧学校博物馆",
                tag: "时空回声",
                tagColor: "amber",
                time: "半小时前",
                title: "风洞陈列柜新增纸飞机：“好问题比标准答案飞得更远”",
                body: "林叔说，这周来逛馆的小朋友折了超过 60 架“好奇心纸飞机”，把老教室的吊扇都快逗笑了。"
              }
            },
            {
              text: "把学到的东西变成能帮到别人的小作品或小故事",
              hint: "真正装进心里的东西，是会发光、会分享的",
              traits: { empathy: 2, judgment: 1 },
              nextText: "黑板上立刻亮起一串暖黄色的灯珠，照出十年前一位同学的留言：“我把物理公式做成了海边风铃，风大时就会响。”林叔眨眨眼：“以后什么答案都能一秒查到，真正珍贵的，是当年坐在旁边陪你发呆、一起笑出声的人。”",
              feedPatch: {
                id: "feed_museum_choice",
                author: "旧学校博物馆",
                tag: "温柔馆藏",
                tagColor: "sky",
                time: "半小时前",
                title: "老教室的留言邮筒收满 2036 年的“跨时空纸条”",
                body: "馆长决定把每张写满奇思妙想的小纸条都压进贝壳书签里，等明年开放给下一批游客拆盲盒。"
              }
            }
          ]
        },
        {
          speaker: "林叔",
          text: "走出教室前，门口摆着一台“时空留言邮筒”——你可以寄一句话给 2026 年正在上学的人，你最想说什么？",
          choices: [
            {
              text: "“别怕发呆！你今天瞎想的怪点子，十年后可能真能飘在天上。”",
              hint: "给过去的少年塞一颗想象力的糖",
              traits: { curiosity: 2 },
              endingNote: "邮筒发出叮咚一声轻响，还回赠了一张带粉笔香的纪念票根。"
            },
            {
              text: "“慢慢来也没关系，记得多和身边的人笑一笑。”",
              hint: "把晴屿今天的海风寄回去",
              traits: { empathy: 2 },
              endingNote: "票根边缘印着一朵小小云：“寄往十年前的晴天，已发出。”"
            }
          ]
        }
      ],
      chatTrigger: {
        npcId: "linshu",
        message: "哈哈，刚才有个小学生问我，以前的红笔是不是用来给课桌涂口红的。对了，如果让你给博物馆加一件 2036 年的展品，你会捐什么？",
        replies: [
          {
            label: "我今天记下的“第一条小发明灵感”",
            replyText: "想捐我今天想到的“晴屿小发明草图”，让以后的人也来笑一笑！",
            npcResponse: "太棒了！那我得提前腾出最亮的那格玻璃柜，旁边还给你配支会发光的铅笔。",
            traits: { curiosity: 2 }
          },
          {
            label: "一条录满街坊笑声的海风录音带",
            replyText: "想捐一条录满面包房、诊所和天台笑声的海风录音带。",
            npcResponse: "这件展品最珍贵了，不管过多少年，一按播放键就能闻到太阳味。",
            traits: { empathy: 2 }
          }
        ]
      }
    },
    {
      id: "energy",
      name: "社区能源与算力站",
      shortName: "能源算力站",
      npcId: "grid",
      emoji: "⛵",
      pinX: 302,
      pinY: 238,
      accent: "#059669",
      softBg: "#D1FAE5",
      tagline: "云朵太阳能帆 & 萤火虫充电露台",
      unlockJobId: "job_cloud_sailor",
      unlockObsId: "obs_solar_sail",
      steps: [
        {
          speaker: "晴屿站务",
          text: "海堤边的算力站一点也不像冷冰冰的机房——屋顶竖着三面“云朵太阳能帆”，像三只白鲸尾巴迎着风晒太阳。旁边的“萤火虫灯笼无人机”正在露台上打盹充能，傍晚就会飞上天台夜市陪大家乘凉。今天日照超足，多出来一罐闪着金光的“富余绿电和本地算力”，你觉得今晚先分给谁最棒？",
          choices: [
            {
              text: "优先给夜班诊所的跨物种声音手账与安全照明",
              hint: "让晚归的人和海边小生命都踏踏实实",
              traits: { empathy: 2, judgment: 1 },
              nextText: "值班面板亮起一片温柔的翠绿，云朵帆轻轻调了个角度，把晚霞折进诊所窗台。自动化系统把一切算得很稳，而大家愿意为晚归的同学多留一盏灯，才让整座海堤真的暖起来。",
              feedPatch: {
                id: "feed_energy_choice",
                author: "社区能源站",
                tag: "晴天账单",
                tagColor: "sage",
                time: "1 小时前",
                title: "今天多晒出的 100% 绿电，化作诊所与海堤的暖光",
                body: "居民投票把富余电力优先拨给夜班诊所，顺便给屋顶上的灯笼无人机多留了一格“晚安电量”。"
              }
            },
            {
              text: "借给海风工坊和孩子们的屋顶星空望远镜",
              hint: "今晚正好有流星雨，一起把想象力点亮！",
              traits: { curiosity: 3 },
              nextText: "望远镜的云端星图瞬间清晰起来，云朵帆竟然在地面投出了一只大鲸鱼的影子！孩子们抱着小本子数星星，连工坊的小满都跑来画“会发光的流星邮递员”。",
              feedPatch: {
                id: "feed_energy_choice",
                author: "晴屿观星社",
                tag: "夜空预告",
                tagColor: "sky",
                time: "1 小时前",
                title: "今晚富余算力全开：屋顶望远镜能给每颗流星起小名",
                body: "据值班站长透露，刚刚已经有小朋友把一颗扫帚星命名为“蒜香可颂号”。"
              }
            }
          ]
        },
        {
          speaker: "晴屿站务",
          text: "储光罐临睡前发出轻轻的嗡嗡声，就像一只吃饱了太阳的大橘猫。它弹出一条小提示：“如果明天又是个大晴天，你愿意把多出来的那 10% 算力留给哪种‘无用但超开心’的事？”",
          choices: [
            {
              text: "让全城路灯在 8 点整一起眨两下眼，当“晚饭后伸懒腰暗号”",
              hint: "一点点不用讲道理的小浪漫",
              traits: { curiosity: 2, empathy: 1 },
              endingNote: "站务员把这条写进了试运行清单：“准时眨眼，记得抬头看！”"
            },
            {
              text: "替大家存着“灵感备用金”，随时支持突然冒出来的小发明",
              hint: "给明天的惊喜留一张空椅子",
              traits: { judgment: 2 },
              endingNote: "一块写着“留给奇思妙想”的小牌子挂在了第三面云朵帆下。"
            }
          ]
        }
      ],
      chatTrigger: null
    },
    {
      id: "rooftop",
      name: "天台夜市与记忆电台",
      shortName: "天台记忆电台",
      npcId: "ale",
      emoji: "📻",
      pinX: 214,
      pinY: 326,
      accent: "#4F46E5",
      softBg: "#E0E7FF",
      tagline: "萤火虫灯笼无人机 & 声音漂流瓶",
      unlockJobId: "job_sound_dj",
      unlockObsId: "obs_firefly_roof",
      steps: [
        {
          speaker: "阿乐",
          text: "天一擦黑，几十盏“萤火虫灯笼无人机”就慢悠悠浮上天台，在烤鱿鱼和冰粉摊上方排成一条发光的波浪线！中学生阿乐正戴着耳机，用桌上的“声音漂流瓶”收集全城大家不想被算法优化掉的“日常小毛病与烟火气”——比如外婆永远多放半勺糖、电扇摇头时咔嗒响、橘猫抢镜头时发出的呼噜。阿乐朝你挥手：“今晚最后一期节目还差一段开头，你想录哪一种声音进去？”",
          choices: [
            {
              text: "录一段“晴屿的小不完美”：烤焦一点的边角、晚风里跑调的合唱",
              hint: "正是这些小毛边，让生活听起来不像复读机",
              traits: { empathy: 2, judgment: 1 },
              nextText: "信号灯一亮，整个天台瞬间安静了两秒，然后爆发出笑声和碰杯声。阿乐小声说：“外面的 AI 永远不会跑调，但我就是喜欢和你们一起把歌哼歪。”连灯笼无人机都齐刷刷晃了晃肚子！",
              feedPatch: {
                id: "feed_rooftop_choice",
                author: "天台记忆电台",
                tag: "深夜播音",
                tagColor: "sky",
                time: "刚才",
                title: "今晚片头曲更新：《跑调的晚风与半勺多出来的糖》",
                body: "阿乐说，节目刚播完就有六位邻居往声音漂流瓶里丢来了自己家门轴“吱呀”响的录音。"
              }
            },
            {
              text: "录一个“如果明天一切都能重编”的奇怪提问，邀请全城脑洞接龙",
              hint: "把今晚的天台变成全城最大的想象力许愿池",
              traits: { curiosity: 3 },
              nextText: "阿乐开心得差点打翻冰粉：“好耶！第一位听众已经连线了，他说想发明一双‘踩水洼会自动画彩虹的雨靴’！”夜风卷着笑声飘出老远，灯笼在头上排成了一个歪歪扭扭的大问号。",
              feedPatch: {
                id: "feed_rooftop_choice",
                author: "天台脑洞电台",
                tag: "奇想接龙",
                tagColor: "amber",
                time: "刚才",
                title: "全城深夜提问：你最想给晴屿添哪项离谱又暖心的小发明？",
                body: "目前已收到“会讲冷笑话的遮阳伞”“把云朵味道装进汽水瓶”“海鸥翻译发夹”等 42 条投稿。"
              }
            }
          ]
        },
        {
          speaker: "阿乐",
          text: "节目收尾前，阿乐递给你一张烫金边的“晴屿电台点歌卡”：“最后一分钟啦，你最想把今天的晴屿送给谁？”",
          choices: [
            {
              text: "送给还没来得及抬头看晚霞的每一个路人",
              hint: "把这阵温柔的海风悄悄塞进他们口袋",
              traits: { empathy: 2 },
              endingNote: "灯笼无人机排成一颗微微闪烁的小星星，轻轻替你说了一声晚安。"
            },
            {
              text: "送给十年后依然爱做白日梦的自己",
              hint: "永远保留一点“如果……会怎样？”的好奇心",
              traits: { curiosity: 2, judgment: 1 },
              endingNote: "阿乐把这张卡片封进了透明的声音漂流瓶，挂在了天台最高的那盏灯笼下。"
            }
          ]
        }
      ],
      chatTrigger: {
        npcId: "ale",
        message: "天台电台刚收工！今天收到的点子快把我的声音漂流瓶塞爆了哈哈哈！话说回来，如果明天我也去街上收集“奇怪小发明”，你有没有什么压箱底的脑洞借我播一下？",
        replies: [
          {
            label: "会提醒云朵“顺路洒一点彩虹”的晴雨伞！",
            replyText: "想要一把伞，下雨时不仅挡雨，还能把水洼照成小小的彩虹！",
            npcResponse: "哇，这个画面绝了！明天一开播我就先念你的，再配一段踩水洼的木琴音效。",
            traits: { curiosity: 2 }
          },
          {
            label: "去“护照”里写我的专属小发明给你看",
            replyText: "我脑洞太大啦，等会儿去“护照”里写下来印在明信片上！",
            npcResponse: "成交！写好告诉我一声，我给你的点子在晴屿快讯上留个置顶角！",
            traits: { judgment: 2 }
          }
        ]
      }
    }
  ],

  /* 初始快讯列表（10 条基础动态，其中部分随探索动态替换或新增） */
  initialFeed: [
    {
      id: "feed_1",
      author: "晴屿市政气象角",
      tag: "今日天气",
      tagColor: "sky",
      time: "08:30",
      title: "今日微风 2 级，云朵太阳能帆将在午后 3 点投出鲸鱼影子",
      body: "如果下午路过海堤广场看到一块会慢慢挪动的大影子，别惊讶，那是三号帆在调整角度多晒一点太阳。顺便提醒大家：午休适合吃冰镇海盐荔枝。"
    },
    {
      id: "feed_2",
      author: "潮汐步道维护队",
      tag: "城市彩蛋",
      tagColor: "sage",
      time: "09:15",
      title: "海边步道本周换上“初夏木琴音色”，涨潮时踩起来更清脆",
      body: "有位小朋友连跳了十二次高音 C，成功引来两只好奇的海鸥在栏杆上跟着点脑袋。"
    },
    {
      id: "feed_3",
      author: "半本咖啡角",
      tag: "奇想连载",
      tagColor: "amber",
      time: "10:05",
      title: "大家合写的《会打喷嚏的灯塔》已连载到第 14 页",
      body: "最新情节：灯塔昨晚打了个大喷嚏，海湾上空下了五分钟带着柑橘味的薄雾。欢迎路过的朋友喝杯燕麦拿铁，顺手添上下一句。"
    },
    {
      id: "feed_4",
      author: "晴屿邮递角",
      tag: "新奇玩意",
      tagColor: "sky",
      time: "11:20",
      title: "气味明信片热销 Top 1：“刚晒过太阳的帆布与海盐可颂”",
      body: "排名第二的是“傍晚雨后青草”，排名第三的是“奶奶厨房里的八角炖肉味”。邮递员表示最近骑车送件经常被馋到。"
    },
    {
      id: "feed_5",
      author: "跨物种声音手账",
      tag: "萌趣观察",
      tagColor: "sage",
      time: "12:10",
      title: "转角橘猫发出 4.2 秒长呼噜，疑似对今日午间阳光给予五星好评",
      body: "志愿者提醒：别在下午一点打扰屋顶晒毛的猫咪，它可能正在进行重要的光合作用。"
    },
    {
      id: "feed_6",
      author: "海风创作工坊",
      tag: "社区活动",
      tagColor: "amber",
      time: "12:45",
      title: "周末开放“祖孙梦境速写灯”体验场，欢迎带外公外婆来画白日梦",
      body: "上一期最受欢迎的作品是爷爷梦见“在云层上面开着老式绿皮火车去买西瓜”。"
    },
    {
      id: "feed_7",
      author: "旧学校博物馆",
      tag: "时光角落",
      tagColor: "amber",
      time: "13:15",
      title: "老教室的粉笔灰投影新增互动模式：对着黑板问问题会飘出小云朵",
      body: "馆长林叔说，比起背诵标准答案，他更喜欢看大家对着墙面冒出一串奇奇怪怪的“为什么”。"
    },
    {
      id: "feed_8",
      author: "天台夜市联盟",
      tag: "今晚预告",
      tagColor: "sky",
      time: "13:50",
      title: "萤火虫灯笼无人机将在 19:30 起飞，今晚阵型是“跳跳波浪”",
      body: "阿乐正在征集“你不想被算法优化掉的小毛病”，带一条故事来，冰粉摊阿姨多送一勺酒酿。"
    },
    {
      id: "feed_9",
      author: "晴屿植物角",
      tag: "小发明",
      tagColor: "sage",
      time: "14:05",
      title: "社区试运行“会害羞的自动浇花器”：花开时它会轻轻哼一段口哨",
      body: "设计它的初中生说，这样路过的人就知道哪一盆今天特别开心。"
    },
    {
      id: "feed_10",
      author: "晴屿居民会",
      tag: "开放征集",
      tagColor: "amber",
      time: "14:15",
      title: "“如果是你，你会给晴屿再加一项什么小发明？”长期征集中",
      body: "不用实用、不用完美，只要能让海风里多一点笑声！打开【接龙广场】就能写下你的奇想，还能盖上「人类手艺印章」。"
    },
    {
      id: "feed_11",
      author: "晴屿慢递时间邮局",
      tag: "未来概念",
      tagColor: "sky",
      time: "14:18",
      title: "「数字分身请假条」本周热领：周五下午一起去海堤发呆",
      body: "把琐碎提醒交给分身，真身带着「气味与声音胶囊」去天台找同班同学碰头吧——毕竟分身可不会替你笑出声。"
    },
    {
      id: "feed_12",
      author: "晴屿太空驿站角",
      tag: "轨道来信",
      tagColor: "sky",
      time: "14:19",
      title: "近地轨道慢信邮差送来一包微重力柠檬种子",
      body: "慢递时间邮局宣布新增「近地轨道驿站转寄」邮戳，把同班同学寄给一年后的纸条先送去天窗温室晒一圈地球蓝光再落回来。"
    },
    {
      id: "feed_ms_1",
      author: "晴屿未来图鉴",
      tag: "十年里程碑",
      tagColor: "sage",
      time: "今日精选",
      title: "为什么 2036 年的日常里，大家反而更有空彼此陪伴？",
      body: "从星舰常态化、通用机器人分担重活、绿电与专属光色接驳，到 AI 加速新材料和跨语言连接——点开【图鉴档案 → 科技里程碑】，看看这 6 项真实进步怎么慢慢变成温柔生活。"
    },
    {
      id: "feed_13",
      author: "转角面包房",
      tag: "呆萌日常",
      tagColor: "amber",
      time: "14:20",
      title: "沾满面粉的搬箱小机器人今天又没听懂阿诚的冷笑话",
      body: "它能精准把 12 盘烤盘稳稳码成直线，却在大家笑到拍围裙时歪着天线亮起问号灯——看来有些快乐，还得由人和人自己接住呀。"
    }
  ],

  /* 图鉴档案：6 张新职业 + 6 张生活观察卡 */
  archiveJobs: [
    {
      id: "job_flavor",
      locationId: "bakery",
      emoji: "🥐",
      title: "气味调香烘焙师",
      subtitle: "把天气和回忆烤进面团",
      color: "#FEF3C7",
      textColor: "#92400E",
      desc: "店里有一只沾满面粉的小帮手机器人负责稳稳搬烤盘和卡秒表，而烘焙师负责决定今天该多留哪一口焦香小意外——顺便替小机器人解释大家在笑什么冷笑话。"
    },
    {
      id: "job_dream_sketch",
      locationId: "studio",
      emoji: "🎨",
      title: "梦境共创画师",
      subtitle: "陪长辈与孩子把奇梦画出来",
      color: "#E0F2FE",
      textColor: "#1E40AF",
      desc: "借用“梦境速写灯”把转瞬即逝的梦境铺成草稿，再邀请当事人亲手添上歪歪扭扭却独一无二的一笔。画的不是最精致的图，而是“我昨晚真的去过那里”。"
    },
    {
      id: "job_care_translator",
      locationId: "clinic",
      emoji: "🌿",
      title: "生活温度翻译官",
      subtitle: "把冷冰冰的数据翻成人话",
      color: "#D1FAE5",
      textColor: "#065F46",
      desc: "站在健康助手与街坊之间，把“降低摄入”“增加步数”翻译成“早茶保留三分茶香，多踩五分钟潮汐琴键步道”。让建议听起来像老朋友的关心。"
    },
    {
      id: "job_memory_curator",
      locationId: "museum",
      emoji: "📚",
      title: "时光问题策展人",
      subtitle: "收藏让人停下来发呆的好问题",
      color: "#FFEDD5",
      textColor: "#9A3412",
      desc: "在旧学校博物馆里，最珍贵的馆藏不是满分试卷，而是纸飞机里的好奇心提问。他们帮不同年代的人搭起一座能交换白日梦的小桥。"
    },
    {
      id: "job_cloud_sailor",
      locationId: "energy",
      emoji: "⛵",
      title: "云朵光能调度员",
      subtitle: "近地轨道植物照料 & 晚安电量",
      color: "#D1FAE5",
      textColor: "#047857",
      desc: "既要看云照顾海堤的太阳能帆，也会顺手帮「太空慢信邮差」接收轨道温室传回的微重力植物日志。晚上再和同学商量把富余绿电先分给谁。"
    },
    {
      id: "job_sound_dj",
      locationId: "rooftop",
      emoji: "📻",
      title: "烟火气声音采集师",
      subtitle: "留住城市里可爱的小毛边",
      color: "#E0E7FF",
      textColor: "#3730A3",
      desc: "提着声音漂流瓶在街头散步，专门收录跑调的合唱、橘猫的呼噜、木门吱呀声。算法总想把世界磨平，而他们负责提醒大家：小毛刺里藏着生活味。"
    }
  ],

  archiveObs: [
    {
      id: "obs_scent_card",
      locationId: "bakery",
      emoji: "🫧",
      title: "气味与声音胶囊",
      subtitle: "封存晚风薄荷、雨后操场与橘子汽水声",
      color: "#FEF3C7",
      textColor: "#92400E",
      desc: "2036 年的晴屿邮递员最爱送这种轻盈记忆胶囊。一捏封口就能散出 15 秒的烤面包香或汽水冒泡声——收信的同学仿佛跟你站在同一阵风里。"
    },
    {
      id: "obs_half_book",
      locationId: "studio",
      emoji: "📖",
      title: "未完成图书馆",
      subtitle: "故意不让 AI 写完的书和旋律",
      color: "#E0F2FE",
      textColor: "#1E40AF",
      desc: "这里每一本小说和曲子都特意停在最痒的地方。机器一秒能续出十万字，但馆长坚持把空白留给人类朋友一起接龙写下去。"
    },
    {
      id: "obs_tide_walk",
      locationId: "clinic",
      emoji: "🪪",
      title: "数字分身请假条",
      subtitle: "AI 代办琐事，本人合法发呆陪朋友",
      color: "#D1FAE5",
      textColor: "#065F46",
      desc: "在晴屿，每人每星期都能盖一张“留白请假条”：把无聊的日程交给分身，真身安心去海堤散步、听橘猫呼噜、或者只是陪同桌发半小时呆。"
    },
    {
      id: "obs_chalk_cloud",
      locationId: "museum",
      emoji: "🖍️",
      title: "人类手艺印章",
      subtitle: "带点歪扭笔迹和小笨拙的“真人温度”",
      color: "#FFEDD5",
      textColor: "#9A3412",
      desc: "算法的作品越来越工整光滑，晴屿反而给所有手写歪字、画歪的小鲸鱼和跑调的合唱盖上金灿灿的“人类手艺印章”——那才是最稀罕的原创。"
    },
    {
      id: "obs_solar_sail",
      locationId: "energy",
      emoji: "📮",
      title: "慢递时间邮局",
      subtitle: "写给一年后重逢的慢信",
      color: "#D1FAE5",
      textColor: "#047857",
      desc: "外面的消息毫秒送达，慢递邮局却故意让信顺着海风走上一年。把今天的暗号和小小愿望寄给未来的同班同学，重逢时再一起拆封。"
    },
    {
      id: "obs_firefly_roof",
      locationId: "rooftop",
      emoji: "🔮",
      title: "量子情绪共振",
      subtitle: "不贴标签，只感应同频同类",
      color: "#E0E7FF",
      textColor: "#3730A3",
      desc: "晴屿的夜间电台会轻轻捕捉大家的频率——不是看成绩或排名，而是帮“凌晨两点还在想星空的人”或“海风味慢热派”悄悄找到彼此。"
    }
  ],

  /* 灵感火花提示词（一键填入“我的小发明”） */
  imaginationSparks: [
    "下雨时自动在水洼里画彩虹的雨靴",
    "会讲冷笑话的遮阳伞",
    "帮外公听懂海鸥争吵的翻译发夹",
    "把晚霞味道装进去的气泡汽水机",
    "对着打呵欠就会放轻音乐的路灯",
    "能帮流浪猫开早会的屋顶传声筒",
    "去海滩捡贝壳却总把石头认成饼干的小机器狗",
    "从近地轨道温室飘下来的会发光柠檬信封"
  ],

  /* 6 项改变未来十年的真实科技里程碑 */
  archiveMilestones: [
    {
      id: "ms_starship",
      emoji: "🚀",
      title: "可重复使用星舰常态化",
      subtitle: "入轨成本大幅下降，星空不再只是新闻画面",
      tag: "航天与探索",
      color: "#E0F2FE",
      textColor: "#1E40AF",
      desc: "随着可重复使用重型火箭常态化起降，把小型科学载荷送入近地轨道变得轻盈又平常。2036 年的中学生也能把植物种子寄上轨道温室，几个月后收到盖着“轨道驿站”慢信邮戳的回信。"
    },
    {
      id: "ms_robot",
      emoji: "🤖",
      title: "通用机器人走进日常",
      subtitle: "稳稳扛起繁琐重活，却依然听不懂班级冷笑话",
      tag: "具身智能",
      color: "#FEF3C7",
      textColor: "#92400E",
      desc: "面包房、诊所和夜市里都有安静耐心的帮手机器人，搬烤盘、整理货架、卡秒表都不在话下。正因如此，人终于可以把力气省下来，留给笑声、灵感和彼此照应。"
    },
    {
      id: "ms_energy",
      emoji: "☀️",
      title: "廉价绿电、储能与核聚变曙光",
      subtitle: "洁净能源越充沛，社区的夜晚越明亮",
      tag: "能源与气候",
      color: "#D1FAE5",
      textColor: "#065F46",
      desc: "光伏、长时储能与持续推进的核聚变研究，让清洁电力与基础算力变得像海风一样普惠。社区太阳帆多晒出的绿电，优先点亮夜班诊所、创作工坊和天台星空望远镜。"
    },
    {
      id: "ms_cybercab",
      emoji: "🚐",
      title: "专属光色无人接驳",
      subtitle: "车停在巷口，亮着只属于你的那束光",
      tag: "城市出行",
      color: "#FFEDD5",
      textColor: "#9A3412",
      desc: "当自动驾驶接驳成为公共底盘，街边大片停车场慢慢变成了草坪、球场和夜市。晚上散步出来，小车会亮起你的专属光色暗号，一眼就能认出“它在等我”。"
    },
    {
      id: "ms_health",
      emoji: "🧬",
      title: "AI 加速新材料与健康医疗",
      subtitle: "把计算留给筛选，把时间留给陪伴和安心",
      tag: "生命科学",
      color: "#FCE7F3",
      textColor: "#9D174D",
      desc: "从新材料研发到早期健康监测，工具帮人类把漫长的试错缩短了好多倍。诊所里的医生和护士不再被表格淹没，而是有更多时间坐下来认真听你说一句话。"
    },
    {
      id: "ms_ocean",
      emoji: "🌊",
      title: "跨语言无障碍连接与海洋生态监测",
      subtitle: "语言和感官不再成为隔阂，浮标与卫星守护海岸",
      tag: "地球共同体",
      color: "#CFFAFE",
      textColor: "#155E75",
      desc: "实时翻译与无障碍交互让不同城市、不同语言的人轻松听懂彼此；海岸边飘着安静的自治监测浮标，和天上的卫星一起记录潮汐、海温与迁徙的海鸟。"
    }
  ],

  /* 四圈关系空间类型 */
  roomTypes: [
    { key: "deskmate", emoji: "🪑", label: "同桌双人桌", subtitle: "2人默契角落" },
    { key: "dorm", emoji: "🛏", label: "同宿舍小屋", subtitle: "4–6人夜聊与床头小灯" },
    { key: "club", emoji: "🎨", label: "兴趣小组基地", subtitle: "社团共同创作" },
    { key: "class", emoji: "🏫", label: "同班小城", subtitle: "全班共居（默认）" }
  ],

  /* 3 种暖心结局（居民画像 / 纪念明信片） */
  endings: [
    {
      id: "explorer",
      traitKey: "curiosity",
      cssClass: "ending-explorer",
      badge: "晴屿居民画像 · 好奇心领航员",
      title: "晴屿奇想发明家",
      subtitle: "你总爱多问一句：“如果……会怎样？”",
      body: "2036 年的效率系统又快又礼貌，可它不会陪你在天台笑到肚子疼。你走过 6 处地标，每到一处都把奇怪的小点子递到同桌手里——你和大家互相接住的那些脑洞，才是晴屿最暖的光。"
    },
    {
      id: "keeper",
      traitKey: "empathy",
      cssClass: "ending-keeper",
      badge: "晴屿居民画像 · 烟火气守护者",
      title: "海风温柔收集家",
      subtitle: "你最擅长听懂数据后面的人心。",
      body: "未来的世界也许越来越懂最优解，却未必懂得怎么真正去想念一个人。而你总会记得同学的小习惯、在别人累的时候递上一句暖话——在晴屿，大家一起把冷冰冰的日子晒成了刚刚好的温度。"
    },
    {
      id: "architect",
      traitKey: "judgment",
      cssClass: "ending-architect",
      badge: "晴屿居民画像 · 清醒节奏师",
      title: "晴屿生活策展人",
      subtitle: "你有自己的节奏，也懂得和工具并肩。",
      body: "你很清楚机器擅长速度与便利，而温暖只能由人和人亲手留住。和同班同学一起写下的歪斜纸条、随手搭的那一把手、以及一起点亮的海边灯塔，都是任何算法都算不出来的珍贵。"
    }
  ],

  /* 同班共居版 v2 配置 */
  avatarColors: [
    { hex: "#2563EB", label: "晴空蓝" },
    { hex: "#F97316", label: "暖杏橙" },
    { hex: "#10B981", label: "青草绿" },
    { hex: "#EC4899", label: "霞光粉" },
    { hex: "#8B5CF6", label: "海雾紫" },
    { hex: "#EAB308", label: "日光黄" },
    { hex: "#F43F5E", label: "珊瑚红" },
    { hex: "#06B6D4", label: "薄荷青" }
  ],

  beaconColorNames: {
    "#2563EB": "晴空蓝",
    "#F97316": "暖杏橙",
    "#10B981": "青草绿",
    "#EC4899": "霞光粉",
    "#8B5CF6": "海雾紫",
    "#EAB308": "日光黄",
    "#F43F5E": "珊瑚红",
    "#06B6D4": "薄荷青",
    "#D97706": "暖杏橙",
    "#059669": "青草绿",
    "#EA580C": "珊瑚红",
    "#4F46E5": "海雾紫",
    "#DB2777": "霞光粉"
  },

  pairAuraNames: {
    "暖杏橙+晴空蓝": "海边日落光环",
    "晴空蓝+薄荷青": "薄荷晴空光环",
    "霞光粉+青草绿": "霞光青草光环",
    "晴空蓝+海雾紫": "星海暮光光环",
    "晴空蓝+青草绿": "海风林屿光环",
    "晴空蓝+霞光粉": "云端晚霞光环",
    "日光黄+晴空蓝": "晴屿晨曦光环",
    "晴空蓝+珊瑚红": "潮汐绯蓝光环",
    "日光黄+暖杏橙": "琥珀日光光环",
    "暖杏橙+霞光粉": "桃子汽水光环",
    "暖杏橙+珊瑚红": "柑橘落日光环",
    "暖杏橙+青草绿": "暖阳草坡光环",
    "暖杏橙+海雾紫": "黄昏薰衣光环",
    "暖杏橙+薄荷青": "橘海微风光环",
    "薄荷青+青草绿": "海风苔原光环",
    "日光黄+青草绿": "初夏青柠光环",
    "海雾紫+青草绿": "雨雾森林光环",
    "珊瑚红+青草绿": "莓果花园光环",
    "海雾紫+霞光粉": "紫霞极光光环",
    "日光黄+霞光粉": "棉花糖晴光环",
    "珊瑚红+霞光粉": "蔷薇海浪光环",
    "薄荷青+霞光粉": "樱吹薄荷光环",
    "日光黄+海雾紫": "星月琥珀光环",
    "海雾紫+薄荷青": "银河潮汐光环",
    "海雾紫+珊瑚红": "暮色萤火光环",
    "日光黄+薄荷青": "汽水晴波光环",
    "日光黄+珊瑚红": "橘子晚霞光环",
    "珊瑚红+薄荷青": "珊瑚浅海光环"
  },

  weatherCities: [
    { key: "shanghai", name: "上海", names: { "zh-CN": "上海", "zh-TW": "上海", "en": "Shanghai", "ja": "上海", "ko": "상하이", "es": "Shanghái", "fr": "Shanghai" } },
    { key: "taipei", name: "台北", names: { "zh-CN": "台北", "zh-TW": "台北", "en": "Taipei", "ja": "台北", "ko": "타이베이", "es": "Taipéi", "fr": "Taipei" } },
    { key: "tokyo", name: "东京", names: { "zh-CN": "东京", "zh-TW": "東京", "en": "Tokyo", "ja": "東京", "ko": "도쿄", "es": "Tokio", "fr": "Tokyo" } },
    { key: "seoul", name: "首尔", names: { "zh-CN": "首尔", "zh-TW": "首爾", "en": "Seoul", "ja": "ソウル", "ko": "서울", "es": "Seúl", "fr": "Séoul" } },
    { key: "singapore", name: "新加坡", names: { "zh-CN": "新加坡", "zh-TW": "新加坡", "en": "Singapore", "ja": "シンガポール", "ko": "싱가포르", "es": "Singapur", "fr": "Singapour" } },
    { key: "sydney", name: "悉尼", names: { "zh-CN": "悉尼", "zh-TW": "雪梨", "en": "Sydney", "ja": "シドニー", "ko": "시드니", "es": "Sídney", "fr": "Sydney" } },
    { key: "london", name: "伦敦", names: { "zh-CN": "伦敦", "zh-TW": "倫敦", "en": "London", "ja": "ロンドン", "ko": "런던", "es": "Londres", "fr": "Londres" } },
    { key: "paris", name: "巴黎", names: { "zh-CN": "巴黎", "zh-TW": "巴黎", "en": "Paris", "ja": "パリ", "ko": "파리", "es": "París", "fr": "Paris" } },
    { key: "berlin", name: "柏林", names: { "zh-CN": "柏林", "zh-TW": "柏林", "en": "Berlin", "ja": "ベルリン", "ko": "베를린", "es": "Berlín", "fr": "Berlin" } },
    { key: "reykjavik", name: "雷克雅未克", names: { "zh-CN": "雷克雅未克", "zh-TW": "雷克雅維克", "en": "Reykjavik", "ja": "レイキャビク", "ko": "레이캬비크", "es": "Reikiavik", "fr": "Reykjavik" } },
    { key: "new_york", name: "纽约", names: { "zh-CN": "纽约", "zh-TW": "紐約", "en": "New York", "ja": "ニューヨーク", "ko": "뉴욕", "es": "Nueva York", "fr": "New York" } },
    { key: "los_angeles", name: "洛杉矶", names: { "zh-CN": "洛杉矶", "zh-TW": "洛杉磯", "en": "Los Angeles", "ja": "ロサンゼルス", "ko": "로스앤젤레스", "es": "Los Ángeles", "fr": "Los Angeles" } },
    { key: "sao_paulo", name: "圣保罗", names: { "zh-CN": "圣保罗", "zh-TW": "聖保羅", "en": "São Paulo", "ja": "サンパウロ", "ko": "상파울루", "es": "São Paulo", "fr": "São Paulo" } },
    { key: "cairo", name: "开罗", names: { "zh-CN": "开罗", "zh-TW": "開羅", "en": "Cairo", "ja": "カイロ", "ko": "카이로", "es": "El Cairo", "fr": "Le Caire" } },
    { key: "nairobi", name: "内罗毕", names: { "zh-CN": "内罗毕", "zh-TW": "奈洛比", "en": "Nairobi", "ja": "ナイロビ", "ko": "나이로비", "es": "Nairobi", "fr": "Nairobi" } }
  ],

  badges: ["🌊", "🥐", "🎨", "⛵", "📻", "🌿", "✨", "☁️"],

  scentTags: [
    { key: "sea_mint", label: "海风薄荷", emoji: "🌊", bg: "#E0F2FE", fg: "#1E40AF" },
    { key: "warm_bread", label: "烤面包香", emoji: "🥐", bg: "#FEF3C7", fg: "#92400E" },
    { key: "rain_grass", label: "雨后青草", emoji: "🌿", bg: "#D1FAE5", fg: "#065F46" },
    { key: "star_orange", label: "星光橘子", emoji: "🍊", bg: "#FFEDD5", fg: "#9A3412" }
  ],

  helpMoods: [
    { key: "idea", label: "求一起想点子", emoji: "💡" },
    { key: "cheer", label: "求一句打气", emoji: "☀️" },
    { key: "walk", label: "找同桌散步", emoji: "🚶" },
    { key: "share", label: "分享小开心", emoji: "🎉" }
  ],

  helpPrompts: [
    "卡在选题了，谁来陪我想一个好玩的方向～",
    "今天有点小累，求同桌丢一句温暖打气！",
    "今晚想找人一起去天台看萤火虫灯笼。",
    "刚想到一个超好笑的小事，想找人分享！"
  ],

  gratitudePresets: [
    "你的点子把我逗笑了",
    "谢谢你帮我补上那一块",
    "跟你同桌真好",
    "谢谢你认真听我说",
    "刚才那句话超暖心",
    "幸好今天有你在晴屿"
  ]
};
