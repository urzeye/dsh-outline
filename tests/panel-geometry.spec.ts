import { describe, expect, it } from 'vitest'
import { clampPanelPosition, panelHeightOf } from '../src/core/panel-geometry.ts'

describe('panel-geometry', () => {
  it('computes panel height from the CSS formula min(75vh, 100vh - 80px)', () => {
    expect(panelHeightOf(800)).toBe(600) // 75% 更小
    expect(panelHeightOf(200)).toBe(120) // 100vh - 80px 更小
    expect(panelHeightOf(120)).toBe(40)
  })

  it('keeps in-bounds positions untouched', () => {
    expect(clampPanelPosition(1920, 1080, 320, 600, 100, 100)).toEqual({ left: 100, top: 100 })
  })

  it('clamps left and top inside the viewport', () => {
    // 拖出右边界与下边界 → 收到最右下可见位置
    expect(clampPanelPosition(1920, 1080, 320, 600, 1700, 900)).toEqual({ left: 1600, top: 480 })
    // 已在视口内的 left 不受影响，仅越界的 top 被收拢
    expect(clampPanelPosition(1920, 1080, 320, 600, 1500, 900)).toEqual({ left: 1500, top: 480 })
    // 负坐标 → 收到左上角
    expect(clampPanelPosition(1920, 1080, 320, 600, -50, -20)).toEqual({ left: 0, top: 0 })
  })

  it('re-clamps a position that went out of bounds after the window shrank', () => {
    // 窗口从 1920x1080 缩到 1280x720，原拖拽位置 (1500, 900) 应收拢回视口
    const { left, top } = clampPanelPosition(1280, 720, 320, 540, 1500, 900)
    expect(left).toBe(960) // 1280 - 320
    expect(top).toBe(180) // 720 - 540
  })

  it('never returns negative coordinates even on tiny viewports', () => {
    expect(clampPanelPosition(300, 200, 320, 540, 1500, 900)).toEqual({ left: 0, top: 0 })
  })
})
