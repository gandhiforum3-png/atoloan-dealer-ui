// Every icon is an SVG exported from the Figma file (src/assets/icons). It is drawn
// through a CSS mask so one file serves every colour the design uses: the icon takes
// the text colour of wherever it sits.
const ICONS = Object.fromEntries(
  Object.entries(
    import.meta.glob('../assets/icons/*.svg', { eager: true, query: '?url', import: 'default' })
  ).map(([path, url]) => [path.split('/').pop().replace('.svg', ''), url])
)

export default function Icon({ name, size, className = '', label }) {
  const url = ICONS[name]
  if (!url) {
    if (import.meta.env.DEV) console.warn(`Icon "${name}" is not in src/assets/icons`)
    return null
  }
  const style = { '--icon': `url("${url}")` }
  if (size) style['--icon-size'] = `${size}px`
  return (
    <span
      className={`icon icon--${name} ${className}`.trim()}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
    />
  )
}
