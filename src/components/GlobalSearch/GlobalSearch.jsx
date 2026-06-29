import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { searchIndex, filterByRole, searchItems, getIconComponent } from '../../config/searchIndex';
import { useAuth } from '../../context/AuthContext';
import './GlobalSearch.css';

const GlobalSearch = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState([]);
  const inputRef = useRef(null);
  const modalRef = useRef(null);
  const navigate = useNavigate();
  const authContext = useAuth(); // AuthContext provides the user object directly, not { user }
  const user = authContext?.user || authContext || {};

  // Load recent searches from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('qpgs-recent-searches');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed);
        } else {
          if (process.env.NODE_ENV === 'development') console.warn('Invalid recent searches format, clearing corrupted data');
          localStorage.removeItem('qpgs-recent-searches');
        }
      } catch (e) {
        if (process.env.NODE_ENV === 'development') console.error('Error loading recent searches:', e);
        localStorage.removeItem('qpgs-recent-searches'); // Clear corrupted data
      }
    }
  }, []);

  // Keyboard shortcut handler and focus trap
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl+K or Cmd+K to open search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(true);
      }
      // Escape to close
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setQuery('');
        setSelectedIndex(0);
      }

      // Focus trap for Tab key when modal is open
      if (e.key === 'Tab' && isOpen && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          // Shift+Tab: if on first element, wrap to last
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          // Tab: if on last element, wrap to first
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Reset selected index when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [debouncedQuery]);

  // Filter search results based on user role and query
  const filteredResults = useMemo(() => {
    // Filter by user role first
    const roleFiltered = filterByRole(searchIndex, user?.role || null);
    
    if (!debouncedQuery.trim()) {
      // Show recent searches when no query
      return recentSearches
        .map(id => roleFiltered.find(item => item.id === id))
        .filter(Boolean)
        .slice(0, 5);
    }

    // Search items based on query
    return searchItems(roleFiltered, debouncedQuery).slice(0, 10);
  }, [debouncedQuery, user?.role, recentSearches]);

  // Handle result selection
  const handleSelect = (item) => {
    // Save to recent searches (use Set for deduplication)
    const updated = [...new Set([item.id, ...recentSearches])].slice(0, 5);
    setRecentSearches(updated);
    localStorage.setItem('qpgs-recent-searches', JSON.stringify(updated));

    // Navigate to the path
    if (item.path) {
      navigate(item.path);
    }

    // Close search
    setIsOpen(false);
    setQuery('');
    setSelectedIndex(0);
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

  // Clear recent searches
  const clearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem('qpgs-recent-searches');
  };

  // Render search button (when closed)
  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="global-search-trigger"
        aria-label="Open search (Ctrl+K)"
        title="Search (Ctrl+K)"
      >
        <svg className="global-search-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <span className="global-search-text">Search...</span>
        <kbd className="global-search-kbd">⌘K</kbd>
      </button>
    );
  }

  // Render search modal (when open)
  return (
    <div className="global-search-overlay" role="dialog" aria-modal="true" aria-label="Search">
      {/* Backdrop */}
      <div 
        className="global-search-backdrop"
        onClick={() => {
          setIsOpen(false);
          setQuery('');
          setSelectedIndex(0);
        }}
      />

      {/* Search Modal */}
      <div className="global-search-modal" ref={modalRef}>
        {/* Search Input */}
        <div className="global-search-input-container">
          <svg className="global-search-input-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search for features, pages, or actions..."
            className="global-search-input"
            aria-label="Search input"
            autoComplete="off"
          />
          <kbd className="global-search-esc">ESC</kbd>
        </div>

        {/* Search Results */}
        <div className="global-search-results" role="listbox">
          {filteredResults.length === 0 ? (
            <div className="global-search-empty">
              {query ? (
                <>
                  <svg className="global-search-empty-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p>No results found for "{query}"</p>
                  <p className="global-search-empty-hint">Try different keywords or check spelling</p>
                </>
              ) : (
                <>
                  <svg className="global-search-empty-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <p>Start typing to search...</p>
                  <p className="global-search-empty-hint">Search for pages, features, or actions</p>
                </>
              )}
            </div>
          ) : (
            <>
              {!query && recentSearches.length > 0 && (
                <div className="global-search-section-header">
                  <span>Recent Searches</span>
                  <button 
                    onClick={clearRecentSearches}
                    className="global-search-clear-btn"
                    aria-label="Clear recent searches"
                  >
                    Clear
                  </button>
                </div>
              )}
              {query && (
                <div className="global-search-section-header">
                  <span>Search Results</span>
                  <span className="global-search-result-count">{filteredResults.length} found</span>
                </div>
              )}
              {filteredResults.map((item, index) => (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`global-search-result-item ${index === selectedIndex ? 'selected' : ''}`}
                  role="option"
                  aria-selected={index === selectedIndex}
                >
                  <div className={`global-search-result-icon ${item.category}`}>
                    {getIconComponent(item.icon)}
                  </div>
                  <div className="global-search-result-content">
                    <div className="global-search-result-title">{item.title}</div>
                    <div className="global-search-result-description">{item.description}</div>
                  </div>
                  <div className="global-search-result-category">{item.category}</div>
                </button>
              ))}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="global-search-footer">
          <div className="global-search-footer-hints">
            <span className="global-search-footer-hint">
              <kbd>↑</kbd>
              <kbd>↓</kbd>
              <span>to navigate</span>
            </span>
            <span className="global-search-footer-hint">
              <kbd>↵</kbd>
              <span>to select</span>
            </span>
            <span className="global-search-footer-hint">
              <kbd>esc</kbd>
              <span>to close</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalSearch;
