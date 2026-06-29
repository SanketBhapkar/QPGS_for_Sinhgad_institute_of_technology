# Global Search Feature Implementation Plan

## Overview
Implement a global search feature that allows users to search for features, pages, and sections within the QPGS application, enabling quick navigation without manually browsing through menus.

## Feature Requirements

### Core Functionality
1. **Search Bar**: Accessible from anywhere in the application
2. **Fuzzy Search**: Match partial keywords and typos
3. **Quick Navigation**: Click search results to navigate directly to that section
4. **Keyboard Shortcut**: Ctrl+K (Windows/Linux) or Cmd+K (Mac) to open search
5. **Recent Searches**: Remember last 5 searches for quick access
6. **Search Suggestions**: Show popular/recent searches when search bar is focused

### Search Categories
1. **Pages/Routes**: Dashboard, Question Bank, Generate Paper, etc.
2. **Features**: Upload Questions, View Questions, Manage Templates, etc.
3. **Actions**: Create New Question, Generate Paper, Export PDF, etc.
4. **Help Topics**: Documentation, guides, tutorials

## Technical Implementation

### 1. Create Search Index Configuration
**File**: `src/config/searchIndex.js`

```javascript
export const searchIndex = [
  // Admin Routes
  {
    id: 'admin-dashboard',
    title: 'Admin Dashboard',
    description: 'View system overview and statistics',
    path: '/admin/dashboard',
    category: 'admin',
    keywords: ['dashboard', 'overview', 'statistics', 'home'],
    icon: 'dashboard'
  },
  {
    id: 'manage-questions',
    title: 'Manage Questions',
    description: 'View, edit, and delete questions in the question bank',
    path: '/admin/manage-questions',
    category: 'admin',
    keywords: ['questions', 'question bank', 'edit', 'delete', 'manage'],
    icon: 'question'
  },
  {
    id: 'approve-questions',
    title: 'Approve Questions',
    description: 'Review and approve submitted questions',
    path: '/admin/approve-questions',
    category: 'admin',
    keywords: ['approve', 'review', 'pending', 'questions'],
    icon: 'check'
  },
  {
    id: 'approve-papers',
    title: 'Approve Papers',
    description: 'Review and approve generated question papers',
    path: '/admin/approve-papers',
    category: 'admin',
    keywords: ['approve', 'papers', 'review', 'pending'],
    icon: 'document'
  },
  {
    id: 'manage-faculty',
    title: 'Manage Faculty',
    description: 'Add, edit, and manage faculty accounts',
    path: '/admin/manage-faculty',
    category: 'admin',
    keywords: ['faculty', 'teachers', 'staff', 'users', 'accounts'],
    icon: 'users'
  },
  {
    id: 'subjects-management',
    title: 'Subjects Management',
    description: 'Manage subjects and departments',
    path: '/admin/subjects-management',
    category: 'admin',
    keywords: ['subjects', 'departments', 'courses', 'management'],
    icon: 'book'
  },
  {
    id: 'analytics',
    title: 'Analytics',
    description: 'View detailed analytics and reports',
    path: '/admin/analytics',
    category: 'admin',
    keywords: ['analytics', 'reports', 'statistics', 'charts'],
    icon: 'chart'
  },
  {
    id: 'reports',
    title: 'Reports',
    description: 'Generate and export reports',
    path: '/admin/reports',
    category: 'admin',
    keywords: ['reports', 'export', 'download', 'pdf'],
    icon: 'document'
  },
  {
    id: 'settings',
    title: 'Settings',
    description: 'Configure system settings',
    path: '/admin/settings',
    category: 'admin',
    keywords: ['settings', 'configuration', 'preferences'],
    icon: 'settings'
  },

  // Teacher Routes
  {
    id: 'teacher-dashboard',
    title: 'Teacher Dashboard',
    description: 'View your dashboard and recent activities',
    path: '/teacher/dashboard',
    category: 'teacher',
    keywords: ['dashboard', 'home', 'overview'],
    icon: 'dashboard'
  },
  {
    id: 'upload-questions',
    title: 'Upload Questions',
    description: 'Upload questions via Excel or manually',
    path: '/teacher/upload-questions',
    category: 'teacher',
    keywords: ['upload', 'questions', 'excel', 'import', 'add'],
    icon: 'upload'
  },
  {
    id: 'view-questions',
    title: 'View Questions',
    description: 'Browse and search questions in the bank',
    path: '/teacher/view-questions',
    category: 'teacher',
    keywords: ['view', 'questions', 'browse', 'search', 'bank'],
    icon: 'eye'
  },
  {
    id: 'manage-questions-teacher',
    title: 'Manage My Questions',
    description: 'Edit and manage your submitted questions',
    path: '/teacher/manage-questions',
    category: 'teacher',
    keywords: ['manage', 'my questions', 'edit', 'delete'],
    icon: 'edit'
  },
  {
    id: 'generate-paper',
    title: 'Generate Paper',
    description: 'Auto-generate question papers from templates',
    path: '/teacher/generate-paper',
    category: 'teacher',
    keywords: ['generate', 'paper', 'create', 'auto', 'template'],
    icon: 'document'
  },
  {
    id: 'my-papers',
    title: 'My Papers',
    description: 'View and manage your generated papers',
    path: '/teacher/my-papers',
    category: 'teacher',
    keywords: ['my papers', 'generated', 'history', 'papers'],
    icon: 'folder'
  },
  {
    id: 'templates',
    title: 'Templates',
    description: 'Create and manage paper templates',
    path: '/teacher/templates',
    category: 'teacher',
    keywords: ['templates', 'paper structure', 'format'],
    icon: 'layout'
  },
  {
    id: 'subjects',
    title: 'My Subjects',
    description: 'View subjects assigned to you',
    path: '/teacher/subjects',
    category: 'teacher',
    keywords: ['subjects', 'courses', 'assigned'],
    icon: 'book'
  },
  {
    id: 'my-submissions',
    title: 'My Submissions',
    description: 'Track status of your question submissions',
    path: '/teacher/my-submissions',
    category: 'teacher',
    keywords: ['submissions', 'status', 'pending', 'approved'],
    icon: 'clock'
  },
  {
    id: 'teacher-settings',
    title: 'Teacher Settings',
    description: 'Configure your preferences',
    path: '/teacher/settings',
    category: 'teacher',
    keywords: ['settings', 'preferences', 'profile'],
    icon: 'settings'
  },

  // Quick Actions
  {
    id: 'action-new-question',
    title: 'Create New Question',
    description: 'Add a new question to the bank',
    path: '/teacher/upload-questions',
    category: 'action',
    keywords: ['new', 'create', 'add', 'question'],
    icon: 'plus',
    action: 'openUploadModal'
  },
  {
    id: 'action-generate-paper',
    title: 'Generate New Paper',
    description: 'Create a new question paper',
    path: '/teacher/generate-paper',
    category: 'action',
    keywords: ['new', 'generate', 'create', 'paper'],
    icon: 'document',
    action: 'openGenerateModal'
  },
  {
    id: 'action-export-pdf',
    title: 'Export to PDF',
    description: 'Export current paper to PDF',
    path: null,
    category: 'action',
    keywords: ['export', 'pdf', 'download', 'print'],
    icon: 'download',
    action: 'exportPDF'
  }
];
```

### 2. Create Global Search Component
**File**: `src/components/GlobalSearch/GlobalSearch.jsx`

```javascript
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchIndex } from '../../config/searchIndex';
import { useAuth } from '../../context/AuthContext';

const GlobalSearch = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState([]);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { user } = useAuth();

  // Load recent searches from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('qpgs-recent-searches');
    if (saved) {
      setRecentSearches(JSON.parse(saved));
    }
  }, []);

  // Keyboard shortcut handler
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl+K or Cmd+K to open search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
      }
      // Escape to close
      if (e.key === 'Escape') {
        setIsOpen(false);
        setQuery('');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Filter search results based on user role
  const filteredResults = useMemo(() => {
    if (!query.trim()) {
      return recentSearches.map(id => 
        searchIndex.find(item => item.id === id)
      ).filter(Boolean);
    }

    const searchTerm = query.toLowerCase();
    return searchIndex.filter(item => {
      // Filter by user role
      if (user?.role === 'staff' && item.category === 'admin') {
        return false;
      }
      
      // Match against title, description, and keywords
      return (
        item.title.toLowerCase().includes(searchTerm) ||
        item.description.toLowerCase().includes(searchTerm) ||
        item.keywords.some(kw => kw.toLowerCase().includes(searchTerm))
      );
    }).slice(0, 10); // Limit to 10 results
  }, [query, user?.role, recentSearches]);

  // Handle result selection
  const handleSelect = (item) => {
    // Save to recent searches
    const updated = [item.id, ...recentSearches.filter(id => id !== item.id)].slice(0, 5);
    setRecentSearches(updated);
    localStorage.setItem('qpgs-recent-searches', JSON.stringify(updated));

    // Navigate to the path
    if (item.path) {
      navigate(item.path);
    }

    // Execute action if defined
    if (item.action) {
      // Dispatch custom event for action handling
      window.dispatchEvent(new CustomEvent('qpgs-search-action', { 
        detail: { action: item.action, item } 
      }));
    }

    // Close search
    setIsOpen(false);
    setQuery('');
  };

  // Handle keyboard navigation
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => 
        prev < filteredResults.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => prev > 0 ? prev - 1 : prev);
    } else if (e.key === 'Enter' && filteredResults[selectedIndex]) {
      handleSelect(filteredResults[selectedIndex]);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-3 py-2 text-gray-500 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
        aria-label="Open search"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <span className="hidden sm:inline">Search...</span>
        <kbd className="hidden sm:inline px-2 py-1 text-xs bg-gray-200 rounded">⌘K</kbd>
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
        onClick={() => setIsOpen(false)}
      />

      {/* Search Modal */}
      <div className="flex min-h-full items-start justify-center p-4 pt-20">
        <div className="w-full max-w-2xl bg-white rounded-xl shadow-2xl transform transition-all">
          {/* Search Input */}
          <div className="flex items-center gap-3 p-4 border-b">
            <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search for features, pages, or actions..."
              className="flex-1 text-lg outline-none placeholder-gray-400"
            />
            <kbd className="px-2 py-1 text-xs bg-gray-100 rounded text-gray-500">ESC</kbd>
          </div>

          {/* Search Results */}
          <div className="max-h-96 overflow-y-auto p-2">
            {filteredResults.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                {query ? 'No results found' : 'Start typing to search...'}
              </div>
            ) : (
              <>
                {!query && recentSearches.length > 0 && (
                  <div className="px-3 py-2 text-xs font-semibold text-gray-400 uppercase">
                    Recent Searches
                  </div>
                )}
                {filteredResults.map((item, index) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item)}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
                      index === selectedIndex 
                        ? 'bg-blue-50 text-blue-700' 
                        : 'hover:bg-gray-50'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      item.category === 'admin' ? 'bg-purple-100 text-purple-600' :
                      item.category === 'teacher' ? 'bg-green-100 text-green-600' :
                      'bg-blue-100 text-blue-600'
                    }`}>
                      {/* Icon based on item.icon */}
                      <span className="text-lg">
                        {item.icon === 'dashboard' && '📊'}
                        {item.icon === 'question' && '❓'}
                        {item.icon === 'check' && '✅'}
                        {item.icon === 'document' && '📄'}
                        {item.icon === 'users' && '👥'}
                        {item.icon === 'book' && '📚'}
                        {item.icon === 'chart' && '📈'}
                        {item.icon === 'settings' && '⚙️'}
                        {item.icon === 'upload' && '📤'}
                        {item.icon === 'eye' && '👁️'}
                        {item.icon === 'edit' && '✏️'}
                        {item.icon === 'folder' && '📁'}
                        {item.icon === 'layout' && '🎨'}
                        {item.icon === 'clock' && '🕐'}
                        {item.icon === 'plus' && '➕'}
                        {item.icon === 'download' && '⬇️'}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{item.title}</div>
                      <div className="text-sm text-gray-500 truncate">{item.description}</div>
                    </div>
                    <div className="text-xs text-gray-400 capitalize">{item.category}</div>
                  </button>
                ))}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between p-3 border-t bg-gray-50 rounded-b-xl">
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-gray-200 rounded">↑</kbd>
                <kbd className="px-1.5 py-0.5 bg-gray-200 rounded">↓</kbd>
                to navigate
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-gray-200 rounded">↵</kbd>
                to select
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-gray-200 rounded">esc</kbd>
                to close
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalSearch;
```

### 3. Create Search Index Configuration
**File**: `src/config/searchIndex.js`

```javascript
export const searchIndex = [
  // Admin Routes
  {
    id: 'admin-dashboard',
    title: 'Admin Dashboard',
    description: 'View system overview and statistics',
    path: '/admin/dashboard',
    category: 'admin',
    keywords: ['dashboard', 'overview', 'statistics', 'home'],
    icon: 'dashboard'
  },
  // ... (all items from above)
];
```

### 4. Integrate into App Layout
**File**: `src/App.js` or relevant layout component

```javascript
import GlobalSearch from './components/GlobalSearch/GlobalSearch';

// Add to header/navigation
<header className="...">
  <GlobalSearch />
</header>
```

### 5. Add CSS Styles
**File**: `src/components/GlobalSearch/GlobalSearch.css`

```css
/* Search modal animations */
.search-modal-enter {
  opacity: 0;
  transform: scale(0.95);
}

.search-modal-enter-active {
  opacity: 1;
  transform: scale(1);
  transition: opacity 200ms, transform 200ms;
}

.search-modal-exit {
  opacity: 1;
}

.search-modal-exit-active {
  opacity: 0;
  transition: opacity 150ms;
}

/* Result item hover effect */
.search-result-item {
  transition: background-color 150ms ease;
}

/* Keyboard shortcut badge */
kbd {
  font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
}
```

## Implementation Steps

### Phase 1: Core Search Component (2-3 hours)
1. Create search index configuration file
2. Create GlobalSearch component with basic search functionality
3. Add keyboard shortcut support (Ctrl+K / Cmd+K)
4. Integrate into app header/navigation

### Phase 2: Enhanced Features (1-2 hours)
1. Add recent searches functionality (localStorage)
2. Add search suggestions when focused
3. Add keyboard navigation (arrow keys, enter)
4. Add role-based filtering (admin vs teacher)

### Phase 3: Polish & Testing (1-2 hours)
1. Add smooth animations and transitions
2. Add responsive design for mobile
3. Test across different browsers
4. Add accessibility features (ARIA labels, focus management)

### Phase 4: Advanced Features (Optional, 2-3 hours)
1. Add fuzzy search algorithm for typo tolerance
2. Add search analytics (track popular searches)
3. Add search result highlighting
4. Add voice search support

## File Structure

```
src/
├── components/
│   └── GlobalSearch/
│       ├── GlobalSearch.jsx
│       ├── GlobalSearch.css
│       └── index.js
├── config/
│   └── searchIndex.js
└── hooks/
    └── useSearch.js (optional)
```

## Dependencies

No additional dependencies required. Uses:
- React Router (already installed)
- localStorage API (built-in)
- CSS transitions (built-in)

## Testing Checklist

- [ ] Search opens with Ctrl+K / Cmd+K
- [ ] Search closes with Escape key
- [ ] Search filters results correctly
- [ ] Navigation works for all routes
- [ ] Recent searches persist across sessions
- [ ] Role-based filtering works (admin vs teacher)
- [ ] Keyboard navigation works (arrow keys, enter)
- [ ] Mobile responsive design
- [ ] Accessibility (screen reader support)

## Success Metrics

1. **User Engagement**: Track how often search is used
2. **Time to Action**: Measure time from search to navigation
3. **Search Success Rate**: Track successful vs failed searches
4. **User Satisfaction**: Collect feedback on search usefulness

## Future Enhancements

1. **Fuzzy Search**: Implement Levenshtein distance algorithm for typo tolerance
2. **Search Analytics**: Track popular searches and improve index
3. **Voice Search**: Add speech-to-text for mobile users
4. **Search History Sync**: Sync recent searches across devices via Firebase
5. **Smart Suggestions**: AI-powered suggestions based on user behavior
