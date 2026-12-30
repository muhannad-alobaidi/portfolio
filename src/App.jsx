import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import Navbar from './components/Navbar';
import ScrollExperience from './components/ScrollExperience';
import SectionNav from './components/SectionNav';
import SoundToggle from './components/SoundToggle';
import SplashScreen from './components/SplashScreen';
import { preloadScenes } from './utils/preloadScenes';

function App() {
  // start warming the workstation chunk + models straight away; the fetches
  // themselves wait for the first renderer (see preloadScenes)
  useEffect(() => {
    preloadScenes();
  }, []);

  return (
    <BrowserRouter>
      <div className="relative z-0">
        <div className="fixed inset-0 grey-gradient" />
        <Navbar />
        <SectionNav />
        <SoundToggle />
        <ScrollExperience />
        <SplashScreen />
      </div>
    </BrowserRouter>
  );
}

export default App;
