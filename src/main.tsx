import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/globals.css';
const App=React.lazy(()=>import('./App'));
const PatientCare=React.lazy(()=>import('./components/PatientCare'));
const care=new URLSearchParams(location.search).get('care');

const root = document.getElementById('root');
if (!root) throw new Error('#root element not found');
createRoot(root).render(
  <React.StrictMode>
    <React.Suspense fallback={<main aria-busy="true">CobbAI…</main>}>
      {care==='patient'||care==='exercise'?<PatientCare page={care}/>:<App/>}
    </React.Suspense>
  </React.StrictMode>
);
