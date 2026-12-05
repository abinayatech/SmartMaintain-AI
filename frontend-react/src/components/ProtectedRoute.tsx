import { Navigate } from "react-router-dom";
import { isLoggedIn } from "../auth";

export default function ProtectedRoute({ children }: { children: JSX.Element }) {
  return isLoggedIn() ? children : <Navigate to="/login" replace />;
}
