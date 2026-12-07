// Keyboard and mouse, read as one input state. Movement is WASD or arrows; Shift sprints,
// Space holds a shot and releases it, X passes to the best teammate, a mouse click shoots
// toward the clicked spot (or passes when the click is far from goal). Enter starts and
// restarts, P pauses, M mutes. The game never reads the DOM for keys — it reads this.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.canvas = canvas;
    this.onFirstGesture = null;
    this.onPause = null;
    this.onMute = null;
    this.onConfirm = null;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
      if (!event.repeat) {
        this.pressed.add(event.key.toLowerCase());
        if (event.key === 'Enter' && this.onConfirm) this.onConfirm();
        if (event.key.toLowerCase() === 'p' && this.onPause) this.onPause();
        if (event.key.toLowerCase() === 'm' && this.onMute) this.onMute();
      }
      this.keys.add(event.key.toLowerCase());
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (event) => {
      event.preventDefault();
      this.mouse.down = true;
      this.mouse.clicked = true;
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      if (this.onFirstGesture) this.onFirstGesture();
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
  }

  /** Movement as a unit vector (or 0,0 when no key is held). */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  get sprint() {
    return this.keys.has('shift');
  }

  get shootHeld() {
    return this.keys.has(' ');
  }

  wasPressed(key) {
    return this.pressed.has(key.toLowerCase());
  }

  /** Consume the one-frame pressed set and any queued mouse click. */
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
