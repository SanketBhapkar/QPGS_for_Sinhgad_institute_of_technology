// Search Index Configuration for Global Search Feature
// This file contains all searchable items in the QPGS application

export const searchIndex = [
  // ==================== ADMIN ROUTES ====================
  {
    id: 'admin-dashboard',
    title: 'Admin Dashboard',
    description: 'View system overview and statistics',
    path: '/admin',
    category: 'admin',
    keywords: ['dashboard', 'overview', 'statistics', 'home', 'admin'],
    icon: 'dashboard'
  },
  {
    id: 'manage-questions',
    title: 'Manage Questions',
    description: 'View, edit, and delete questions in the question bank',
    path: '/admin/manage-questions',
    category: 'admin',
    keywords: ['questions', 'question bank', 'edit', 'delete', 'manage', 'bank'],
    icon: 'question'
  },
  {
    id: 'approve-questions',
    title: 'Approve Questions',
    description: 'Review and approve submitted questions',
    path: '/admin/approve-questions',
    category: 'admin',
    keywords: ['approve', 'review', 'pending', 'questions', 'approval'],
    icon: 'check'
  },
  {
    id: 'approve-papers',
    title: 'Approve Papers',
    description: 'Review and approve generated question papers',
    path: '/admin/approve-papers',
    category: 'admin',
    keywords: ['approve', 'papers', 'review', 'pending', 'approval', 'generated'],
    icon: 'document'
  },
  {
    id: 'manage-faculty',
    title: 'Manage Faculty',
    description: 'Add, edit, and manage faculty accounts',
    path: '/admin/manage-faculty',
    category: 'admin',
    keywords: ['faculty', 'teachers', 'staff', 'users', 'accounts', 'manage'],
    icon: 'users'
  },
  {
    id: 'subjects-management',
    title: 'Subjects Management',
    description: 'Manage subjects and departments',
    path: '/admin/subjects-management',
    category: 'admin',
    keywords: ['subjects', 'departments', 'courses', 'management', 'academic'],
    icon: 'book'
  },
  {
    id: 'analytics',
    title: 'Analytics',
    description: 'View detailed analytics and reports',
    path: '/admin/analytics',
    category: 'admin',
    keywords: ['analytics', 'reports', 'statistics', 'charts', 'data', 'insights'],
    icon: 'chart'
  },
  {
    id: 'reports',
    title: 'Reports',
    description: 'Generate and export reports',
    path: '/admin/reports',
    category: 'admin',
    keywords: ['reports', 'export', 'download', 'pdf', 'generate'],
    icon: 'document'
  },
  {
    id: 'settings',
    title: 'Settings',
    description: 'Configure system settings',
    path: '/admin/settings',
    category: 'admin',
    keywords: ['settings', 'configuration', 'preferences', 'system'],
    icon: 'settings'
  },

  // ==================== TEACHER ROUTES ====================
  {
    id: 'teacher-dashboard',
    title: 'Teacher Dashboard',
    description: 'View your dashboard and recent activities',
    path: '/dashboard',
    category: 'teacher',
    keywords: ['dashboard', 'home', 'overview', 'teacher', 'faculty'],
    icon: 'dashboard'
  },
  {
    id: 'upload-questions',
    title: 'Upload Questions',
    description: 'Upload questions via Excel or manually',
    path: '/upload-questions',
    category: 'teacher',
    keywords: ['upload', 'questions', 'excel', 'import', 'add', 'new', 'create'],
    icon: 'upload'
  },
  {
    id: 'view-questions',
    title: 'View Questions',
    description: 'Browse and search questions in the bank',
    path: '/view-questions',
    category: 'teacher',
    keywords: ['view', 'questions', 'browse', 'search', 'bank', 'browse'],
    icon: 'eye'
  },
  {
    id: 'manage-questions-teacher',
    title: 'Manage My Questions',
    description: 'Edit and manage your submitted questions',
    path: '/manage-questions',
    category: 'teacher',
    keywords: ['manage', 'my questions', 'edit', 'delete', 'submitted'],
    icon: 'edit'
  },
  {
    id: 'generate-paper',
    title: 'Generate Paper',
    description: 'Auto-generate question papers from templates',
    path: '/generate-paper',
    category: 'teacher',
    keywords: ['generate', 'paper', 'create', 'auto', 'template', 'exam', 'question paper'],
    icon: 'document'
  },
  {
    id: 'my-papers',
    title: 'My Papers',
    description: 'View and manage your generated papers',
    path: '/my-papers',
    category: 'teacher',
    keywords: ['my papers', 'generated', 'history', 'papers', 'exam papers'],
    icon: 'folder'
  },
  {
    id: 'templates',
    title: 'Templates',
    description: 'Create and manage paper templates',
    path: '/templates',
    category: 'teacher',
    keywords: ['templates', 'paper structure', 'format', 'exam pattern', 'blueprint'],
    icon: 'layout'
  },
  {
    id: 'subjects',
    title: 'My Subjects',
    description: 'View subjects assigned to you',
    path: '/subjects',
    category: 'teacher',
    keywords: ['subjects', 'courses', 'assigned', 'my subjects', 'teaching'],
    icon: 'book'
  },
  {
    id: 'my-submissions',
    title: 'My Submissions',
    description: 'Track status of your question submissions',
    path: '/my-submissions',
    category: 'teacher',
    keywords: ['submissions', 'status', 'pending', 'approved', 'rejected', 'track'],
    icon: 'clock'
  },
  {
    id: 'teacher-settings',
    title: 'Teacher Settings',
    description: 'Configure your preferences',
    path: '/settings',
    category: 'teacher',
    keywords: ['settings', 'preferences', 'profile', 'account'],
    icon: 'settings'
  },

  // ==================== QUICK ACTIONS ====================
  {
    id: 'action-new-question',
    title: 'Create New Question',
    description: 'Add a new question to the bank',
    path: '/upload-questions',
    category: 'action',
    keywords: ['new', 'create', 'add', 'question', 'quick'],
    icon: 'plus'
  },
  {
    id: 'action-generate-paper',
    title: 'Generate New Paper',
    description: 'Create a new question paper',
    path: '/generate-paper',
    category: 'action',
    keywords: ['new', 'generate', 'create', 'paper', 'quick', 'exam'],
    icon: 'document'
  },
  {
    id: 'action-export-pdf',
    title: 'Export to PDF',
    description: 'Export current paper to PDF',
    path: '/my-papers',
    category: 'action',
    keywords: ['export', 'pdf', 'download', 'print', 'save'],
    icon: 'download'
  },
  {
    id: 'action-view-analytics',
    title: 'View Analytics',
    description: 'View system analytics and statistics',
    path: '/admin/analytics',
    category: 'admin',
    keywords: ['analytics', 'stats', 'view', 'charts', 'data'],
    icon: 'chart'
  },
  {
    id: 'action-manage-faculty',
    title: 'Manage Faculty',
    description: 'Add or edit faculty accounts',
    path: '/admin/manage-faculty',
    category: 'admin',
    keywords: ['faculty', 'add', 'edit', 'manage', 'teachers'],
    icon: 'users'
  }
];

// Helper function to get icon component based on icon name
export const getIconComponent = (iconName) => {
  const icons = {
    dashboard: '📊',
    question: '❓',
    check: '✅',
    document: '📄',
    users: '👥',
    book: '📚',
    chart: '📈',
    settings: '⚙️',
    upload: '📤',
    eye: '👁️',
    edit: '✏️',
    folder: '📁',
    layout: '🎨',
    clock: '🕐',
    plus: '➕',
    download: '⬇️'
  };
  return icons[iconName] || '🔍';
};

// Helper function to filter search index by user role
// Expected roles: 'admin', 'hod', 'teacher', 'staff'
// Admin and HOD see all items; teacher and staff see only teacher/action items
export const filterByRole = (items, userRole) => {
  if (!userRole) return items;
  
  return items.filter(item => {
    // Staff and teachers can only see teacher routes and actions
    // Note: 'staff' role maps to 'teacher' category items in the search index
    if (userRole === 'staff' || userRole === 'teacher') {
      return item.category === 'teacher' || item.category === 'action';
    }
    // HOD and Admin can see everything
    return true;
  });
};

// Helper function to search items
export const searchItems = (items, query) => {
  if (!query || !query.trim()) {
    return items;
  }

  const searchTerm = query.toLowerCase().trim();
  
  return items.filter(item => {
    // Match against title
    if (item.title.toLowerCase().includes(searchTerm)) {
      return true;
    }
    
    // Match against description
    if (item.description.toLowerCase().includes(searchTerm)) {
      return true;
    }
    
    // Match against keywords
    if (item.keywords.some(keyword => keyword.toLowerCase().includes(searchTerm))) {
      return true;
    }
    
    return false;
  });
};

export default searchIndex;
