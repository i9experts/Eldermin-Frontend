import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'

// Phone browsers size `vh` to the screen with their toolbars hidden, so a
// pop-up limited to e.g. 90vh is taller than what is actually visible while
// the address bar and bottom bar show. Its top and bottom - the Save button -
// end up off-screen and can't be scrolled to (reported on the Class Diary
// form). For every max-height, and every height under 100vh, this repeats
// the declaration in `dvh` (the visible height) right after the original:
// browsers that know dvh use it, older ones ignore it and keep the vh line.
// Full-screen 100vh layouts are left alone so they don't resize while the
// page scrolls and the toolbars slide away.
const VH = /(\d*\.?\d+)vh\b/g
function dvhFallback() {
  return {
    postcssPlugin: 'eldermin-dvh-fallback',
    Declaration(decl) {
      if (decl.prop !== 'max-height' && decl.prop !== 'height') return
      if (!VH.test(decl.value)) return
      VH.lastIndex = 0
      if (decl.prop === 'height' && /(^|[^\d.])100vh\b/.test(decl.value)) return
      const next = decl.next()
      if (next && next.type === 'decl' && next.prop === decl.prop && next.value.includes('dvh')) return
      decl.after(decl.clone({ value: decl.value.replace(VH, '$1dvh') }))
    },
  }
}
dvhFallback.postcss = true

export default {
  plugins: [
    tailwindcss(),
    autoprefixer(),
    dvhFallback(),
  ],
}
