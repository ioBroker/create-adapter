import React from 'react';
import { createRoot } from 'react-dom/client';
import TabApp from './TabApp';

// Entry point of the tab (tab_m.html)
const container = document.getElementById('root');
if (container) {
	createRoot(container).render(<TabApp adapterName="test-adapter" />);
}
