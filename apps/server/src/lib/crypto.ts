import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

export const makeTokenCipher = (base64Key: string) => {
  const key = Buffer.from(base64Key, "base64");
  if (key.length !== 32) {
    throw new Error("TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes");
  }

  return {
    encrypt: (plaintext: string): string => {
      const iv = randomBytes(IV_LENGTH);
      const cipher = createCipheriv(ALGORITHM, key, iv);
      const encrypted = Buffer.concat([
        cipher.update(plaintext, "utf8"),
        cipher.final(),
      ]);
      const authTag = cipher.getAuthTag();
      return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
    },

    decrypt: (payload: string): string => {
      const parts = payload.split(":");
      if (parts.length !== 3) {
        throw new Error("Invalid encrypted token format");
      }
      const [ivB64, authTagB64, ciphertextB64] = parts;
      if (!ivB64 || !authTagB64 || !ciphertextB64) {
        throw new Error("Invalid encrypted token format");
      }
      const iv = Buffer.from(ivB64, "base64");
      const authTag = Buffer.from(authTagB64, "base64");
      const ciphertext = Buffer.from(ciphertextB64, "base64");

      const decipher = createDecipheriv(ALGORITHM, key, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return decrypted.toString("utf8");
    },
  };
};

export type TokenCipher = ReturnType<typeof makeTokenCipher>;
