// A、B 的展示文本与条件。实际金额、出勤和日期在 Chapter.apply 统一结算。
const ChapterText = {
  get(s) {
    const c = s.chapter,
      { home: h, mobility: m, job: j, labor: l } = s.sim;
    const parent = Chapter.parent(s).name,
      town = m.place === "县城";
    const make = (title, body, ...choices) => ({ title, body, choices });
    const pick = (id, label, locked = false) => ({ id, label, locked });
    const end = pick("finish", "收起账单，回到日程");
    const book =
      "个人现金 ¥" +
      s.cash +
      "，借款 ¥" +
      s.debt +
      "。家庭现金 ¥" +
      h.cash +
      "，债务 ¥" +
      h.debt +
      "。";
    switch (c.stage) {
      case "courtyard": {
        const r = s.sim.relations;
        if (!r.pressure)
          return make(
            "风平浪静的早晨",
            "院门口只听得见扫帚刮过水泥地。今天没有需要复核的事，时间由你安排。",
            pick("return", "回到日程"),
          );
        const source =
          m.skills.adult > 0
            ? "有人拿你从前做过的工作说事。"
            : s.profile.性别 === "女"
              ? "有人说修车间的活儿姑娘做不长。"
              : "有人问你一个月能拿多少钱回家。";
        const opts = ["review", "peerSupport", "discuss"].map((key) => {
          const a = Simulation.actions(s).find((x) => x.id === key);
          return pick(
            key,
            a.label +
              " · 1 小时 · " +
              (a.locked ? Guidance.reason(s, a) : "精力 " + a.energy),
            a.locked,
          );
        });
        return make(
          "院门口的闲话",
          source +
            "话传到院门口，家里人也在等你的答复。当前压力 " +
            r.pressure +
            "。",
          ...opts,
          pick("defer", "明天再处理"),
        );
      }
      case "answer": {
        const r = s.sim.relations;
        return c.response === "discuss"
          ? make(
              "分工表贴上墙",
              r.agreement
                ? "这次轮班表有了着落。分工协议还剩 " + r.agreement + " 个月。"
                : "分工还没谈妥。当前家庭话语权 " +
                    r.voice +
                    "，达到 55 后再协商。",
              pick("return", "回到日程"),
            )
          : make(
              "回执单与同行消息",
              (c.response === "review"
                ? "申请留下了回执。"
                : "同行回了消息。") +
                "那天的压力减轻了 " +
                c.relief +
                " 点，今天的压力是 " +
                r.pressure +
                "。",
              pick("return", "回到日程"),
            );
      }
      case "healthy":
        return make(
          "早班前的药瓶",
          "父母的健康都在 65 以上，今天没有复查安排。",
          pick("skipA", "看看家里的账"),
        );
      case "morning": {
        if (!j.rank)
          return make(
            "待业在家的晨光",
            (l.former ? "离开厂子以后，" : "放榜后，") +
              "早晨不用赶班了。" +
              parent +
              "把复查单压在药瓶下。家里还有 ¥" +
              h.cash +
              "，复查药费要 30 元。",
            pick("homeCare", "陪同复查 · 家庭付 ¥30 · 1 天"),
            pick("later", "先安排今天的生活，另约时间"),
          );
        const shift = Simulation.actions(s).find((x) => x.id === "shift");
        const quote =
          s.profile.性别 === "女"
            ? "女娃学修车能学出什么名堂？你" +
              (c.parent ? "妈" : "爸") +
              "躺床上，你不去伺候指望谁？"
            : "你是男娃，钱你不掏谁掏？请假伺候人，传出去不怕人笑话？";
        return make(
          "早班前的药瓶",
          parent +
            "今天得去复查，挂号时间正撞上早班。亲戚说：“" +
            quote +
            "” " +
            (l.contract
              ? "你签了合同，但半薪病假只限本人。"
              : "你还没有签劳动合同。") +
            " 家庭现金不足的药费计入家庭债务。" +
            (shift.locked
              ? " 今天不能出勤，" + Guidance.reason(s, shift) + "。"
              : ""),
          pick(
            "stay",
            (s.profile.性别 === "女" ? "陪同复查" : "请假陪诊") +
              " · 家庭付 ¥30 · 当天无工资",
          ),
          pick(
            "neighbor",
            "照常出勤 · " +
              (town
                ? "个人付 ¥10" + (s.cash < 10 ? "，差额借款" : "")
                : "欠邻里一次人情"),
            shift.locked,
          ),
          pick("delay", "照常出勤 · 改约明早，明天陪诊", shift.locked),
        );
      }
      case "appointment":
        return make(
          "改约的早晨",
          "昨天的早班已经记入考勤。今天轮到你陪" +
            parent +
            "复查，不能用本人的病假抵扣。",
          pick("appointmentCare", "按约陪诊 · 家庭付 ¥30 · 1 天"),
        );
      case "receipt": {
        const work = c.wage
          ? "那班记了 ¥" + c.wage + " 应发工资。"
          : "陪诊当天没有出勤工资。";
        return c.route === "neighbor"
          ? make(
              "工位上的走神",
              "手里的零件又数了一遍。" +
                work +
                c.receipt +
                "。惦记复查结果，心情 −3。",
              pick("receipt", "记下这笔账"),
            )
          : make(
              "考勤条与药费单",
              work + c.receipt + "。" + book,
              pick("receipt", "把收据夹进账本"),
            );
      }
      case "b":
      case "short": {
        if (s.cash < 200)
          return make(
            "不够二百块的门槛",
            book + " 距离迁居费还差 ¥" + (200 - s.cash) + "。",
            pick("saveUp", "攒够 ¥200 再问我"),
            pick("keep", "维持现状，不等了"),
          );
        const target = town ? "农村" : "县城";
        return make(
          "两本账与一张车票",
          book +
            " 现住" +
            m.place +
            "。县城每月 ¥780，农村 ¥480，进城出勤每天另计 ¥6。迁居下月生效，籍贯不变。" +
            (m.next ? "已有迁居安排，不能重复办理。" : ""),
          pick("move", "迁至" + target + " · 付 ¥200", !!m.next),
          pick(
            "pay",
            s.debt ? "偿还个人借款 ¥" + Math.min(s.debt, 200) : "没有个人借款",
            !s.debt,
          ),
          pick("keep", "保留现金，维持现状"),
        );
      }
      case "waitMove":
        return make(
          "新钥匙与旧籍贯",
          "新钥匙拿到了。现居" +
            m.place +
            "，档案里家乡仍是" +
            s.profile.家乡 +
            "。" +
            (s.profile.家乡 === "农村" ? "搬家没有消除籍贯偏见。" : "") +
            " 本月基础开销 ¥" +
            (town ? 780 : 480) +
            "。",
          end,
        );
      case "ticket":
        return make(
          "车票根与还款单",
          (c.paid
            ? "个人账上还了 ¥" + c.paid + "，没有动用家庭现金。"
            : "没有额外支付迁居费。") +
            book +
            " 本月已计通勤 ¥" +
            m.trips * Residence.rates[m.place].travel +
            "。",
          end,
        );
      default:
        throw Error("未定义的章节阶段");
    }
  },
};
