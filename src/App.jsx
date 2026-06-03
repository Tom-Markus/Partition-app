import { Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import Editor from './components/Editor';

// Définition des routes de l'application :
//   /            → Dashboard (liste des morceaux)
//   /editor/:id  → Éditeur de partition
// Toute autre URL redirige vers le tableau de bord.
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/editor/:id" element={<Editor />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
