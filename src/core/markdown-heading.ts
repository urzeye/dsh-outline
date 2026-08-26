/**
 * ATX 标题解析（# ~ ######）。纯函数。
 *
 * 边界： fenced code block（``` 或 ~~~）内的 # 行不算标题；
 * 缩进代码块（4 空格）不特殊处理——对话 markdown 里极少出现，
 * 且标题行以 # 开头本身不会是合法缩进代码的常态，保持简单。
 */

export interface MarkdownHeading {
  level: number
  text: string
}

const HEADING_RE = /^#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/
const FENCE_RE = /^\s*(`{3,}|~{3,})/

/**
 * 去掉文本中的行内 Markdown 标注，得到渲染后的纯文本。
 *
 * 覆盖对话标题里常见的行内语法：行内代码（`code` / `` code ``）、
 * 链接与图片（保留展示文本）、加粗/斜体/粗斜体、删除线、转义字符。
 *
 * 用途：大纲项的 text 直接来自 markdown 原文（如 `` ## 使用 `npm install` ``），
 * 而正文标题渲染后的 textContent 不含这些标注；两侧做同一清洗后才能按文本
 * 对齐，否则带标注的标题永远无法被 DOM 定位（显示"暂不可定位"）。
 * 纯字符串处理，目标是"与正文渲染出的 textContent 一致"，不追求完整 CommonMark。
 */
export function stripMarkdownInline(text: string): string {
  return text
    // 行内代码：`code` / `` code `` / ``` code ``` → code
    .replace(/`{1,3}([^`]*)`{1,3}/g, '$1')
    // 图片：![alt](url) → alt
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    // 链接：[text](url) → text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // 转义字符：\* → *（放在强调前，避免转义出的 * 被当成强调包裹符）
    .replace(/\\([`*_~\[\]()<>#+\-.!|])/g, '$1')
    // 粗斜体：***x***
    .replace(/\*\*\*(.*?)\*\*\*/g, '$1')
    // 加粗：**x**
    .replace(/\*\*(.*?)\*\*/g, '$1')
    // 斜体：*x*（孤立 * 原样保留：3 * 4、a*b 等不误删）
    .replace(/\*([^\s*][^*]*?)\*/g, '$1')
    // 粗斜体：___x___
    .replace(/___(.*?)___/g, '$1')
    // 加粗：__x__
    .replace(/__(.*?)__/g, '$1')
    // 斜体：_x_
    .replace(/_([^\s_][^_]*?)_/g, '$1')
    // 删除线：~~x~~
    .replace(/~~(.*?)~~/g, '$1')
}

export function parseMarkdownHeadings(markdown: string): MarkdownHeading[] {
  const out: MarkdownHeading[] = []
  let inFence = false
  for (const line of markdown.split('\n')) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const trimmed = line.trimStart()
    if (!trimmed.startsWith('#')) continue
    const m = HEADING_RE.exec(trimmed)
    if (m === null) continue
    const hashes = /^#{1,6}/.exec(trimmed)
    if (hashes === null) continue
    const text = stripMarkdownInline(m[1]?.trim() ?? '')
    if (text === '') continue
    out.push({ level: hashes[0].length, text })
  }
  return out
}
