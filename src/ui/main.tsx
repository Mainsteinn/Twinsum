import '@fontsource-variable/atkinson-hyperlegible-next/wght.css'
import { render } from 'preact'
import { App } from './App'
import './style.css'

render(<App />, document.getElementById('app')!)
// The page must be whole before anyone switches the internet off, so the letters and signs that come up later are loaded now.
void document.fonts.load("1em 'Atkinson Hyperlegible Next Variable'", 'ğ\u2260')
