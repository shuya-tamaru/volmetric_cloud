const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
export function bindCamera(canvas, state, actions) {
  const pointers = new Map()
  const distance = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
  }
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const previous = pointers.get(e.pointerId)
    if (!previous) return
    const view = state.view
    const pinch = pointers.size === 2 ? distance() : 0
    pointers.set(e.pointerId, e)
    if (pinch) {
      view.fov = clamp((view.fov * pinch) / Math.max(1, distance()), 0.18, 1.5)
    } else {
      const sensitivity = view.fov / canvas.clientHeight
      view.yaw -= (e.clientX - previous.clientX) * sensitivity
      view.pitch = clamp(view.pitch + (e.clientY - previous.clientY) * sensitivity, -1.55, 1.55)
    }
    actions.change()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    const delta = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 16 : 1)
    if (e.shiftKey) {
      state.params.height = clamp(state.params.height - delta * 0.0015, -0.5, 4)
    } else {
      state.view.fov = clamp(state.view.fov * Math.exp(delta * (e.ctrlKey ? 0.008 : 0.001)), 0.18, 1.5)
    }
    actions.change()
  }
  canvas.ondblclick = actions.home
  canvas.onkeydown = (e) => {
    const view = state.view
    if (e.key === 'ArrowLeft') view.yaw -= 0.04
    else if (e.key === 'ArrowRight') view.yaw += 0.04
    else if (e.key === 'ArrowUp') view.pitch = clamp(view.pitch + 0.04, -1.55, 1.55)
    else if (e.key === 'ArrowDown') view.pitch = clamp(view.pitch - 0.04, -1.55, 1.55)
    else return
    actions.change()
  }
}
