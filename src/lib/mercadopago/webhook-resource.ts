// Separado da validação HMAC: só chamar após verificar a assinatura da URL.
export function verifiedWebhookResourceId(signedId: string, bodyId: string): string | null {
  return signedId !== "" && signedId === bodyId ? signedId : null;
}
