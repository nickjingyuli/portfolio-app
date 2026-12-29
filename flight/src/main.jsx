import React from 'react'
import { createRoot } from 'react-dom/client'
import Cockpit, { Boundary } from './Cockpit'

import { TextPortfolio } from './Portfolio'
const textMode = new URLSearchParams(location.search).get('view') === 'text'
createRoot(document.getElementById('root')).render(
  <Boundary>{textMode ? <TextPortfolio /> : <Cockpit />}</Boundary>,
)
