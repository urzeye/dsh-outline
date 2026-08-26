import { describe, expect, it } from 'vitest'
import {
  collectHeadings, collectUserRows, findChatRoot, locateItem,
} from '../src/client/dom-anchor.ts'
import type { OutlineNode } from '../src/core/types.ts'

function node(partial: Partial<OutlineNode>): OutlineNode {
  return { level: 1, text: '', id: 'x', children: [], index: 0, collapsed: false, ...partial }
}

function setupDom(): HTMLElement {
  document.body.innerHTML = `
    <div data-slot="conversation">
      <div data-chat-flow-kind="user">如何配置 nginx？</div>
      <div data-chat-flow-kind="assistant-step">
        <h1>结论</h1>
        <h2>步骤一</h2>
        <div data-chat-flow-kind="tool-call"><h2>工具里的标题</h2></div>
      </div>
      <div data-chat-flow-kind="user">第二个问题</div>
      <div data-chat-flow-kind="assistant-step"><h2>补充</h2></div>
    </div>`
  const root = findChatRoot()
  if (root === null) throw new Error('chat root not found')
  return root
}

/** 插队（steering）夹在两轮 user 之间：ChatView 把它标成 data-chat-flow-kind=steering。 */
function setupSteeringDom(): HTMLElement {
  document.body.innerHTML = `
    <div data-slot="conversation">
      <div data-chat-flow-kind="user">如何配置 nginx？</div>
      <div data-chat-flow-kind="assistant-step"><h1>结论</h1></div>
      <div data-chat-flow-kind="steering">请给我3个三级标题</div>
      <div data-chat-flow-kind="assistant-step"><h3>标题一</h3></div>
      <div data-chat-flow-kind="user">之后的正常问题</div>
      <div data-chat-flow-kind="assistant-step"><h2>补充</h2></div>
    </div>`
  const root = findChatRoot()
  if (root === null) throw new Error('chat root not found')
  return root
}

describe('dom-anchor', () => {
  it('collects user rows in document order', () => {
    const root = setupDom()
    const rows = collectUserRows(root)
    expect(rows).toHaveLength(2)
    expect(rows[0]?.textContent).toContain('nginx')
  })

  it('collects headings excluding tool-call subtrees', () => {
    const root = setupDom()
    const headings = collectHeadings(root)
    expect(headings.map((h) => h.textContent)).toEqual(['结论', '步骤一', '补充'])
  })

  it('locates a user item by order with text sanity check', () => {
    const root = setupDom()
    const hit = locateItem(root, node({ isUserQuery: true, userIndex: 1, level: 0, text: '第二个问题' }))
    expect(hit?.textContent).toBe('第二个问题')
    // 文本在 DOM 中不存在 → null，绝不错位滚动
    expect(locateItem(root, node({ isUserQuery: true, userIndex: 1, level: 0, text: '不相干的问题' }))).toBeNull()
    expect(locateItem(root, node({ isUserQuery: true, userIndex: 9, level: 0, text: '越界' }))).toBeNull()
  })

  it('collects steering rows with user rows in document order', () => {
    const root = setupSteeringDom()
    const rows = collectUserRows(root)
    expect(rows.map((el) => el.textContent)).toEqual([
      '如何配置 nginx？',
      '请给我3个三级标题',
      '之后的正常问题',
    ])
  })

  it('locates a steering item and the user messages after it', () => {
    const root = setupSteeringDom()
    const steering = locateItem(root, node({
      isUserQuery: true, userIndex: 1, level: 0, text: '请给我3个三级标题',
    }))
    expect(steering?.getAttribute('data-chat-flow-kind')).toBe('steering')
    expect(steering?.textContent).toBe('请给我3个三级标题')

    const after = locateItem(root, node({
      isUserQuery: true, userIndex: 2, level: 0, text: '之后的正常问题',
    }))
    expect(after?.getAttribute('data-chat-flow-kind')).toBe('user')
    expect(after?.textContent).toBe('之后的正常问题')
  })

  it('falls back to text match when a userIndex is shifted by steering rows', () => {
    const root = setupSteeringDom()
    // 旧逻辑只收集 kind=user，userIndex=1 会错落到「之后的正常问题」
    const hit = locateItem(root, node({
      isUserQuery: true, userIndex: 1, level: 0, text: '请给我3个三级标题',
    }))
    expect(hit?.textContent).toBe('请给我3个三级标题')
    const after = locateItem(root, node({
      isUserQuery: true, userIndex: 0, level: 0, text: '之后的正常问题',
    }))
    expect(after?.textContent).toBe('之后的正常问题')
  })

  it('locates headings by index, falls back to text match on mismatch', () => {
    const root = setupDom()
    const hit = locateItem(root, node({ level: 2, text: '步骤一', headingIndex: 1 }))
    expect(hit?.tagName).toBe('H2')
    // 索引错位但文本能匹配 → 回退成功
    const fallback = locateItem(root, node({ level: 2, text: '补充', headingIndex: 0 }))
    expect(fallback?.textContent).toBe('补充')
    // 工具块里的标题被排除，找不到
    expect(locateItem(root, node({ level: 2, text: '工具里的标题', headingIndex: 5 }))).toBeNull()
  })

  it('locates headings whose markdown text contains inline code', () => {
    document.body.innerHTML = `
      <div data-slot="conversation">
        <div data-chat-flow-kind="user">如何安装？</div>
        <div data-chat-flow-kind="assistant-step">
          <h2>使用 <code>npm install</code> 安装</h2>
        </div>
      </div>`
    const root = findChatRoot()
    if (root === null) throw new Error('chat root not found')
    // 大纲项 text 来自 markdown 原文（带反引号）
    const hit = locateItem(root, node({ level: 2, text: '使用 `npm install` 安装', headingIndex: 0 }))
    expect(hit?.tagName).toBe('H2')
    expect(hit?.textContent).toBe('使用 npm install 安装')
    // 解析阶段已清洗后的文本同样能命中
    const clean = locateItem(root, node({ level: 2, text: '使用 npm install 安装', headingIndex: 0 }))
    expect(clean?.tagName).toBe('H2')
  })

  it('locates headings with bold/italic emphasis markers', () => {
    document.body.innerHTML = `
      <div data-slot="conversation">
        <div data-chat-flow-kind="user">q</div>
        <div data-chat-flow-kind="assistant-step">
          <h3><strong>加粗</strong> 与 <em>斜体</em></h3>
        </div>
      </div>`
    const root = findChatRoot()
    if (root === null) throw new Error('chat root not found')
    const hit = locateItem(root, node({ level: 3, text: '**加粗** 与 *斜体*', headingIndex: 0 }))
    expect(hit?.tagName).toBe('H3')
    expect(hit?.textContent).toBe('加粗 与 斜体')
  })
})
