import LoginForm from "../../components/LoginForm.jsx";

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="text-5xl mb-2 animate-floaty">🎲</div>
          <h1 className="font-display text-3xl font-extrabold text-outline" style={{ color: "var(--gold-light)" }}>
            PRIVATE LUDO
          </h1>
          <p className="text-white/50 text-sm mt-1">Friends-only table · one game at a time</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
