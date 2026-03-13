import { useAuth } from "@/contexts/AuthContext";
import AdminDashboard from "@/components/dashboard/AdminDashboard";
import GuestDashboard from "@/components/dashboard/GuestDashboard";

const Index = () => {
  const { profile } = useAuth();

  if (!profile) return null;

  return profile.role === "admin" ? <AdminDashboard /> : <GuestDashboard />;
};

export default Index;
