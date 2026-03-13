import { useAuth } from "@/contexts/AuthContext";

const Index = () => {
  const { profile } = useAuth();

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
      <div className="text-center space-y-4 animate-fade-in">
        <h1 className="font-display text-5xl font-bold text-foreground">
          Accadem-IA
        </h1>
        <p className="text-lg text-muted-foreground italic font-display">
          Radici nella tradizione, visione nel futuro
        </p>
        {profile && (
          <p className="text-sm text-muted-foreground pt-4">
            Benvenuto, {profile.nome} {profile.cognome} — ruolo: <span className="font-semibold text-primary">{profile.role}</span>
          </p>
        )}
      </div>
    </div>
  );
};

export default Index;
