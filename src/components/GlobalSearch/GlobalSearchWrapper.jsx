import React from 'react';
import GlobalSearch from './GlobalSearch';

/**
 * GlobalSearchWrapper - Shared component for placing GlobalSearch in layouts
 * Provides consistent positioning across Admin and Teacher layouts
 */
const GlobalSearchWrapper = () => {
  return (
    <div style={{ position: "absolute", top: "16px", right: "16px", zIndex: 1000 }}>
      <GlobalSearch />
    </div>
  );
};

export default GlobalSearchWrapper;
