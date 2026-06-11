import { useAuth } from "@/contexts/AuthContext";
import AdminDashboard from "@/components/dashboard/AdminDashboard";
import GuestDashboard from "@/components/dashboard/GuestDashboard";

const Index = () => {
  const { profile } = useAuth();

  if (!profile) return null;

  const isAdmin = profile.role === "super_admin" || profile.role === "sub_admin";
  return isAdmin ? <AdminDashboard /> : <GuestDashboard />;
};

export default Index;
