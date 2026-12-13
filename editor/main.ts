import { createGitPanel } from './gitpanel'

const stylesheet = document.createElement('link')
stylesheet.rel = 'stylesheet'
stylesheet.href = new URL('./panel.css', import.meta.url).href
document.head.append(stylesheet)

document.documentElement.lang = orca.locale
const panel = createGitPanel(orca)
document.body.append(panel.element)
panel.show()
