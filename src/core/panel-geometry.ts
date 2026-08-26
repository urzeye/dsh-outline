/**
 * 面板几何纯计算：拖拽/窗口缩放后的位置收拢。纯函数，不依赖 DSH/DOM。
 *
 * 与 panel.module.css 的 .panel 高度公式（height: min(75vh, calc(100vh - 80px))）
 * 对齐：拖拽、窗口缩放、跨屏恢复共用同一套边界，保证面板始终完全在视口内。
 */

/** 面板高度（与 panel.module.css 的 height 公式对齐）。 */
export function panelHeightOf(viewportHeight: number): number {
  return Math.min(viewportHeight * 0.75, viewportHeight - 80)
}

/**
 * 把 (left, top) 收拢进当前视口：左边界 ≥ 0、右边界不越过
 * viewportWidth - panelWidth、下边界不越过 viewportHeight - panelHeight。
 * 视口比面板还小时边界为 0，至少保证左上角在视口内。
 */
export function clampPanelPosition(
  viewportWidth: number,
  viewportHeight: number,
  panelWidth: number,
  panelHeight: number,
  left: number,
  top: number,
): { left: number; top: number } {
  const maxLeft = Math.max(0, viewportWidth - panelWidth)
  const maxTop = Math.max(0, viewportHeight - panelHeight)
  return {
    left: Math.max(0, Math.min(maxLeft, left)),
    top: Math.max(0, Math.min(maxTop, top)),
  }
}
