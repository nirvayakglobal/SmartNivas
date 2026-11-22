import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import MobileLoginPage from "./screens/auth/MobileLoginPage";
import SecurityGuardMainScreen from "./screens/guard/SecurityGuardMainScreen";
import ResidentMemberHomeScreen from "./screens/member/ResidentMemberHomeScreen";

function ProtectedRoute({ children, allowedRoles }) {
  const token = localStorage.getItem("smartnivas_mobile_token");
  const userJson = localStorage.getItem("smartnivas_mobile_user");
  const user = userJson ? JSON.parse(userJson) : null;

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.user_role)) {
    return <Navigate to={user.user_role === "GUARD" ? "/guard" : "/member"} replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<MobileLoginPage />} />
        
        {/* Guard Gate Persona */}
        <Route
          path="/guard/*"
          element={
            <ProtectedRoute allowedRoles={["GUARD", "SOCIETY_ADMIN"]}>
              <SecurityGuardMainScreen />
            </ProtectedRoute>
          }
        />

        {/* Resident Member Persona */}
        <Route
          path="/member/*"
          element={
            <ProtectedRoute allowedRoles={["RESIDENT", "SOCIETY_ADMIN"]}>
              <ResidentMemberHomeScreen />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
