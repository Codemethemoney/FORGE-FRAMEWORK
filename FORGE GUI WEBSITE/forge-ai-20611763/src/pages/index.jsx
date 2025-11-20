import Layout from "./Layout.jsx";

import Home from "./Home";

import Features from "./Features";

import Dashboard from "./Dashboard";

import Playground from "./Playground";

import Observatory from "./Observatory";

import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';

const PAGES = {
    
    Home: Home,
    
    Features: Features,
    
    Dashboard: Dashboard,
    
    Playground: Playground,
    
    Observatory: Observatory,
    
}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    
    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                
                    <Route path="/" element={<Home />} />
                
                
                <Route path="/Home" element={<Home />} />
                
                <Route path="/Features" element={<Features />} />
                
                <Route path="/Dashboard" element={<Dashboard />} />
                
                <Route path="/Playground" element={<Playground />} />
                
                <Route path="/Observatory" element={<Observatory />} />
                
            </Routes>
        </Layout>
    );
}

export default function Pages() {
    return (
        <Router>
            <PagesContent />
        </Router>
    );
}