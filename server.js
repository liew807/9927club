require('dotenv').config()
const express = require('express')
const multer = require('multer')
const { OpenAI } = require('openai')
const path = require('path')

const app = express()
app.use(express.static(path.join(__dirname, 'public')))

const storage = multer.memoryStorage()
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } })

const aiClient = new OpenAI({
  apiKey: process.env.XIXI_TOKEN,
  baseURL: "https://xixiapi.cc/v1"
})

app.post("/api/chat", upload.single("file"), async (req, res) => {
  try {
    const textMsg = req.body.message || ""
    let finalText = textMsg

    // 暂时禁用图片，只读取文本代码文件
    if (req.file) {
      if (req.file.mimetype.startsWith("image/")) {
        return res.json({ error: "该中转暂不支持图片，请上传代码/文本文件" })
      }
      const fileText = req.file.buffer.toString("utf-8")
      finalText = `【上传文件内容】
${fileText}
用户的要求：${textMsg}`
    }

    if (!finalText.trim()) {
      return res.status(400).json({ error: "请输入文字或者上传文本代码文件" })
    }

    const result = await aiClient.chat.completions.create({
      model: "gpt-5.4-mini", // 必须用配置表里存在的模型
      messages: [
        { role: "user", content: finalText }
      ],
      max_tokens: 3000
    })

    res.json({
      answer: result.choices[0].message.content
    })

  } catch (err) {
    console.error("完整错误：", err)
    res.status(500).json({ error: "调用失败：" + err.message })
  }
})

const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log(`服务启动端口 ${PORT}`)
})
