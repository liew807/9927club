require('dotenv').config()
const express = require('express')
const multer = require('multer')
const { OpenAI } = require('openai')
const { ProxyAgent } = require('undici')
const path = require('path')

const app = express()
app.use(express.static(path.join(__dirname, 'public')))

const storage = multer.memoryStorage()
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } })

// 如果配置了代理就启用，没有代理直接直连（Render直连可能403）
let agent = undefined
if (process.env.PROXY_URL) {
  agent = new ProxyAgent(process.env.PROXY_URL)
}

const aiClient = new OpenAI({
  apiKey: process.env.XIXI_TOKEN,          // 对应 Render 环境变量名 XIXI_TOKEN
  baseURL: "https://xixiapi.cc/v1",
  defaultHeaders: {
    "x-openai-actor-authorization": "local-image-extension"
  },
  fetchOptions: agent ? { dispatcher: agent } : {}
})

app.post("/api/chat", upload.single("file"), async (req, res) => {
  try {
    // ===== 调试：确认环境变量是否读到了 =====
    if (!process.env.XIXI_TOKEN) {
      return res.status(500).json({ error: "XIXI_TOKEN 环境变量未读到，请检查 Render 后台变量名和 Redeploy" })
    }

    const textMsg = req.body.message || ""
    let finalText = textMsg

    if (req.file) {
      if (req.file.mimetype.startsWith("image/")) {
        return res.json({ error: "该中转暂不支持图片，请上传txt/js代码文件" })
      }
      const fileText = req.file.buffer.toString("utf-8")
      finalText = `【上传文件内容】\n${fileText}\n用户的要求：${textMsg}`
    }

    if (!finalText.trim()) {
      return res.status(400).json({ error: "请输入文字或者上传文本代码文件" })
    }

    const result = await aiClient.chat.completions.create({
      model: "SOO",                         // ===== 改成后台显示的调用名 =====
      messages: [{ role: "user", content: finalText }],
      max_tokens: 3000
    })

    res.json({ answer: result.choices[0].message.content })
  } catch (err) {
    console.error("完整错误：", err)
    res.status(500).json({ error: "调用失败：" + err.message + " status:" + err.status })
  }
})

const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log(`服务启动端口 ${PORT}`)
})
