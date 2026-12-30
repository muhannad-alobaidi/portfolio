import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import Navbar from './components/Navbar';
import ScrollExperience from './components/ScrollExperience';
import SectionNav from './components/SectionNav';
import { preloadScenes } from './utils/preloadScenes';
import { leaveBoot } from './utils/boot';

function App() {
  // start warming the workstation chunk + models straight away; the fetches
  // themselves wait for the first renderer (see preloadScenes)
  useEffect(() => {
    preloadScenes();
    leaveBoot();
  }, []);

  return (
    <BrowserRouter>
      <div className="relative z-0">
        <div className="fixed inset-0 grey-gradient" />
        <Navbar />
        <SectionNav />
        <ScrollExperience />
      </div>
    </BrowserRouter>
  );
}

export default App;
