// Points for the angle drawings (ui/AngleFigure.jsx). Angles are in degrees,
// counted counterclockwise from the right. SVG's y axis points down, so y is negated.

const round = (value) => Math.round(value * 1000) / 1000 + 0

export function polar(length, degrees) {
  const radians = (degrees * Math.PI) / 180
  return [round(length * Math.cos(radians)), round(-length * Math.sin(radians))]
}

// An angle of `degrees` with its first ray at `turn`, the vertex at 0,0.
export function angleShape(degrees, turn = 0, length = 60, radius = 18) {
  const ends = [polar(length, turn), polar(length, turn + degrees)]
  const from = polar(radius, turn)
  const to = polar(radius, turn + degrees)
  // Frame what is drawn, not the vertex, so a narrow angle is not tiny. The lower
  // limit keeps the lines of the narrowest ones from looking much heavier.
  const spans = [0, 1].map((axis) => {
    const values = [0, ...ends.map((end) => end[axis])]
    return [Math.min(...values), Math.max(...values)]
  })
  const size = Math.max(84, ...spans.map(([low, high]) => high - low + 20))
  const [x, y] = spans.map(([low, high]) => round((low + high - size) / 2))
  return {
    ends,
    arc: `M ${from.join(' ')} A ${radius} ${radius} 0 0 0 ${to.join(' ')}`,
    viewBox: `${x} ${y} ${round(size)} ${round(size)}`,
  }
}

// A clock at a full hour: the minute hand points at 12, the angle is hour x 30.
export function clockShape(hour) {
  const angle = hour * 30
  const turn = 90 - angle
  return {
    hourEnd: polar(32, turn),
    minuteEnd: polar(48, 90),
    arc: angleShape(angle, turn, 32, 14).arc,
  }
}
