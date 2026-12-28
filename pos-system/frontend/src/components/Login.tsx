// src/components/Login.tsx
// Pantalla de Inicio de Sesión segura y confidencial OXEN Popayán
import React, { useState } from "react";
import {
  Box,
  Typography,
  TextField,
  Button,
  Alert,
  InputAdornment,
  IconButton,
  Paper,
} from "@mui/material";
import PersonIcon from "@mui/icons-material/Person";
import LockIcon from "@mui/icons-material/Lock";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { signIn } from "../data/auth";
import { UserProfile } from "../data/store";

interface LoginProps {
  onLoginSuccess: (user: UserProfile) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading) return;
    setErrorMsg(null);

    if (!identifier.trim() || !password.trim()) {
      setErrorMsg("Ingrese su usuario o correo y contraseña.");
      return;
    }

    setLoading(true);
    const res = await signIn(identifier, password);
    setLoading(false);
    if (res.success && res.user) {
      onLoginSuccess(res.user);
    } else {
      setErrorMsg(res.error || "Credenciales incorrectas. Verifique sus datos.");
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#09090c",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: 2,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <Paper
        elevation={10}
        sx={{
          width: "100%",
          maxWidth: 400,
          bgcolor: "#13131a",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "20px",
          p: { xs: 3, sm: 4 },
          boxShadow: "0 20px 60px rgba(0,0,0,0.6)",
        }}
      >
        {/* Branding OXEN */}
        <Box sx={{ textAlign: "center", mb: 3.5 }}>
          <Box
            sx={{
              width: 58,
              height: 58,
              borderRadius: "16px",
              bgcolor: "rgba(240, 180, 41, 0.12)",
              border: "1px solid rgba(240, 180, 41, 0.3)",
              color: "#f0b429",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              mx: "auto",
              mb: 1.5,
              fontWeight: 900,
              fontSize: "1.5rem",
              letterSpacing: 1,
            }}
          >
            OX
          </Box>
          <Typography
            variant="h5"
            fontWeight={900}
            color="white"
            sx={{ letterSpacing: 0.5, fontSize: "1.4rem" }}
          >
            OXEN BURGUER
          </Typography>
          <Typography
            variant="caption"
            sx={{
              color: "#f0b429",
              fontWeight: 800,
              letterSpacing: 1.2,
              display: "block",
              textTransform: "uppercase",
              mt: 0.3,
            }}
          >
            Sistema POS • Popayán
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: "#777788", display: "block", mt: 0.4, fontSize: "0.76rem" }}
          >
            Ingrese sus credenciales de acceso para continuar
          </Typography>
        </Box>

        {errorMsg && (
          <Alert
            severity="error"
            onClose={() => setErrorMsg(null)}
            sx={{
              mb: 2.5,
              bgcolor: "rgba(255, 82, 82, 0.12)",
              color: "#ff8a80",
              border: "1px solid rgba(255, 82, 82, 0.3)",
              borderRadius: "12px",
              fontSize: "0.82rem",
            }}
          >
            {errorMsg}
          </Alert>
        )}

        {/* Formulario Confidencial */}
        <Box component="form" onSubmit={handleLogin} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <TextField
            fullWidth
            label="Usuario o Correo"
            placeholder="Ingrese usuario o correo..."
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoComplete="username"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <PersonIcon sx={{ color: "#f0b429", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
            sx={{
              bgcolor: "#1a1a24",
              borderRadius: "12px",
              "& .MuiOutlinedInput-root": {
                borderRadius: "12px",
                color: "white",
                "& fieldset": { borderColor: "rgba(255, 255, 255, 0.08)" },
                "&:hover fieldset": { borderColor: "rgba(240, 180, 41, 0.4)" },
                "&.Mui-focused fieldset": { borderColor: "#f0b429" },
              },
              "& .MuiInputLabel-root": { color: "#888899" },
              "& .MuiInputLabel-root.Mui-focused": { color: "#f0b429" },
            }}
          />

          <TextField
            fullWidth
            type={showPassword ? "text" : "password"}
            label="Contraseña"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <LockIcon sx={{ color: "#f0b429", fontSize: 20 }} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    onClick={() => setShowPassword(!showPassword)}
                    sx={{ color: "#888899" }}
                  >
                    {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              bgcolor: "#1a1a24",
              borderRadius: "12px",
              "& .MuiOutlinedInput-root": {
                borderRadius: "12px",
                color: "white",
                "& fieldset": { borderColor: "rgba(255, 255, 255, 0.08)" },
                "&:hover fieldset": { borderColor: "rgba(240, 180, 41, 0.4)" },
                "&.Mui-focused fieldset": { borderColor: "#f0b429" },
              },
              "& .MuiInputLabel-root": { color: "#888899" },
              "& .MuiInputLabel-root.Mui-focused": { color: "#f0b429" },
            }}
          />

          <Button
            type="submit"
            disabled={loading}
            fullWidth
            variant="contained"
            sx={{
              mt: 1,
              py: 1.2,
              bgcolor: "#f0b429",
              color: "#000",
              fontWeight: 800,
              fontSize: "0.92rem",
              borderRadius: "12px",
              textTransform: "none",
              boxShadow: "0 4px 15px rgba(240, 180, 41, 0.25)",
              "&:hover": { bgcolor: "#e5a93c" },
            }}
          >
            {loading ? "Entrando..." : "Iniciar Sesión"}
          </Button>
        </Box>

        <Box sx={{ mt: 3, textAlign: "center" }}>
          <Typography variant="caption" sx={{ color: "#555566", fontSize: "0.72rem" }}>
            OXEN Burguer & Salchipapas • Barrio El Recuerdo, Popayán
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}
