import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase/config";
import { cacheUserData, clearOfflineCache } from "../utils/offlineCacheManager";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    // 🔐 PERSISTENT LOGIN: Restore cached user from localStorage if available
    // This provides instant UI restoration while Firebase auth loads in background
    try {
      const cachedUser = localStorage.getItem('qpgs_cached_user');
      if (cachedUser) {
        const parsed = JSON.parse(cachedUser);
        return { ...parsed, loading: 'restoring' }; // Mark as restoring to show loading state
      }
    } catch (e) {
      console.error('Failed to restore cached user:', e);
    }
    return { loading: true };
  });
  const [isOnline, setIsOnline] = useState(navigator.onLine); // PWA: offline state

  // PWA: Listen for online/offline events
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        // User logged out - clear offline cache and auth
        clearOfflineCache();
        localStorage.removeItem('qpgs_cached_user'); // 🔐 Clear cached user on logout
        setUser({ loading: false, uid: null });
        return;
      }
      try {
        const snap = await getDoc(doc(db, "users", firebaseUser.uid));
        if (!snap.exists()) {
          // Offline fallback: use cached user profile if available
          try {
            const cachedUser = localStorage.getItem('qpgs_cached_user');
            if (cachedUser) {
              const parsed = JSON.parse(cachedUser);
              if (parsed?.uid === firebaseUser.uid) {
                setUser({ ...parsed, loading: false });
                return;
              }
            }
          } catch {
            // ignore cache parse errors
          }
          setUser({ loading: false, uid: null });
          return;
        }
        const d = snap.data();
        const userData = {
          loading:           false,
          uid:               firebaseUser.uid,
          name:              d.name              || "",
          email:             d.email             || "",
          role:              d.role              || "staff",
          department:        d.department        || "",
          assignedSubjects:  d.assignedSubjects  || [],
          assignedSemesters: d.assignedSemesters || [],
          isActive:          d.isActive          !== false,
          isPrivileged:      d.role === "admin"  || d.role === "hod",
        };
        setUser(userData);

        // 🔐 PERSISTENT LOGIN: Cache user profile for instant restoration on next app load
        localStorage.setItem('qpgs_cached_user', JSON.stringify(userData));

        // PWA: Cache user-accessible data for offline use
        cacheUserData(userData).catch(console.error);
      } catch (err) {
        console.error("AuthContext: failed to fetch user doc", err);
        // Offline fallback: use cached user profile if available
        try {
          const cachedUser = localStorage.getItem('qpgs_cached_user');
          if (cachedUser) {
            const parsed = JSON.parse(cachedUser);
            if (parsed?.uid === firebaseUser.uid) {
              setUser({ ...parsed, loading: false });
              return;
            }
          }
        } catch {
          // ignore cache parse errors
        }
        setUser({ loading: false, uid: null });
      }
    });
    return () => unsub();
  }, []);

  return <AuthContext.Provider value={{ ...user, isOnline }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}