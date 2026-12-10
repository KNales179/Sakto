// A place's category icon for lists: the same colored circle and glyph as its marker on the map, so a search
// result and the marker it leads to look like one thing.
import { useEffect, useState } from 'react'
import { currentTheme, onThemeChange, type Theme } from '../lib/theme.ts'
import { categoryOf, GROUP_COLORS } from '../places/categories.ts'
import { GLYPHS } from '../places/glyphs.ts'

function useTheme(): Theme {
  const [theme, setThemeState] = useState(currentTheme)
  useEffect(() => onThemeChange(setThemeState), [])
  return theme
}

// The glyph's 24-unit grid, shrunk to about two thirds of the circle and centred in it.
const SCALE = 0.68
const INSET = 12 * (1 - SCALE)

export function PlaceIcon({ kind, size = 30 }: { kind: string; size?: number }) {
  const theme = useTheme()
  const { group, icon } = categoryOf(kind)
  const color = GROUP_COLORS[theme][group]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="flex-none">
      <circle cx="12" cy="12" r="12" fill={color.fill} />
      <g transform={`translate(${INSET} ${INSET}) scale(${SCALE})`} fill={color.glyph}>
        {GLYPHS[icon].map((part, i) => (
          <path key={i} d={part.d} fillRule={part.evenodd ? 'evenodd' : 'nonzero'} />
        ))}
      </g>
    </svg>
  )
}
