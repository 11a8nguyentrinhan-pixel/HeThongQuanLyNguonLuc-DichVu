import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export const ROLE_ROUTES = {
  Admin: '/admin',
  Manager: '/manager',
  Member: '/member',
  Client: '/client',
};

const STORAGE_KEYS = [
  'nova_token',
  'nova_user',
  'nori_token',
  'nori_user',
  'token',
  'user',
];

const clearAllAuthStorage = () => {
  STORAGE_KEYS.forEach((key) => {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  });
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const savedToken = localStorage.getItem('nova_token');
      const savedUser = localStorage.getItem('nova_user');
      if (savedToken && savedUser) {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } else {
        clearAllAuthStorage();
      }
    } catch {
      clearAllAuthStorage();
    } finally {
      setLoading(false);
    }
  }, []);

  const loginSuccess = (userData, jwtToken) => {
    clearAllAuthStorage();
    localStorage.setItem('nova_token', jwtToken);
    localStorage.setItem('nova_user', JSON.stringify(userData));
    setToken(jwtToken);
    setUser(userData);
  };

  const logout = () => {
    clearAllAuthStorage();
    setToken(null);
    setUser(null);
  };
  const updateUser = (updatedFields) => {
    setUser((prev) => {
      const nextUser = { ...(prev || {}), ...updatedFields };
      localStorage.setItem('nova_user', JSON.stringify(nextUser));
      return nextUser;
    });
  };
  return (
    <AuthContext.Provider value={{ user, token, loading, loginSuccess, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);