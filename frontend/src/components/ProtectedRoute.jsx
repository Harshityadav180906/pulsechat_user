import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-[100dvh] w-screen flex flex-col items-center justify-center bg-[#04111e]">
        <div className="w-11 h-11 rounded-full border-4 border-[#3a3f50] border-t-[#0e6ddd] animate-spin" />
        <p className="mt-4 text-sm text-[#c1a4d1] font-medium">Loading PulseChat...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/signin" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
