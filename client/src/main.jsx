import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import './index.css'
import './styles/jiuyinTheme.css'
import App from './App.jsx'

try {
  if (Capacitor.isNativePlatform()) {
    document.documentElement.classList.add('is-native-app');
  }
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
    document.documentElement.classList.add('is-standalone-app');
  }
} catch {
  // ignore in non-browser or test environments
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
