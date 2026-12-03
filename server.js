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
  apiKey: process.env.TENCENT_DEEPSEEK_KEY,
  // Render 在海外，优先新加坡地址
  baseURL: "https://tokenhub-intl.tencentmaas.com/v1"
})

app.post("/api/chat", upload.single("file"), async (req, res) => {
  try {
    const textMsg = req.body.message || ""
    const contentParts = []

    if (req.file) {
      if (req.file.mimetype.startsWith("image/")) {
        const b64 = req.file.buffer.toString("base64")
        contentParts.push({
          type: "image_url",
          image_url: {
            url: `data:${req.file.mimetype};base64,${b64}`
          }
        })
      } else {
        const fileText = req.file.buffer.toString("utf-8")
        contentParts.push({
          type: "text",
          text: `【上传文件内容】\n${fileText}\n用户指令：${textMsg}`
        })
      }
    }
    if (textMsg.trim()) {
      contentParts.push({ type: "text", text: textMsg })
    }
    if (contentParts.length === 0) {
      return res.status(400).json({ error: "请输入文字或上传图片/文件" })
    }

    const result = await aiClient.chat.completions.create({
      // 改成你腾讯云控制台可用的模型名
      model: "deepseek-v4.1-flash",
      messages: [{ role: "user", content: contentParts }],
      max_tokens: 3000,
      extra_body: { thinking: { type: "disabled" } }
    })
    res.json({ answer: result.choices[0].message.content })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "调用失败：" + err.message })
  }
})

const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log(`Listening on port ${PORT}`)
})
