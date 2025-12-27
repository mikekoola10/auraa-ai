import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import InspectorPage from './inspector/ui/InspectorPage';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<div>Home</div>} />
        <Route path="/inspector/ui" element={<InspectorPage />} />
      </Routes>
    </Router>
  );
}

export default App;
