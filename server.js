require('dotenv').config()
const express = require('express')
const multer = require('multer')
const { Anthropic } = require('@anthropic-ai/sdk')
const path = require('path')

const app = express()
app.use(express.static(path.join(__dirname, 'public')))

const storage = multer.memoryStorage()
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } })

const anthropic = new Anthropic({
  apiKey: process.env.XIXI_TOKEN,
  baseURL: "https://xixiapi.cc"
})

app.post("/api/chat", upload.single("file"), async (req, res) => {
  try {
    const textMsg = req.body.message || ""
    const parts = []

    if (req.file) {
      if (req.file.mimetype.startsWith("image/")) {
        // 图片，base64 传给 Claude
        parts.push({
          type: "image",
          source: {
            type: "base64",
            media_type: req.file.mimetype,
            data: req.file.buffer.toString("base64")
          }
        })
      } else {
        // 普通文本文件，读取内容当文字
        const fileContent = req.file.buffer.toString("utf-8")
        parts.push({ type: "text", text: `【上传文件内容】\n${fileContent}` })
      }
    }
    if (textMsg.trim()) {
      parts.push({ type: "text", text: textMsg })
    }
    if (parts.length === 0) {
      return res.status(400).json({ error: "请输入文字或上传图片/文件" })
    }

    const result = await anthropic.messages.create({
      model: "claude-3-haiku-20240307",
      max_tokens: 3000,
      messages: [{ role: "user", content: parts }]
    })
    res.json({ answer: result.content[0].text })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "调用失败，检查中转、token、模型支持" })
  }
})

const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log(`Listening on port ${PORT}`)
})
