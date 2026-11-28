import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value;
}

export const env = {
  port:       Number(process.env.PORT ?? 3000),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  databaseUrl: required("DATABASE_URL"),
  jwtSecret:   required("JWT_SECRET"),
  nodeEnv:    process.env.NODE_ENV ?? "development",
  // Cadastro aberto só com REGISTRATION_OPEN=true; ausente ou qualquer outro valor = fechado.
  registrationOpen: process.env.REGISTRATION_OPEN?.trim().toLowerCase() === "true",
  // Envio de vídeo de instrução (F9 v2). Sem GCS_BUCKET, o envio fica desligado
  // e o resto do sistema funciona normalmente.
  gcsBucket: process.env.GCS_BUCKET?.trim() || null,
  // Chave JSON da conta de serviço (Render). No Cloud Run fica vazio: a
  // biblioteca usa a conta do próprio serviço.
  gcsCredentialsJson: process.env.GCS_CREDENTIALS_JSON?.trim() || null,
};
