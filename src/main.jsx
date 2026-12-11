import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AppProvider } from './lib/AppContext'
import { ClinicalProvider } from './lib/clinical'
import { PatientUIProvider } from './lib/patientUI'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppProvider>
      <HashRouter>
        <ClinicalProvider>
          <PatientUIProvider>
            <App />
          </PatientUIProvider>
        </ClinicalProvider>
      </HashRouter>
    </AppProvider>
  </React.StrictMode>
)
