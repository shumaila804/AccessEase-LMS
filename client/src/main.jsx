import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'
import './workspace-redesign.css'
import './admin-dashboard-classic.css'
import './workspace-theme.css'
import './theme-color.css'
import './interactive-controls.css'
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>
)
