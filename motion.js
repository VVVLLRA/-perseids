// Positions are relative to the available space so rotation preserves the layout.
const positions = [
  [0.08, 0.09],
  [0.87, 0.31],
  [0.13, 0.62],
  [0.92, 0.89],
  [0.67, 0.13],
  [0.06, 0.24],
  [0.84, 0.48],
  [0.43, 0.49],
  [0.18, 0.84],
  [0.72, 0.71],
];

function jump(boxes, distance) {
  for (const [i, box] of boxes.entries()) {
    const { x, y, width, height, limitX, limitY } = box;
    const angle = Math.random() * Math.PI * 2;
    // Try other directions near edges instead of teleporting to the opposite side.
    for (let j = 0; j < 16; j++) {
      const direction = angle + (j * Math.PI) / 8;
      const nextX = x + Math.cos(direction) * distance;
      const nextY = y + Math.sin(direction) * distance;
      if (nextX < 0 || nextY < 0 || nextX > limitX || nextY > limitY) continue;
      if (
        boxes.some(
          (other) =>
            other !== box &&
            nextX < other.x + other.width &&
            nextX + width > other.x &&
            nextY < other.y + other.height &&
            nextY + height > other.y,
        )
      )
        continue;
      box.x = nextX;
      box.y = nextY;
      positions[i] = [nextX / limitX, nextY / limitY];
      break;
    }
  }
}
