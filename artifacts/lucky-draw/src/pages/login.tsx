import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, User, LogIn } from "lucide-react";

interface LoginProps {
  onLogin: (username: string) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Please enter a username.");
      return;
    }
    if (trimmed.length < 2) {
      setError("Username must be at least 2 characters.");
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(trimmed)) {
      setError("Only letters, numbers and underscores allowed.");
      return;
    }
    setError("");
    onLogin(trimmed);
  }

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#09090b] text-foreground p-4 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-[120px] -z-10 pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-[120px] -z-10 pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        <div className="bg-card/50 backdrop-blur-xl border border-white/10 p-8 rounded-3xl shadow-2xl">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-black mb-2 bg-gradient-to-br from-primary via-accent to-primary bg-clip-text text-transparent flex items-center justify-center gap-2">
              <Sparkles className="w-8 h-8 text-accent" />
              Lucky Draw
            </h1>
            <p className="text-muted-foreground text-sm">
              Enter your username to play
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setError("");
                }}
                placeholder="Your username"
                autoFocus
                maxLength={30}
                data-testid="input-username"
                className="w-full pl-12 pr-4 py-4 rounded-2xl bg-black/40 border border-white/10 text-white placeholder:text-muted-foreground font-medium text-lg focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30 transition-all"
              />
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-red-400 px-1"
                data-testid="text-login-error"
              >
                {error}
              </motion.p>
            )}

            <motion.button
              type="submit"
              whileHover={{ scale: 1.02, boxShadow: "0 0 25px rgba(255,105,180,0.6)" }}
              whileTap={{ scale: 0.98 }}
              data-testid="button-login"
              className="w-full py-4 px-6 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-lg flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(255,105,180,0.3)] transition-all"
            >
              <LogIn className="w-5 h-5" /> Play Now
            </motion.button>
          </form>

          <p className="text-center text-muted-foreground text-xs mt-6">
            New username? We'll create your account automatically.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
